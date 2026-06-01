import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PlaySquare, Gift, X, Loader2, PlayCircle, Trophy, Plus, Settings, Video, Globe } from 'lucide-react';

interface WatchAdProps {
  onEarn: (amount: number, title: string) => void;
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
        fetch('/api/ads/active'),
        fetch(`/api/ads/my/${encodeURIComponent(userEmail)}`)
      ]);
      const dataActive = await resActive.json();
      const dataMy = await resMy.json();
      if (dataActive.success) setAvailableAds(dataActive.data);
      if (dataMy.success) setMyAds(dataMy.data);
    } catch(e) {
      console.error(e);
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
        const res = await fetch('/api/ads/watch', {
           method: 'POST',
           headers: { 'Content-Type': 'application/json' },
           body: JSON.stringify({ email: userEmail, adId: originalAd.id })
        });
        const data = await res.json();
        if (data.success) {
           onEarn(data.reward, `Watched: ${originalAd.title}`);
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
       const res = await fetch('/api/ads/create', {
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
       const data = await res.json();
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
         <h1 className="text-2xl font-bold text-slate-900 mb-4">Advertisements</h1>
         <div className="flex gap-2">
            <button 
              onClick={() => setActiveTab('watch')}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${activeTab === 'watch' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              Watch & Earn
            </button>
            <button 
              onClick={() => setActiveTab('create')}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${activeTab === 'create' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              Advertise UI
            </button>
            <button 
              onClick={() => setActiveTab('my_ads')}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${activeTab === 'my_ads' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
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
                 availableAds.map((ad) => (
                    <div key={ad.id} className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 flex items-center justify-between relative overflow-hidden group">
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
           </div>
        )}

        {activeTab === 'create' && (
           <div>
              <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 mb-6">
                 <h2 className="text-indigo-900 font-bold mb-2">Promote Your Content</h2>
                 <p className="text-indigo-700 text-sm mb-3">Want more views on your website, app, or video? Create an ad campaign! Cost is <b>2 Coins per View</b>.</p>
                 <div className="text-xs bg-indigo-200/50 p-2 rounded text-indigo-800 font-medium font-mono">
                    Your Balance: {balance} Coins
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
                       className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    />
                 </div>
                 <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Target URL / Link</label>
                    <input 
                       type="url" 
                       required 
                       value={formUrl} onChange={(e) => setFormUrl(e.target.value)}
                       placeholder="https://yourwebsite.com" 
                       className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    />
                 </div>
                 <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Description</label>
                    <textarea 
                       required minLength={10} maxLength={100}
                       value={formDesc} onChange={(e) => setFormDesc(e.target.value)}
                       placeholder="A short description of what you are promoting..." 
                       className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all h-20 resize-none"
                    ></textarea>
                 </div>
                 <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Total Views (Hits)</label>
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
                    <div className="mt-2 text-right text-xs font-bold text-slate-500">
                       Total Cost: <span className="text-rose-500 text-sm">{parseInt(formHits, 10)*2 || 0} Coins</span>
                    </div>
                 </div>

                 {formError && <p className="text-rose-500 font-bold text-sm text-center bg-rose-50 p-2 rounded">{formError}</p>}
                 {formSuccess && <p className="text-emerald-600 font-bold text-sm text-center bg-emerald-50 p-2 rounded">{formSuccess}</p>}

                 <button 
                    type="submit" 
                    disabled={formLoading || balance < (parseInt(formHits, 10)*2)}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2"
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
                    <Globe className="mx-auto text-slate-300 mb-3" size={48} />
                    <p className="text-slate-500 font-medium mb-4">You haven't created any campaigns.</p>
                    <button onClick={() => setActiveTab('create')} className="bg-indigo-100 text-indigo-700 font-bold py-2 px-6 rounded-lg">Create One Now</button>
                 </div>
              ) : (
                 myAds.map((ad) => (
                    <div key={ad.id} className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4">
                       <div className="flex justify-between items-start mb-3">
                          <div>
                             <h3 className="text-slate-800 font-bold">{ad.title}</h3>
                             <p className="text-xs text-slate-500 mt-0.5 max-w-[200px] truncate">{ad.url}</p>
                          </div>
                          <div>
                            {ad.active && ad.currentHits < ad.totalHits ? (
                               <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">Active</span>
                            ) : (
                               <span className="text-[10px] uppercase tracking-wider font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded">Completed</span>
                            )}
                          </div>
                       </div>
                       
                       <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                          <div className="flex justify-between text-xs font-bold text-slate-500 mb-2">
                             <span>Progress</span>
                             <span className="text-indigo-600">{ad.currentHits} / {ad.totalHits} Views</span>
                          </div>
                          <div className="w-full bg-slate-200 rounded-full h-1.5">
                             <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, Math.round((ad.currentHits/ad.totalHits) * 100))}%` }}></div>
                          </div>
                       </div>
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
                   <div className="bg-gray-800 px-3 py-1.5 rounded-full flex items-center gap-2">
                      <Loader2 size={14} className="text-gray-400 animate-spin" />
                      <span className="text-sm font-medium text-white">{timeLeft}s</span>
                   </div>
                   <button onClick={closeEarly} className="w-8 h-8 flex items-center justify-center rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/30">
                     <X size={16} />
                   </button>
                 </div>
               ) : (
                 <button onClick={claimReward} className="bg-emerald-500 hover:bg-emerald-400 text-gray-950 px-4 py-1.5 rounded-full text-sm font-bold shadow-lg shadow-emerald-500/20 animate-pulse">
                   Collect Coins
                 </button>
               )}
            </div>
            
            <div className="flex-1 right-0 left-0 bg-white relative block text-center">
               <iframe 
                 src={activeAd.url?.startsWith('http') ? activeAd.url : `https://${activeAd.url}`} 
                 className="w-full h-full border-none object-contain"
                 title="Ad Content"
                 sandbox="allow-scripts allow-same-origin"
               />
               
               {adStatus === 'completed' && (
                  <div className="absolute inset-0 bg-black/80 flex items-center justify-center backdrop-blur-sm z-20">
                     <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-gray-900 border border-emerald-500/30 p-8 rounded-3xl max-w-sm text-center shadow-2xl">
                        <div className="w-20 h-20 bg-emerald-500/20 rounded-full mx-auto flex items-center justify-center border-2 border-emerald-500 mb-4">
                           <Gift size={36} className="text-emerald-400" />
                        </div>
                        <h2 className="text-2xl font-bold text-white mb-1">Action Complete!</h2>
                        <p className="text-emerald-400 font-medium mb-6">+{activeAd.reward || 1} Coins credited instantly.</p>
                        <button onClick={claimReward} className="w-full bg-emerald-500 text-gray-950 py-3 rounded-xl font-bold text-lg hover:bg-emerald-400 transition-colors">
                          Close & Claim
                        </button>
                     </motion.div>
                  </div>
               )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
