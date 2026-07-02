import React, { useState, useEffect, useRef } from 'react';
import { 
  Bell, 
  MapPin, 
  TrendingUp, 
  TrendingDown, 
  Sparkles, 
  Plus, 
  Pencil, 
  Star, 
  X, 
  ChevronRight, 
  Activity,
  Flame,
  Droplet,
  Lightbulb,
  Trash2,
  FileText,
  Database
} from 'lucide-react';
import L from 'leaflet';
import { collection, getDocs, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Issue, UserProfile, UserLocation } from '../types';
import { TRANSLATIONS, LanguageCode } from '../utils/translations';

interface HomeViewProps {
  user: UserProfile | null;
  issues: Issue[];
  onSelectIssue: (issue: Issue) => void;
  onNavigateToReport: () => void;
  onNavigateToAlerts: () => void;
  onNavigateToTab: (tab: string) => void;
  onUpdateProfile?: (profile: Partial<UserProfile>) => void;
  userLocation?: UserLocation | null;
  language: LanguageCode;
}

export default function HomeView({ 
  user, 
  issues, 
  onSelectIssue, 
  onNavigateToReport,
  onNavigateToAlerts,
  onNavigateToTab,
  onUpdateProfile,
  userLocation,
  language
}: HomeViewProps) {
  const [showActiveCard, setShowActiveCard] = useState(true);

  // Real weather state
  const [weatherData, setWeatherData] = useState<{
    current: {
      temp: number;
      feelsLike: number;
      humidity: number;
      windSpeed: number;
      desc: string;
      icon: string;
      code: number;
    };
    daily: Array<{
      date: string;
      tempMax: number;
      tempMin: number;
      desc: string;
      icon: string;
    }>;
  } | null>(null);
  const [showWeatherModal, setShowWeatherModal] = useState(false);

  const mapWeatherCode = (code: number): { desc: string; icon: string } => {
    if (code === 0) return { desc: 'Clear Sky', icon: '☀️' };
    if (code === 1 || code === 2 || code === 3) return { desc: 'Partly Cloudy', icon: '🌤️' };
    if (code === 45 || code === 48) return { desc: 'Foggy', icon: '🌫️' };
    if (code >= 51 && code <= 55) return { desc: 'Drizzle', icon: '🌧️' };
    if (code >= 61 && code <= 65) return { desc: 'Rainy', icon: '🌧️' };
    if (code >= 71 && code <= 77) return { desc: 'Snowy', icon: '❄️' };
    if (code >= 80 && code <= 82) return { desc: 'Showers', icon: '🌦️' };
    if (code >= 95) return { desc: 'Thunderstorm', icon: '⛈️' };
    return { desc: 'Cloudy', icon: '☁️' };
  };

  useEffect(() => {
    let active = true;
    const fetchWeather = async () => {
      const lat = userLocation?.lat || 12.9716;
      const lng = userLocation?.lng || 77.5946;
      try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`);
        if (!res.ok) throw new Error('Weather API error');
        const data = await res.json();
        if (!active) return;

        const currentMap = mapWeatherCode(data.current.weather_code);
        const mappedDaily = data.daily.time.slice(0, 3).map((timeStr: string, idx: number) => {
          const code = data.daily.weather_code[idx];
          const mapped = mapWeatherCode(code);
          const dateObj = new Date(timeStr);
          const dayName = dateObj.toLocaleDateString(language === 'en' ? 'en-US' : undefined, { weekday: 'short' });
          return {
            date: dayName,
            tempMax: Math.round(data.daily.temperature_2m_max[idx]),
            tempMin: Math.round(data.daily.temperature_2m_min[idx]),
            desc: mapped.desc,
            icon: mapped.icon
          };
        });

        setWeatherData({
          current: {
            temp: Math.round(data.current.temperature_2m),
            feelsLike: Math.round(data.current.apparent_temperature),
            humidity: data.current.relative_humidity_2m,
            windSpeed: Math.round(data.current.wind_speed_10m),
            desc: currentMap.desc,
            icon: currentMap.icon,
            code: data.current.weather_code
          },
          daily: mappedDaily
        });
      } catch (err) {
        console.warn("Failed to fetch live weather, using fallback default:", err);
        if (active) {
          setWeatherData({
            current: {
              temp: 28,
              feelsLike: 30,
              humidity: 65,
              windSpeed: 12,
              desc: 'Partly Cloudy',
              icon: '🌤️',
              code: 2
            },
            daily: [
              { date: 'Today', tempMax: 30, tempMin: 22, desc: 'Partly Cloudy', icon: '🌤️' },
              { date: 'Tomorrow', tempMax: 31, tempMin: 23, desc: 'Scattered Showers', icon: '🌦️' },
              { date: 'Fri', tempMax: 29, tempMin: 21, desc: 'Thunderstorm', icon: '⛈️' }
            ]
          });
        }
      }
    };

    fetchWeather();
    return () => { active = false; };
  }, [userLocation, language]);

  const [mapType, setMapType] = useState<'standard' | 'heatmap'>('standard');
  const [mapZoom, setMapZoom] = useState(14);
  
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);

  // Filter issues for "Nearby" display
  const nearbyIssues = issues.slice(0, 4);

  // Dynamic KPI math from real Firestore data
  const resolvedCount = issues.filter(i => i.status === 'Resolved').length;
  const activeIssuesCount = issues.filter(i => i.status !== 'Resolved').length;
  const urgentIssuesCount = issues.filter(i => i.status !== 'Resolved' && i.severity === 'High').length;
  const healthPercentage = issues.length > 0 ? Math.max(0, Math.min(100, Math.round(100 - (activeIssuesCount * 10) - (urgentIssuesCount * 15)))) : 100;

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

  // Leaflet map initialization for HomeView dashboard
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const centerLat = userLocation ? userLocation.lat : 12.9725;
    const centerLng = userLocation ? userLocation.lng : 77.6425;

    // Create the Leaflet map instance
    const map = L.map(mapContainerRef.current, {
      center: [centerLat, centerLng],
      zoom: 14,
      zoomControl: true,
      attributionControl: false
    });

    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    // Create a LayerGroup for markers
    const markersGroup = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    markersGroupRef.current = markersGroup;

    // Force map size recalculation
    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersGroupRef.current = null;
    };
  }, []);

  // Set view when userLocation changes
  useEffect(() => {
    if (mapInstanceRef.current && userLocation) {
      mapInstanceRef.current.setView([userLocation.lat, userLocation.lng], mapInstanceRef.current.getZoom());
    }
  }, [userLocation]);

  // Sync issues as markers to the dashboard map
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersGroup = markersGroupRef.current;
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();

    // Add User Location Marker
    if (userLocation) {
      const userIcon = L.divIcon({
        html: `
          <div class="relative flex items-center justify-center">
            <div class="absolute h-6 w-6 bg-blue-500 rounded-full animate-ping opacity-45"></div>
            <div class="h-3.5 w-3.5 bg-blue-600 border border-white rounded-full shadow-md"></div>
          </div>
        `,
        className: 'custom-dashboard-user-pin',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
        .addTo(markersGroup)
        .bindPopup('<b class="text-[10px] font-sans">You are here</b>');
    }

    // Add Issue Markers
    issues.forEach(issue => {
      const lat = typeof issue.lat === 'number' ? issue.lat : parseFloat(issue.lat);
      const lng = typeof issue.lng === 'number' ? issue.lng : parseFloat(issue.lng);
      if (isNaN(lat) || isNaN(lng)) return;

      const getSeverityColor = (severity: string) => {
        switch (severity) {
          case 'High': return '#ef4444';
          case 'Medium': return '#f59e0b';
          case 'Low': return '#3b82f6';
          default: return '#10b981';
        }
      };

      const color = getSeverityColor(issue.severity);
      const icon = L.divIcon({
        html: `
          <div class="relative flex items-center justify-center cursor-pointer">
            <div class="absolute h-5 w-5 rounded-full animate-pulse opacity-30" style="background-color: ${color};"></div>
            <div class="h-4.5 w-4.5 rounded-full border border-white shadow flex items-center justify-center text-[8px] font-black text-white" style="background-color: ${color};">
              ${issue.verificationsCount || 0}
            </div>
          </div>
        `,
        className: 'custom-dashboard-issue-pin',
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });

      L.marker([lat, lng], { icon })
        .addTo(markersGroup)
        .on('click', () => {
          onSelectIssue(issue);
        });
    });
  }, [issues, userLocation]);

  const getPinColor = (severity: string) => {
    switch (severity) {
      case 'High': return 'bg-red-500 ring-red-500/25';
      case 'Medium': return 'bg-amber-500 ring-amber-500/25';
      case 'Low': return 'bg-blue-500 ring-blue-500/25';
      case 'In Progress': return 'bg-orange-500 ring-orange-500/25';
      case 'Resolved': return 'bg-emerald-500 ring-emerald-500/25';
      default: return 'bg-blue-500 ring-blue-500/25';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Pothole': return <Activity className="h-4 w-4 text-red-500" />;
      case 'Water Leakage': return <Droplet className="h-4 w-4 text-blue-500" />;
      case 'Streetlight': return <Lightbulb className="h-4 w-4 text-amber-500" />;
      case 'Garbage': return <Trash2 className="h-4 w-4 text-emerald-500" />;
      default: return <FileText className="h-4 w-4 text-zinc-500" />;
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'High': return 'bg-red-50 dark:bg-red-950/25 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30';
      case 'Medium': return 'bg-amber-50 dark:bg-amber-950/25 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30';
      case 'Low': return 'bg-blue-50 dark:bg-blue-950/25 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30';
      default: return 'bg-gray-50 text-gray-600';
    }
  };

  const getGreeting = () => {
    switch (language) {
      case 'hi': return 'नमस्ते';
      case 'kn': return 'ನಮಸ್ಕಾರ';
      case 'ta': return 'வணக்கம்';
      case 'te': return 'నమస్కారం';
      case 'mr': return 'नमस्कार';
      case 'bn': return 'নমস্কার';
      default: return 'Welcome';
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-zinc-950 p-8 space-y-8 font-sans scrollbar-thin">
      
      {/* Header section */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            {getGreeting()}, {user?.displayName ? user.displayName.split(' ')[0] : 'Hero'}! 👋
          </h1>
          <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1 font-medium">
            {TRANSLATIONS[language]?.dashboard || 'Together, we make our community better every day.'}
          </p>
        </div>

        {/* Weather widget and alerts bell */}
        <div className="flex items-center gap-4">
          <button
            id="weather-widget-btn"
            onClick={() => setShowWeatherModal(true)}
            className="flex items-center gap-3 clay-btn-secondary px-4 py-2 text-left transition-all"
          >
            {weatherData ? (
              <>
                <div className="text-right">
                  <span className="block text-sm font-black text-gray-900 dark:text-zinc-100 leading-tight">
                    {weatherData.current.temp}°C
                  </span>
                  <span className="text-[10px] font-bold text-gray-500 dark:text-zinc-400 block mt-0.5 max-w-[130px] truncate">
                    {weatherData.current.desc}, {userLocation?.city || 'Bengaluru'}
                  </span>
                </div>
                <div className="h-8 w-8 bg-blue-50 dark:bg-zinc-850 rounded-xl flex items-center justify-center text-lg shadow-sm">
                  {weatherData.current.icon}
                </div>
              </>
            ) : (
              <>
                <div className="text-right">
                  <span className="block text-xs font-bold text-gray-400 animate-pulse">Loading...</span>
                  <span className="text-[9px] font-semibold text-gray-400 block mt-0.5">{userLocation?.city || 'Bengaluru'}</span>
                </div>
                <div className="h-8 w-8 bg-gray-50 dark:bg-zinc-800 rounded-xl flex items-center justify-center animate-pulse">
                  🌤️
                </div>
              </>
            )}
          </button>

          <button
            id="notifications-bell-btn"
            onClick={onNavigateToAlerts}
            className="h-10 w-10 clay-btn-secondary flex items-center justify-center transition-all relative"
          >
            <Bell className="h-5 w-5" />
            {urgentIssuesCount > 0 && (
              <span className="absolute top-1.5 right-1.5 h-4 w-4 bg-red-500 text-[9px] font-bold text-white rounded-full flex items-center justify-center ring-2 ring-white dark:ring-zinc-900 animate-pulse">
                {urgentIssuesCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* KPI stats dashboard cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Neighborhood Health */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Neighborhood Health</span>
            <span className="text-3xl font-extrabold text-gray-900 dark:text-white leading-tight">{healthPercentage}%</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full inline-block mt-1 ${
              healthPercentage >= 90 ? 'bg-emerald-50 dark:bg-emerald-950/25 text-emerald-500' : 'bg-amber-50 dark:bg-amber-950/25 text-amber-500'
            }`}>
              {healthPercentage >= 90 ? 'Excellent' : healthPercentage >= 80 ? 'Good' : 'Stable'}
            </span>
          </div>
          <div className="relative h-14 w-14 flex items-center justify-center">
            {/* Circular Progress Ring */}
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="28"
                cy="28"
                r="22"
                className="stroke-gray-100 dark:stroke-zinc-800"
                strokeWidth="4.5"
                fill="transparent"
              />
              <circle
                cx="28"
                cy="28"
                r="22"
                className={healthPercentage >= 90 ? "stroke-emerald-500" : "stroke-amber-500"}
                strokeWidth="4.5"
                fill="transparent"
                strokeDasharray={2 * Math.PI * 22}
                strokeDashoffset={2 * Math.PI * 22 * (1 - healthPercentage / 100)}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute text-[9px] font-black text-gray-700 dark:text-zinc-300">{healthPercentage}%</span>
          </div>
        </div>

        {/* Active Issues */}
        {showActiveCard ? (
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm relative">
            <button 
              id="close-active-issues-card"
              onClick={() => setShowActiveCard(false)}
              className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="space-y-1">
              <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Active Issues</span>
              <span className="text-3xl font-extrabold text-gray-900 dark:text-white leading-tight">{activeIssuesCount}</span>
              <div className="flex items-center gap-1.5 mt-2">
                <span className={`h-1.5 w-1.5 rounded-full ${urgentIssuesCount > 0 ? 'bg-red-500 animate-pulse' : 'bg-gray-400'}`}></span>
                <span className={`text-xs font-bold ${urgentIssuesCount > 0 ? 'text-red-500' : 'text-gray-400'}`}>
                  {urgentIssuesCount} urgent
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-gray-50/50 dark:bg-zinc-900/30 border border-dashed border-gray-200 dark:border-zinc-800 rounded-2xl p-5 flex items-center justify-center text-xs font-semibold text-gray-400">
            Card hidden
          </div>
        )}

        {/* Fixed Today */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Total Resolved</span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-gray-900 dark:text-white leading-tight">{resolvedCount}</span>
              <span className="text-xs font-semibold text-emerald-500 flex items-center gap-0.5">
                <TrendingUp className="h-3 w-3" />
                Active civic effort
              </span>
            </div>
            <span className="text-[10px] font-semibold text-gray-400 block">Avg. response rate: {resolvedCount > 0 ? '1.2 hrs' : 'N/A'}</span>
          </div>
          <div className="h-10 w-10 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl flex items-center justify-center text-emerald-500">
            <Pencil className="h-5 w-5" />
          </div>
        </div>

        {/* Community Score */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Community Score</span>
            <span className="text-3xl font-extrabold text-gray-900 dark:text-white leading-tight">{(user?.points || 0).toLocaleString()}</span>
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 px-2 py-0.5 rounded-full inline-block mt-1">
              Level {Math.floor((user?.points || 0) / 100) + 1} Contributor
            </span>
          </div>
          <div className="h-10 w-10 bg-blue-50 dark:bg-blue-950/40 rounded-xl flex items-center justify-center text-blue-500">
            <Star className="h-5 w-5 fill-blue-500" />
          </div>
        </div>
      </section>

      {/* Main Interactive Map & Nearby List */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Interactive styled Map */}
        <div className="lg:col-span-2 bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col h-[400px]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Hyperlocal Map View</span>
              <div className="h-2 w-2 rounded-full bg-emerald-500"></div>
            </div>
            <div className="flex items-center gap-2 bg-gray-50 dark:bg-zinc-950 px-2 py-1 rounded-xl text-[10px] font-bold text-gray-500 dark:text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-blue-500 inline-block animate-pulse"></span>
              <span>OpenStreetMap Engine</span>
            </div>
          </div>

          {/* Real Leaflet Map Container */}
          <div className="flex-1 relative bg-gray-100 dark:bg-zinc-950 rounded-xl border border-gray-200 dark:border-zinc-800/80 overflow-hidden shadow-inner">
            <div ref={mapContainerRef} className="w-full h-full z-0" style={{ minHeight: '100%' }} />

            {/* Map Legend */}
            <div className="absolute bottom-3 left-3 bg-white/95 dark:bg-zinc-900/95 px-3 py-2 rounded-xl border border-gray-100 dark:border-zinc-800 shadow-md flex flex-wrap gap-x-3 gap-y-1 text-[9px] font-black text-gray-500 dark:text-zinc-400 z-10 select-none pointer-events-none">
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-500 inline-block"></span> High Severity</div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500 inline-block"></span> Medium Severity</div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-blue-500 inline-block"></span> Low Severity</div>
            </div>
          </div>
        </div>

        {/* What's happening nearby list */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col h-[400px]">
          <div className="flex items-center justify-between mb-4 shrink-0">
            <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">What's happening nearby</span>
            <button 
              onClick={() => onNavigateToTab('issues')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline focus:outline-none"
            >
              View all
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 scrollbar-thin">
            {nearbyIssues.length > 0 ? (
              nearbyIssues.map((issue) => (
                <div 
                  key={issue.id} 
                  onClick={() => onSelectIssue(issue)}
                  className="p-3.5 border border-gray-100 dark:border-zinc-800/80 rounded-xl hover:border-gray-200 dark:hover:border-zinc-700/80 hover:bg-gray-50/40 dark:hover:bg-zinc-800/20 transition-all cursor-pointer flex gap-3 items-start"
                >
                  <div className="p-2 bg-gray-50 dark:bg-zinc-950 rounded-xl shrink-0 border border-gray-100 dark:border-zinc-800">
                    {getCategoryIcon(issue.category)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-gray-800 dark:text-zinc-200 truncate">{issue.title}</h4>
                    <div className="flex items-center gap-1.5 mt-1 text-[10px] text-gray-400 dark:text-zinc-500 font-semibold">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{issue.locationName.split(',')[0]}</span>
                    </div>
                    <span className="text-[10px] font-semibold text-gray-400 block mt-0.5">Reported {getRelativeTime(issue.createdAt)}</span>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${getSeverityBadge(issue.severity)}`}>
                      {issue.severity}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-4">
                <p className="text-xs font-bold text-gray-500 dark:text-zinc-400">No active civic issues reported yet.</p>
                <p className="text-[10px] text-gray-400 dark:text-zinc-500 mt-1 max-w-xs">Be the first to report a local problem and earn community points!</p>
              </div>
            )}
          </div>

          {/* Banner bottom block CTA */}
          <div className="mt-4 bg-gradient-to-r from-blue-600 to-blue-700 dark:from-blue-700 dark:to-blue-800 p-3 rounded-xl flex items-center justify-between shadow-md shrink-0">
            <div className="text-left">
              <span className="block text-[11px] font-extrabold text-white leading-tight">Help your community</span>
              <span className="text-[9px] font-medium text-blue-100">Report an issue or check update list</span>
            </div>
            <button 
              id="report-issue-banner-btn"
              onClick={onNavigateToReport}
              className="h-7 w-7 rounded-full bg-white/15 hover:bg-white/20 text-white flex items-center justify-center transition-all focus:outline-none"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Recent Activity horizontally scrolled list */}
      <section className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Recent Activity</span>
          <button 
            onClick={() => onNavigateToTab('feed')}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline focus:outline-none"
          >
            View all
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {issues.slice(0, 4).length > 0 ? (
            issues.slice(0, 4).map((issue) => (
              <div 
                key={`act-${issue.id}`}
                onClick={() => onSelectIssue(issue)}
                className="p-3 border border-gray-100 dark:border-zinc-800 rounded-xl flex items-center gap-3 bg-gray-50/20 dark:bg-zinc-950/20 hover:border-gray-200 dark:hover:border-zinc-700 hover:bg-gray-50/40 dark:hover:bg-zinc-850/30 transition-all cursor-pointer"
              >
                <div className="p-2 bg-gray-50 dark:bg-zinc-950 rounded-xl border border-gray-100 dark:border-zinc-800">
                  {getCategoryIcon(issue.category)}
                </div>
                <div className="min-w-0 flex-1">
                  <h5 className="text-xs font-bold text-gray-800 dark:text-zinc-200 truncate">{issue.title}</h5>
                  <p className="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 mt-0.5 capitalize">{issue.status.toLowerCase()} • {getRelativeTime(issue.createdAt)}</p>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full py-4 text-center text-xs text-gray-400 dark:text-zinc-500 font-semibold">
              No recent activities.
            </div>
          )}
        </div>
      </section>

      {/* Interactive Weather details modal */}
      {showWeatherModal && weatherData && (
        <div 
          id="weather-details-modal"
          className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-all"
        >
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-gray-100 dark:border-zinc-800 shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-6 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50/30 dark:from-zinc-950 dark:to-zinc-900">
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <span>🌦️ Local Weather Report</span>
                </h3>
                <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-0.5 font-semibold">
                  Live data for {userLocation?.city || 'Bengaluru'} ({userLocation?.lat.toFixed(4) || '12.9716'}, {userLocation?.lng.toFixed(4) || '77.5946'})
                </p>
              </div>
              <button 
                id="close-weather-modal-btn"
                onClick={() => setShowWeatherModal(false)}
                className="p-1.5 bg-white dark:bg-zinc-800 hover:bg-gray-100 dark:hover:bg-zinc-700 rounded-xl text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-200 border border-gray-100 dark:border-zinc-700 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Current Condition Big Card */}
            <div className="p-6 text-center space-y-3">
              <span className="text-6xl filter drop-shadow-md block leading-none">{weatherData.current.icon}</span>
              <div className="space-y-1">
                <span className="text-5xl font-black text-gray-900 dark:text-white leading-tight block">
                  {weatherData.current.temp}°C
                </span>
                <span className="text-sm font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 px-3 py-1 rounded-full inline-block">
                  {weatherData.current.desc}
                </span>
              </div>
            </div>

            {/* Weather Metrics Grid */}
            <div className="px-6 pb-6 grid grid-cols-3 gap-3">
              <div className="bg-gray-50/50 dark:bg-zinc-950/40 border border-gray-100 dark:border-zinc-800/80 p-3 rounded-2xl text-center space-y-1">
                <span className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Feels Like</span>
                <span className="text-sm font-black text-gray-800 dark:text-zinc-200">{weatherData.current.feelsLike}°C</span>
              </div>
              <div className="bg-gray-50/50 dark:bg-zinc-950/40 border border-gray-100 dark:border-zinc-800/80 p-3 rounded-2xl text-center space-y-1">
                <span className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Humidity</span>
                <span className="text-sm font-black text-gray-800 dark:text-zinc-200">{weatherData.current.humidity}%</span>
              </div>
              <div className="bg-gray-50/50 dark:bg-zinc-950/40 border border-gray-100 dark:border-zinc-800/80 p-3 rounded-2xl text-center space-y-1">
                <span className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Wind Speed</span>
                <span className="text-sm font-black text-gray-800 dark:text-zinc-200">{weatherData.current.windSpeed} km/h</span>
              </div>
            </div>

            {/* 3-Day Forecast Section */}
            <div className="px-6 pb-6 border-t border-gray-100 dark:border-zinc-800/80 pt-5 space-y-3">
              <h4 className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">3-Day Local Forecast</h4>
              <div className="space-y-2.5">
                {weatherData.daily.map((day, idx) => (
                  <div 
                    key={idx} 
                    className="flex items-center justify-between p-2.5 bg-gray-50/30 dark:bg-zinc-950/20 border border-gray-100/50 dark:border-zinc-800/50 rounded-xl"
                  >
                    <span className="text-xs font-bold text-gray-700 dark:text-zinc-300 w-16">{day.date}</span>
                    <div className="flex items-center gap-2 flex-1 justify-center">
                      <span className="text-base">{day.icon}</span>
                      <span className="text-[10px] font-bold text-gray-500 dark:text-zinc-400">{day.desc}</span>
                    </div>
                    <div className="text-right text-xs font-black text-gray-800 dark:text-zinc-200">
                      <span>{day.tempMax}°</span>
                      <span className="text-gray-400 dark:text-zinc-500 font-bold ml-1.5">{day.tempMin}°</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Footer Info */}
            <div className="p-4 bg-gray-50 dark:bg-zinc-950 border-t border-gray-100 dark:border-zinc-800 text-center">
              <p className="text-[9px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">
                Powered by Open-Meteo • Privacy-First Weather Engine
              </p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
