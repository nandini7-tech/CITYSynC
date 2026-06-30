export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  points: number;
  impactScore?: number;
  issuesReportedCount: number;
  issuesResolvedCount: number;
  neighborhood: string;
  badges?: string[];
  phone?: string;
  emergencyContact?: string;
  smsSubscribed?: boolean;
  whatsappSubscribed?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type IssueCategory = 'Pothole' | 'Streetlight' | 'Water Leakage' | 'Garbage' | 'Others';
export type IssueSeverity = 'Low' | 'Medium' | 'High';
export type IssueStatus = 'Reported' | 'AI Classified' | 'Verified' | 'In Progress' | 'Resolved';

export interface Issue {
  id: string;
  title: string;
  category: IssueCategory;
  description: string;
  locationName: string;
  lat: number;
  lng: number;
  severity: IssueSeverity;
  status: IssueStatus;
  reporterId: string;
  reporterName: string;
  reporterAvatar?: string;
  imageBefore: string;
  imageAfter?: string;
  likesCount: number;
  verificationsCount: number;
  assignedTo?: string;
  eta?: string;
  createdAt: string;
  updatedAt: string;
  likedBy?: string[]; // track user IDs who liked
  verifiedBy?: string[]; // track user IDs who verified
}

export interface Comment {
  id: string;
  issueId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  text: string;
  createdAt: string;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  pointsReward: number;
  expiryDays: number;
}

export interface Alert {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  category: string;
  read: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'copilot';
  text: string;
  createdAt: string;
}

export interface FeedPost {
  id: string;
  authorName: string;
  authorType: 'official' | 'citizen' | 'verified';
  authorAvatar: string;
  timeText: string;
  title: string;
  bodyText: string;
  imageBefore: string;
  imageAfter?: string;
  likesCount: number;
  commentsCount: number;
  likedBy?: string[];
  createdAt: string;
  authorId?: string;
}

export interface VolunteerEvent {
  id: string;
  title: string;
  organizer: string;
  date: string;
  time: string;
  location: string;
  description: string;
  rewardPoints: number;
  joinedCount: number;
  maxAttendees: number;
  joinedUsers: string[];
  createdAt: string;
}

export interface EmergencyAlert {
  id: string;
  title: string;
  type: 'urgent' | 'warning' | 'info';
  publisher: string;
  timeText: string;
  bodyText: string;
  locationName: string;
  createdAt: string;
}

export interface UserLocation {
  lat: number;
  lng: number;
  city: string;
  region: string;
  neighborhood: string;
}

