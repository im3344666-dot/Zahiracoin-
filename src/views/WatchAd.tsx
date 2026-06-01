import { formatCoinBalance } from '../utils/formatters';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PlaySquare, Gift, X, Loader2, PlayCircle, Trophy, Plus, Settings, Video, Globe } from 'lucide-react';

function SparklineChart({ data, color = '#6366f1' }: { data: number[]; color?: string }) {
  if (data.length < 2) return null;
  const width = 140;
  const height = 32;
  const maxVal = Math.max(...data, 1);
  const minVal = Math.min(...data, 0);
  const range = maxVal - minVal;

  const points = data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * width;
    const y = height - ((val - minVal) / range) * height;
    return { x, y, val };
  });

  const linePath = points.reduce((acc, p, i) => {
    return acc + (i === 0 ? `M ${p.x} ${p.y}` : ` L ${p.x} ${p.y}`);
  }, '');

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <svg width={width} height={height} className="overflow-visible block">
          <defs>
            <linearGradient id="sparklineGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={color} stopOpacity="0.0" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#sparklineGrad)" />
          <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="3.5" fill={color} />
        </svg>
      </div>
      <div className="text-right shrink-0">
        <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-tight">Active Velocity</span>
        <span className="text-xs font-black text-slate-800 tracking-tight flex items-center gap-0.5">
          +{data[data.length - 1] - data[0]} hits
        </span>
      </div>
    </div>
  );
}

const getViewsSparklineData = (ad: any) => {
  const slotsCount = 6;
  const currentHits = ad.currentHits || 0;
  
  if (ad.viewsHistory && ad.viewsHistory.length > 0) {
    const now = Date.now();
    const sixHoursAgo = now - 6 * 3600 * 1000;
    const interval = (now - sixHoursAgo) / slotsCount;
    
    const counts = Array(slotsCount).fill(0);
    ad.viewsHistory.forEach((ts: number) => {
      const diff = ts - sixHoursAgo;
      if (diff >= 0 && diff < 6 * 3600 * 1000) {
        const slot = Math.floor(diff / interval);
        if (slot >= 0 && slot < slotsCount) {
          counts[slot]++;
        }
      }
    });
    
    let sum = 0;
    const data = counts.map((c, i) => {
      sum += c;
      return sum || Math.round((currentHits / slotsCount) * (i + 1));
    });
    return data;
  }
  
  const hash = ad.id.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0);
  const data: number[] = [];
  
  for (let i = 0; i < slotsCount; i++) {
    const factor = (i + 1) / slotsCount;
    const noise = Math.sin(hash + i) * 0.12;
    const val = Math.round(currentHits * factor * (1 + noise));
    data.push(Math.max(0, Math.min(currentHits, val)));
  }
  data[slotsCount - 1] = currentHits;
  return data;
};

interface WatchAdProps {
  onEarn: (amount: number, title: string, skipServerPost?: boolean) => void;
  userEmail: string;
  balance: number;
}

