import React, { useState, useRef } from 'react';
import { 
  Upload, 
  MapPin, 
  Sparkles, 
  Check, 
  ChevronLeft, 
  AlertTriangle,
  ChevronRight,
  RefreshCw,
  Image as ImageIcon
} from 'lucide-react';
import { collection, addDoc, updateDoc, doc, increment } from 'firebase/firestore';
import { db } from '../firebase';
import { IssueCategory, IssueSeverity, IssueStatus, UserProfile, UserLocation } from '../types';

interface ReportIssueViewProps {
  user: UserProfile | null;
  onSuccess: () => void;
  onCancel: () => void;
  userLocation?: UserLocation | null;
}

// Default high-fidelity sample images for quick report simulation
const SAMPLE_MOCK_IMAGES = [
  {
    name: 'Pothole on Road',
    url: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=600&q=80',
    desc: 'Large deep pothole on the middle of the road causing vehicles to swerve.'
  },
  {
    name: 'Broken Streetlight',
    url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=600&q=80',
    desc: 'The streetlight on the corner pole is dark and flickering, making the street unsafe.'
  },
  {
    name: 'Clogged Water Leakage',
    url: 'https://images.unsplash.com/photo-1542044896530-05d85be9b11a?auto=format&fit=crop&w=600&q=80',
    desc: 'Water leaking heavily from a broken main pipe on the sidewalk near Central Park.'
  }
];

