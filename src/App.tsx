import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, onSnapshot, query, doc, getDoc, setDoc, addDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { Issue, UserProfile, IssueStatus, IssueCategory, IssueSeverity, UserLocation } from './types';
import { LanguageCode, INDIAN_LANGUAGES, TRANSLATIONS } from './utils/translations';
import { 
  Home, 
  Map, 
  Plus, 
  MessageSquare, 
  BarChart3, 
  ShieldAlert, 
  Moon, 
  Sun,
  TrendingUp,
  Users,
  Bell,
  AlertTriangle
} from 'lucide-react';

// Components
import Sidebar from './components/Sidebar';
import LoginView from './components/LoginView';
import HomeView from './components/HomeView';
import IssuesView from './components/IssuesView';
import MapView from './components/MapView';
import FeedView from './components/FeedView';
import LeaderboardView from './components/LeaderboardView';
import AnalyticsView from './components/AnalyticsView';
import VolunteerFeedView from './components/VolunteerFeedView';
import AlertsView from './components/AlertsView';
import SettingsView from './components/SettingsView';
import ReportIssueView from './components/ReportIssueView';
import ProfileModal from './components/ProfileModal';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('home');
  const [issues, setIssues] = useState<Issue[]>([]);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [largeText, setLargeText] = useState<boolean>(() => {
    return localStorage.getItem('accessibility_large_text') === 'true';
  });
  const [speechEnabled, setSpeechEnabled] = useState<boolean>(() => {
    return localStorage.getItem('accessibility_speech') === 'true';
  });
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(null);
  const [language, setLanguage] = useState<LanguageCode>(() => {
    return (localStorage.getItem('citysync_language') as LanguageCode) || 'en';
  });

  useEffect(() => {
    localStorage.setItem('citysync_language', language);
  }, [language]);

  // Fetch robust IP-based location and GPS fallback at start
  useEffect(() => {
    const fetchLocation = async () => {
      let lat = 12.9715987;
      let lng = 77.5945627;
      let city = 'Bengaluru';
      let region = 'Karnataka';
      let neighborhood = 'Green Heights Area';

      const getReverseGeocoding = async (latitude: number, longitude: number) => {
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          if (res.ok) {
            const geodata = await res.json();
            const address = geodata.address || {};
            const resolvedCity = address.city || address.town || address.village || address.state_district || city;
            const resolvedRegion = address.state || region;
            const resolvedNeighbourhood = address.suburb || address.neighbourhood || address.residential || address.road || resolvedCity;
            return {
              city: resolvedCity,
              region: resolvedRegion,
              neighborhood: resolvedNeighbourhood
            };
          }
        } catch (e) {
          console.warn("Reverse geocoding fetch failed, falling back to IP:", e);
        }
        return null;
      };

      try {
        const response = await fetch('https://ipapi.co/json/');
        if (response.ok) {
          const data = await response.json();
          if (data.latitude && data.longitude) {
            lat = data.latitude;
            lng = data.longitude;
            city = data.city || 'Ranchi';
            region = data.region || 'Jharkhand';
            neighborhood = data.org || 'Ranchi';
            
            const geoInfo = await getReverseGeocoding(lat, lng);
            if (geoInfo) {
              city = geoInfo.city;
              region = geoInfo.region;
              neighborhood = geoInfo.neighborhood;
            }
          }
        } else {
          const response2 = await fetch('https://ip-api.com/json');
          if (response2.ok) {
            const data2 = await response2.json();
            if (data2.lat && data2.lon) {
              lat = data2.lat;
              lng = data2.lon;
              city = data2.city || 'Ranchi';
              region = data2.regionName || 'Jharkhand';
              neighborhood = data2.isp || 'Ranchi';

              const geoInfo = await getReverseGeocoding(lat, lng);
              if (geoInfo) {
                city = geoInfo.city;
                region = geoInfo.region;
                neighborhood = geoInfo.neighborhood;
              }
            }
          }
        }
      } catch (err) {
        console.warn('IP location fetch failed, using defaults:', err);
      }

      // Check browser Geolocation
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const gpsLat = position.coords.latitude;
            const gpsLng = position.coords.longitude;
            
            const geoInfo = await getReverseGeocoding(gpsLat, gpsLng);
            setUserLocation({
              lat: gpsLat,
              lng: gpsLng,
              city: geoInfo?.city || city,
              region: geoInfo?.region || region,
              neighborhood: geoInfo?.neighborhood || neighborhood
            });
          },
          async (error) => {
            console.warn('GPS geolocation failed or blocked. Using IP-based location:', error);
            setUserLocation({
              lat,
              lng,
              city,
              region,
              neighborhood
            });
          },
          { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
        );
      } else {
        setUserLocation({
          lat,
          lng,
          city,
          region,
          neighborhood
        });
      }
    };

    fetchLocation();
  }, []);

  const recalibrateLocation = (onSuccess?: (loc: UserLocation) => void) => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const gpsLat = position.coords.latitude;
          const gpsLng = position.coords.longitude;
          
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${gpsLat}&lon=${gpsLng}`);
            if (res.ok) {
              const geodata = await res.json();
              const address = geodata.address || {};
              const resolvedCity = address.city || address.town || address.village || address.state_district || 'New Delhi';
              const resolvedRegion = address.state || 'Delhi';
              const resolvedNeighbourhood = address.suburb || address.neighbourhood || address.residential || address.road || resolvedCity;
              
              const newLoc: UserLocation = {
                lat: gpsLat,
                lng: gpsLng,
                city: resolvedCity,
                region: resolvedRegion,
                neighborhood: resolvedNeighbourhood
              };
              setUserLocation(newLoc);
              onSuccess?.(newLoc);
              return;
            }
          } catch (e) {
            console.warn("Recalibrate reverse geocoding failed, using coordinates:", e);
          }
          
          const basicLoc: UserLocation = {
            lat: gpsLat,
            lng: gpsLng,
            city: 'Your Location',
            region: 'India',
            neighborhood: 'High Accuracy GPS'
          };
          setUserLocation(basicLoc);
          onSuccess?.(basicLoc);
        },
        (error) => {
          console.error("Satellite GPS failed:", error);
          alert("Could not retrieve precise satellite GPS data. Please verify your device's location services and browser permissions.");
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    } else {
      alert("High-accuracy satellite GPS tracking is not supported by your browser.");
    }
  };

  // Apply dark mode styling to root HTML document element
  useEffect(() => {
    const root = window.document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  // Apply large text mode styling to root HTML document element
  useEffect(() => {
    const root = window.document.documentElement;
    if (largeText) {
      root.classList.add('accessibility-large-text');
    } else {
      root.classList.remove('accessibility-large-text');
    }
    localStorage.setItem('accessibility_large_text', String(largeText));
  }, [largeText]);

  // Persist speech state
  useEffect(() => {
    localStorage.setItem('accessibility_speech', String(speechEnabled));
  }, [speechEnabled]);

  // Standard Screen Reader simulation using HTML hover-to-speech API
  useEffect(() => {
    if (!speechEnabled) return;
    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target) return;
      const textToSpeak = target.getAttribute('aria-label') || target.title || target.innerText || target.getAttribute('placeholder');
      if (textToSpeak && textToSpeak.length < 150) {
        window.speechSynthesis?.cancel();
        const utterance = new SpeechSynthesisUtterance(textToSpeak.trim());
        utterance.rate = 1.1;
        window.speechSynthesis?.speak(utterance);
      }
    };
    window.addEventListener('mouseover', handleMouseOver);
    return () => {
      window.removeEventListener('mouseover', handleMouseOver);
      window.speechSynthesis?.cancel();
    };
  }, [speechEnabled]);

  // Listen to Firebase auth changes and sync user profile in real-time
  useEffect(() => {
    let unsubscribeUser: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthLoading(true);
      if (firebaseUser) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        try {
          const userDoc = await getDoc(userRef);
          if (!userDoc.exists()) {
            // Seed a clean profile on first login with 0 starting stats
            const initialProfile: UserProfile = {
              uid: firebaseUser.uid,
              displayName: firebaseUser.displayName || 'Citizen Hero',
              email: firebaseUser.email || '',
              photoURL: firebaseUser.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${firebaseUser.uid}`,
              points: 0,
              issuesReportedCount: 0,
              issuesResolvedCount: 0,
              neighborhood: 'Green Heights',
              phone: '',
              emergencyContact: '',
              smsSubscribed: false,
              whatsappSubscribed: false,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            await setDoc(userRef, initialProfile);
          }

          // Subscribe to real-time changes of this user document
          unsubscribeUser = onSnapshot(userRef, (docSnap) => {
            if (docSnap.exists()) {
              setUser({ uid: firebaseUser.uid, ...docSnap.data() } as UserProfile);
            }
          }, (error) => {
            handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
          });

        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      } else {
        setUser(null);
        if (unsubscribeUser) {
          unsubscribeUser();
          unsubscribeUser = null;
        }
      }
      setAuthLoading(false);
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUser) {
        unsubscribeUser();
      }
    };
  }, []);

  // Listen and sync all user profiles in real-time for dynamic leaderboard
  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'users'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: UserProfile[] = [];
      snapshot.forEach((doc) => {
        list.push({ uid: doc.id, ...doc.data() } as UserProfile);
      });
      // Sort by points descending
      list.sort((a, b) => (b.points || 0) - (a.points || 0));
      setUsersList(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'users');
    });

    return () => unsubscribe();
  }, [user]);

  // Listen and sync all issue reports in real-time
  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'issues'));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const list: Issue[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as Issue);
      });

      // Sort by newest reported
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      setIssues(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'issues');
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleUpdateProfileState = (updatedFields: Partial<UserProfile>) => {
    if (user) {
      setUser({ ...user, ...updatedFields });
    }
  };

  // Render proper View based on Selected Tab
  const renderContentView = () => {
    switch (activeTab) {
      case 'home':
        return (
          <HomeView 
            user={user} 
            issues={issues} 
            onSelectIssue={(issue) => {
              setSelectedIssue(issue);
              setActiveTab('issues');
            }}
            onNavigateToReport={() => setActiveTab('report-wizard')}
            onNavigateToAlerts={() => setActiveTab('alerts')}
            onNavigateToTab={(tab) => setActiveTab(tab)}
            onUpdateProfile={handleUpdateProfileState}
            userLocation={userLocation}
            language={language}
          />
        );
      case 'issues':
        return (
          <IssuesView 
            user={user} 
            issues={issues} 
            selectedIssue={selectedIssue} 
            onSelectIssue={setSelectedIssue} 
            onUserClick={(userId) => setViewingProfileUserId(userId)}
          />
        );
      case 'map':
        return (
          <MapView 
            issues={issues} 
            onSelectIssue={(issue) => {
              setSelectedIssue(issue);
              setActiveTab('issues');
            }} 
            userLocation={userLocation}
            onRecalibrateLocation={recalibrateLocation}
          />
        );
      case 'feed':
        return <FeedView user={user} />;
      case 'challenges':
      case 'leaderboard':
        return <LeaderboardView user={user} usersList={usersList} onUserClick={(userId) => setViewingProfileUserId(userId)} />;
      case 'analytics':
        return <AnalyticsView issues={issues} />;
      case 'volunteer':
        return <VolunteerFeedView user={user} />;
      case 'alerts':
        return <AlertsView user={user} />;
      case 'settings':
        return (
          <SettingsView 
            user={user} 
            onUpdateProfile={handleUpdateProfileState} 
            onLogout={handleLogout} 
          />
        );
      case 'report-wizard':
        return (
          <ReportIssueView 
            user={user} 
            onSuccess={() => {
              setActiveTab('issues');
              setSelectedIssue(null);
            }} 
            onCancel={() => setActiveTab('home')} 
            userLocation={userLocation}
          />
        );
      default:
        return (
          <HomeView 
            user={user} 
            issues={issues} 
            onSelectIssue={(issue) => {
              setSelectedIssue(issue);
              setActiveTab('issues');
            }} 
            onNavigateToReport={() => setActiveTab('report-wizard')} 
            onNavigateToAlerts={() => setActiveTab('alerts')} 
            onNavigateToTab={(tab) => setActiveTab(tab)}
            userLocation={userLocation}
            language={language}
          />
        );
    }
  };

  if (authLoading) {
    return (
      <div className="h-screen w-screen bg-gray-50 dark:bg-zinc-950 flex flex-col items-center justify-center font-sans">
        <div className="h-10 w-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-bold text-gray-500 dark:text-zinc-400 mt-4 tracking-wider uppercase">
          Loading CITYSynC...
        </p>
      </div>
    );
  }

  // If no user session exists, enforce Login Authentication portal
  if (!user) {
    return <LoginView onLoginSuccess={() => {}} />;
  }

  return (
    <div className="h-screen w-screen bg-white dark:bg-zinc-950 text-gray-800 dark:text-zinc-100 flex flex-col md:flex-row overflow-hidden">
      
      {/* Mobile Top Header */}
      <header className="flex md:hidden items-center justify-between px-4 py-3 bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800/80 shrink-0">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 bg-blue-600 dark:bg-blue-500 rounded-xl flex items-center justify-center text-white shadow-md shadow-blue-500/15">
            <ShieldAlert className="h-4.5 w-4.5" />
          </div>
          <span className="font-extrabold text-base tracking-tight text-gray-900 dark:text-white">CITY<span className="text-blue-600 dark:text-blue-400">SynC</span></span>
        </div>
        <div className="flex items-center gap-2.5">
          {/* Quick Language Picker on mobile */}
          <select
            id="mobile-language-picker"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
            className="bg-gray-50 dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 rounded-lg text-xs font-bold px-1.5 py-1 text-gray-700 dark:text-zinc-200 focus:outline-none cursor-pointer"
          >
            {INDIAN_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.flag} {lang.name.substring(0, 3)}
              </option>
            ))}
          </select>
          {/* Dark Mode toggle */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-1.5 text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-850 rounded-lg transition-all"
            title="Toggle Dark Mode"
          >
            {darkMode ? <Sun className="h-4.5 w-4.5 text-amber-500" /> : <Moon className="h-4.5 w-4.5 text-gray-600" />}
          </button>
          {/* Settings / Profile Trigger */}
          <button
            onClick={() => setActiveTab('settings')}
            className={`h-7.5 w-7.5 rounded-full overflow-hidden border-2 transition-all shrink-0 ${
              activeTab === 'settings' ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-gray-200 dark:border-zinc-700'
            }`}
          >
            <img referrerPolicy="no-referrer" src={user.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80'} alt="Avatar" className="h-full w-full object-cover" />
          </button>
        </div>
      </header>

      {/* Sidebar controls Navigation on left (hidden on mobile, visible on desktop) */}
      <Sidebar 
        activeTab={activeTab === 'report-wizard' ? 'issues' : activeTab} 
        setActiveTab={setActiveTab} 
        user={user} 
        onLogout={handleLogout} 
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        largeText={largeText}
        setLargeText={setLargeText}
        speechEnabled={speechEnabled}
        setSpeechEnabled={setSpeechEnabled}
        userLocation={userLocation}
        language={language}
        setLanguage={setLanguage}
      />

      {/* Main viewport displays tab view on right */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {renderContentView()}
      </main>

      {/* Mobile Bottom Navigation Bar (hidden on desktop, visible on mobile) */}
      <nav className="flex md:hidden items-center gap-6 bg-white dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-800/80 py-2.5 px-4 shrink-0 shadow-lg pb-safe overflow-x-auto scrollbar-none flex-nowrap select-none">
        {/* Home */}
        <button
          onClick={() => setActiveTab('home')}
          className={`flex flex-col items-center gap-0.5 text-center shrink-0 transition-all ${
            activeTab === 'home' ? 'text-blue-600 dark:text-blue-400 font-bold scale-105' : 'text-gray-400 dark:text-zinc-500 font-semibold'
          }`}
        >
          <Home className="h-4.5 w-4.5" />
          <span className="text-[9px] tracking-tight">{TRANSLATIONS[language]?.dashboard?.split(' ')[0] || 'Home'}</span>
        </button>

        {/* Map */}
        <button
          onClick={() => setActiveTab('map')}
          className={`flex flex-col items-center gap-0.5 text-center shrink-0 transition-all ${
            activeTab === 'map' ? 'text-blue-600 dark:text-blue-400 font-bold scale-105' : 'text-gray-400 dark:text-zinc-500 font-semibold'
          }`}
        >
          <Map className="h-4.5 w-4.5" />
          <span className="text-[9px] tracking-tight">Map</span>
        </button>

        {/* Issues */}
        <button
          onClick={() => setActiveTab('issues')}
          className={`flex flex-col items-center gap-0.5 text-center shrink-0 transition-all ${
            activeTab === 'issues' ? 'text-blue-600 dark:text-blue-400 font-bold scale-105' : 'text-gray-400 dark:text-zinc-500 font-semibold'
          }`}
        >
          <AlertTriangle className="h-4.5 w-4.5" />
          <span className="text-[9px] tracking-tight">{TRANSLATIONS[language]?.activeIssues || 'Issues'}</span>
        </button>

        {/* Feed */}
        <button
          onClick={() => setActiveTab('feed')}
          className={`flex flex-col items-center gap-0.5 text-center shrink-0 transition-all ${
            activeTab === 'feed' ? 'text-blue-600 dark:text-blue-400 font-bold scale-105' : 'text-gray-400 dark:text-zinc-500 font-semibold'
          }`}
        >
          <MessageSquare className="h-4.5 w-4.5" />
          <span className="text-[9px] tracking-tight">{TRANSLATIONS[language]?.communityFeed?.split(' ')[0] || 'Feed'}</span>
        </button>

        {/* Report Center Action Button */}
        <button
          onClick={() => setActiveTab('report-wizard')}
          className="flex flex-col items-center justify-center h-10 w-10 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-md shadow-blue-500/30 shrink-0 transition-all transform active:scale-95"
          title="Report Civic Issue"
        >
          <Plus className="h-5 w-5 stroke-[3]" />
        </button>

        {/* Volunteer */}
        <button
          onClick={() => setActiveTab('volunteer')}
          className={`flex flex-col items-center gap-0.5 text-center shrink-0 transition-all ${
            activeTab === 'volunteer' ? 'text-blue-600 dark:text-blue-400 font-bold scale-105' : 'text-gray-400 dark:text-zinc-500 font-semibold'
          }`}
        >
          <Users className="h-4.5 w-4.5" />
          <span className="text-[9px] tracking-tight">{TRANSLATIONS[language]?.volunteer || 'Volunteer'}</span>
        </button>

        {/* Analysis */}
        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex flex-col items-center gap-0.5 text-center shrink-0 transition-all ${
            activeTab === 'analytics' ? 'text-blue-600 dark:text-blue-400 font-bold scale-105' : 'text-gray-400 dark:text-zinc-500 font-semibold'
          }`}
        >
          <TrendingUp className="h-4.5 w-4.5" />
          <span className="text-[9px] tracking-tight">{TRANSLATIONS[language]?.analytics || 'Analysis'}</span>
        </button>

        {/* Alerts */}
        <button
          onClick={() => setActiveTab('alerts')}
          className={`flex flex-col items-center gap-0.5 text-center shrink-0 transition-all ${
            activeTab === 'alerts' ? 'text-blue-600 dark:text-blue-400 font-bold scale-105' : 'text-gray-400 dark:text-zinc-500 font-semibold'
          }`}
        >
          <Bell className="h-4.5 w-4.5" />
          <span className="text-[9px] tracking-tight">{TRANSLATIONS[language]?.alerts || 'Alerts'}</span>
        </button>

        {/* Leaderboard */}
        <button
          onClick={() => setActiveTab('leaderboard')}
          className={`flex flex-col items-center gap-0.5 text-center shrink-0 transition-all ${
            activeTab === 'leaderboard' ? 'text-blue-600 dark:text-blue-400 font-bold scale-105' : 'text-gray-400 dark:text-zinc-500 font-semibold'
          }`}
        >
          <BarChart3 className="h-4.5 w-4.5" />
          <span className="text-[9px] tracking-tight">Leader</span>
        </button>
      </nav>

      {/* Global Profile Inspector Modal */}
      {viewingProfileUserId && (
        <ProfileModal
          userId={viewingProfileUserId}
          currentUser={user}
          usersList={usersList}
          issues={issues}
          onClose={() => setViewingProfileUserId(null)}
          onSelectIssue={(issue) => {
            setSelectedIssue(issue);
            setActiveTab('issues');
          }}
        />
      )}

    </div>
  );
}