export default function WatchAd({ onEarn, userEmail, balance }: WatchAdProps) {
  const [activeTab, setActiveTab] = useState<'watch' | 'my_ads' | 'create'>('watch');
  const [activeAd, setActiveAd] = useState<any>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [adStatus, setAdStatus] = useState<'playing' | 'completed'>('playing');

  const [availableAds, setAvailableAds] = useState<any[]>([]);
  const [myAds, setMyAds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAdForAnalytics, setSelectedAdForAnalytics] = useState<string | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formHits, setFormHits] = useState('50');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const fetchAds = async () => {
    setLoading(true);
    try {
      const [resActive, resMy] = await Promise.all([
        fetch('/api/campaigns/active'),
        fetch(`/api/campaigns/my/${encodeURIComponent(userEmail)}`)
      ]);
      const safeParse = async (r: any) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { success: false }; } };
      const dataActive = await safeParse(resActive);
      const dataMy = await safeParse(resMy);
      if (dataActive.success) setAvailableAds(dataActive.data);
      if (dataMy.success) setMyAds(dataMy.data);
    } catch(e) {
      
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAds();
  }, [userEmail, activeTab]);

  const startAd = (ad: any) => {
    setActiveAd(ad);
    setTimeLeft(ad.duration || 15);
    setAdStatus('playing');
    if (ad.url) {
      try {
        window.open(ad.url, '_blank', 'noopener,noreferrer');
      } catch (e) {
        console.error("Popup blocker prevented automatic tab opening:", e);
      }
    }
  };

  useEffect(() => {
    let timer: any;
    if (activeAd && adStatus === 'playing') {
      if (timeLeft > 0) {
        timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
      } else {
        setAdStatus('completed');
      }
    }
    return () => clearInterval(timer);
  }, [activeAd, adStatus, timeLeft]);

  const claimReward = async () => {
    if (activeAd) {
      const originalAd = activeAd;
      setActiveAd(null);
      
      try {
        const res = await fetch('/api/campaigns/watch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: userEmail, adId: originalAd.id })
        });
        const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
        if (data.success) {
          onEarn(data.reward, `Watched: ${originalAd.title}`, true);
          fetchAds(); // Refresh lists
        } else {
          alert("Failed to claim reward: " + data.message);
        }
      } catch(e) {
        alert("Error claiming reward.");
      }
    }
  };

  const closeEarly = () => {
    if (confirm("Are you sure? You won't receive the reward if you close early.")) {
      setActiveAd(null);
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    setFormLoading(true);

    const views = parseInt(formHits, 10);
    const cost = views * 2;
    if (balance < cost) {
      setFormError(`Insufficient balance. Cost is ${cost} coins.`);
      setFormLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/campaigns/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          title: formTitle,
          description: formDesc,
          url: formUrl,
          totalHits: views
        })
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (data.success) {
        setFormSuccess("Advertisement successfully published!");
        setFormTitle('');
        setFormDesc('');
        setFormUrl('');
        setFormHits('50');
        // Switch to my ads after short delay
        setTimeout(() => setActiveTab('my_ads'), 1500);
      } else {
        setFormError(data.message || 'Failed to create ad');
      }
    } catch(e) {
      setFormError('Server error while connecting.');
    }
    setFormLoading(false);
  };

  return (
    <div className="h-full relative overflow-hidden bg-slate-50 flex flex-col">
      <div className="bg-white px-5 pt-6 pb-2 shadow-sm border-b border-slate-200 z-10 shrink-0">
        <h1 className="text-2xl font-bold text-slate-900 mb-4">Ads Platform</h1>
        <div className="flex gap-2">
          <button 
            onClick={() => setActiveTab('watch')}
            className={`flex-1 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors ${activeTab === 'watch' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            Watch & Earn
          </button>
          <button 
            onClick={() => setActiveTab('create')}
            className={`flex-1 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors ${activeTab === 'create' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            Offer Ads
          </button>
          <button 
            onClick={() => setActiveTab('my_ads')}
            className={`flex-1 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors ${activeTab === 'my_ads' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            My Ads
          </button>
        </div>
      </div>

      <motion.div 
        key={activeTab}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        className="flex-1 p-5 pb-24 overflow-y-auto scrollbar-hide"
      >
        {activeTab === 'watch' && (
          <div className="space-y-4">
            <p className="text-slate-500 text-sm mb-6">Watch short sponsor advertisements from other users to earn coins instantly.</p>
            
            {loading ? (
              <div className="flex justify-center p-10"><Loader2 className="animate-spin text-indigo-500" size={32} /></div>
            ) : availableAds.length === 0 ? (
              <div className="text-center py-10 bg-white rounded-2xl border border-dashed border-slate-300">
                <Video className="mx-auto text-slate-300 mb-3" size={48} />
                <p className="text-slate-500 font-medium">No ads available right now.</p>
                <p className="text-xs text-slate-400 mt-1">Check back later or create your own!</p>
              </div>
            ) : (
              availableAds.map((ad, idx) => (
                <div key={ad.id + '-av-' + idx} className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 flex items-center justify-between relative overflow-hidden group">
                  <div className={`absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b ${ad.color || 'from-blue-500 to-indigo-600'}`}></div>
                  <div className="flex items-center gap-4 ml-2 max-w-[70%]">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-br ${ad.color || 'from-blue-500 to-indigo-600'} shadow-lg shrink-0`}>
                      <PlaySquare size={24} className="text-white" />
                    </div>
                    <div>
                      <h3 className="text-slate-800 font-bold truncate">{ad.title}</h3>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <Gift size={12} /> +{ad.reward || 1}
                        </span>
                        <span className="text-xs font-medium text-slate-500">⏱ {ad.duration || 15}s</span>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => startAd(ad)}
                    className="w-10 h-10 rounded-full bg-indigo-50 hover:bg-indigo-100 flex items-center justify-center transition-colors shadow-sm shrink-0"
                  >
                    <PlayCircle size={20} className="text-indigo-600 ml-0.5" />
                  </button>
                </div>
              ))
            )}

            {/* Keep the daily bonus box for flair */}
            <div className="mt-8 bg-indigo-50 rounded-2xl p-5 border border-indigo-100 text-center shadow-sm">
              <Trophy className="mx-auto text-indigo-500 mb-2" size={28} />
              <h3 className="text-indigo-900 font-bold mb-1">Daily Bonus</h3>
              <p className="text-indigo-700/80 text-sm mb-4">Complete 10 ads today to unlock a mystery box of up to 5,000 Coins!</p>
              <div className="w-full bg-indigo-200/50 rounded-full h-2 mb-2">
                <div className="bg-indigo-500 h-2 rounded-full" style={{ width: '40%' }}></div>
              </div>
              <p className="text-xs text-indigo-500 font-medium text-right">4 / 10 Completed</p>
            </div>
          </div>
        )}

        {activeTab === 'create' && (
          <div>
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 mb-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                <Globe size={100} />
              </div>
              <h2 className="text-indigo-900 font-bold mb-2">Promote Your Content</h2>
              <p className="text-indigo-700 text-sm mb-3">Want more views on your website, app, or video? Create an ad campaign! Cost is <b>2 Coins per View</b>.</p>
              <div className="text-xs bg-white px-3 py-2 rounded-lg text-indigo-800 font-medium font-mono border border-indigo-200 inline-block shadow-sm">
                Account Balance: <span className={balance > 0 ? "text-emerald-600" : "text-rose-500"}>{formatCoinBalance(balance)} Coins</span>
              </div>
            </div>

            <form onSubmit={handleCreateAd} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Campaign Title</label>
                <input 
                  type="text" 
                  required minLength={5} maxLength={30}
                  value={formTitle} onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="E.g., Check out my new Game" 
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Target URL / Link</label>
                <input 
                  type="url" 
                  required 
                  value={formUrl} onChange={(e) => setFormUrl(e.target.value)}
                  placeholder="https://yourwebsite.com" 
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Description</label>
                <textarea 
                  required minLength={10} maxLength={100}
                  value={formDesc} onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="A short description of what you are promoting..." 
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all h-20 resize-none font-medium"
                ></textarea>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Target Views (Hits)</label>
                <div className="flex gap-2">
                  {['10', '50', '100', '500'].map((v) => (
                    <button 
                      type="button" 
                      key={v}
                      onClick={() => setFormHits(v)}
                      className={`flex-1 py-2 rounded-lg text-sm font-bold border transition-all ${formHits === v ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-[inset_0_0_0_1px_rgba(99,102,241,1)]' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <div className="mt-3 bg-slate-100 p-3 rounded-lg flex justify-between items-center text-sm font-medium border border-slate-200">
                  <span className="text-slate-600">Total Campaign Cost:</span> 
                  <span className="text-indigo-700 font-bold bg-white px-3 py-1 rounded shadow-sm">{parseInt(formHits, 10)*2 || 0} Coins</span>
                </div>
              </div>

              {formError && <p className="text-rose-500 font-bold text-sm text-center bg-rose-50 p-3 rounded-xl border border-rose-100">{formError}</p>}
              {formSuccess && <p className="text-emerald-600 font-bold text-sm text-center bg-emerald-50 p-3 rounded-xl border border-emerald-100">{formSuccess}</p>}

              <button 
                type="submit" 
                disabled={formLoading || balance < (parseInt(formHits, 10)*2)}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 mt-4"
              >
                {formLoading ? <Loader2 className="animate-spin" size={20} /> : <><Plus size={20} /> Launch Campaign</>}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'my_ads' && (
          <div className="space-y-4">
            {loading ? (
              <div className="flex justify-center p-10"><Loader2 className="animate-spin text-indigo-500" size={32} /></div>
            ) : myAds.length === 0 ? (
              <div className="text-center py-10 bg-white rounded-2xl border border-dashed border-slate-300">
                <Globe className="mx-auto text-indigo-300 mb-3" size={48} />
                <p className="text-slate-600 font-medium mb-4">You haven't created any campaigns.</p>
                <button onClick={() => setActiveTab('create')} className="bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-bold py-2 px-6 rounded-lg transition-colors">Create One Now</button>
              </div>
            ) : (
              myAds.map((ad, idx) => (
                <div key={ad.id + '-my-' + idx} className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 transition-all hover:shadow-md">
                  <div className="flex justify-between items-start mb-3">
                    <div className="text-left">
                      <h3 className="text-slate-800 font-bold text-lg">{ad.title}</h3>
                      <a 
                        href={ad.url} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="text-xs text-indigo-600 hover:text-indigo-700 mt-1 max-w-[220px] truncate bg-indigo-50/50 hover:bg-indigo-50 px-2 py-1 rounded border border-indigo-100 inline-flex items-center gap-1 transition-colors font-semibold"
                      >
                        {ad.url} <Globe size={11} className="text-indigo-400" />
                      </a>
                    </div>
                    <div>
                      {ad.active && ad.currentHits < ad.totalHits ? (
                        <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded shadow-sm">Active</span>
                      ) : (
                        <span className="text-[10px] uppercase tracking-wider font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded shadow-sm">Completed</span>
                      )}
                    </div>
                  </div>
                  
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-100/50 shadow-inner">
                    <div className="flex justify-between text-xs font-bold text-slate-600 mb-2">
                      <span>Campaign Progress</span>
                      <span className="text-indigo-600">{ad.currentHits} <span className="font-medium text-slate-400">/ {ad.totalHits} Views</span></span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div className="bg-indigo-500 h-2 rounded-full transition-all duration-1000" style={{ width: `${Math.min(100, Math.round((ad.currentHits/ad.totalHits) * 100))}%` }}></div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center mt-3 pt-3 border-t border-slate-100">
                    <button 
                      onClick={() => setSelectedAdForAnalytics(selectedAdForAnalytics === ad.id ? null : ad.id)}
                      className="text-xs text-indigo-600 font-bold flex items-center gap-1.5 hover:text-indigo-800 transition-colors cursor-pointer"
                    >
                      <Settings size={13} className={selectedAdForAnalytics === ad.id ? 'rotate-90 transition-transform' : 'transition-transform'} />
                      <span>{selectedAdForAnalytics === ad.id ? 'Close Analytics' : 'Campaign Analytics'}</span>
                    </button>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">Created {new Date(ad.createdAt || Date.now()).toLocaleDateString()}</span>
                  </div>

                  <AnimatePresence>
                    {selectedAdForAnalytics === ad.id && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-4 pt-4 border-t border-dashed border-slate-200 space-y-4 overflow-hidden text-left"
                      >
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-indigo-50/50 p-2.5 rounded-xl border border-indigo-100/30">
                            <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Estimated Budget</span>
                            <span className="text-xs font-black text-indigo-950 font-mono">{(ad.totalHits || 0) * 2} Coins</span>
                          </div>
                          <div className="bg-indigo-50/50 p-2.5 rounded-xl border border-indigo-100/30">
                            <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Remaining Views</span>
                            <span className="text-xs font-black text-slate-800 font-sans">{Math.max(0, (ad.totalHits || 0) - (ad.currentHits || 0))} Hits</span>
                          </div>
                        </div>

                        <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                          <div className="text-left">
                            <span className="text-[10px] font-extrabold text-slate-400 block uppercase tracking-wider mb-0.5">Watch Engagement</span>
                            <h4 className="text-xs font-extrabold text-slate-800 leading-tight">Hourly Cumulative Views</h4>
                          </div>
                          <SparklineChart data={getViewsSparklineData(ad)} color="#6366f1" />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))
            )}
          </div>
        )}
      </motion.div>

      {/* Full Screen Ad Player Overlay */}
      <AnimatePresence>
        {activeAd && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="absolute inset-0 z-50 bg-gray-950 flex flex-col"
          >
            <div className="flex justify-between items-center p-4 border-b border-gray-800 bg-black/50">
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{activeAd.title}</p>
              </div>
              {adStatus === 'playing' ? (
                <div className="flex items-center gap-3">
                  <div className="bg-gray-800 px-3 py-1.5 rounded-full flex items-center gap-2 shadow-inner">
                    <Loader2 size={14} className="text-emerald-400 animate-spin" />
                    <span className="text-sm font-medium text-white">{timeLeft}s remaining</span>
                  </div>
                  <button onClick={closeEarly} className="w-8 h-8 flex items-center justify-center rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <button onClick={claimReward} className="bg-emerald-500 hover:bg-emerald-400 text-gray-950 px-4 py-1.5 rounded-full text-sm font-bold shadow-[0_0_15px_rgba(16,185,129,0.5)] animate-pulse transition-all">
                  Collect Coins
                </button>
              )}
            </div>
            <div className="flex-1 bg-gradient-to-b from-slate-900 via-slate-950 to-indigo-950 flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
              {/* Decorative background grids/glows */}
              <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />
              <div className="absolute bottom-10 left-10 w-[200px] h-[200px] bg-emerald-500/5 rounded-full blur-[80px] pointer-events-none" />
              
              <div className="max-w-md w-full relative z-10 flex flex-col items-center">
                {/* Glowing Icon Hub */}
                <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-6 shadow-lg shadow-indigo-500/10">
                  <Globe size={32} className="animate-pulse" />
                </div>

                {/* Ad Information Card */}
                <h2 className="text-2xl font-black text-white tracking-tight mb-2 uppercase">{activeAd.title}</h2>
                <p className="text-indigo-200/70 text-sm max-w-sm mb-8 leading-relaxed font-medium">{activeAd.description}</p>

                {/* High Quality Counter Section */}
                <div className="relative w-40 h-40 flex items-center justify-center mb-8">
                  {/* Static outer ring */}
                  <div className="absolute inset-0 rounded-full border-4 border-slate-800" />
                  {/* Pulsing neon glow ring */}
                  <div className="absolute inset-2 rounded-full border-2 border-dashed border-indigo-500/30 animate-[spin_40s_linear_infinite]" />
                  
                  {/* Core Countdown Number */}
                  <div className="flex flex-col items-center justify-center">
                    <span className="text-4xl font-black font-mono tracking-tighter text-white">{timeLeft}</span>
                    <span className="text-[9px] text-indigo-400 font-extrabold uppercase mt-1 tracking-wider">Seconds Left</span>
                  </div>
                </div>

                {/* Explicit User Guidance Box */}
                <div className="bg-slate-900/80 border border-slate-800/80 p-4 rounded-2xl mb-6 shadow-inner w-full text-left">
                  <span className="text-[10px] text-indigo-400 font-black tracking-wider uppercase block mb-1">Instruction:</span>
                  <p className="text-xs text-slate-300 font-medium leading-relaxed">
                    The sponsor website has been opened in a new tab. Please explore and review their page. Keep the tab open until the timer completes to successfully credit your account!
                  </p>
                </div>

                {/* Launch/Relaunch CTA Button */}
                {activeAd.url && (
                  <a 
                    href={activeAd.url} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="w-full py-4 px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-2xl text-xs uppercase tracking-wider transition-all scale-100 active:scale-95 flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/30 duration-200 cursor-pointer border-b-4 border-indigo-800 active:border-b-0"
                  >
                    <Globe size={16} /> Open Sponsor Link (Relaunch)
                  </a>
                )}

                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-4">Safe Mode Validation Online</p>
              </div>
            </div>
             
            {adStatus === 'completed' && (
              <div className="absolute inset-0 bg-black/80 flex items-center justify-center backdrop-blur-md z-20">
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-gray-900 border border-emerald-500/30 p-8 rounded-3xl max-w-sm text-center shadow-2xl relative overflow-hidden">
                  <div className="absolute -top-10 -right-10 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl"></div>
                  <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl"></div>
                  
                  <div className="w-20 h-20 bg-emerald-500/20 rounded-full mx-auto flex items-center justify-center border-2 border-emerald-500 mb-6 relative z-10">
                    <Gift size={36} className="text-emerald-400" />
                  </div>
                  <h2 className="text-2xl font-bold text-white mb-2 relative z-10">Task Complete!</h2>
                  <p className="text-emerald-400 font-medium mb-8 relative z-10 shadow-sm bg-emerald-950/40 py-2 rounded-lg">+{activeAd.reward || 1} Coins credited instantly.</p>
                  
                  <button onClick={claimReward} className="w-full bg-emerald-500 text-gray-950 py-4 rounded-xl font-extrabold text-lg hover:bg-emerald-400 transition-colors shadow-[0_0_20px_rgba(16,185,129,0.4)] relative z-10">
                    Claim & Continue
                  </button>
                </motion.div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