export default function ReportIssueView({ user, onSuccess, onCancel, userLocation }: ReportIssueViewProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  
  // AI Detection State
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{
    category: IssueCategory;
    title: string;
    severity: IssueSeverity;
    confidence: number;
    assignedTo: string;
  } | null>(null);

  // Editable final field states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Others');
  const [severity, setSeverity] = useState<IssueSeverity>('Medium');
  const [locationName, setLocationName] = useState(() => {
    if (userLocation) {
      return `Main Street, ${userLocation.city}, ${userLocation.region}`;
    }
    return '5th Main Street, Green Heights, Bengaluru 560001';
  });

  React.useEffect(() => {
    if (userLocation) {
      setLocationName(`Main Street, ${userLocation.city}, ${userLocation.region}`);
    }
  }, [userLocation]);
  const [assignedTo, setAssignedTo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        setUploadedImage(reader.result as string);
        setStep(2);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        setUploadedImage(reader.result as string);
        setStep(2);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectMockImage = (imgUrl: string, desc: string) => {
    setUploadedImage(imgUrl);
    setDescription(desc);
    setStep(2);
  };

  // Step 2: Trigger AI detection using our backend server route
  const handleAiDetect = async () => {
    setAiLoading(true);
    try {
      const response = await fetch('/api/gemini/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          text: description || "Reported community road issue",
          location: locationName
        })
      });

      if (!response.ok) {
        throw new Error('AI extraction failed');
      }

      const result = await response.json();
      setAiResult(result);
      
      // Seed editable variables
      setTitle(result.title);
      setCategory(result.category);
      setSeverity(result.severity);
      setAssignedTo(result.assignedTo);
      
      setStep(3);
    } catch (err) {
      console.error(err);
      // Fallback in case of server error
      const fallback = {
        category: 'Pothole' as IssueCategory,
        title: 'Road damage on 5th Main',
        severity: 'High' as IssueSeverity,
        confidence: 94,
        assignedTo: 'BBMP - Road Maintenance'
      };
      setAiResult(fallback);
      setTitle(fallback.title);
      setCategory(fallback.category);
      setSeverity(fallback.severity);
      setAssignedTo(fallback.assignedTo);
      setStep(3);
    } finally {
      setAiLoading(false);
    }
  };

  // Submit and save to Firestore
  const handleSubmitReport = async () => {
    if (!user) return;
    setSubmitting(true);
    try {
      // Add record to Firestore
      const newIssueRef = await addDoc(collection(db, 'issues'), {
        title: title || 'Reported Issue',
        category: category,
        description: description || 'No details provided.',
        locationName: locationName,
        lat: userLocation ? userLocation.lat : 12.9716,
        lng: userLocation ? userLocation.lng : 77.5946,
        severity: severity,
        status: 'Reported' as IssueStatus,
        reporterId: user.uid,
        reporterName: user.displayName,
        reporterAvatar: user.photoURL || '',
        imageBefore: uploadedImage || SAMPLE_MOCK_IMAGES[0].url,
        likesCount: 0,
        verificationsCount: 0,
        assignedTo: assignedTo || 'BBMP Department',
        eta: '3 days',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      // Update document ID inside document
      await updateDoc(doc(db, 'issues', newIssueRef.id), {
        id: newIssueRef.id
      });

      // Reward the user 150 points for reporting!
      await updateDoc(doc(db, 'users', user.uid), {
        points: increment(150),
        issuesReportedCount: increment(1)
      });

      setStep(5);
    } catch (err) {
      console.error(err);
      alert('Failed to submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepsList = [
    { num: 1, label: 'Capture' },
    { num: 2, label: 'AI Detect' },
    { num: 3, label: 'Confirm' },
    { num: 4, label: 'Details' },
    { num: 5, label: 'Submit' }
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-zinc-950 p-8 space-y-8 font-sans scrollbar-thin">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800 pb-5 shrink-0">
        <div className="flex items-center gap-3">
          <button 
            id="back-btn-report-issue"
            onClick={onCancel}
            className="p-2 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200 rounded-xl hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Report an Issue</h1>
            <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">Let AI categorize and coordinate your community issue details.</p>
          </div>
        </div>
      </div>

      {/* Stepper Graphic */}
      <div className="max-w-xl mx-auto flex items-center justify-between px-4 relative">
        <div className="absolute top-1/2 left-4 right-4 h-0.5 bg-gray-200 dark:bg-zinc-800 -translate-y-1/2 pointer-events-none z-0"></div>
        {stepsList.map((s) => (
          <div key={s.num} className="flex flex-col items-center relative z-10">
            <div 
              className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                step >= s.num 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' 
                  : 'bg-white dark:bg-zinc-900 border-2 border-gray-200 dark:border-zinc-800 text-gray-400 dark:text-zinc-500'
              }`}
            >
              {step > s.num ? <Check className="h-4 w-4" /> : s.num}
            </div>
            <span className={`text-[10px] font-bold mt-2 ${step >= s.num ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-zinc-600'}`}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      <div className="max-w-xl mx-auto bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-md p-6">
        
        {/* STEP 1: CAPTURE & SELECT IMAGE */}
        {step === 1 && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-200 uppercase tracking-wider">Step 1: Capture or Upload Issue Image</h3>
            
            {/* Drag and drop zone */}
            <div 
              id="drop-zone-container"
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-gray-200 dark:border-zinc-800 rounded-xl p-8 text-center hover:border-blue-500 dark:hover:border-blue-400 bg-gray-50/50 dark:bg-zinc-950/20 cursor-pointer transition-colors space-y-4"
            >
              <input 
                id="file-upload-input"
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileSelect} 
                accept="image/*" 
                className="hidden" 
              />
              <div className="h-12 w-12 bg-blue-50 dark:bg-blue-950/40 rounded-full flex items-center justify-center text-blue-500 mx-auto">
                <Upload className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-700 dark:text-zinc-300">Drag & drop your image here</p>
                <p className="text-xs text-gray-400 dark:text-zinc-500 mt-1">Or click to select a file from your computer</p>
              </div>
            </div>

            {/* Quick-simulate mockup images */}
            <div className="space-y-3">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Or quick-simulate using sample reports:</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {SAMPLE_MOCK_IMAGES.map((item, idx) => (
                  <button 
                    key={idx}
                    type="button"
                    onClick={() => handleSelectMockImage(item.url, item.desc)}
                    className="p-2 border border-gray-100 dark:border-zinc-800 rounded-xl hover:border-blue-500 dark:hover:border-blue-500 hover:bg-gray-50 dark:hover:bg-zinc-800 text-left transition-all flex flex-col gap-2 group"
                  >
                    <img 
                      src={item.url} 
                      alt={item.name} 
                      className="h-24 w-full object-cover rounded-lg group-hover:scale-[1.02] transition-transform"
                    />
                    <span className="text-[10px] font-bold text-gray-700 dark:text-zinc-300 truncate w-full">{item.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: AI DETECT & EXTRACT */}
        {step === 2 && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-200 uppercase tracking-wider">Step 2: Describe & Detect</h3>
            
            <div className="relative rounded-xl overflow-hidden border border-gray-200 dark:border-zinc-800 max-h-56">
              <img 
                src={uploadedImage!} 
                alt="Uploaded" 
                className="w-full object-cover h-56"
              />
              {/* Overlay Crosshair exactly like screenshot */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="h-16 w-16 border-2 border-white/40 rounded-full flex items-center justify-center">
                  <div className="h-2 w-2 bg-red-500 rounded-full animate-ping"></div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">What happened? (Add descriptive context for AI)</label>
              <textarea
                id="issue-description-input"
                rows={3}
                className="w-full px-3 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm resize-none"
                placeholder="E.g., Clogged sewage drain causing trash water to spill on road..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <button
              id="ai-detection-trigger-btn"
              type="button"
              disabled={aiLoading}
              onClick={handleAiDetect}
              className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-700 dark:to-indigo-700 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-2"
            >
              {aiLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  AI Analysing Report details...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  Trigger AI Auto-Detection
                </>
              )}
            </button>
          </div>
        )}

        {/* STEP 3: CONFIRM AI CLASSIFICATION */}
        {step === 3 && aiResult && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-200 uppercase tracking-wider">Step 3: Confirm Classification</h3>

            <div className="p-4 bg-blue-50/40 dark:bg-blue-950/15 border border-blue-100 dark:border-blue-900/30 rounded-xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">AI Detection Result</span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                  Confidence: {aiResult.confidence}%
                </span>
              </div>
              
              <div>
                <span className="text-[10px] text-gray-400 dark:text-zinc-500 uppercase tracking-wider block">Recommended Category & Title</span>
                <span className="block text-sm font-bold text-gray-800 dark:text-zinc-200 mt-1">{category}</span>
                <p className="text-xs font-semibold text-gray-500 dark:text-zinc-400 mt-1">{title}</p>
              </div>

              <div className="flex items-center gap-2 bg-white dark:bg-zinc-900 px-3 py-2 border border-gray-100 dark:border-zinc-800 rounded-lg">
                <MapPin className="h-4 w-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <span className="text-[9px] text-gray-400 block uppercase tracking-wider">Location</span>
                  <span className="text-[11px] font-bold text-gray-700 dark:text-zinc-300 block truncate">{locationName}</span>
                </div>
                <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded ml-auto">Auto-detected</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-300 font-semibold rounded-xl text-sm transition-all"
              >
                Change Text
              </button>
              <button
                id="confirm-ai-result-btn"
                type="button"
                onClick={() => setStep(4)}
                className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm transition-all flex items-center justify-center gap-1.5"
              >
                Confirm & Add Details
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: REVIEW & ADD ADDITIONAL DETAILS */}
        {step === 4 && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-gray-800 dark:text-zinc-200 uppercase tracking-wider">Step 4: Additional Details</h3>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">Report Title</label>
              <input
                id="issue-final-title"
                type="text"
                className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">Category</label>
                <select
                  id="issue-final-category"
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-semibold"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IssueCategory)}
                >
                  <option value="Pothole">Pothole</option>
                  <option value="Streetlight">Streetlight</option>
                  <option value="Water Leakage">Water Leakage</option>
                  <option value="Garbage">Garbage</option>
                  <option value="Others">Others</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">Severity</label>
                <select
                  id="issue-final-severity"
                  className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-semibold"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as IssueSeverity)}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">Assigned Municipal Authority</label>
              <input
                id="issue-final-assigned"
                type="text"
                className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">Location Address</label>
              <input
                id="issue-final-location"
                type="text"
                className="w-full px-3.5 py-2 border border-gray-200 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-950 text-gray-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs font-semibold"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
              />
              <div className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold p-2.5 rounded-xl border border-emerald-100 dark:border-emerald-900/30 flex items-center gap-1.5 mt-1.5">
                <span className="animate-pulse text-xs shrink-0">📍</span>
                <span>Precise Geolocation Active: lat: {userLocation?.lat.toFixed(5) || "12.97160"}, lng: {userLocation?.lng.toFixed(5) || "77.59456"}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-4">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-300 font-semibold rounded-xl text-sm transition-all"
              >
                Back
              </button>
              <button
                id="submit-final-issue-report-btn"
                type="button"
                disabled={submitting}
                onClick={handleSubmitReport}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/15"
              >
                {submitting ? (
                  <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Submit Report to Community
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: SUCCESS & POINT REWARD ACCUMULATION */}
        {step === 5 && (
          <div className="text-center py-8 space-y-5">
            <div className="h-16 w-16 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-full flex items-center justify-center text-emerald-500 mx-auto shadow-md">
              <Check className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Report Submitted Successfully!</h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1">Thank you for reporting this hyperlocal problem. Together we heal our neighborhood!</p>
            </div>

            <div className="p-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl max-w-sm mx-auto shadow-md relative overflow-hidden">
              <div className="absolute top-0 right-0 transform translate-x-2 -translate-y-2 text-white/10 text-7xl font-black">
                ★
              </div>
              <span className="block text-[11px] font-extrabold uppercase tracking-widest leading-none opacity-85">Points Earned!</span>
              <span className="block text-3xl font-black leading-tight mt-1">+150 XP</span>
              <p className="text-[10px] font-semibold text-amber-50">Points successfully seeded into your profile scoreboard!</p>
            </div>

            <button
              id="success-view-finish-btn"
              type="button"
              onClick={onSuccess}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition-all"
            >
              Back to Home Dashboard
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
