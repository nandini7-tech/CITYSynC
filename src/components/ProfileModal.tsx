import React from 'react';
import { UserProfile, Issue } from '../types';
import { ALL_BADGES, getBadgesForUser } from '../utils/milestones';
import { X, ShieldCheck, Trophy, AlertTriangle, CheckCircle2, Star, Award, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ProfileModalProps {
  userId: string | null;
  currentUser: UserProfile | null;
  usersList: UserProfile[];
  issues: Issue[];
  onClose: () => void;
  onSelectIssue?: (issue: Issue) => void;
}

export default function ProfileModal({ 
  userId, 
  currentUser, 
  usersList, 
  issues, 
  onClose,
  onSelectIssue 
}: ProfileModalProps) {
  
  if (!userId) return null;

  // Find the target profile user
  const isCurrentUser = currentUser?.uid === userId;
  const profileUser = usersList.find(u => u.uid === userId) || (isCurrentUser ? currentUser : null);

  if (!profileUser) return null;

  const points = profileUser.points || 0;
  const level = Math.floor(points / 100) + 1;
  const currentLevelXp = points % 100;
  const xpNeeded = 100;

  // Fetch earned badges for user
  const earnedBadges = getBadgesForUser(profileUser);
  const earnedBadgeIds = new Set(earnedBadges.map(b => b.id));

  // Filter issues reported by this user
  const userIssues = issues.filter(i => i.reporterId === profileUser.uid || i.reporterName === profileUser.displayName);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop overlay */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        />

        {/* Modal Box */}
        <motion.div 
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          className="relative bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl z-10"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-zinc-800 shrink-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <span className="font-extrabold text-xs uppercase tracking-wider text-gray-400 dark:text-zinc-500">Citizen Profile Inspector</span>
            </div>
            <button 
              onClick={onClose}
              className="p-1.5 hover:bg-gray-50 dark:hover:bg-zinc-800 rounded-xl transition-all cursor-pointer text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Modal Body (Scrollable) */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-none">
            
            {/* Top User Intro Bento Piece */}
            <div className="bg-gradient-to-r from-blue-50/50 via-gray-50/30 to-emerald-50/10 dark:from-blue-950/10 dark:via-zinc-900 dark:to-emerald-950/5 p-6 rounded-3xl border border-gray-100/80 dark:border-zinc-800/60 flex flex-col md:flex-row items-center gap-5">
              <img 
                src={profileUser.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${profileUser.uid}`} 
                alt={profileUser.displayName} 
                className="h-20 w-20 rounded-full border-2 border-white dark:border-zinc-800 shadow-md bg-white dark:bg-zinc-950 object-cover shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="flex-1 text-center md:text-left space-y-1.5 min-w-0">
                <div className="flex flex-col md:flex-row md:items-center gap-1.5 md:gap-2">
                  <h3 className="text-xl font-black text-gray-900 dark:text-white truncate">
                    {profileUser.displayName}
                  </h3>
                  {isCurrentUser && (
                    <span className="inline-block mx-auto md:mx-0 px-2 py-0.5 bg-blue-100 dark:bg-blue-950 text-[10px] font-black text-blue-700 dark:text-blue-300 rounded-full border border-blue-200 dark:border-blue-900/40 uppercase tracking-wider shrink-0 w-fit">
                      You
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-center md:justify-start gap-1.5 text-xs text-gray-500 dark:text-zinc-400 font-bold">
                  <MapPin className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">{profileUser.neighborhood || 'Ranchi Cental'}</span>
                </div>

                {/* Level Progress */}
                <div className="space-y-1 mt-3">
                  <div className="flex items-center justify-between text-xs font-extrabold text-gray-700 dark:text-zinc-300">
                    <span className="flex items-center gap-1">
                      <Trophy className="h-3.5 w-3.5 text-amber-500" />
                      Level {level} Citizen
                    </span>
                    <span className="text-gray-400">{currentLevelXp}/{xpNeeded} XP to Next Level</span>
                  </div>
                  <div className="w-full bg-gray-200/60 dark:bg-zinc-800 rounded-full h-2 overflow-hidden shadow-inner">
                    <div 
                      className="bg-blue-600 dark:bg-blue-500 h-full rounded-full transition-all duration-500" 
                      style={{ width: `${(currentLevelXp / xpNeeded) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Stats Bento Grid */}
            <div className="grid grid-cols-3 gap-4">
              
              <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 p-4 rounded-2xl flex flex-col items-center justify-center text-center shadow-sm">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-zinc-500">Impact Score</span>
                <span className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">{points.toLocaleString()}</span>
                <span className="text-[9px] font-bold text-gray-400 mt-0.5">Earned XP</span>
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 p-4 rounded-2xl flex flex-col items-center justify-center text-center shadow-sm">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-zinc-500">Reported</span>
                <span className="text-2xl font-black text-amber-600 dark:text-amber-500 mt-1">{profileUser.issuesReportedCount || 0}</span>
                <span className="text-[9px] font-bold text-gray-400 mt-0.5">Issues Logged</span>
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 p-4 rounded-2xl flex flex-col items-center justify-center text-center shadow-sm">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-zinc-500">Resolved</span>
                <span className="text-2xl font-black text-emerald-600 dark:text-emerald-500 mt-1">{profileUser.issuesResolvedCount || 0}</span>
                <span className="text-[9px] font-bold text-gray-400 mt-0.5">Issues Cleared</span>
              </div>

            </div>

            {/* Citizen Milestones Badge Module */}
            <div className="space-y-3.5">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-amber-500" />
                <h4 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider">Citizen Milestones</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {ALL_BADGES.map((badge) => {
                  const isEarned = earnedBadgeIds.has(badge.id);
                  return (
                    <div 
                      key={badge.id}
                      className={`p-3.5 rounded-2xl border transition-all flex gap-3 items-start ${
                        isEarned 
                          ? 'bg-gradient-to-br from-amber-50/45 via-white to-amber-50/10 dark:from-amber-950/10 dark:to-zinc-900 border-amber-200/50 dark:border-amber-900/30 shadow-sm shadow-amber-500/[0.02]' 
                          : 'bg-gray-50/40 dark:bg-zinc-950/40 border-gray-100 dark:border-zinc-800/80 opacity-55'
                      }`}
                    >
                      <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 border text-xl ${
                        isEarned 
                          ? 'bg-amber-100 border-amber-200 dark:bg-amber-900/30 dark:border-amber-900/50 text-amber-600 dark:text-amber-400' 
                          : 'bg-gray-100 border-gray-200 dark:bg-zinc-800 dark:border-zinc-700 text-gray-400 filter grayscale'
                      }`}>
                        {badge.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-black truncate ${isEarned ? 'text-gray-900 dark:text-white' : 'text-gray-400'}`}>
                            {badge.title}
                          </span>
                          {!isEarned && (
                            <span className="text-[8px] font-black bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 px-1.5 py-0.5 rounded uppercase tracking-wider">
                              Locked
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-gray-400 dark:text-zinc-500 mt-0.5 font-bold leading-snug">
                          {badge.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Reported Issues Feed */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-blue-500" />
                <h4 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider">Reports by this Citizen ({userIssues.length})</h4>
              </div>

              {userIssues.length === 0 ? (
                <div className="text-center py-8 bg-gray-50 dark:bg-zinc-950 rounded-2xl border border-gray-100 dark:border-zinc-800">
                  <p className="text-xs font-bold text-gray-400 dark:text-zinc-500">No reported issues found for this citizen.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {userIssues.map((issue) => (
                    <button
                      key={issue.id}
                      onClick={() => {
                        onSelectIssue?.(issue);
                        onClose();
                      }}
                      className="w-full text-left p-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-gray-100 dark:border-zinc-800 hover:bg-blue-50/30 dark:hover:bg-zinc-850/30 hover:border-blue-200 dark:hover:border-blue-900/30 transition-all cursor-pointer flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-gray-800 dark:text-zinc-200 truncate max-w-[200px]">
                            {issue.title}
                          </span>
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                            issue.status === 'Resolved' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30' :
                            issue.status === 'In Progress' ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30' :
                            'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30'
                          }`}>
                            {issue.status}
                          </span>
                        </div>
                        <div className="text-[10px] text-gray-400 dark:text-zinc-500 font-bold flex items-center gap-1.5">
                          <span>{issue.category}</span>
                          <span>•</span>
                          <span>{new Date(issue.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <ChevronRightIcon className="h-4 w-4 text-gray-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

function ChevronRightIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2.5" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      {...props}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
