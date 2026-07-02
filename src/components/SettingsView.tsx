import React, { useState } from 'react';
import { User, Phone, MapPin, Mail, ShieldAlert, Check, LogOut, Bell } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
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

      <div className="max-w-xl mx-auto clay-card overflow-hidden">
        
        {/* Banner with avatar */}
        <div className="h-28 bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-700 dark:to-indigo-700 relative">
          <div className="absolute -bottom-6 left-6 flex items-center gap-3">
            <img 
              src={user?.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user?.uid}`} 
              alt={user?.displayName} 
              className="h-16 w-16 rounded-full border-4 border-white dark:border-zinc-900 bg-white dark:bg-zinc-800 shadow"
            />
            <div className="mb-1">
              <h3 className="text-sm font-black text-white leading-none">{user?.displayName}</h3>
              <span className="text-[10px] text-blue-100 font-bold mt-1 block">Joined Community June 2026</span>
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
                className="w-full pl-9 pr-3.5 py-2 clay-input text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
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
                className="w-full pl-9 pr-3.5 py-2 border border-gray-150 dark:border-zinc-800 rounded-xl bg-gray-100 dark:bg-zinc-950 text-xs font-semibold text-gray-400 dark:text-zinc-500 cursor-not-allowed opacity-60"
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
                  className="w-full pl-9 pr-3.5 py-2 clay-input text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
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
                  className="w-full pl-9 pr-3.5 py-2 clay-input text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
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
              className="w-full px-3.5 py-2 clay-input text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
            />
          </div>

          {/* Preferences checkboxes */}
          <div className="space-y-3 pt-3 border-t border-gray-50 dark:border-zinc-800/80">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Privacy Preferences</span>
            <div className="flex items-center gap-2.5 text-xs font-semibold text-gray-600 dark:text-zinc-300">
              <input type="checkbox" id="pref-leaderboard" className="rounded text-blue-600 focus:ring-blue-500" defaultChecked />
              <label htmlFor="pref-leaderboard">Publish my impact score on ward leaderboards</label>
            </div>
            <div className="flex items-center gap-2.5 text-xs font-semibold text-gray-600 dark:text-zinc-300">
              <input type="checkbox" id="pref-emails" className="rounded text-blue-600 focus:ring-blue-500" defaultChecked />
              <label htmlFor="pref-emails">Send me monthly municipal action summary reports</label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-4 border-t border-gray-50 dark:border-zinc-800/80">
            <button 
              id="logout-btn-settings"
              type="button" 
              onClick={onLogout}
              className="px-4 py-2 bg-red-100 hover:bg-red-200 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-bold rounded-xl text-xs flex items-center gap-1 transition-all shadow-sm border border-red-200 dark:border-red-900/30"
            >
              <LogOut className="h-4 w-4" /> Sign Out Account
            </button>

            <button
              id="save-settings-btn"
              type="submit"
              disabled={saving}
              className="px-6 py-2 clay-btn-primary text-xs flex items-center gap-1.5 transition-all"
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
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-xl text-center shadow-inner">
              ✓ Profile configurations updated successfully!
            </div>
          )}

        </form>
      </div>

    </div>
  );
}
