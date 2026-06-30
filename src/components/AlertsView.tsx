import React, { useState, useEffect } from 'react';
import { Bell, Flame, ShieldAlert, CheckCircle, Clock, Plus, X, Radio, PhoneCall } from 'lucide-react';
import { UserProfile, EmergencyAlert } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, onSnapshot, query, orderBy, doc, addDoc, updateDoc } from 'firebase/firestore';

interface AlertsViewProps {
  user: UserProfile | null;
}

export default function AlertsView({ user }: AlertsViewProps) {
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [smsSubscribed, setSmsSubscribed] = useState(() => {
    return localStorage.getItem(`sms_subscribed_${user?.uid}`) === 'true';
  });
  const [whatsappSubscribed, setWhatsappSubscribed] = useState(() => {
    return localStorage.getItem(`whatsapp_subscribed_${user?.uid}`) === 'true';
  });
  const [alerts, setAlerts] = useState<EmergencyAlert[]>([]);
  const [loading, setLoading] = useState(true);

  // Broadcast creation form states
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<'urgent' | 'warning' | 'info'>('info');
  const [newBody, setNewBody] = useState('');
  const [newLocation, setNewLocation] = useState('');

  // Sync with user prop if loaded
  useEffect(() => {
    if (user) {
      if (user.smsSubscribed !== undefined) {
        setSmsSubscribed(user.smsSubscribed);
        localStorage.setItem(`sms_subscribed_${user.uid}`, String(user.smsSubscribed));
      }
      if (user.whatsappSubscribed !== undefined) {
        setWhatsappSubscribed(user.whatsappSubscribed);
        localStorage.setItem(`whatsapp_subscribed_${user.uid}`, String(user.whatsappSubscribed));
      }
    }
  }, [user]);

  const toggleSms = async () => {
    if (!user) return;
    const nextVal = !smsSubscribed;
    setSmsSubscribed(nextVal);
    localStorage.setItem(`sms_subscribed_${user.uid}`, String(nextVal));
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        smsSubscribed: nextVal
      });
    } catch (err) {
      console.error('Error updating SMS subscription in Firestore:', err);
    }
  };

  const toggleWhatsapp = async () => {
    if (!user) return;
    const nextVal = !whatsappSubscribed;
    setWhatsappSubscribed(nextVal);
    localStorage.setItem(`whatsapp_subscribed_${user.uid}`, String(nextVal));
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        whatsappSubscribed: nextVal
      });
    } catch (err) {
      console.error('Error updating WhatsApp subscription in Firestore:', err);
    }
  };

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'alerts'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const alertsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as EmergencyAlert));
      setAlerts(alertsList);
      setLoading(false);
    }, (error) => {
      setLoading(false);
      handleFirestoreError(error, OperationType.LIST, 'alerts');
    });

    return () => unsubscribe();
  }, [user]);

  const handleCreateBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newBody) return;

    try {
      const newAlertRef = await addDoc(collection(db, 'alerts'), {
        title: newTitle,
        type: newType,
        publisher: user?.displayName || 'Emergency Dispatcher',
        timeText: 'Just now',
        bodyText: newBody,
        locationName: newLocation || 'Green Heights Ward',
        createdAt: new Date().toISOString()
      });

      await updateDoc(doc(db, 'alerts', newAlertRef.id), {
        id: newAlertRef.id
      });

      setShowBroadcastModal(false);

      // Clear inputs
      setNewTitle('');
      setNewBody('');
      setNewLocation('');
    } catch (error) {
      console.error('Error dispatching community warning:', error);
      alert('Failed to dispatch alert.');
    }
  };

  const getTypeStyle = (type: string) => {
    switch (type) {
      case 'urgent': return 'bg-red-500 text-white';
      case 'warning': return 'bg-amber-500 text-white';
      default: return 'bg-blue-500 text-white';
    }
  };

  const getCardStyle = (type: string) => {
    switch (type) {
      case 'urgent': return 'border-red-200 dark:border-red-950/40 bg-red-50/10 dark:bg-red-950/5';
      case 'warning': return 'border-amber-200 dark:border-amber-950/40 bg-amber-50/10 dark:bg-amber-950/5';
      default: return 'border-blue-200 dark:border-blue-950/40 bg-blue-50/10 dark:bg-blue-950/5';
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

  return (
    <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-zinc-950 p-8 space-y-8 font-sans scrollbar-thin">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800 pb-5 shrink-0 gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            Emergency Broadcast Center
            <Radio className="h-5 w-5 text-red-500 animate-pulse" />
          </h1>
          <p className="text-xs text-gray-400 dark:text-zinc-500">Real-time alerts, weather hazard directives, and utility shutdown broadcast panels.</p>
        </div>

        {user && (
          <button 
            id="trigger-broadcast-modal"
            onClick={() => setShowBroadcastModal(true)}
            className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-red-500/15"
          >
            <Plus className="h-4 w-4" /> Broadcast Alert
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* LEFT: Notification Toggles Channels */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-200 uppercase tracking-wider block">Alert Notification Channels</h3>
              <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-1">Get instant pings for life-threatening or localized utility closures.</p>
            </div>

            {/* SMS Toggle */}
            <div className="p-3 bg-gray-50 dark:bg-zinc-950 rounded-xl border border-gray-100 dark:border-zinc-850 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <PhoneCall className="h-5 w-5 text-blue-500 shrink-0" />
                <div>
                  <span className="text-xs font-extrabold text-gray-700 dark:text-zinc-300 block">SMS Warning Service</span>
                  <span className="text-[9px] text-gray-400 block mt-0.5">Receive text messages on your mobile</span>
                </div>
              </div>
              <button
                id="sms-alerts-toggle"
                onClick={toggleSms}
                className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-300 ${
                  smsSubscribed ? 'bg-blue-600' : 'bg-gray-200 dark:bg-zinc-800'
                }`}
              >
                <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-300 ${smsSubscribed ? 'translate-x-4' : 'translate-x-0'}`}></div>
              </button>
            </div>

            {/* WhatsApp Toggle */}
            <div className="p-3 bg-gray-50 dark:bg-zinc-950 rounded-xl border border-gray-100 dark:border-zinc-850 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-lg">💬</span>
                <div>
                  <span className="text-xs font-extrabold text-gray-700 dark:text-zinc-300 block">WhatsApp Broadcaster</span>
                  <span className="text-[9px] text-gray-400 block mt-0.5">Instant alerts on WhatsApp</span>
                </div>
              </div>
              <button
                id="whatsapp-alerts-toggle"
                onClick={toggleWhatsapp}
                className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-300 ${
                  whatsappSubscribed ? 'bg-emerald-600' : 'bg-gray-200 dark:bg-zinc-800'
                }`}
              >
                <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-300 ${whatsappSubscribed ? 'translate-x-4' : 'translate-x-0'}`}></div>
              </button>
            </div>

            {smsSubscribed || whatsappSubscribed ? (
              <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/30 rounded-lg text-[10px] font-bold text-emerald-600 dark:text-emerald-400 text-center">
                ✓ Successfully subscribed to channels!
              </div>
            ) : null}
          </div>
        </div>

        {/* MIDDLE/RIGHT: LIVE BROADCASTS LIST */}
        <div className="lg:col-span-2 space-y-4">
          <span className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Active Emergency Broadcasts ({alerts.length})</span>
          
          <div className="space-y-4">
            {loading ? (
              <div className="text-center py-12 text-xs font-semibold text-gray-400 dark:text-zinc-500">
                Syncing live warning broadcasts...
              </div>
            ) : alerts.length === 0 ? (
              <div className="text-center py-12 text-xs font-semibold text-gray-400 dark:text-zinc-500">
                No active broadcasts.
              </div>
            ) : (
              alerts.map((al) => (
                <div 
                  key={al.id}
                  className={`p-5 rounded-2xl border flex flex-col justify-between hover:shadow-md transition-all gap-4 ${getCardStyle(al.type)}`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${getTypeStyle(al.type)}`}>
                          {al.type}
                        </span>
                        <h3 className="text-sm font-extrabold text-gray-800 dark:text-zinc-200 leading-tight">{al.title}</h3>
                      </div>
                      <span className="text-[10px] text-gray-400 dark:text-zinc-500 font-bold flex items-center gap-1 shrink-0">
                        <Clock className="h-3 w-3" /> {al.createdAt ? getRelativeTime(al.createdAt) : al.timeText}
                      </span>
                    </div>

                    <p className="text-xs text-gray-600 dark:text-zinc-300 leading-relaxed font-semibold">
                      {al.bodyText}
                    </p>
                  </div>

                  {/* Footer details */}
                  <div className="border-t border-gray-100 dark:border-zinc-800/50 pt-3 flex items-center justify-between text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                    <span>Issued by: <strong>{al.publisher}</strong></span>
                    <span>Impacted Area: <strong className="text-red-500">{al.locationName}</strong></span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* EMERGENCY BROADCAST FORM MODAL */}
      {showBroadcastModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button 
              id="close-broadcast-alert-modal"
              onClick={() => setShowBroadcastModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <h2 className="text-base font-black text-gray-900 dark:text-white">Dispatch Emergency Broadcast</h2>
              <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">Use with caution. This dispatches safety critical information to all citizens.</p>
            </div>

            <form onSubmit={handleCreateBroadcast} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Broadcast Title</label>
                <input 
                  id="broadcast-title-input"
                  type="text" 
                  required
                  placeholder="E.g., High Waterlogging Risk"
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Alert Urgency</label>
                  <select
                    id="broadcast-type-input"
                    className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-850 dark:text-zinc-200 focus:outline-none"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as any)}
                  >
                    <option value="urgent">Urgent (Red)</option>
                    <option value="warning">Warning (Yellow)</option>
                    <option value="info">Info (Blue)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Target Location</label>
                  <input 
                    id="broadcast-location-input"
                    type="text" 
                    placeholder="E.g., Green Heights area"
                    className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-850 dark:text-zinc-200 focus:outline-none"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Warning details / instructions</label>
                <textarea 
                  id="broadcast-body-input"
                  rows={4}
                  required
                  placeholder="Explain instructions (stay indoors, turn off switches)..."
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none resize-none"
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                />
              </div>

              <button
                id="submit-broadcast-alert-btn"
                type="submit"
                className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm shadow transition-all flex items-center justify-center gap-1.5"
              >
                Dispatch Community Emergency
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
