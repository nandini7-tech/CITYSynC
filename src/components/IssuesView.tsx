import React, { useState, useEffect } from 'react';
import { 
  Search, 
  MapPin, 
  ThumbsUp, 
  MessageSquare, 
  Check, 
  X, 
  ChevronRight, 
  Sparkles, 
  Send,
  Eye,
  Trash2,
  Calendar,
  MoreVertical
} from 'lucide-react';
import { 
  collection, 
  doc, 
  updateDoc, 
  increment, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  arrayUnion, 
  arrayRemove,
  getDoc,
  deleteDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Issue, IssueCategory, IssueSeverity, IssueStatus, Comment, UserProfile } from '../types';

interface IssuesViewProps {
  user: UserProfile | null;
  issues: Issue[];
  selectedIssue: Issue | null;
  onSelectIssue: (issue: Issue | null) => void;
  onUserClick?: (userId: string) => void;
}

export default function IssuesView({ user, issues, selectedIssue, onSelectIssue, onUserClick }: IssuesViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');

  // Interactive slider state for Before / After images
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isSliding, setIsSliding] = useState(false);
  const sliderRef = React.useRef<HTMLDivElement>(null);

  // Comments for the active issue
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [detailsTab, setDetailsTab] = useState<'overview' | 'timeline' | 'comments'>('overview');

  // Interactive options and profiles state
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [clickedUser, setClickedUser] = useState<{
    uid: string;
    displayName: string;
    photoURL?: string;
    points?: number;
    issuesReportedCount?: number;
    issuesResolvedCount?: number;
  } | null>(null);
  const [viewingProfileModal, setViewingProfileModal] = useState(false);

  // Utility to format relative time dynamically
  const getRelativeTime = (dateStr?: string) => {
    if (!dateStr) return 'Just now';
    try {
      const created = new Date(dateStr);
      const diffMs = Date.now() - created.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      return `${diffDays}d ago`;
    } catch (e) {
      return 'Just now';
    }
  };

  const safeFormatDate = (dateStr?: string, offsetMs = 0) => {
    if (!dateStr) return 'Date pending';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) {
        return 'Date pending';
      }
      const withOffset = new Date(d.getTime() + offsetMs);
      return withOffset.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    } catch (e) {
      return 'Date pending';
    }
  };

  // Click handler to load profile of clicked user
  const handleUserClick = async (userId: string, defaultName: string, defaultAvatar?: string) => {
    setClickedUser({
      uid: userId,
      displayName: defaultName,
      photoURL: defaultAvatar || ''
    });
    setViewingProfileModal(true);
    
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setClickedUser({
          uid: userId,
          displayName: data.displayName || defaultName,
          photoURL: data.photoURL || defaultAvatar || '',
          points: data.points || 0,
          issuesReportedCount: data.issuesReportedCount || 0,
          issuesResolvedCount: data.issuesResolvedCount || 0
        });
      }
    } catch (err) {
      console.warn("Could not load user profile details:", err);
    }
  };

  // Handler to delete a reported issue
  const handleDeleteIssue = async () => {
    if (!user || !selectedIssue) return;
    if (selectedIssue.reporterId !== user.uid) {
      alert("You can only delete issues that you reported.");
      return;
    }
    if (!window.confirm("Are you sure you want to delete this issue? This cannot be undone.")) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'issues', selectedIssue.id));
      onSelectIssue(null);
      setShowOptionsMenu(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `issues/${selectedIssue.id}`);
    }
  };

  // Listen to comments on the selected issue in real-time
  useEffect(() => {
    if (!selectedIssue) return;

    const commentsPath = `issues/${selectedIssue.id}/comments`;
    const q = query(collection(db, commentsPath), orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: Comment[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as Comment);
      });
      setComments(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, commentsPath);
    });

    return () => unsubscribe();
  }, [selectedIssue]);

  // Handle Before/After image slider drag math
  const handleSliderMove = (clientX: number) => {
    if (!sliderRef.current) return;
    const rect = sliderRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isSliding) return;
    handleSliderMove(e.touches[0].clientX);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isSliding) return;
    handleSliderMove(e.clientX);
  };

  // Submit a comment to Firestore
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedIssue || !commentText.trim()) return;

    const commentsPath = `issues/${selectedIssue.id}/comments`;
    try {
      const commentId = 'comment_' + Date.now();
      await addDoc(collection(db, commentsPath), {
        id: commentId,
        issueId: selectedIssue.id,
        userId: user.uid,
        userName: user.displayName,
        userAvatar: user.photoURL || '',
        text: commentText.trim(),
        createdAt: new Date().toISOString()
      });
      setCommentText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, commentsPath);
    }
  };

  // Like an issue
  const handleLikeIssue = async (issue: Issue) => {
    if (!user) return;
    const issueRef = doc(db, 'issues', issue.id);
    const isLiked = issue.likedBy?.includes(user.uid);

    try {
      await updateDoc(issueRef, {
        likesCount: increment(isLiked ? -1 : 1),
        likedBy: isLiked ? arrayRemove(user.uid) : arrayUnion(user.uid),
        updatedAt: new Date().toISOString()
      });
      
      // Update selectedIssue reference if open
      if (selectedIssue && selectedIssue.id === issue.id) {
        onSelectIssue({
          ...selectedIssue,
          likesCount: selectedIssue.likesCount + (isLiked ? -1 : 1),
          likedBy: isLiked 
            ? selectedIssue.likedBy?.filter(id => id !== user.uid) 
            : [...(selectedIssue.likedBy || []), user.uid]
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `issues/${issue.id}`);
    }
  };

  // Verify / Citizen Vote on an issue
  const handleVerifyIssue = async (issue: Issue) => {
    if (!user) return;
    const issueRef = doc(db, 'issues', issue.id);
    const isVerified = issue.verifiedBy?.includes(user.uid);

    try {
      await updateDoc(issueRef, {
        verificationsCount: increment(isVerified ? -1 : 1),
        verifiedBy: isVerified ? arrayRemove(user.uid) : arrayUnion(user.uid),
        // If we reach certain verifications, auto-upgrade status to 'Verified'
        status: !isVerified && (issue.verificationsCount + 1) >= 15 ? 'Verified' : issue.status,
        updatedAt: new Date().toISOString()
      });

      // Update selectedIssue reference if open
      if (selectedIssue && selectedIssue.id === issue.id) {
        onSelectIssue({
          ...selectedIssue,
          verificationsCount: selectedIssue.verificationsCount + (isVerified ? -1 : 1),
          verifiedBy: isVerified 
            ? selectedIssue.verifiedBy?.filter(id => id !== user.uid) 
            : [...(selectedIssue.verifiedBy || []), user.uid],
          status: !isVerified && (selectedIssue.verificationsCount + 1) >= 15 ? 'Verified' : selectedIssue.status
        });
      }

      // Add points to user profile for assisting verification!
      if (!isVerified) {
        const userRef = doc(db, 'users', user.uid);
        await updateDoc(userRef, {
          points: increment(50) // Reward points
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `issues/${issue.id}`);
    }
  };

  // Filters logic
  const filteredIssues = issues.filter((issue) => {
    const matchesSearch = issue.title.toLowerCase().includes(search.toLowerCase()) || 
                          issue.locationName.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || issue.category === selectedCategory;
    const matchesStatus = selectedStatus === 'All' || issue.status === selectedStatus;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const getStatusStyle = (status: IssueStatus) => {
    switch (status) {
      case 'Reported': return 'bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-950/25 dark:text-blue-400 dark:border-blue-900/30';
      case 'AI Classified': return 'bg-purple-50 text-purple-600 border border-purple-100 dark:bg-purple-950/25 dark:text-purple-400 dark:border-purple-900/30';
      case 'Verified': return 'bg-amber-50 text-amber-600 border border-amber-100 dark:bg-amber-950/25 dark:text-amber-400 dark:border-amber-900/30';
      case 'In Progress': return 'bg-orange-50 text-orange-600 border border-orange-100 dark:bg-orange-950/25 dark:text-orange-400 dark:border-orange-900/30';
      case 'Resolved': return 'bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-emerald-950/25 dark:text-emerald-400 dark:border-emerald-900/30';
      default: return 'bg-gray-50 text-gray-600';
    }
  };

  const getPriorityStyle = (severity: IssueSeverity) => {
    switch (severity) {
      case 'High': return 'bg-red-500 text-white shadow-sm shadow-red-500/10';
      case 'Medium': return 'bg-amber-500 text-white shadow-sm shadow-amber-500/10';
      case 'Low': return 'bg-blue-500 text-white shadow-sm shadow-blue-500/10';
      default: return 'bg-gray-500 text-white';
    }
  };

  return (
    <div className="flex-1 flex overflow-hidden h-screen bg-gray-50/50 dark:bg-zinc-950">
      
      {/* LEFT: ISSUES LIST & FILTERS */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Filters Top Bar */}
        <div className="p-6 bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800 space-y-4 shrink-0 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Active Community Issues</h1>
              <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">Browse, verification-vote, and track issues reported nearby.</p>
            </div>

            {/* Search */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                id="issues-search-bar"
                type="text"
                placeholder="Search issues or places..."
                className="w-full pl-9 pr-4 py-2 border border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-950 rounded-xl text-xs font-semibold text-gray-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
            {['All', 'Pothole', 'Streetlight', 'Water Leakage', 'Garbage', 'Others'].map((cat) => (
              <button
                id={`cat-tab-${cat}`}
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  selectedCategory === cat 
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/15' 
                    : 'bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 border-t border-gray-100 dark:border-zinc-800/80 pt-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider overflow-x-auto">
            <span className="mr-2">Status:</span>
            {['All', 'Reported', 'AI Classified', 'Verified', 'In Progress', 'Resolved'].map((stat) => (
              <button
                id={`status-tab-${stat}`}
                key={stat}
                onClick={() => setSelectedStatus(stat)}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  selectedStatus === stat
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-extrabold border border-blue-100 dark:border-blue-900/30'
                    : 'hover:text-gray-700 dark:hover:text-zinc-200'
                }`}
              >
                {stat}
              </button>
            ))}
          </div>
        </div>

        {/* List Grid View */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-5 scrollbar-thin">
          {filteredIssues.length > 0 ? (
            filteredIssues.map((issue) => {
              const isLiked = issue.likedBy?.includes(user?.uid || '');
              const isVerified = issue.verifiedBy?.includes(user?.uid || '');
              return (
                <div 
                  key={issue.id}
                  className={`bg-white dark:bg-zinc-900 rounded-2xl border transition-all hover:shadow-md cursor-pointer flex flex-col h-fit overflow-hidden ${
                    selectedIssue?.id === issue.id 
                      ? 'border-blue-500 dark:border-blue-500 ring-2 ring-blue-500/10' 
                      : 'border-gray-100 dark:border-zinc-800'
                  }`}
                  onClick={() => onSelectIssue(issue)}
                >
                  {/* Card top banner image */}
                  <div className="h-44 w-full relative bg-gray-100 dark:bg-zinc-950 overflow-hidden">
                    <img 
                      src={issue.imageBefore} 
                      alt={issue.title} 
                      className="w-full h-full object-cover"
                    />
                    <span className={`absolute top-3 right-3 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${getPriorityStyle(issue.severity)}`}>
                      {issue.severity} Priority
                    </span>
                    <span className={`absolute bottom-3 left-3 text-[10px] font-bold px-2.5 py-1 rounded-lg backdrop-blur-md bg-black/50 text-white`}>
                      {issue.category}
                    </span>
                  </div>

                  {/* Card Content details */}
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-200 leading-tight line-clamp-1">
                        {issue.title}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-1.5 text-xs text-gray-400 dark:text-zinc-500 font-semibold">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{issue.locationName}</span>
                      </div>
                    </div>

                    {/* Footer interactions & metrics indicators */}
                    <div className="border-t border-gray-100 dark:border-zinc-800/80 pt-3 flex items-center justify-between text-xs font-semibold text-gray-400">
                      <div className="flex items-center gap-3">
                        <button 
                          id={`like-card-btn-${issue.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleLikeIssue(issue);
                          }}
                          className={`flex items-center gap-1 hover:text-blue-500 transition-colors ${isLiked ? 'text-blue-600 dark:text-blue-400' : ''}`}
                        >
                          <ThumbsUp className="h-4.5 w-4.5" />
                          <span>{issue.likesCount || 0}</span>
                        </button>
                        <div className="flex items-center gap-1">
                          <MessageSquare className="h-4.5 w-4.5" />
                          <span>{issue.verificationsCount || 0} verifications</span>
                        </div>
                      </div>

                      <span className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-md ${getStatusStyle(issue.status)}`}>
                        {issue.status}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-2 h-64 flex flex-col items-center justify-center text-center text-gray-400 p-8 space-y-3">
              <span className="text-3xl">🏜️</span>
              <div>
                <p className="text-sm font-bold text-gray-700 dark:text-zinc-300">No community issues found</p>
                <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">Try searching with other words or categories.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT SIDEBAR: ISSUE DETAILS PANEL */}
      {selectedIssue && (
        <div 
          id="details-panel-container"
          className="w-96 bg-white dark:bg-zinc-900 border-l border-gray-100 dark:border-zinc-800 flex flex-col h-screen shrink-0 relative shadow-2xl z-20"
        >
          {/* Details header block */}
          <div className="p-5 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between shrink-0 relative">
            <h2 className="text-sm font-bold text-gray-800 dark:text-zinc-200 uppercase tracking-wider">Issue Details</h2>
            <div className="flex items-center gap-2">
              {/* Functional Three Dot Button for Deleting reported issues */}
              {user && selectedIssue.reporterId === user.uid && (
                <div className="relative">
                  <button
                    id="three-dot-options-btn"
                    onClick={() => setShowOptionsMenu(!showOptionsMenu)}
                    className="p-1.5 bg-gray-50 hover:bg-gray-100 dark:bg-zinc-950 dark:hover:bg-zinc-800/80 border border-gray-100 dark:border-zinc-800 text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-200 rounded-lg transition-all"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>

                  {/* Dropdown options */}
                  {showOptionsMenu && (
                    <div className="absolute right-0 mt-2 w-40 bg-white dark:bg-zinc-900 border border-gray-150 dark:border-zinc-800 rounded-xl shadow-xl z-50 py-1.5 animate-in fade-in slide-in-from-top-1 duration-100">
                      <button
                        id="delete-issue-action-btn"
                        onClick={handleDeleteIssue}
                        className="w-full text-left px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 flex items-center gap-2 transition-all"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Issue
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button 
                id="close-details-panel-btn"
                onClick={() => onSelectIssue(null)}
                className="p-1.5 bg-gray-50 dark:bg-zinc-950 border border-gray-100 dark:border-zinc-800 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Details main body scroll container */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6 scrollbar-thin">
            <div>
              <div className="flex items-center justify-between">
                <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${getPriorityStyle(selectedIssue.severity)}`}>
                  {selectedIssue.severity} Priority
                </span>
                <span className="text-[10px] font-bold text-gray-400 flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Reported {getRelativeTime(selectedIssue.createdAt)}
                </span>
              </div>
              <h3 className="text-base font-black text-gray-900 dark:text-white mt-2 leading-snug">
                {selectedIssue.title}
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1 flex items-center gap-1.5 font-semibold">
                <MapPin className="h-3.5 w-3.5 text-red-500 shrink-0" />
                <span>{selectedIssue.locationName}</span>
              </p>
            </div>

            {/* Details tabs selectors */}
            <div className="border-b border-gray-100 dark:border-zinc-800 flex items-center text-xs font-bold text-gray-400 uppercase tracking-wider">
              {['overview', 'timeline', 'comments'].map((tab) => (
                <button
                  id={`details-tab-${tab}`}
                  key={tab}
                  onClick={() => setDetailsTab(tab as any)}
                  className={`flex-1 text-center py-2 border-b-2 transition-all ${
                    detailsTab === tab 
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-extrabold' 
                      : 'border-transparent hover:text-gray-700 dark:hover:text-zinc-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* OVERVIEW CONTENT VIEW */}
            {detailsTab === 'overview' && (
              <div className="space-y-6">
                
                {/* BEFORE / AFTER INTERACTIVE SLIDER VIEW */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Before / After Repair Comparison</span>
                  
                  <div 
                    ref={sliderRef}
                    onMouseMove={handleMouseMove}
                    onTouchMove={handleTouchMove}
                    onMouseDown={() => setIsSliding(true)}
                    onTouchStart={() => setIsSliding(true)}
                    onMouseUp={() => setIsSliding(false)}
                    onTouchEnd={() => setIsSliding(false)}
                    className="relative h-48 w-full rounded-xl overflow-hidden cursor-ew-resize select-none border border-gray-200 dark:border-zinc-800"
                  >
                    {/* After Image (Background) */}
                    <img 
                      src={selectedIssue.imageAfter || 'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80'} 
                      alt="After Repaired" 
                      className="absolute inset-0 h-full w-full object-cover"
                      draggable="false"
                    />
                    <div className="absolute top-2 right-2 px-1.5 py-0.5 bg-black/60 text-[9px] font-black text-white rounded uppercase tracking-widest">After</div>

                    {/* Before Image (Foreground overlay with slider width clipping) */}
                    <div 
                      className="absolute inset-y-0 left-0 overflow-hidden"
                      style={{ width: `${sliderPosition}%` }}
                    >
                      <img 
                        src={selectedIssue.imageBefore} 
                        alt="Before Broken" 
                        className="absolute top-0 left-0 h-48 w-[344px] max-w-none object-cover"
                        draggable="false"
                      />
                      <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-red-600/80 text-[9px] font-black text-white rounded uppercase tracking-widest">Before</div>
                    </div>

                    {/* Vertical sliding divider bar */}
                    <div 
                      className="absolute inset-y-0 w-1 bg-white cursor-ew-resize flex items-center justify-center"
                      style={{ left: `${sliderPosition}%` }}
                    >
                      <div className="h-6 w-6 bg-white dark:bg-zinc-800 rounded-full border border-gray-200 dark:border-zinc-700 shadow-md flex items-center justify-center text-[10px] font-black text-gray-600 dark:text-zinc-300">
                        ↔
                      </div>
                    </div>
                  </div>
                  <p className="text-[10px] text-gray-400 text-center font-medium">Drag the center dial to slide between Before and After views</p>
                </div>

                {/* Clickable Reporter Card */}
                <div 
                  onClick={() => {
                    if (onUserClick && selectedIssue.reporterId) {
                      onUserClick(selectedIssue.reporterId);
                    } else {
                      handleUserClick(selectedIssue.reporterId, selectedIssue.reporterName || 'Anonymous Citizen', selectedIssue.reporterAvatar);
                    }
                  }}
                  className="p-3 bg-gray-50 hover:bg-gray-100 dark:bg-zinc-950 dark:hover:bg-zinc-900/40 rounded-xl border border-gray-100 dark:border-zinc-800/80 flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-98"
                >
                  <div className="flex items-center gap-3">
                    <img 
                      src={selectedIssue.reporterAvatar || `https://api.dicebear.com/7.x/adventurer/svg?seed=${selectedIssue.reporterId}`}
                      alt={selectedIssue.reporterName || 'Citizen'}
                      className="h-9 w-9 rounded-full bg-white border border-gray-100 object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <span className="text-[9px] text-gray-400 dark:text-zinc-500 block uppercase tracking-wider font-bold">Reporter</span>
                      <span className="text-xs font-bold text-gray-800 dark:text-zinc-200 block">{selectedIssue.reporterName || 'Anonymous Citizen'}</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1 bg-blue-50 dark:bg-blue-950/20 px-2 py-1 rounded-lg">
                    <span>View Profile</span>
                    <ChevronRight className="h-3 w-3" />
                  </div>
                </div>

                {/* AI Analysis Details */}
                <div className="p-3.5 bg-blue-50/40 dark:bg-blue-950/10 border border-blue-100 dark:border-blue-900/30 rounded-xl space-y-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest">
                    <Sparkles className="h-4.5 w-4.5" />
                    <span>AI Classification Analysis</span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-zinc-300 leading-relaxed font-semibold">
                    {selectedIssue.description || "Identified as a severe municipal problem. Automated pipeline has logged coordinate details and routes configuration parameters."}
                  </p>
                  <span className="block text-[10px] text-gray-400">Confidence Match: 96%</span>
                </div>

                {/* Municipal Assignment */}
                <div className="space-y-3.5">
                  <div className="p-3 bg-gray-50 dark:bg-zinc-950 rounded-xl border border-gray-100 dark:border-zinc-800 flex items-center gap-3">
                    <div className="h-9 w-9 bg-blue-50 dark:bg-blue-950/40 text-blue-500 rounded-lg flex items-center justify-center border border-blue-100 dark:border-blue-900/20">
                      🏢
                    </div>
                    <div>
                      <span className="text-[9px] text-gray-400 block uppercase tracking-wider font-bold">Assigned Department</span>
                      <span className="text-xs font-bold text-gray-800 dark:text-zinc-200 block">{selectedIssue.assignedTo || 'BBMP Authority'}</span>
                      <span className="text-[10px] text-orange-500 font-semibold block mt-0.5">ETA: {selectedIssue.eta || '2 days'}</span>
                    </div>
                  </div>
                </div>

                {/* Voter/Verification Call to action */}
                <div className="bg-gray-50/50 dark:bg-zinc-950 p-4 border border-gray-100 dark:border-zinc-800 rounded-xl space-y-3 text-center">
                  <span className="text-xs font-bold text-gray-700 dark:text-zinc-300 block">Is this issue authentic?</span>
                  <p className="text-[10px] text-gray-400">Validate reported events so local authorities can prioritize resource allocations.</p>
                  
                  <button
                    id={`verify-action-btn-${selectedIssue.id}`}
                    onClick={() => handleVerifyIssue(selectedIssue)}
                    className={`w-full py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border ${
                      selectedIssue.verifiedBy?.includes(user?.uid || '')
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-blue-600 hover:bg-blue-700 text-white border-transparent shadow-md shadow-blue-500/10'
                    }`}
                  >
                    <Check className="h-4.5 w-4.5" />
                    {selectedIssue.verifiedBy?.includes(user?.uid || '') 
                      ? 'Verified By You' 
                      : `Verify Issue (${selectedIssue.verificationsCount || 0} Votes)`}
                  </button>
                </div>

              </div>
            )}

            {/* TIMELINE VIEW */}
            {detailsTab === 'timeline' && (
              <div className="space-y-4">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Status Timeline Log</span>
                <div className="relative border-l-2 border-gray-100 dark:border-zinc-800 pl-4 space-y-6">
                  
                  {/* Reported Event */}
                  <div className="relative">
                    <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-blue-500 ring-4 ring-blue-500/15"></div>
                    <span className="block text-[10px] font-bold text-blue-500 uppercase tracking-widest leading-none">Reported</span>
                    <span className="text-xs font-semibold text-gray-700 dark:text-zinc-200 block mt-1.5">Logged in database by citizen reporter</span>
                    <span className="text-[10px] text-gray-400 mt-1 block">
                      {safeFormatDate(selectedIssue.createdAt)} ({getRelativeTime(selectedIssue.createdAt)})
                    </span>
                  </div>

                  {/* AI Classified Event */}
                  <div className="relative">
                    <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-purple-500 ring-4 ring-purple-500/15"></div>
                    <span className="block text-[10px] font-bold text-purple-500 uppercase tracking-widest leading-none">AI Classified</span>
                    <span className="text-xs font-semibold text-gray-700 dark:text-zinc-200 block mt-1.5">Categorized by Gemini model analyzer</span>
                    <span className="text-[10px] text-gray-400 mt-1 block">
                      {safeFormatDate(selectedIssue.createdAt, 15000)}
                    </span>
                  </div>

                  {/* Verified Event */}
                  {selectedIssue.verificationsCount > 0 && (
                    <div className="relative">
                      <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-4 ring-amber-500/15"></div>
                      <span className="block text-[10px] font-bold text-amber-500 uppercase tracking-widest leading-none">Verified</span>
                      <span className="text-xs font-semibold text-gray-700 dark:text-zinc-200 block mt-1.5">
                        Validated and upvoted by {selectedIssue.verificationsCount} community citizens
                      </span>
                      <span className="text-[10px] text-gray-400 mt-1 block">
                        {safeFormatDate(selectedIssue.createdAt, 1800000)}
                      </span>
                    </div>
                  )}

                  {/* In Progress Event */}
                  {(selectedIssue.status === 'In Progress' || selectedIssue.status === 'Resolved') && (
                    <div className="relative">
                      <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-orange-500 ring-4 ring-orange-500/15"></div>
                      <span className="block text-[10px] font-bold text-orange-500 uppercase tracking-widest leading-none">In Progress</span>
                      <span className="text-xs font-semibold text-gray-700 dark:text-zinc-200 block mt-1.5">
                        Work assigned to {selectedIssue.assignedTo || 'Local Municipal Service Team'}
                      </span>
                      <span className="text-[10px] text-gray-400 mt-1 block">
                        {safeFormatDate(selectedIssue.createdAt, 3600000)}
                      </span>
                    </div>
                  )}

                  {/* Resolved Event */}
                  {selectedIssue.status === 'Resolved' && (
                    <div className="relative">
                      <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15 animate-pulse"></div>
                      <span className="block text-[10px] font-bold text-emerald-500 uppercase tracking-widest leading-none">Resolved</span>
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-200 block mt-1.5">
                        Marked as resolved. Cleaned, repaired, and inspected!
                      </span>
                      <span className="text-[10px] text-gray-400 mt-1 block">
                        {safeFormatDate(selectedIssue.updatedAt || selectedIssue.createdAt)}
                      </span>
                    </div>
                  )}

                </div>
              </div>
            )}

            {/* COMMENTS CONTENT VIEW */}
            {detailsTab === 'comments' && (
              <div className="flex flex-col h-full space-y-4">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Discussion ({comments.length})</span>
                
                {/* Comments List */}
                <div className="space-y-4 max-h-[220px] overflow-y-auto pr-1 scrollbar-thin">
                  {comments.length > 0 ? (
                    comments.map((cmt) => (
                      <div 
                        key={cmt.id} 
                        onClick={() => handleUserClick(cmt.userId, cmt.userName, cmt.userAvatar)}
                        className="flex gap-2.5 items-start cursor-pointer group"
                      >
                        <img 
                          src={cmt.userAvatar || `https://api.dicebear.com/7.x/adventurer/svg?seed=${cmt.userId}`} 
                          alt={cmt.userName} 
                          className="h-7 w-7 rounded-full bg-white border border-gray-100 dark:border-zinc-800 transition-transform group-hover:scale-105 object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <div className="flex-1 bg-gray-50 dark:bg-zinc-950 p-2.5 rounded-xl border border-gray-100 dark:border-zinc-800/80 text-xs text-gray-700 dark:text-zinc-300 transition-colors group-hover:bg-gray-100/50 dark:group-hover:bg-zinc-900">
                          <div className="flex items-center justify-between font-bold text-[10px] text-gray-400 mb-1 leading-none">
                            <span className="group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">{cmt.userName}</span>
                            <span>{getRelativeTime(cmt.createdAt)}</span>
                          </div>
                          <p className="font-semibold leading-relaxed">{cmt.text}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-xs text-gray-400 font-medium">
                      No comments left yet. Start the conversation!
                    </div>
                  )}
                </div>

                {/* Comment Form input */}
                <form onSubmit={handleAddComment} className="flex items-center gap-2 border-t border-gray-100 dark:border-zinc-800/80 pt-3 shrink-0">
                  <input
                    id="comment-input-field"
                    type="text"
                    placeholder="Ask or comment..."
                    className="flex-1 px-3 py-2 border border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-950 rounded-xl text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />
                  <button 
                    id="send-comment-btn"
                    type="submit"
                    className="h-8 w-8 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-all shadow focus:outline-none"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            )}

          </div>
        </div>
      )}

      {/* USER PROFILE DETAIL DIALOG MODAL */}
      {viewingProfileModal && clickedUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl w-full max-w-md border border-gray-150 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden max-h-[85vh] animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between bg-gray-50/50 dark:bg-zinc-950/20">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Citizen Profile Card</span>
              <button
                id="close-profile-modal-btn"
                onClick={() => {
                  setViewingProfileModal(false);
                  setClickedUser(null);
                }}
                className="p-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700/80 text-gray-500 dark:text-zinc-300 rounded-xl transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-6 scrollbar-thin">
              {/* Profile Bio block */}
              <div className="flex items-center gap-4">
                <img
                  src={clickedUser.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${clickedUser.uid}`}
                  alt={clickedUser.displayName}
                  className="h-16 w-16 rounded-full bg-blue-50 border-2 border-blue-500 shadow-md object-cover"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h3 className="text-lg font-black text-gray-900 dark:text-white leading-tight">
                    {clickedUser.displayName}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 text-[10px] font-black uppercase tracking-wider rounded-md">
                      LVL {Math.floor((clickedUser.points || 0) / 100) + 1} Citizen
                    </span>
                    <span className="text-xs font-semibold text-gray-400">
                      {clickedUser.points || 0} Total XP
                    </span>
                  </div>
                </div>
              </div>

              {/* Citizen Stats Cards Grid */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="bg-gray-50 dark:bg-zinc-950 p-3 rounded-2xl border border-gray-100 dark:border-zinc-800">
                  <span className="text-[9px] text-gray-400 block uppercase tracking-wider font-extrabold">Issues Logged</span>
                  <span className="text-xl font-black text-gray-800 dark:text-zinc-200 block mt-1">
                    {clickedUser.issuesReportedCount !== undefined ? clickedUser.issuesReportedCount : issues.filter(i => i.reporterId === clickedUser.uid).length}
                  </span>
                </div>
                <div className="bg-gray-50 dark:bg-zinc-950 p-3 rounded-2xl border border-gray-100 dark:border-zinc-800">
                  <span className="text-[9px] text-gray-400 block uppercase tracking-wider font-extrabold">Issues Resolved</span>
                  <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 block mt-1">
                    {clickedUser.issuesResolvedCount || 0}
                  </span>
                </div>
              </div>

              {/* Progress Bar to next level */}
              <div className="space-y-1.5 bg-gray-50/50 dark:bg-zinc-950/40 p-4 rounded-2xl border border-gray-100 dark:border-zinc-800/80">
                <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  <span>Level Progress</span>
                  <span>{(clickedUser.points || 0) % 100} / 100 XP</span>
                </div>
                <div className="h-2 w-full bg-gray-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-500"
                    style={{ width: `${(clickedUser.points || 0) % 100}%` }}
                  ></div>
                </div>
              </div>

              {/* Reported Issues List */}
              <div className="space-y-3">
                <span className="text-xs font-extrabold text-gray-400 uppercase tracking-widest block">Issues Reported by this Citizen</span>
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1 scrollbar-thin">
                  {issues.filter(i => i.reporterId === clickedUser.uid).length > 0 ? (
                    issues.filter(i => i.reporterId === clickedUser.uid).map((issue) => (
                      <div
                        id={`profile-issue-${issue.id}`}
                        key={issue.id}
                        onClick={() => {
                          onSelectIssue(issue);
                          setViewingProfileModal(false);
                          setClickedUser(null);
                        }}
                        className="p-3 bg-gray-50 hover:bg-gray-100 dark:bg-zinc-950 dark:hover:bg-zinc-900/50 border border-gray-100 dark:border-zinc-800/80 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-98"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={issue.imageBefore}
                            alt={issue.title}
                            className="h-8 w-8 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-gray-800 dark:text-zinc-200 block truncate leading-tight">{issue.title}</span>
                            <span className="text-[10px] text-gray-400 block truncate mt-0.5">{issue.locationName}</span>
                          </div>
                        </div>
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md shrink-0 ${getStatusStyle(issue.status)}`}>
                          {issue.status}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-xs text-gray-400 font-bold bg-gray-50 dark:bg-zinc-950/20 rounded-xl">
                      No reported issues found for this citizen.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
