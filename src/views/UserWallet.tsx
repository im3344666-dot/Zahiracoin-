import { formatCoinBalance } from '../utils/formatters';
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Wallet, ArrowUpRight, ArrowDownLeft, Bitcoin, DollarSign, History } from 'lucide-react';

interface UserWalletProps {
  balance: number;
  zhcPrice?: number;
  cryptoBalances?: Record<string, number>;
  navigateTo: (view: string) => void;
  onBack: () => void;
}

export default function UserWallet({ balance, zhcPrice = 1, cryptoBalances, navigateTo, onBack }: UserWalletProps) {
  const [wallets, setWallets] = useState<any[]>([]);
  const COIN_RATE = 28000;
  
  useEffect(() => {
    const fetchWallets = async () => {
      try {
        const res = await fetch(`/api/wallets?t=${Date.now()}`);
        const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
        if (data.success && data.data) {
          setWallets(data.data);
        }
      } catch (e) {
        
      }
    };
    fetchWallets();
  }, []);

  // Calculate total usdc estimation
  let totalUsdcValue = 0;
  if (cryptoBalances) {
    Object.keys(cryptoBalances).forEach(key => {
       const val = cryptoBalances[key];
       if (key === 'Zahiracoin') {
           totalUsdcValue += val * zhcPrice;
       } else {
           totalUsdcValue += val; // assuming 1:1 for other tokens for display right now, or just adding them.
       }
    });
  }

  return (
    <div className="h-full bg-slate-50 flex flex-col relative overflow-hidden">
      {/* Header */}
      <div className="bg-slate-900 pt-12 pb-6 px-6 rounded-b-[40px] shadow-xl relative z-20">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-white tracking-tight">My Wallet</h1>
          <button onClick={() => navigateTo('history')} className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition-colors">
            <History size={20} />
          </button>
        </div>
        
        <div className="text-center mb-4">
          <p className="text-slate-400 text-sm font-medium mb-1">Total Estimated Value</p>
          <div className="flex justify-center items-end gap-2">
            <h2 className="text-4xl font-black text-white tracking-tight">{formatCoinBalance(totalUsdcValue)}</h2>
            <span className="text-slate-300 font-medium mb-1">USDC</span>
          </div>
        </div>

        <div className="flex justify-center gap-4 mt-6">
          <button 
            onClick={() => navigateTo('deposit')}
            className="flex flex-col items-center gap-2 group"
          >
            <div className="w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center text-white group-hover:scale-105 transition-transform shadow-lg shadow-emerald-500/30">
              <ArrowDownLeft size={24} />
            </div>
            <span className="text-xs font-bold text-slate-300">Deposit</span>
          </button>
          <button 
            onClick={() => navigateTo('withdraw')}
            className="flex flex-col items-center gap-2 group"
          >
            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-slate-900 group-hover:scale-105 transition-transform shadow-lg shadow-white/10">
              <ArrowUpRight size={24} />
            </div>
            <span className="text-xs font-bold text-slate-300">Withdraw</span>
          </button>
        </div>
      </div>

      {/* Assets List */}
      <div className="flex-1 p-6 overflow-y-auto pb-32">
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">My Assets</h3>
        
        <div className="space-y-3">
          {/* External Crypto Balances */}
          {wallets.map((wallet, i) => {
             const amount = (cryptoBalances && (cryptoBalances[wallet.id] ?? cryptoBalances[wallet.name] ?? cryptoBalances[wallet.name.replace(' (ZHR)', '')])) || 0;
             return (
               <motion.div 
                 key={wallet.id}
                 initial={{ opacity: 0, y: 10 }}
                 animate={{ opacity: 1, y: 0 }}
                 transition={{ delay: i * 0.1 }}
                 className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between hover:border-emerald-200 transition-colors cursor-pointer"
                 onClick={() => navigateTo('withdraw')}
               >
                 <div className="flex items-center gap-3">
                   <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-600 overflow-hidden">
                      {wallet.iconUrl ? (
                        <img src={wallet.iconUrl} alt={wallet.name} className="w-full h-full object-cover" />
                      ) : (
                        <DollarSign size={24} strokeWidth={2.5} />
                      )}
                    </div>
                   <div>
                     <h4 className="font-bold text-slate-900">{wallet.name}</h4>
                     <div className="text-xs text-slate-500 font-medium">{wallet.network || 'External Asset'}</div>
                   </div>
                 </div>
                 <div className="text-right">
                   <div className="font-bold text-slate-900">{formatCoinBalance(amount)}</div>
                   {(wallet.id === 'Zahiracoin' || wallet.name === 'Zahiracoin' || wallet.name.includes('Zahiracoin') || wallet.name.includes('ZHR')) ? (<div className="text-xs text-slate-500 font-medium">≈ ${(amount * zhcPrice).toFixed(2)}</div>) : (<div className="text-xs text-slate-500 font-medium">≈ ${(amount).toFixed(2)}</div>)}
                 </div>
               </motion.div>
             );
          })}


        </div>
      </div>
    </div>
  );
}
