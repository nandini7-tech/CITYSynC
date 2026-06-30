import React, { useState, useEffect } from 'react';
import { Users, Calendar, MapPin, Award, Check, Plus, X, Globe, Heart } from 'lucide-react';
import { UserProfile, VolunteerEvent } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, onSnapshot, query, orderBy, doc, addDoc, updateDoc, arrayUnion, arrayRemove, increment } from 'firebase/firestore';

interface VolunteerFeedViewProps {
  user: UserProfile | null;
}

export default function VolunteerFeedView({ user }: VolunteerFeedViewProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [events, setEvents] = useState<VolunteerEvent[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states for organizing event
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newDescription, setNewDescription] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'volunteer_events'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const eventsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as VolunteerEvent));
      setEvents(eventsList);
      setLoading(false);
    }, (error) => {
      setLoading(false);
      handleFirestoreError(error, OperationType.LIST, 'volunteer_events');
    });

    return () => unsubscribe();
  }, [user]);

  const handleJoinEvent = async (event: VolunteerEvent) => {
    if (!user) return;
    const hasJoined = event.joinedUsers?.includes(user.uid) || false;
    const eventRef = doc(db, 'volunteer_events', event.id);

    try {
      if (hasJoined) {
        await updateDoc(eventRef, {
          joinedUsers: arrayRemove(user.uid),
          joinedCount: Math.max(0, event.joinedCount - 1)
        });
        // Deduct points from user profile
        await updateDoc(doc(db, 'users', user.uid), {
          points: increment(-event.rewardPoints)
        });
      } else {
        await updateDoc(eventRef, {
          joinedUsers: arrayUnion(user.uid),
          joinedCount: event.joinedCount + 1
        });
        // Add points to user profile
        await updateDoc(doc(db, 'users', user.uid), {
          points: increment(event.rewardPoints)
        });
      }
    } catch (error) {
      console.error('Error joining volunteer event:', error);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newTitle || !newLocation) return;

    try {
      const newEvRef = await addDoc(collection(db, 'volunteer_events'), {
        title: newTitle,
        organizer: user.displayName || 'Citizen Volunteer',
        date: newDate || 'Saturday, Jul 11',
        time: newTime || '10:00 AM',
        location: newLocation,
        description: newDescription || 'No detailed description provided yet.',
        rewardPoints: 150,
        joinedCount: 1,
        maxAttendees: 20,
        joinedUsers: [user.uid],
        createdAt: new Date().toISOString()
      });

      await updateDoc(doc(db, 'volunteer_events', newEvRef.id), {
        id: newEvRef.id
      });

      // Reward the creator with 150 XP points
      await updateDoc(doc(db, 'users', user.uid), {
        points: increment(150)
      });

      setShowCreateModal(false);
      
      // Clear inputs
      setNewTitle('');
      setNewLocation('');
      setNewDescription('');
      setNewDate('');
      setNewTime('');
    } catch (error) {
      console.error('Error creating volunteer event:', error);
      alert('Failed to organize event.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-zinc-950 p-8 space-y-8 font-sans scrollbar-thin">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800 pb-5 shrink-0 gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            Volunteer Cleanup Drives
            <Users className="h-5 w-5 text-blue-500" />
          </h1>
          <p className="text-xs text-gray-400 dark:text-zinc-500">Participate in cleanups, plant saplings, and perform water audits with local experts.</p>
        </div>

        {user && (
          <button 
            id="create-volunteer-event-btn"
            onClick={() => setShowCreateModal(true)}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-blue-500/15"
          >
            <Plus className="h-4 w-4" /> Organize Event
          </button>
        )}
      </div>

      {/* Grid of Volunteer Cards */}
      {loading ? (
        <div className="text-center py-12 text-xs font-semibold text-gray-400 dark:text-zinc-500">
          Syncing live cleanup drives...
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-12 text-xs font-semibold text-gray-400 dark:text-zinc-500">
          No cleanup drives organized yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((ev) => {
            const hasJoined = user ? ev.joinedUsers?.includes(user.uid) : false;
            return (
              <div 
                key={ev.id} 
                className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl p-5 flex flex-col justify-between hover:shadow-md transition-all h-[320px]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-blue-600 bg-blue-50 dark:bg-blue-950/35 px-2 py-0.5 rounded uppercase tracking-wider">
                      Drive Event
                    </span>
                    <span className="text-[10px] font-bold text-amber-500 flex items-center gap-0.5">
                      <Award className="h-3.5 w-3.5 fill-amber-500" /> +{ev.rewardPoints} XP Reward
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-extrabold text-gray-800 dark:text-zinc-200 line-clamp-1">{ev.title}</h3>
                    <span className="text-[10px] text-gray-400 font-semibold block mt-1">Organized by {ev.organizer}</span>
                  </div>

                  <p className="text-xs text-gray-500 dark:text-zinc-400 line-clamp-3 leading-relaxed font-semibold">
                    {ev.description}
                  </p>

                  {/* Date and Place blocks */}
                  <div className="space-y-1.5 text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-gray-400 shrink-0" />
                      <span>{ev.date} • {ev.time}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-red-500 shrink-0" />
                      <span className="truncate">{ev.location}</span>
                    </div>
                  </div>
                </div>

                {/* Attendance metrics and Join buttons */}
                <div className="border-t border-gray-100 dark:border-zinc-800/80 pt-4 flex items-center justify-between mt-4">
                  <div className="text-left leading-none">
                    <span className="text-xs font-black text-gray-800 dark:text-zinc-100 block">
                      {ev.joinedCount || 0} / {ev.maxAttendees || 20}
                    </span>
                    <span className="text-[9px] font-semibold text-gray-400">Volunteers Joined</span>
                  </div>

                  {user && (
                    <button
                      id={`join-volunteer-btn-${ev.id}`}
                      onClick={() => handleJoinEvent(ev)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        hasJoined
                          ? 'bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/30'
                          : 'bg-blue-600 hover:bg-blue-700 text-white shadow shadow-blue-500/10'
                      }`}
                    >
                      {hasJoined ? <Check className="h-4 w-4" /> : null}
                      {hasJoined ? 'Joined Event' : 'Join Event'}
                    </button>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* CREATE EVENT MODAL DIALOG */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button 
              id="close-organize-event-modal"
              onClick={() => setShowCreateModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <h2 className="text-base font-black text-gray-900 dark:text-white">Organize a Volunteer Drive</h2>
              <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">Call your neighbors to solve a localized problem collaboratively.</p>
            </div>

            <form onSubmit={handleCreateEvent} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Drive Title</label>
                <input 
                  id="event-title-input"
                  type="text" 
                  required
                  placeholder="E.g., Park Cleanup Walk"
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Date</label>
                  <input 
                    id="event-date-input"
                    type="text" 
                    placeholder="E.g., Saturday, July 11"
                    className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Time</label>
                  <input 
                    id="event-time-input"
                    type="text" 
                    placeholder="E.g., 9:00 AM - 11:30 AM"
                    className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Location Address</label>
                <input 
                  id="event-location-input"
                  type="text" 
                  required
                  placeholder="E.g., 3rd Cross Sidewalk near Metro"
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Description Details</label>
                <textarea 
                  id="event-desc-input"
                  rows={3}
                  placeholder="Explain what sweepers/gear are needed..."
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-xs font-semibold text-gray-800 dark:text-zinc-200 focus:outline-none resize-none"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                />
              </div>

              <button
                id="submit-volunteer-event-btn"
                type="submit"
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm shadow transition-all flex items-center justify-center gap-1.5"
              >
                Organize Cleanup Drive (+150 XP)
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
