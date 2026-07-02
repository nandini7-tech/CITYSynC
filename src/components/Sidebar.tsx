import { 
  Home, 
  Map, 
  AlertTriangle, 
  MessageSquare, 
  Trophy, 
  TrendingUp, 
  Users, 
  Bell, 
  Settings, 
  LogOut, 
  Moon, 
  Sun,
  ChevronRight,
  ShieldAlert,
  BarChart3,
  Volume2,
  Type,
  Languages
} from 'lucide-react';
import { UserProfile, UserLocation } from '../types';
import { INDIAN_LANGUAGES, TRANSLATIONS, LanguageCode } from '../utils/translations';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  user: UserProfile | null;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  largeText: boolean;
  setLargeText: (val: boolean) => void;
  speechEnabled: boolean;
  setSpeechEnabled: (val: boolean) => void;
  userLocation?: UserLocation | null;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
}

export default function Sidebar({ 
  activeTab, 
  setActiveTab, 
  user, 
  onLogout, 
  darkMode, 
  setDarkMode,
  largeText,
  setLargeText,
  speechEnabled,
  setSpeechEnabled,
  userLocation,
  language,
  setLanguage
}: SidebarProps) {
  const menuItems = [
    { id: 'home', label: TRANSLATIONS[language]?.dashboard || 'Home', icon: Home },
    { id: 'map', label: 'Map', icon: Map },
    { id: 'issues', label: TRANSLATIONS[language]?.activeIssues || 'Issues', icon: AlertTriangle },
    { id: 'feed', label: TRANSLATIONS[language]?.communityFeed || 'Community Feed', icon: MessageSquare },
    { id: 'leaderboard', label: TRANSLATIONS[language]?.leaderboard || 'Leaderboard', icon: BarChart3 },
    { id: 'analytics', label: TRANSLATIONS[language]?.analytics || 'Analytics', icon: TrendingUp },
    { id: 'volunteer', label: TRANSLATIONS[language]?.volunteer || 'Volunteer', icon: Users },
    { id: 'alerts', label: TRANSLATIONS[language]?.alerts || 'Alerts', icon: Bell },
    { id: 'settings', label: TRANSLATIONS[language]?.settings || 'Settings', icon: Settings },
  ];

  return (
    <aside 
      id="sidebar-container" 
      className="hidden md:flex w-64 bg-white dark:bg-zinc-900 border-r border-gray-100 dark:border-zinc-800 flex-col h-screen shrink-0 transition-all duration-300"
    >
      {/* Brand logo */}
      <div className="p-6 flex items-center gap-3 border-b border-gray-100/50 dark:border-zinc-800 pb-4">
        <div className="h-9 w-9 bg-blue-600 dark:bg-blue-500 rounded-xl flex items-center justify-center text-white shadow-md shadow-blue-500/15">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-extrabold text-gray-900 dark:text-white tracking-tight leading-none text-lg">CITY<span className="text-blue-600 dark:text-blue-400">SynC</span></h2>
        </div>
      </div>

      {/* Indian Language Selector */}
      <div className="px-5 pt-4 pb-2 border-b border-gray-100/30 dark:border-zinc-800/30">
        <label className="text-[10px] font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest flex items-center gap-1.5 mb-2">
          <Languages className="h-3 w-3 text-blue-500" />
          <span>{TRANSLATIONS[language]?.selectLanguage || 'Choose Language'}</span>
        </label>
        <div className="relative">
          <select
            id="sidebar-language-dropdown"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
            className="w-full pl-3 pr-8 py-2 bg-gray-50 dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 rounded-xl text-xs font-bold text-gray-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all cursor-pointer appearance-none"
          >
            {INDIAN_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.flag} {lang.nativeName} ({lang.name})
              </option>
            ))}
          </select>
          <div className="absolute right-3 top-2.5 pointer-events-none text-gray-400">
            <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 20 20">
              <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Main Navigation links */}
      <nav className="flex-1 px-4 py-2 space-y-1 overflow-y-auto scrollbar-none">
        {menuItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              id={`nav-link-${item.id}`}
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm transition-all duration-300 transform active:scale-95 cursor-pointer ${
                isActive 
                  ? 'bg-gradient-to-r from-blue-500/10 to-indigo-500/5 dark:from-blue-500/15 dark:to-indigo-500/10 border-l-4 border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 font-extrabold shadow-[inset_0_1.5px_3px_rgba(255,255,255,0.45),0_4px_12px_rgba(59,130,246,0.06)]' 
                  : 'text-gray-500 dark:text-zinc-400 hover:bg-gray-50/80 dark:hover:bg-zinc-800/40 hover:text-gray-900 dark:hover:text-zinc-100 font-semibold'
              }`}
            >
              <IconComponent className={`h-4.5 w-4.5 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-zinc-500'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* User profile card & details */}
      <div className="p-4 border-t border-gray-100 dark:border-zinc-800 space-y-3 bg-gray-50/50 dark:bg-zinc-900/50">
        {user && (
          <div className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-zinc-800/40 transition-all cursor-pointer">
            <img 
              src={user.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`} 
              alt={user.displayName} 
              className="h-9 w-9 rounded-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
            />
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-semibold text-gray-800 dark:text-zinc-200 truncate leading-tight">
                {user.displayName}
              </h4>
              <button 
                id="view-profile-btn"
                onClick={() => setActiveTab('settings')}
                className="text-[11px] font-medium text-gray-400 dark:text-zinc-500 hover:text-blue-600 hover:underline flex items-center"
              >
                View Profile
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
            <button 
              id="logout-btn"
              onClick={onLogout}
              title="Sign Out"
              className="text-gray-400 dark:text-zinc-500 hover:text-red-500 dark:hover:text-red-400 transition-colors p-1"
            >
              <LogOut className="h-4.5 w-4.5" />
            </button>
          </div>
        )}

        {/* Neighborhood display */}
        <div className="bg-white dark:bg-zinc-950 p-3 rounded-xl border border-gray-100 dark:border-zinc-800 flex flex-col gap-0.5 shadow-sm">
          <span className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Neighborhood</span>
          <div className="flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-zinc-300 gap-2">
            <span className="truncate" title={userLocation?.city || user?.neighborhood || 'Green Heights'}>
              {userLocation?.city || user?.neighborhood || 'Green Heights'}
            </span>
            <span className="text-[10px] text-gray-400 shrink-0">
              {userLocation?.region || 'Bengaluru'}
            </span>
          </div>
        </div>

        {/* Accessibility & Theme Panel */}
        <div className="bg-white dark:bg-zinc-950 p-3 rounded-xl border border-gray-100 dark:border-zinc-800 shadow-sm space-y-3">
          <span className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Accessibility options</span>
          
          {/* Dark Mode */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-gray-600 dark:text-zinc-300">
              <Moon className="h-4 w-4" />
              <span className="text-[11px] font-semibold">Dark / High Contrast</span>
            </div>
            <button
              id="accessibility-darkmode-toggle"
              onClick={() => setDarkMode(!darkMode)}
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors duration-300 focus:outline-none ${
                darkMode ? 'bg-blue-600' : 'bg-gray-200 dark:bg-zinc-800'
              }`}
            >
              <div 
                className={`w-3.5 h-3.5 bg-white rounded-full shadow transform transition-transform duration-300 ${
                  darkMode ? 'translate-x-3.5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Large Text */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-gray-600 dark:text-zinc-300">
              <Type className="h-4 w-4" />
              <span className="text-[11px] font-semibold">Large Readable Text</span>
            </div>
            <button
              id="accessibility-largetext-toggle"
              onClick={() => setLargeText(!largeText)}
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors duration-300 focus:outline-none ${
                largeText ? 'bg-blue-600' : 'bg-gray-200 dark:bg-zinc-800'
              }`}
            >
              <div 
                className={`w-3.5 h-3.5 bg-white rounded-full shadow transform transition-transform duration-300 ${
                  largeText ? 'translate-x-3.5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Screen Reader (TTS) */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-gray-600 dark:text-zinc-300">
              <Volume2 className="h-4 w-4" />
              <span className="text-[11px] font-semibold">Voice Reader (TTS)</span>
            </div>
            <button
              id="accessibility-speech-toggle"
              onClick={() => setSpeechEnabled(!speechEnabled)}
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors duration-300 focus:outline-none ${
                speechEnabled ? 'bg-blue-600' : 'bg-gray-200 dark:bg-zinc-800'
              }`}
            >
              <div 
                className={`w-3.5 h-3.5 bg-white rounded-full shadow transform transition-transform duration-300 ${
                  speechEnabled ? 'translate-x-3.5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
