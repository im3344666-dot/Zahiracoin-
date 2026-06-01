import { formatCoinBalance } from '../utils/formatters';
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, RefreshCw, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, ShieldCheck, Zap, Layers } from 'lucide-react';

interface LiveTransactionsProps {
  onBack: () => void;
}

export default function LiveTransactions({ onBack }: LiveTransactionsProps) {
  const [liveTxs, setLiveTxs] = useState<any[]>([]);
  const [liveFilter, setLiveFilter] = useState<'all' | 'deposit' | 'withdrawal'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(5);

  const fetchLiveTxs = async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/transactions/live?t=${Date.now()}`);
      const data = await res.json();
      if (data.success && data.data) {
        setLiveTxs(data.data);
      }
    } catch (e) {
      // safe fallback
    } finally {
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  useEffect(() => {
    fetchLiveTxs();
    const interval = setInterval(fetchLiveTxs, 8000);
    return () => clearInterval(interval);
  }, []);

  // Reset pagination limit when filter changes
  useEffect(() => {
    setVisibleCount(5);
  }, [liveFilter]);

  const getRelativeTime = (isoString: string) => {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    if (diffSecs < 10 || isNaN(diffSecs)) return 'Just now';
    if (diffSecs < 60) return `${diffSecs}s ago`;
    const diffMins = Math.floor(diffSecs / 60);
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return new Date(isoString).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const filteredTxs = liveTxs.filter(tx => {
    if (liveFilter === 'all') return true;
    return tx.type === liveFilter;
  });

  // Calculate live stats
  const totalVolume = liveTxs.reduce((acc, curr) => acc + curr.amount, 0);
  const depositCount = liveTxs.filter(tx => tx.type === 'deposit').length;
  const withdrawCount = liveTxs.filter(tx => tx.type === 'withdrawal').length;

  return (
    <div className="h-full bg-slate-50 flex flex-col pt-12 pb-28 overflow-y-auto">
      {/* Header */}
      <div className="px-5 mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 rounded-full transition-colors active:bg-slate-200">
            <ArrowLeft size={24} />
          </button>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-800 flex items-center gap-2">
              Live Transactions
            </h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Real-time Platform Feed</p>
          </div>
        </div>

        <button 
          onClick={fetchLiveTxs} 
          disabled={refreshing}
          className="p-2.5 bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 rounded-xl transition-all hover:shadow-xs active:scale-95 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={18} className={refreshing ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Online Beacon Dashboard Card */}
      <div className="px-5 mb-6">
        <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-3xl p-5 shadow-lg border border-slate-800 relative overflow-hidden">
          {/* Subtle background glow */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-10 -left-10 w-44 h-44 bg-indigo-500/10 rounded-full blur-3xl" />

          <div className="flex items-center justify-between mb-4 relative z-10">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="text-[10px] font-black tracking-wider text-emerald-400 uppercase">Live Node Active</span>
            </div>
            <div className="flex items-center gap-1 bg-white/10 px-2.5 py-1 rounded-lg border border-white/5 text-[9px] font-bold text-slate-300">
              <ShieldCheck size={12} className="text-emerald-400" /> Secure SSL
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 relative z-10">
            <div className="bg-white/5 border border-white/5 rounded-2xl p-3">
              <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider mb-1">Live Volume</span>
              <span className="text-sm font-black font-mono tracking-tight text-white">{formatCoinBalance(totalVolume)}</span>
            </div>
            <div className="bg-white/5 border border-white/5 rounded-2xl p-3">
              <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider mb-1">Deposits</span>
              <span className="text-sm font-black font-mono tracking-tight text-emerald-400">+{depositCount} Live</span>
            </div>
            <div className="bg-white/5 border border-white/5 rounded-2xl p-3">
              <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider mb-1">Withdrawals</span>
              <span className="text-sm font-black font-mono tracking-tight text-amber-500">-{withdrawCount} Live</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs / Filter Row */}
      <div className="px-5 mb-4">
        <div className="flex bg-white border border-slate-200 p-1 rounded-xl">
          {(['all', 'deposit', 'withdrawal'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setLiveFilter(filter)}
              className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                liveFilter === filter 
                  ? 'bg-slate-900 text-white shadow-sm' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {filter === 'all' ? 'All Trans' : filter === 'deposit' ? 'Deposits' : 'Withdrawals'}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions Feed List */}
      <div className="px-5 flex-1">
        {filteredTxs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl py-12 px-4 text-center">
            <Layers className="mx-auto text-slate-300 mb-2.5" size={32} />
            <p className="text-slate-500 text-sm font-extrabold">No live transactions found</p>
            <p className="text-slate-400 text-[11px] font-medium mt-1">Connecting to global transfers feed...</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTxs.slice(0, visibleCount).map((tx, idx) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.4) }}
                key={tx.id + '-' + idx} 
                className="flex items-center justify-between p-4 bg-white hover:bg-slate-50/50 rounded-3xl border border-slate-100 transition-all hover:scale-[1.01] shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border ${
                    tx.type === 'deposit' 
                      ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                      : 'bg-amber-50 text-amber-600 border-amber-100'
                  }`}>
                    {tx.type === 'deposit' ? <ArrowDownRight size={20} /> : <ArrowUpRight size={20} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-slate-800 text-sm leading-none">{tx.userName}</span>
                      <span className="text-[9px] text-slate-500 bg-slate-100 border border-slate-200/50 px-2 py-0.5 rounded font-black uppercase tracking-wider">{tx.method}</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-slate-400 font-semibold leading-none">
                      <span className={`w-1.5 h-1.5 rounded-full ${tx.status === 'completed' ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse'}`}></span>
                      <span className="text-[9px] uppercase tracking-wide font-extrabold">{tx.status === 'completed' ? 'Success' : 'Pending'}</span>
                      <span className="text-slate-300">•</span>
                      <span>{getRelativeTime(tx.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <span className={`font-black text-[13px] font-mono tracking-tight block ${
                    tx.type === 'deposit' ? 'text-emerald-600' : 'text-rose-600'
                  }`}>
                    {tx.type === 'deposit' ? '+' : '-'}{formatCoinBalance(tx.amount)}
                  </span>
                  <span className="text-[10px] block text-slate-400 font-extrabold leading-none mt-1">Coins</span>
                </div>
              </motion.div>
            ))}

            {filteredTxs.length > visibleCount && (
              <div className="pt-3 pb-6 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount(prev => prev + 5)}
                  className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-2xl text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95"
                >
                  Show More
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
