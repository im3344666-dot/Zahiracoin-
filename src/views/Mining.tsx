import { formatCoinBalance } from '../utils/formatters';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Pickaxe, Loader2, Coins, Clock, ArrowLeft, CheckCircle2, Zap } from 'lucide-react';

interface MiningProps {
  balance: number;
  userName?: string;
  userEmail?: string;
  onEarn: (amount: number, title: string, skipServerPost?: boolean) => void;
  onBack: () => void;
  refreshUser?: () => void;
}

export default function Mining({ balance, userEmail, onEarn, onBack, refreshUser }: MiningProps) {
  const [loading, setLoading] = useState(true);
  const [miningStart, setMiningStart] = useState<number | null>(null);
  const [miningEnd, setMiningEnd] = useState<number | null>(null);
  const [miningBoostAmount, setMiningBoostAmount] = useState(0);
  const [miningRate, setMiningRate] = useState(10);
  
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  // Boost input and feedback
  const [boostInput, setBoostInput] = useState('');
  const [boostLoading, setBoostLoading] = useState(false);
  const [boostStatus, setBoostStatus] = useState('');

  const fetchStatus = async () => {
    try {
      const res = await fetch(`/api/mining/status/${encodeURIComponent(userEmail || '')}?t=${Date.now()}`);
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (data.success) {
        setMiningStart(data.miningStart);
        setMiningEnd(data.miningEnd);
        if (typeof data.miningBoostAmount === 'number') {
          setMiningBoostAmount(data.miningBoostAmount);
        }
        if (typeof data.miningRate === 'number') {
          setMiningRate(data.miningRate);
        }
      }
    } catch(e) {
      
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [userEmail]);

  const handleStartMining = async () => {
    setActionLoading(true);
    setError('');
    try {
      const res = await fetch('/api/mining/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail })
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (data.success) {
        setMiningStart(data.miningStart);
        setMiningEnd(data.miningEnd);
        fetchStatus();
      } else {
        setError(data.message || 'Failed to start mining');
      }
    } catch(e) {
      setError('Connection error');
    }
    setActionLoading(false);
  };

  const handleClaim = async () => {
    setActionLoading(true);
    setError('');
    try {
      const res = await fetch('/api/mining/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail })
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (data.success) {
        onEarn(data.reward, 'Mining Reward', true);
        // Reset local state
        setMiningStart(null);
        setMiningEnd(null);
        // Immediately sync user context & status
        refreshUser?.();
        fetchStatus();
      } else {
        setError(data.message || 'Failed to claim');
      }
    } catch(e) {
      setError('Connection error');
    }
    setActionLoading(false);
  };

  const handleBoostMining = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(boostInput);
    if (isNaN(amount) || amount <= 0) {
      setBoostStatus('Please enter a valid amount');
      return;
    }
    if (amount > balance) {
      setBoostStatus('Insufficient balance');
      return;
    }

    setBoostLoading(true);
    setBoostStatus('');
    try {
      const res = await fetch('/api/mining/boost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, amount })
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (data.success) {
        setBoostStatus('Speed Boost Active! (+10% Annual ROI / Saal Ka 10%)');
        setMiningBoostAmount(data.miningBoostAmount);
        setBoostInput('');
        fetchStatus();
        refreshUser?.();
      } else {
        setBoostStatus(data.message || 'Failed to apply speed boost');
      }
    } catch(e) {
      setBoostStatus('Connection error');
    }
    setBoostLoading(false);
  };

  const isMiningActive = miningStart && miningEnd && miningEnd > currentTime;
  const isMiningFinished = miningStart && miningEnd && miningEnd <= currentTime;

  // Calculate accrued
  let accrued = 0;
  let progress = 0;
  let timeLeft = { h: 0, m: 0, s: 0 };

  if (miningStart && miningEnd) {
    const maxDuration = 24 * 60 * 60 * 1000;
         const elapsed = Math.min(currentTime - miningStart, maxDuration);
         const dailyBoostValue = (miningBoostAmount * 0.10) / 365;
         accrued = (elapsed / maxDuration) * (240 + dailyBoostValue);
         progress = (elapsed / maxDuration) * 100;
    
    if (isMiningActive) {
      let remaining = miningEnd - currentTime;
      timeLeft.h = Math.floor(remaining / (1000 * 60 * 60));
      remaining -= timeLeft.h * 1000 * 60 * 60;
      timeLeft.m = Math.floor(remaining / (1000 * 60));
      remaining -= timeLeft.m * 1000 * 60;
      timeLeft.s = Math.floor(remaining / 1000);
    }
  }

  return (
    <div className="flex flex-col h-full bg-slate-950 relative overflow-y-auto w-full text-white pb-24">
      {/* Header */}
      <div className="bg-slate-900 border-b border-slate-800 w-full p-4 flex items-center justify-between sticky top-0 z-20">
        <button onClick={onBack} className="p-2 hover:bg-white/10 rounded-full transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-xl font-bold font-mono tracking-wider text-emerald-400">Cloud Mining</h1>
        <div className="flex items-center gap-1 font-bold bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
          <Coins size={16} className="text-emerald-400" />
          <span>{balance.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 })}</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col p-6 items-center">
        <div className="mb-10 text-center">
            <h2 className="text-2xl font-bold mb-2">Passive Income</h2>
            <p className="text-slate-400 text-sm">Start the miner and let it run for 24 hours. Earn up to 240 coins daily.</p>
        </div>

        {loading ? (
            <div className="flex-1 flex items-center justify-center">
                <Loader2 className="animate-spin text-emerald-500" size={48} />
            </div>
        ) : (
           <div className="w-full max-w-sm flex flex-col items-center">
              
              {/* Mining Visualization UI */}
              <div className="relative w-64 h-64 mb-10 flex items-center justify-center">
                 {/* Outer ring */}
                 <svg className="absolute inset-0 w-full h-full -rotate-90">
                    <circle cx="128" cy="128" r="120" stroke="#1e293b" strokeWidth="8" fill="none" />
                    <circle 
                        cx="128" cy="128" r="120" 
                        stroke="#10b981" strokeWidth="8" fill="none" 
                        strokeDasharray={2 * Math.PI * 120}
                        strokeDashoffset={2 * Math.PI * 120 * (1 - progress / 100)}
                        className="transition-all duration-1000 ease-linear"
                    />
                 </svg>
                 
                 <div className="absolute inset-0 m-4 rounded-full bg-slate-900 border border-slate-800 flex flex-col items-center justify-center shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] z-10 overflow-hidden">
                    {/* Animate slightly if active */}
                    <motion.div 
                       animate={{ 
                         rotate: isMiningActive ? [0, -5, 5, 0] : 0, 
                         scale: isMiningActive ? [1, 1.05, 1] : 1 
                       }}
                       transition={{ repeat: Infinity, duration: 2 }}
                       className="mb-2"
                    >
                       <Pickaxe size={48} className={isMiningActive ? "text-emerald-400" : "text-slate-600"} />
                    </motion.div>
                    
                    <div className="text-3xl font-bold font-mono tracking-tight">
                       {formatCoinBalance(accrued)}
                    </div>
                    <div className="text-xs text-emerald-500 font-bold tracking-widest uppercase mt-1">
                       Coins Mined
                    </div>
                 </div>

                 {/* Glow effect if active */}
                 {isMiningActive && (
                    <div className="absolute inset-0 rounded-full shadow-[0_0_50px_rgba(16,185,129,0.3)] pointer-events-none mt-2"></div>
                 )}
              </div>

              {/* Status Info */}
              <div className="w-full bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-xl mb-6">
                 {isMiningActive ? (
                    <div className="flex justify-between items-center text-center">
                        <div>
                            <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Time Remaining</p>
                            <p className="text-xl font-bold font-mono text-emerald-400">
                                {String(timeLeft.h).padStart(2, '0')}:{String(timeLeft.m).padStart(2, '0')}:{String(timeLeft.s).padStart(2, '0')}
                            </p>
                        </div>
                        <div className="w-px h-10 bg-slate-800"></div>
                        <div>
                            <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Mining Rate</p>
                            <p className="text-xl font-bold font-mono text-emerald-400">{miningRate} / hr</p>
                        </div>
                    </div>
                 ) : isMiningFinished ? (
                    <div className="text-center">
                        <CheckCircle2 size={32} className="text-emerald-500 mx-auto mb-2" />
                        <p className="text-lg font-bold text-white">Mining Complete!</p>
                        <p className="text-sm text-slate-400">Your 24-hour mining cycle has finished.</p>
                    </div>
                 ) : (
                    <div className="flex justify-between items-center text-center">
                        <div>
                            <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Status</p>
                            <p className="text-md font-bold text-amber-500">Miner Idle</p>
                        </div>
                        <div className="w-px h-10 bg-slate-800"></div>
                        <div>
                            <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Your Base Rate</p>
                            <p className="text-md font-bold font-mono text-emerald-400">{miningRate} / hr</p>
                        </div>
                    </div>
                 )}
              </div>

              {/* Actions */}
              {error && <p className="text-rose-500 font-bold mb-4 text-center text-sm">{error}</p>}
              
              {!miningStart && !miningEnd && (
                 <button 
                   onClick={handleStartMining}
                   disabled={actionLoading}
                   className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-lg shadow-[0_0_20px_rgba(16,185,129,0.4)] transition-all flex justify-center items-center gap-2 active:scale-95"
                 >
                   {actionLoading ? <Loader2 size={24} className="animate-spin" /> : <><Pickaxe size={24} /> Start Mining</>}
                 </button>
              )}

              {isMiningActive && (
                 <button 
                   onClick={handleClaim}
                   disabled={actionLoading || accrued < 0.16} // need at least ~1 min equivalent
                   className="w-full py-4 bg-slate-800 text-emerald-500 border border-emerald-500/30 rounded-xl font-bold text-lg hover:bg-slate-700 transition-all flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                 >
                   {actionLoading ? <Loader2 size={24} className="animate-spin" /> : 'Claim Early'}
                 </button>
              )}

              {isMiningFinished && (
                 <button 
                   onClick={handleClaim}
                   disabled={actionLoading}
                   className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-extrabold text-lg shadow-[0_0_20px_rgba(16,185,129,0.6)] transition-all flex justify-center items-center gap-2 active:scale-95 animate-pulse"
                 >
                   {actionLoading ? <Loader2 size={24} className="animate-spin text-slate-950" /> : 'Claim Rewards'}
                 </button>
              )}

              {/* Speed Boost Section */}
              <div className="w-full bg-slate-900 rounded-3xl p-5 border border-slate-800/80 shadow-2xl mt-8">
                 <div className="flex items-center gap-2.5 mb-3">
                    <div className="p-2 bg-amber-500/10 text-amber-500 rounded-xl">
                       <Zap size={20} className="fill-amber-500" />
                    </div>
                    <div className="text-left">
                       <h3 className="font-bold text-white text-sm">Boost Mining Speed</h3>
                       <p className="text-[10px] text-slate-400">Add coins to speed up. Earn an extra +10% annual return (Saal Ka 10%).</p>
                    </div>
                 </div>

                 <div className="grid grid-cols-2 gap-2 bg-slate-950/60 p-3 rounded-2xl border border-slate-800/40 mb-4">
                    <div className="text-left">
                       <span className="text-[10px] text-slate-400 block font-semibold">Active Boost</span>
                       <span className="text-[15px] font-black font-mono text-amber-500">+{miningBoostAmount.toLocaleString()} <span className="text-[10px] font-semibold text-slate-500">Coins</span></span>
                    </div>
                    <div className="text-right">
                       <span className="text-[10px] text-slate-400 block font-semibold">Extra Earnings (Saal Ka 10%)</span>
                       <span className="text-[14px] font-black font-mono text-emerald-400">+{((miningBoostAmount * 0.10) / 365).toLocaleString(undefined, {maximumFractionDigits:4})} <span className="text-[10px] font-semibold text-slate-500">Coins/24h</span></span>
                    </div>
                 </div>

                 <form onSubmit={handleBoostMining} className="space-y-3">
                    <div className="relative">
                       <input 
                         type="number"
                         value={boostInput}
                         onChange={(e) => setBoostInput(e.target.value)}
                         placeholder="Coins to boost..."
                         className="w-full bg-slate-950 border border-slate-850 focus:outline-none focus:border-amber-500/80 focus:ring-1 focus:ring-amber-500/80 text-sm py-2.5 pl-3.5 pr-14 rounded-xl font-bold text-white transition-all text-left"
                         disabled={boostLoading}
                       />
                       <button
                         type="button"
                         onClick={() => setBoostInput(String(Math.floor(balance)))}
                         className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] bg-amber-500/10 text-amber-500 border border-amber-500/30 font-extrabold px-1.5 py-1 rounded-lg hover:bg-amber-500/20 active:scale-95 transition-all cursor-pointer"
                       >
                         MAX
                       </button>
                    </div>

                    {/* Quick values helper */}
                    <div className="flex gap-1.5 justify-between">
                       {[100, 500, 1000, 5000].map(val => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setBoostInput(String(val))}
                            className="flex-1 py-1 px-0.5 bg-slate-950 border border-slate-800/60 hover:border-amber-500/30 text-[10px] rounded-lg font-bold text-slate-400 hover:text-white hover:bg-slate-900 transition-all cursor-pointer"
                          >
                            +{val}
                          </button>
                       ))}
                    </div>

                    {boostStatus && (
                       <p className={`text-[11px] text-center font-bold px-2 py-1 rounded-lg ${
                         boostStatus.includes('Active') || boostStatus.includes('success') 
                           ? 'text-emerald-400 bg-emerald-500/5' 
                           : 'text-rose-400 bg-rose-500/5'
                       }`}>
                          {boostStatus}
                       </p>
                    )}

                    <button 
                      type="submit"
                      disabled={boostLoading || !boostInput || Number(boostInput) <= 0}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs uppercase tracking-wider shadow-[0_0_15px_rgba(245,158,11,0.25)] hover:shadow-[0_0_20px_rgba(245,158,11,0.4)] disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {boostLoading ? <Loader2 size={16} className="animate-spin text-slate-950" /> : <><Zap size={15} className="fill-slate-950 animate-bounce" /> Boost Speed Now</>}
                    </button>
                 </form>
              </div>

           </div>
        )}
      </div>
    </div>
  );
}
