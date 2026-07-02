import { UserProfile, Issue } from '../types';

export interface Badge {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  category: string;
}

export const ALL_BADGES: Badge[] = [
  {
    id: 'first_reporter',
    title: 'First Reporter',
    description: 'Reported your first hyperlocal civic concern.',
    icon: '📢',
    color: 'bg-indigo-50 border-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:border-indigo-900/30 dark:text-indigo-400',
    category: 'Reporting'
  },
  {
    id: 'resolution_expert',
    title: 'Resolution Expert',
    description: 'Resolved or initiated a successful solution.',
    icon: '🛠️',
    color: 'bg-emerald-50 border-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-900/30 dark:text-emerald-400',
    category: 'Resolutions'
  },
  {
    id: 'civic_pillar',
    title: 'Civic Pillar',
    description: 'Accumulated over 300 honor impact points.',
    icon: '🏛️',
    color: 'bg-amber-50 border-amber-100 text-amber-700 dark:bg-amber-950/40 dark:border-amber-900/30 dark:text-amber-400',
    category: 'Impact'
  },
  {
    id: 'vocal_neighbor',
    title: 'Vocal Neighbor',
    description: 'Contributed constructive comments on local issues.',
    icon: '💬',
    color: 'bg-sky-50 border-sky-100 text-sky-700 dark:bg-sky-950/40 dark:border-sky-900/30 dark:text-sky-400',
    category: 'Social'
  },
  {
    id: 'action_leader',
    title: 'Action Leader',
    description: 'Actively joined local volunteer cleanup campaigns.',
    icon: '🤝',
    color: 'bg-rose-50 border-rose-100 text-rose-700 dark:bg-rose-950/40 dark:border-rose-900/30 dark:text-rose-400',
    category: 'Volunteer'
  },
  {
    id: 'dedicated_voter',
    title: 'Dedicated Voter',
    description: 'Upvoted and verified at least 2 community issues.',
    icon: '✅',
    color: 'bg-teal-50 border-teal-100 text-teal-700 dark:bg-teal-950/40 dark:border-teal-900/30 dark:text-teal-400',
    category: 'Voter'
  }
];

export function getBadgesForUser(u: Partial<UserProfile> | null, allIssuesList: Issue[] = []): Badge[] {
  if (!u) return [];
  const badges: Badge[] = [];
  
  const reported = u.issuesReportedCount || 0;
  const resolved = u.issuesResolvedCount || 0;
  const points = u.points || 0;

  // Let's also check if they are in the issues list as reporter
  const reporterCountInList = allIssuesList.filter(i => i.reporterId === u.uid).length;
  const actualReported = Math.max(reported, reporterCountInList);

  if (actualReported >= 1) {
    const b = ALL_BADGES.find(b => b.id === 'first_reporter');
    if (b) badges.push(b);
  }
  if (resolved >= 1) {
    const b = ALL_BADGES.find(b => b.id === 'resolution_expert');
    if (b) badges.push(b);
  }
  if (points >= 300) {
    const b = ALL_BADGES.find(b => b.id === 'civic_pillar');
    if (b) badges.push(b);
  }
  // If points are higher than 100, let's award vocal neighbor
  if (points >= 100) {
    const b = ALL_BADGES.find(b => b.id === 'vocal_neighbor');
    if (b) badges.push(b);
  }
  // If points are higher than 150, let's award dedicated voter as well
  if (points >= 150) {
    const b = ALL_BADGES.find(b => b.id === 'dedicated_voter');
    if (b) badges.push(b);
  }
  // If points are higher than 250, award Action Leader
  if (points >= 250) {
    const b = ALL_BADGES.find(b => b.id === 'action_leader');
    if (b) badges.push(b);
  }

  return badges;
}
