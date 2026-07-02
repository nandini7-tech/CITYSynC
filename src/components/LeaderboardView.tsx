import React, { useState } from 'react';
import { Trophy, Calendar, Sparkles, Medal, Award, Flame, Zap, ArrowRight, UserCheck } from 'lucide-react';
import { UserProfile } from '../types';

interface LeaderboardViewProps {
  user: UserProfile | null;
  usersList?: UserProfile[];
  onUserClick?: (userId: string) => void;
}

export default function LeaderboardView({ user, usersList = [], onUserClick }: LeaderboardViewProps) {
  const [timeframe, setTimeframe] = useState<'week' | 'month' | 'all'>('week');

  const reportedCount = user?.issuesReportedCount || 0;
  const resolvedCount = user?.issuesResolvedCount || 0;
  const userPoints = user?.points || 0;

  const challenges = [
    { id: 'c1', title: 'Civic Contributor Challenge', progress: Math.min(100, Math.round((userPoints / 500) * 100)), target: 500, pointsReward: 300, expiryDays: 3, icon: '🧹' },
    { id: 'c2', title: 'Report 10 Issues', progress: Math.min(100, Math.round((reportedCount / 10) * 100)), target: 10, pointsReward: 500, expiryDays: 5, icon: '📝' },
    { id: 'c3', title: 'Resolve 5 Local Problems', progress: Math.min(100, Math.round((resolvedCount / 5) * 100)), target: 5, pointsReward: 400, expiryDays: 12, icon: '🌳' },
  ];

  // Map real Firestore users into leaderboard cards
  const realLeaderboardItems = usersList.map(u => ({
    uid: u.uid,
    name: u.displayName || 'Citizen Hero',
    score: u.points || 0,
    reported: u.issuesReportedCount || 0,
    resolved: u.issuesResolvedCount || 0,
    avatar: u.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${u.uid}`,
    isSelf: u.uid === user?.uid
  }));

  const combined = [...realLeaderboardItems];

  // Sort them descending by points score
  combined.sort((a, b) => b.score - a.score);

  // Assign Rank numbering
  const leaderboardUsers = combined.map((item, idx) => ({
    rank: idx + 1,
    ...item
  }));

  // Discover user's current rank positions
  const myRankIndex = leaderboardUsers.findIndex(u => u.isSelf);
  const myRank = myRankIndex !== -1 ? myRankIndex + 1 : 1;

  return (
    <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-zinc-950 p-8 space-y-8 font-sans scrollbar-thin">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800 pb-5 shrink-0 gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            Citizen Leaderboard
            <Trophy className="h-5 w-5 text-amber-500" />
          </h1>
          <p className="text-xs text-gray-400 dark:text-zinc-500">Compete with neighbors, solve civic quests, and earn community honor points.</p>
        </div>

        {/* Filters */}
        <div className="flex bg-gray-100 dark:bg-zinc-900 rounded-xl p-1 border border-gray-200 dark:border-zinc-800">
          {(['week', 'month', 'all'] as const).map((t) => (
            <button
              id={`timeframe-tab-${t}`}
              key={t}
              onClick={() => setTimeframe(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                timeframe === t 
                  ? 'bg-white dark:bg-zinc-800 text-gray-900 dark:text-white shadow' 
                  : 'text-gray-400 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300'
              }`}
            >
              This {t === 'all' ? 'Time' : t}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        
        {/* LEADERBOARD TABLE - NOW FULL WIDTH */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm overflow-hidden">
            
            {/* Table headers */}
            <div className="p-5 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between bg-gray-50/50 dark:bg-zinc-900/50">
              <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Top Neighborhood Contributors</span>
              <span className="text-[10px] font-bold text-gray-400 dark:text-zinc-500">CITYSynC League</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-zinc-800/50 text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider bg-gray-50/30 dark:bg-zinc-900/20">
                    <th className="py-3 px-5 text-center">Rank</th>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4 text-center">Impact Score</th>
                    <th className="py-3 px-4 text-center">Reported</th>
                    <th className="py-3 px-5 text-center">Resolved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-zinc-800/50">
                  {leaderboardUsers.map((lbUser) => (
                    <tr 
                      key={lbUser.rank}
                      onClick={() => onUserClick?.(lbUser.uid)}
                      className={`text-xs font-semibold cursor-pointer transition-all hover:bg-gray-50 dark:hover:bg-zinc-800/40 ${
                        lbUser.isSelf 
                          ? 'bg-blue-50/40 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 font-bold' 
                          : 'text-gray-600 dark:text-zinc-300'
                      }`}
                    >
                      {/* Rank Column */}
                      <td className="py-3.5 px-5 text-center font-extrabold text-sm">
                        {lbUser.rank === 1 ? (
                          <span className="text-lg">🥇</span>
                        ) : lbUser.rank === 2 ? (
                          <span className="text-lg">🥈</span>
                        ) : lbUser.rank === 3 ? (
                          <span className="text-lg">🥉</span>
                        ) : (
                          lbUser.rank
                        )}
                      </td>

                      {/* User Column */}
                      <td className="py-3.5 px-4 flex items-center gap-2.5">
                        <img 
                          src={lbUser.avatar} 
                          alt={lbUser.name} 
                          className="h-8 w-8 rounded-full border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-950 object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <span className="font-extrabold hover:text-blue-600 dark:hover:text-blue-400 transition-colors">{lbUser.name}</span>
                      </td>

                      {/* Score */}
                      <td className="py-3.5 px-4 text-center text-sm font-black text-gray-800 dark:text-zinc-200">
                        {lbUser.score.toLocaleString()} pts
                      </td>

                      {/* Reported */}
                      <td className="py-3.5 px-4 text-center text-gray-500 dark:text-zinc-400 font-bold">
                        {lbUser.reported}
                      </td>

                      {/* Resolved */}
                      <td className="py-3.5 px-5 text-center text-gray-500 dark:text-zinc-400 font-bold">
                        {lbUser.resolved}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom personal card indicator */}
            <div className="p-4 bg-blue-50/20 dark:bg-zinc-950/40 border-t border-gray-100 dark:border-zinc-800/80 flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400">
              <div className="flex items-center gap-2">
                <Medal className="h-4.5 w-4.5" />
                <span>Your Rank: <strong>Rank #{myRank}</strong></span>
              </div>
              <span>Great job! You are in the top contributor tiers of Green Heights.</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
