import React, { useState } from 'react';
import { User, Phone, MapPin, Mail, ShieldAlert, Check, LogOut, Bell, Trash2, Database } from 'lucide-react';
import { doc, updateDoc, collection, getDocs, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile } from '../types';

interface SettingsViewProps {
  user: UserProfile | null;
  onUpdateProfile: (profile: Partial<UserProfile>) => void;
  onLogout: () => void;
}

export default function SettingsView({ user, onUpdateProfile, onLogout }: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [neighborhood, setNeighborhood] = useState(user?.neighborhood || 'Green Heights');
  const [emergencyContact, setEmergencyContact] = useState(user?.emergencyContact || '');

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [purging, setPurging] = useState(false);
  const [purgeSuccess, setPurgeSuccess] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [purgeError, setPurgeError] = useState<string | null>(null);

  const handlePurgeDatabase = async () => {
    setPurging(true);
    setPurgeSuccess(false);
    setPurgeError(null);

    const collectionsToPurge = ['issues', 'feed_posts', 'volunteer_events', 'alerts'];
    const failures: string[] = [];
    let deletedCount = 0;
    
    for (const colName of collectionsToPurge) {
      console.log(`[Purge] Fetching collection: ${colName}`);
      let querySnapshot;
      try {
        querySnapshot = await getDocs(collection(db, colName));
      } catch (getErr: any) {
        console.error(`[Purge] Failed to get docs for ${colName}:`, getErr);
        failures.push(`Fetch '${colName}': ${getErr.message || getErr}`);
        continue;
      }

      console.log(`[Purge] Found ${querySnapshot.docs.length} docs in ${colName}`);
      for (const docSnap of querySnapshot.docs) {
        console.log(`[Purge] Deleting doc: ${colName}/${docSnap.id}`);
        try {
          await deleteDoc(doc(db, colName, docSnap.id));
          deletedCount++;
        } catch (delErr: any) {
          console.error(`[Purge] Failed to delete doc ${colName}/${docSnap.id}:`, delErr);
          failures.push(`Delete '${colName}/${docSnap.id}': ${delErr.message || delErr}`);
        }
      }
    }

    // Reset the active user profile's gamified points and report statistics
    if (user) {
      try {
        console.log(`[Purge] Resetting profile stats for user: ${user.uid}`);
        const userRef = doc(db, 'users', user.uid);
        const resetFields = {
          points: 0,
          issuesReportedCount: 0,
          issuesResolvedCount: 0,
          updatedAt: new Date().toISOString()
        };
        await updateDoc(userRef, resetFields);
        onUpdateProfile(resetFields);
      } catch (userErr: any) {
        console.error('[Purge] Failed to reset user points:', userErr);
        failures.push(`Reset User Score: ${userErr.message || userErr}`);
      }
    }

    if (failures.length > 0) {
      setPurgeError(`Purged ${deletedCount} documents, but encountered the following issues:\n` + failures.join('\n'));
    } else {
      setPurgeSuccess(true);
      setConfirmPurge(false);
      setTimeout(() => setPurgeSuccess(false), 5000);
    }
    setPurging(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setSaving(true);
    setSaveSuccess(false);

    try {
      const userRef = doc(db, 'users', user.uid);
      const updatedFields = {
        displayName,
        phone,
        neighborhood,
        emergencyContact,
        updatedAt: new Date().toISOString()
      };

      await updateDoc(userRef, updatedFields);
      onUpdateProfile(updatedFields);
      
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      alert('Failed to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-zinc-950 p-8 space-y-8 font-sans scrollbar-thin">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800 pb-5 shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            Profile & Configurations
          </h1>
          <p className="text-xs text-gray-400 dark:text-zinc-500">Manage your credentials, emergency contacts, and notifications preferences.</p>
        </div>
      </div>

      <div className="max-w-xl mx-auto bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
        
        {/* Banner with avatar */}
        <div className="h-28 bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-700 dark:to-indigo-700 relative">
          <div className="absolute -bottom-6 left-6 flex items-center gap-3">
            <img 
              src={user?.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user?.uid}`} 
              alt={user?.displayName} 
              className="h-16 w-16 rounded-full border-4 border-white dark:border-zinc-900 bg-white dark:bg-zinc-800 shadow"
            />
            <div className="mb-1">
              <h3 className="text-sm font-black text-gray-800 dark:text-zinc-100 leading-none">{user?.displayName}</h3>
              <span className="text-[10px] text-gray-400 font-bold mt-1 block">Joined Community June 2026</span>
            </div>
          </div>
        </div>

        {/* Profile configuration Form */}
        <form onSubmit={handleSaveProfile} className="p-6 pt-10 space-y-5">
          
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Full Name</label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input 
                id="settings-name-input"
                type="text" 
                required
                className="w-full pl-9 pr-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Email Address (Read-only)</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input 
                id="settings-email-input"
                type="email" 
                disabled
                className="w-full pl-9 pr-3.5 py-2 border border-gray-150 dark:border-zinc-800 rounded-xl bg-gray-100 dark:bg-zinc-950 text-xs font-semibold text-gray-400 dark:text-zinc-500 cursor-not-allowed"
                value={email}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input 
                  id="settings-phone-input"
                  type="text" 
                  placeholder="+91 XXXXX XXXXX"
                  className="w-full pl-9 pr-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Neighborhood</label>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input 
                  id="settings-neighborhood-input"
                  type="text" 
                  className="w-full pl-9 pr-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-1 border-t border-gray-50 dark:border-zinc-800/80 pt-4">
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <ShieldAlert className="h-3.5 w-3.5 text-red-500" /> Emergency Alert Contact
            </label>
            <input 
              id="settings-emergency-input"
              type="text" 
              placeholder="Primary relative phone or contact description..."
              className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
            />
          </div>

          {/* Preferences checkboxes */}
          <div className="space-y-3 pt-3 border-t border-gray-50 dark:border-zinc-800/80">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Privacy Preferences</span>
            <div className="flex items-center gap-2.5 text-xs font-semibold text-gray-600 dark:text-zinc-300">
              <input type="checkbox" id="pref-leaderboard" className="rounded" defaultChecked />
              <label htmlFor="pref-leaderboard">Publish my impact score on ward leaderboards</label>
            </div>
            <div className="flex items-center gap-2.5 text-xs font-semibold text-gray-600 dark:text-zinc-300">
              <input type="checkbox" id="pref-emails" className="rounded" defaultChecked />
              <label htmlFor="pref-emails">Send me monthly municipal action summary reports</label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-4 border-t border-gray-50 dark:border-zinc-800/80">
            <button 
              id="logout-btn-settings"
              type="button" 
              onClick={onLogout}
              className="px-4 py-2 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 font-bold rounded-xl text-xs flex items-center gap-1 hover:bg-red-100 transition-colors"
            >
              <LogOut className="h-4 w-4" /> Sign Out Account
            </button>

            <button
              id="save-settings-btn"
              type="submit"
              disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow transition-all"
            >
              {saving ? (
                <span className="h-3 w-3 border border-white border-t-transparent rounded-full animate-spin"></span>
              ) : (
                <>
                  <Check className="h-4 w-4" /> Save Profile Changes
                </>
              )}
            </button>
          </div>

          {saveSuccess && (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-xl text-center">
              ✓ Profile configurations updated successfully!
            </div>
          )}

        </form>
      </div>

      {/* Database Maintenance Option */}
      <div className="max-w-xl mx-auto bg-white dark:bg-zinc-900 border border-red-100 dark:border-red-950/30 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-red-50 dark:border-red-950/20 bg-red-50/20 dark:bg-red-950/5">
          <h4 className="text-xs font-bold text-red-600 dark:text-red-400 flex items-center gap-1.5 uppercase tracking-wider">
            <Database className="h-4 w-4" /> Database Maintenance
          </h4>
          <p className="text-[10px] text-gray-400 dark:text-zinc-500 mt-1 font-semibold">
            Clean out existing mock data or reset your database back to a fully pristine, blank-slate state.
          </p>
        </div>
        <div className="p-5 space-y-4">
          <p className="text-xs text-gray-600 dark:text-zinc-400 font-medium">
            Since database records are stored permanently in your personal Cloud Firestore database instance, previously generated mock items will persist until explicitly deleted. Use the action below to instantly wipe existing mock data.
          </p>

          {!confirmPurge ? (
            <button
              id="purge-db-btn"
              type="button"
              onClick={() => setConfirmPurge(true)}
              className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow"
            >
              <Trash2 className="h-4 w-4" /> Purge & Clean All Mock Data
            </button>
          ) : (
            <div className="p-4 bg-red-50/50 dark:bg-red-950/10 border border-red-200 dark:border-red-950/30 rounded-xl space-y-3">
              <p className="text-xs text-red-700 dark:text-red-400 font-semibold text-center">
                ⚠ Are you absolutely sure? This will permanently delete all issues, feed posts, volunteer events, and emergency alerts from your database.
              </p>
              <div className="flex gap-2">
                <button
                  id="confirm-purge-btn"
                  type="button"
                  disabled={purging}
                  onClick={handlePurgeDatabase}
                  className="flex-1 py-2 bg-red-600 hover:bg-red-700 disabled:bg-red-800 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all shadow"
                >
                  {purging ? (
                    <>
                      <span className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                      Purging...
                    </>
                  ) : (
                    "Yes, Purge Everything!"
                  )}
                </button>
                <button
                  id="cancel-purge-btn"
                  type="button"
                  disabled={purging}
                  onClick={() => setConfirmPurge(false)}
                  className="flex-1 py-2 bg-gray-200 hover:bg-gray-300 dark:bg-zinc-800 dark:hover:bg-zinc-750 dark:text-zinc-300 text-gray-700 font-bold rounded-lg text-xs transition-all"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {purgeSuccess && (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-xl text-center">
              ✓ Database cleaned! All mock-up issues, feed posts, events, and alerts have been purged, and your user score has been reset to 0.
            </div>
          )}

          {purgeError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold rounded-xl text-left whitespace-pre-wrap">
              ❌ {purgeError}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
