import React, { useState, useEffect } from 'react';
import { Heart, MessageSquare, Share2, Plus, Sliders, CheckCircle2, UserCheck, ShieldAlert, X, Image as ImageIcon, Send, Trash2, Flag, Copy, MoreHorizontal } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, onSnapshot, query, orderBy, doc, addDoc, updateDoc, arrayUnion, arrayRemove, deleteDoc } from 'firebase/firestore';
import { FeedPost, UserProfile } from '../types';

interface FeedViewProps {
  user: UserProfile | null;
}

const PRESET_FEED_IMAGES = [
  { label: 'Clean Street', url: 'https://images.unsplash.com/photo-1618477388954-7852f32655ec?auto=format&fit=crop&w=600&q=80' },
  { label: 'Green Park', url: 'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80' },
  { label: 'Repaired Paving', url: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=600&q=80' },
  { label: 'Community Gathering', url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=600&q=80' }
];

export default function FeedView({ user }: FeedViewProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'nearby' | 'following'>('all');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Create update modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [selectedImage, setSelectedImage] = useState(PRESET_FEED_IMAGES[0].url);
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [imageAfter, setImageAfter] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Expanded comments and share states
  const [expandedPostComments, setExpandedPostComments] = useState<string | null>(null);
  const [commentsList, setCommentsList] = useState<any[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [sharedPostId, setSharedPostId] = useState<string | null>(null);
  const [activeMenuPostId, setActiveMenuPostId] = useState<string | null>(null);

  // Sync real-time comments for active expanded post
  useEffect(() => {
    if (!expandedPostComments) {
      setCommentsList([]);
      return;
    }
    const path = `feed_posts/${expandedPostComments}/comments`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() });
      });
      setCommentsList(list);
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, path);
    });
    return () => unsubscribe();
  }, [expandedPostComments]);

  const handleAddPostComment = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newCommentText.trim()) return;

    const path = `feed_posts/${postId}/comments`;
    try {
      await addDoc(collection(db, path), {
        userId: user.uid,
        userName: user.displayName || 'Citizen Hero',
        userAvatar: user.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`,
        text: newCommentText.trim(),
        createdAt: new Date().toISOString()
      });

      const postRef = doc(db, 'feed_posts', postId);
      const currentPost = posts.find(p => p.id === postId);
      const currentCount = currentPost?.commentsCount || 0;
      await updateDoc(postRef, { commentsCount: currentCount + 1 });

      setNewCommentText('');
    } catch (err) {
      console.error('Error writing comment:', err);
    }
  };

  const handleSharePost = async (post: FeedPost) => {
    const shareUrl = `${window.location.origin}/post/${post.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch (e) {
      // fallback
    }
    setSharedPostId(post.id);
    setTimeout(() => setSharedPostId(null), 3000);
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'feed_posts', postId));
      setActiveMenuPostId(null);
    } catch (err) {
      console.error('Error deleting post:', err);
    }
  };

  const handleFlagPost = async (postId: string) => {
    try {
      await updateDoc(doc(db, 'feed_posts', postId), { flagged: true });
      setActiveMenuPostId(null);
      alert('This post has been reported for verification.');
    } catch (err) {
      console.error('Error flagging post:', err);
    }
  };

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'feed_posts'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const postsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FeedPost));
      setPosts(postsList);
      setLoading(false);
    }, (error) => {
      setLoading(false);
      handleFirestoreError(error, OperationType.LIST, 'feed_posts');
    });

    return () => unsubscribe();
  }, [user]);

  const handleLike = async (post: FeedPost) => {
    if (!user) return;
    const isLiked = post.likedBy?.includes(user.uid) || false;
    const postRef = doc(db, 'feed_posts', post.id);

    try {
      if (isLiked) {
        await updateDoc(postRef, {
          likedBy: arrayRemove(user.uid),
          likesCount: Math.max(0, post.likesCount - 1)
        });
      } else {
        await updateDoc(postRef, {
          likedBy: arrayUnion(user.uid),
          likesCount: post.likesCount + 1
        });
      }
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newTitle || !newBody) return;

    setSubmitting(true);
    try {
      const finalImage = customImageUrl.trim() || selectedImage;
      const newPostRef = await addDoc(collection(db, 'feed_posts'), {
        authorId: user.uid,
        authorName: user.displayName || 'Citizen Hero',
        authorType: user.points > 1000 ? 'verified' : 'citizen',
        authorAvatar: user.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&q=80',
        timeText: 'Just now',
        title: newTitle,
        bodyText: newBody,
        imageBefore: finalImage,
        imageAfter: imageAfter.trim() || null,
        likesCount: 0,
        commentsCount: 0,
        likedBy: [],
        createdAt: new Date().toISOString()
      });

      await updateDoc(doc(db, 'feed_posts', newPostRef.id), {
        id: newPostRef.id
      });

      // Reset fields
      setNewTitle('');
      setNewBody('');
      setCustomImageUrl('');
      setImageAfter('');
      setShowCreateModal(false);
    } catch (error) {
      console.error('Error creating feed post:', error);
      alert('Failed to publish update.');
    } finally {
      setSubmitting(false);
    }
  };

  const getRelativeTime = (createdAt: string) => {
    if (!createdAt) return 'Just now';
    const createdDate = new Date(createdAt);
    const now = new Date();
    const diffMs = now.getTime() - createdDate.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  const getAuthorBadge = (type: string) => {
    switch (type) {
      case 'official':
        return (
          <span className="text-[10px] font-bold text-blue-600 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-md border border-blue-100 dark:border-blue-900/25 flex items-center gap-1">
            <ShieldAlert className="h-3 w-3" /> Official Agency
          </span>
        );
      case 'verified':
        return (
          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-100 dark:border-emerald-900/25 flex items-center gap-1">
            <UserCheck className="h-3 w-3" /> Verified Reporter
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-bold text-gray-500 bg-gray-100 dark:bg-zinc-800 px-2 py-0.5 rounded-md">
            Citizen
          </span>
        );
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-zinc-950 p-8 space-y-8 font-sans scrollbar-thin">
      
      {/* Header and top selectors */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800 pb-5 shrink-0 gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Community Feed</h1>
          <p className="text-xs text-gray-400 dark:text-zinc-500">Stay updated on resolutions, verifications, and agency repair logs.</p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {user && (
            <button 
              id="feed-add-post-btn"
              onClick={() => setShowCreateModal(true)}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-blue-500/15"
            >
              <Plus className="h-4 w-4" /> Create Update
            </button>
          )}
        </div>
      </div>

      {/* Main filter tabs */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800/80 pb-2.5">
        <div className="flex items-center gap-1.5">
          {['all', 'nearby', 'following'].map((tab) => (
            <button
              id={`feed-tab-${tab}`}
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all ${
                activeTab === tab 
                  ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30' 
                  : 'text-gray-400 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Feed list container */}
      <div className="max-w-2xl mx-auto space-y-6">
        {loading ? (
          <div className="text-center py-12 text-xs font-semibold text-gray-400 dark:text-zinc-500">
            Syncing live community feed...
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12 text-xs font-semibold text-gray-400 dark:text-zinc-500">
            No updates posted yet.
          </div>
        ) : (
          posts.map((post) => {
            const isLiked = user ? post.likedBy?.includes(user.uid) : false;
            return (
              <div 
                key={post.id} 
                className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl shadow-sm relative overflow-visible"
              >
                {/* Header profile block */}
                <div className="p-5 flex items-start gap-3 justify-between">
                  <div className="flex items-center gap-3">
                    <img 
                      src={post.authorAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&q=80'} 
                      alt={post.authorName} 
                      className="h-10 w-10 rounded-full object-cover bg-gray-50 border border-gray-100 dark:border-zinc-800"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-gray-800 dark:text-zinc-200">{post.authorName}</span>
                        {getAuthorBadge(post.authorType)}
                      </div>
                      <span className="text-[10px] text-gray-400 dark:text-zinc-500 block mt-0.5">
                        {post.createdAt ? getRelativeTime(post.createdAt) : post.timeText}
                      </span>
                    </div>
                  </div>
                  
                  <div className="relative">
                    <button 
                      onClick={() => setActiveMenuPostId(activeMenuPostId === post.id ? null : post.id)}
                      className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 text-lg font-bold p-1 focus:outline-none"
                    >
                      <MoreHorizontal className="h-4.5 w-4.5" />
                    </button>
                    {activeMenuPostId === post.id && (
                      <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-zinc-800 border border-gray-150 dark:border-zinc-700/80 rounded-xl shadow-lg py-1.5 z-20">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(post.id);
                            alert(`Copied post ID to clipboard: ${post.id}`);
                            setActiveMenuPostId(null);
                          }}
                          className="w-full px-3 py-1.5 text-left text-[11px] font-semibold text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-750 flex items-center gap-1.5"
                        >
                          <Copy className="h-3 w-3" />
                          <span>Copy ID</span>
                        </button>
                        
                        {(post.authorId === user?.uid || post.authorName === user?.displayName) ? (
                          <button
                            onClick={() => handleDeletePost(post.id)}
                            className="w-full px-3 py-1.5 text-left text-[11px] font-bold text-red-600 dark:text-red-400 hover:bg-red-50/50 dark:hover:bg-red-950/20 flex items-center gap-1.5"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => handleFlagPost(post.id)}
                            className="w-full px-3 py-1.5 text-left text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 flex items-center gap-1.5"
                          >
                            <Flag className="h-3 w-3 text-amber-500" />
                            <span>Report</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Body Text */}
                <div className="px-5 pb-3.5 space-y-2">
                  <h3 className="text-sm font-extrabold text-gray-900 dark:text-white leading-tight">{post.title}</h3>
                  <p className="text-xs text-gray-600 dark:text-zinc-300 leading-relaxed font-semibold">{post.bodyText}</p>
                </div>

                {/* Media layout - side by side comparisons if present, otherwise single block */}
                {post.imageAfter ? (
                  <div className="grid grid-cols-2 gap-1 border-y border-gray-100 dark:border-zinc-800/80 bg-gray-50 dark:bg-zinc-950 p-2">
                    <div className="relative">
                      <img 
                        src={post.imageBefore} 
                        alt="Before state" 
                        className="h-44 w-full object-cover rounded-lg"
                        referrerPolicy="no-referrer"
                      />
                      <span className="absolute bottom-2 left-2 px-1.5 py-0.5 bg-red-600/85 text-[9px] font-black text-white rounded uppercase tracking-wider">Before</span>
                    </div>
                    <div className="relative">
                      <img 
                        src={post.imageAfter} 
                        alt="After state" 
                        className="h-44 w-full object-cover rounded-lg"
                        referrerPolicy="no-referrer"
                      />
                      <span className="absolute bottom-2 left-2 px-1.5 py-0.5 bg-emerald-600/85 text-[9px] font-black text-white rounded uppercase tracking-wider">After / Repaired</span>
                    </div>
                  </div>
                ) : post.imageBefore ? (
                  <div className="border-y border-gray-100 dark:border-zinc-800/80">
                    <img 
                      src={post.imageBefore} 
                      alt="Post attachments" 
                      className="w-full h-64 object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ) : null}

                {/* Interactions bottom block */}
                <div className="px-5 py-3.5 bg-gray-50/40 dark:bg-zinc-900/40 flex items-center justify-between text-xs font-bold text-gray-500 dark:text-zinc-400 border-t border-gray-100 dark:border-zinc-800/30">
                  <div className="flex items-center gap-4">
                    <button 
                      id={`feed-post-like-btn-${post.id}`}
                      onClick={() => handleLike(post)}
                      className={`flex items-center gap-1.5 hover:text-red-500 transition-colors ${isLiked ? 'text-red-500' : ''}`}
                    >
                      <Heart className={`h-4.5 w-4.5 ${isLiked ? 'fill-red-500 text-red-500' : ''}`} />
                      <span>{post.likesCount || 0}</span>
                    </button>

                    <button 
                      onClick={() => setExpandedPostComments(expandedPostComments === post.id ? null : post.id)}
                      className={`flex items-center gap-1.5 hover:text-blue-500 transition-colors ${expandedPostComments === post.id ? 'text-blue-600 dark:text-blue-400' : ''}`}
                    >
                      <MessageSquare className="h-4.5 w-4.5" />
                      <span>{post.commentsCount || 0}</span>
                    </button>
                  </div>

                  <button 
                    onClick={() => handleSharePost(post)}
                    className="flex items-center gap-1.5 hover:text-emerald-500 transition-colors"
                  >
                    <Share2 className="h-4.5 w-4.5" />
                    <span>{sharedPostId === post.id ? 'Copied link!' : 'Share'}</span>
                  </button>
                </div>

                {/* Expanded post comments list and submission form */}
                {expandedPostComments === post.id && (
                  <div className="border-t border-gray-100 dark:border-zinc-800 p-5 bg-gray-50/10 dark:bg-zinc-900/10 space-y-4">
                    <div className="space-y-3.5 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
                      {commentsList.length > 0 ? (
                        commentsList.map((comment) => (
                          <div key={comment.id} className="flex gap-2.5 items-start">
                            <img 
                              src={comment.userAvatar || `https://api.dicebear.com/7.x/adventurer/svg?seed=${comment.userId}`} 
                              alt={comment.userName} 
                              className="h-7 w-7 rounded-full bg-white dark:bg-zinc-800 border border-gray-150 dark:border-zinc-800 shrink-0"
                            />
                            <div className="bg-gray-50 dark:bg-zinc-950/40 p-2.5 rounded-xl border border-gray-100 dark:border-zinc-800/60 max-w-[85%]">
                              <div className="flex items-center gap-1.5 mb-1">
                                <span className="text-[10px] font-extrabold text-gray-800 dark:text-zinc-200">{comment.userName}</span>
                                <span className="text-[8px] text-gray-400">
                                  {comment.createdAt ? getRelativeTime(comment.createdAt) : 'Just now'}
                                </span>
                              </div>
                              <p className="text-[11px] font-semibold text-gray-600 dark:text-zinc-300 leading-normal">{comment.text}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-center py-4 text-[10px] text-gray-400 font-semibold">
                          No comments yet. Start the conversation!
                        </p>
                      )}
                    </div>

                    <form 
                      onSubmit={(e) => handleAddPostComment(post.id, e)} 
                      className="flex items-center gap-2 border-t border-gray-100 dark:border-zinc-800/80 pt-3"
                    >
                      <input
                        id={`feed-comment-input-${post.id}`}
                        type="text"
                        placeholder="Add a comment..."
                        className="flex-1 px-3 py-1.5 border border-gray-250 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-950 rounded-xl text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                      />
                      <button 
                        type="submit"
                        className="h-7 w-7 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-all shadow focus:outline-none shrink-0"
                      >
                        <Send className="h-3 w-3" />
                      </button>
                    </form>
                  </div>
                )}

              </div>
            );
          })
        )}
      </div>

      {/* CREATE UPDATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button 
              id="close-create-post-modal"
              onClick={() => setShowCreateModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <h2 className="text-base font-black text-gray-900 dark:text-white">Post Community Update</h2>
              <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">Share progress, events, or street improvements with your neighbors.</p>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Update Title</label>
                <input 
                  id="post-title-input"
                  type="text" 
                  required
                  placeholder="E.g., Cleared garbage on 2nd cross road!"
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Content / Description</label>
                <textarea 
                  id="post-body-input"
                  rows={3}
                  required
                  placeholder="Explain what has been achieved or share details about this event..."
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none resize-none focus:ring-1 focus:ring-blue-500"
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                />
              </div>

              {/* Image presets */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Select Preset Image</label>
                <div className="grid grid-cols-4 gap-2">
                  {PRESET_FEED_IMAGES.map((img) => (
                    <button
                      type="button"
                      key={img.label}
                      onClick={() => {
                        setSelectedImage(img.url);
                        setCustomImageUrl('');
                      }}
                      className={`relative rounded-lg overflow-hidden h-12 border-2 transition-all ${
                        selectedImage === img.url && !customImageUrl
                          ? 'border-blue-500 scale-95 shadow'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Or Custom Image URL</label>
                <input 
                  id="post-image-input"
                  type="url" 
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={customImageUrl}
                  onChange={(e) => setCustomImageUrl(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Optional "After / Repaired" Image URL (For comparison)</label>
                <input 
                  id="post-image-after-input"
                  type="url" 
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={imageAfter}
                  onChange={(e) => setImageAfter(e.target.value)}
                />
              </div>

              <button
                id="submit-feed-post-btn"
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold rounded-xl text-sm shadow transition-all flex items-center justify-center gap-1.5"
              >
                {submitting ? 'Publishing...' : 'Publish Community Update'}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
