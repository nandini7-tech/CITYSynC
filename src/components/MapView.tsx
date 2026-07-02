import React, { useState, useEffect, useRef } from 'react';
import { Sliders, Compass } from 'lucide-react';
import L from 'leaflet';
import { Issue, UserLocation } from '../types';

interface MapViewProps {
  issues: Issue[];
  onSelectIssue: (issue: Issue) => void;
  userLocation?: UserLocation | null;
  onRecalibrateLocation?: (onSuccess?: (loc: UserLocation) => void) => void;
}

export default function MapView({ issues, onSelectIssue, userLocation, onRecalibrateLocation }: MapViewProps) {
  const [filter, setFilter] = useState<string>('All');
  const [loadingGps, setLoadingGps] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);

  const handleRecalibrate = () => {
    if (onRecalibrateLocation) {
      setLoadingGps(true);
      onRecalibrateLocation((newLoc) => {
        setLoadingGps(false);
        if (mapInstanceRef.current) {
          mapInstanceRef.current.setView([newLoc.lat, newLoc.lng], 16);
        }
      });
    }
  };

  // Filter issues for map representation
  const activeMapIssues = issues.filter(i => filter === 'All' || i.category === filter);

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Pothole': return '#ef4444'; // Red
      case 'Streetlight': return '#f59e0b'; // Amber
      case 'Water Leakage': return '#3b82f6'; // Blue
      case 'Garbage': return '#10b981'; // Emerald
      default: return '#8b5cf6'; // Purple
    }
  };

  const defaultCenter: [number, number] = userLocation 
    ? [userLocation.lat, userLocation.lng]
    : [12.9725, 77.6425];

  // Initialize map container once
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Create the map instance
    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 14,
      zoomControl: true,
      attributionControl: true
    });

    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    // Create a layer group for markers
    const markersGroup = L.layerGroup().addTo(map);
    
    mapInstanceRef.current = map;
    markersGroupRef.current = markersGroup;

    // Force map to recalculate its container size
    setTimeout(() => {
      map.invalidateSize();
    }, 100);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersGroupRef.current = null;
    };
  }, []);

  // Update map center when userLocation changes
  useEffect(() => {
    if (mapInstanceRef.current && userLocation) {
      mapInstanceRef.current.setView([userLocation.lat, userLocation.lng], mapInstanceRef.current.getZoom());
    }
  }, [userLocation]);

  // Update markers when issues or filter changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersGroup = markersGroupRef.current;
    if (!map || !markersGroup) return;

    // Clear previous markers
    markersGroup.clearLayers();

    // Add User's Current Location Marker
    if (userLocation) {
      const userIcon = L.divIcon({
        html: `
          <div class="relative flex items-center justify-center">
            <div class="absolute h-8 w-8 bg-blue-500 rounded-full animate-ping opacity-35"></div>
            <div class="h-4.5 w-4.5 rounded-full bg-blue-600 border-2 border-white shadow-md flex items-center justify-center">
              <div class="h-1.5 w-1.5 rounded-full bg-white"></div>
            </div>
          </div>
        `,
        className: 'custom-user-marker-icon',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
        .addTo(markersGroup)
        .bindPopup(`<div class="p-1 font-sans"><strong class="text-xs text-blue-600">Your Accurate Location</strong><p class="text-[10px] text-gray-500 mt-0.5">${userLocation.neighborhood || 'Nearby Area'}</p></div>`);
    }

    // Add Issue Markers
    activeMapIssues.forEach((issue) => {
      const lat = typeof issue.lat === 'number' ? issue.lat : parseFloat(issue.lat);
      const lng = typeof issue.lng === 'number' ? issue.lng : parseFloat(issue.lng);
      if (isNaN(lat) || isNaN(lng)) return;

      const issueColor = getCategoryColor(issue.category);
      const issueIcon = L.divIcon({
        html: `
          <div class="relative flex items-center justify-center cursor-pointer">
            <div class="absolute h-8 w-8 rounded-full animate-pulse opacity-30" style="background-color: ${issueColor};"></div>
            <div class="h-6.5 w-6.5 rounded-full border-2 border-white dark:border-zinc-900 shadow-md flex items-center justify-center text-white text-[10px] font-extrabold" style="background-color: ${issueColor};">
              ${issue.verificationsCount || 0}
            </div>
          </div>
        `,
        className: 'custom-issue-marker-icon',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([lat, lng], { icon: issueIcon })
        .addTo(markersGroup);

      // Create rich customized popup
      const popupContent = document.createElement('div');
      popupContent.className = 'p-2 font-sans max-w-[200px]';
      popupContent.innerHTML = `
        <strong class="text-xs text-gray-900 block font-bold">${issue.title}</strong>
        <span class="inline-block px-1.5 py-0.5 text-[9px] font-bold rounded bg-gray-100 text-gray-600 mt-1">${issue.category}</span>
        <span class="inline-block px-1.5 py-0.5 text-[9px] font-bold rounded bg-red-50 text-red-600 ml-1">${issue.severity}</span>
        <p class="text-[10px] text-gray-500 mt-1.5 line-clamp-2">${issue.description}</p>
        <button class="mt-2 w-full bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-[9px] py-1 px-2 rounded-lg transition-all focus:outline-none">View Details</button>
      `;

      // Navigate to details on button click inside popup
      popupContent.querySelector('button')?.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectIssue(issue);
      });

      marker.bindPopup(popupContent);
    });

  }, [activeMapIssues, userLocation]);

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden bg-gray-50/50 dark:bg-zinc-950 font-sans">
      
      {/* Top Filter and Info bar */}
      <div className="p-4 bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800/80 flex items-center justify-between shrink-0 gap-4 flex-wrap z-10">
        <div>
          <h1 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
            Full-Screen Interactive Map
            <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
          </h1>
          <p className="text-xs text-gray-400 dark:text-zinc-500">Visualizing real verified concerns surrounding {userLocation?.city || 'Ranchi'} on a privacy-first OpenStreetMap layout.</p>
        </div>

        {/* Filter categories */}
        <div className="flex items-center gap-1.5">
          <Sliders className="h-4 w-4 text-gray-400 mr-1.5 shrink-0" />
          {['All', 'Pothole', 'Streetlight', 'Water Leakage', 'Garbage'].map((cat) => (
            <button
              id={`map-filter-tab-${cat}`}
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                filter === cat 
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/15' 
                  : 'bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Leaflet Map Container */}
      <div className="flex-1 relative bg-gray-100 dark:bg-zinc-950 overflow-hidden shadow-inner flex">
        <div ref={mapContainerRef} className="w-full h-full z-0" style={{ minHeight: '100%' }} />

        {/* Floating location indicator in top-left */}
        <div className="absolute top-4 left-4 bg-white/95 dark:bg-zinc-900/95 p-3 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-md flex items-center gap-2.5 z-10 font-bold text-xs text-gray-600 dark:text-zinc-300 pointer-events-none">
          <Compass className="h-4.5 w-4.5 text-blue-500" />
          <span> {userLocation?.city || 'Ranchi'}, {userLocation?.neighborhood || 'Local Area'}</span>
        </div>

        {/* Floating high-accuracy recalibrate GPS button in top-right */}
        {onRecalibrateLocation && (
          <button
            id="map-track-gps-btn"
            onClick={handleRecalibrate}
            disabled={loadingGps}
            className="absolute top-4 right-4 bg-white/95 dark:bg-zinc-900/95 hover:bg-gray-50 dark:hover:bg-zinc-800 text-blue-600 dark:text-blue-400 px-3.5 py-2.5 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-md flex items-center gap-2 z-10 font-bold text-xs transition-all active:scale-95 cursor-pointer"
          >
            {loadingGps ? (
              <>
                <span className="h-3.5 w-3.5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></span>
                <span>Finding Satellite GPS...</span>
              </>
            ) : (
              <>
                <span className="text-emerald-500">🎯</span>
                <span>Track Exact GPS</span>
              </>
            )}
          </button>
        )}

        {/* MAP LEGEND OVERLAY */}
        <div className="absolute bottom-4 left-4 bg-white/95 dark:bg-zinc-900/95 p-4 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-md flex flex-col gap-2 z-10 text-xs font-bold text-gray-500 dark:text-zinc-400 w-44 pointer-events-none">
          <span className="text-[10px] uppercase tracking-wider text-gray-400 font-extrabold mb-1">Map Legend</span>
          <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-red-500 inline-block"></span> Potholes</div>
          <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-amber-500 inline-block"></span> Streetlights</div>
          <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-blue-500 inline-block"></span> Water Leakages</div>
          <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-emerald-500 inline-block"></span> Garbage</div>
        </div>
      </div>
    </div>
  );
}
