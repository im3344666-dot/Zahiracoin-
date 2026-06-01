import { formatCoinBalance } from '../utils/formatters';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Wallet, Bitcoin, ArrowRight, AlertCircle, Hash, QrCode, ArrowLeft } from 'lucide-react';

interface WithdrawProps {
  balance: number;
  zhcPrice?: number;
  userName?: string;
  userEmail?: string;
  onWithdraw: (amount: number, title: string, method: string, id: string, trxId: string) => boolean;
  cryptoBalances?: Record<string, number>;
  onBack?: () => void;
}

export default function Withdraw({ balance, zhcPrice = 1, cryptoBalances, userName, userEmail, onWithdraw, onBack }: WithdrawProps) {
  const [activeTab, setActiveTab] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [network, setNetwork] = useState('Polygon');
  const [walletAddress, setWalletAddress] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [wallets, setWallets] = useState<any[]>([]);
  const [isLoadingWallets, setIsLoadingWallets] = useState(true);

  const COIN_RATE = 28000; // 28000 coins = 1 USDC

  useEffect(() => {
    const fetchWallets = async () => {
      try {
        const res = await fetch(`/api/wallets?t=${Date.now()}`);
        const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
        let loadedWallets = [];
        if (data.success && data.data) {
          loadedWallets = data.data;
        }
        
        const allWallets = [
          ...loadedWallets
        ];
        
        setWallets(allWallets);
        if (allWallets.length > 0) {
          setActiveTab(allWallets[0].id);
        }
      } catch (e) {
        
      } finally {
        setIsLoadingWallets(false);
      }
    };
    fetchWallets();
  }, []);

  const handleWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');
    setSuccess('');

    const numUsdc = parseFloat(amount.replace(/,/g, ''));
    
    if (isNaN(numUsdc) || numUsdc <= 0) {
      setError('Please enter a valid amount.');
      return;
    }

    const numCoins = numUsdc; // The user works with raw asset quantities now!

    const selectedWallet = wallets.find(w => w.id === activeTab);
    const isZHC = activeWalletName 
      ? (activeWalletName.toLowerCase().includes('zahira') || 
         activeWalletName.toLowerCase().includes('zhc') || 
         activeWalletName.toLowerCase().includes('zhr'))
      : false;
    const hasUsdcFee = isZHC;
    const currentBal = isZHC 
      ? (balance || (cryptoBalances && cryptoBalances['Zahiracoin']) || 0) 
      : ((cryptoBalances && (cryptoBalances[activeTab] ?? cryptoBalances[activeWalletName])) || 0);
    
    if (numUsdc > currentBal) {
      setError(`Insufficient ${activeWalletName === 'ZHC' ? 'ZHR' : activeWalletName === 'ZHC Wallet' ? 'ZHR Wallet' : activeWalletName} balance. You have ${currentBal}.`);
      return;
    }

    // If ZHC, check for USDC fee
    if (hasUsdcFee) {
        const usdcBal = (cryptoBalances && cryptoBalances['USDC']) || 0;
        if (usdcBal < 2) {
            setError('Insufficient USDC balance for withdrawal fee (2 USDC required).');
            return;
        }
    }

    // Minimums
    if (numUsdc < 0) {
      setError(`Minimum withdrawal is 0 ${activeWalletName}.`);
      return;
    }

    if (!activeTab) {
      setError('Please select a withdrawal method.');
      return;
    }

    // Form validations
    if (!walletAddress.trim()) {
      setError('Wallet Address is required.');
      return;
    }

    // Show confirmation dialog instead of submitting immediately
    setShowConfirm(true);
  };

  const confirmWithdraw = async () => {
    setShowConfirm(false);
    setError('');
    setSuccess('');
    setIsSubmitting(true);
    
    const selectedWallet = wallets.find(w => w.id === activeTab);
    const methodName = selectedWallet ? selectedWallet.name : activeTab;
    
    const numUsdc = parseFloat(amount.replace(/,/g, ''));
    const numCoins = numUsdc;
    
    const title = `Withdraw Asset (${methodName} ${network})`;
    
    const withdrawId = Date.now().toString();
    const trxId = 'WTH-' + Date.now() + Math.floor(Math.random()*1000);
    onWithdraw(numCoins, title, methodName, withdrawId, trxId);
    
    try {
      const res = await fetch('/api/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: withdrawId,
          trxId: trxId,
          amount: numCoins,
          method: methodName,
          accountName: network,
          accountNumber: walletAddress,
          cryptoAddress: walletAddress,
          userName,
          userEmail
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccess('Withdrawal request submitted successfully! It will be processed shortly.');
        setAmount('');
        setWalletAddress('');
      } else {
        setError(data.message || 'An error occurred processing your request.');
      }
    } catch (err: any) {
      setError('Connection error: ' + (err.message || String(err)));
    } finally {
      setIsSubmitting(false);
      window.dispatchEvent(new CustomEvent('refresh-user'));
    }
  };

  const activeWalletName = wallets.find(w => w.id === activeTab)?.name || activeTab;
  const isZHC = activeWalletName 
    ? (activeWalletName.toLowerCase().includes('zahira') || 
       activeWalletName.toLowerCase().includes('zhc') || 
       activeWalletName.toLowerCase().includes('zhr'))
    : false;
  const hasUsdcFee = isZHC;
  const currentBal = isZHC 
    ? (balance || (cryptoBalances && cryptoBalances['Zahiracoin']) || 0) 
    : ((cryptoBalances && (cryptoBalances[activeTab] ?? cryptoBalances[activeWalletName])) || 0);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="p-5 overflow-y-auto pb-24 h-full scrollbar-hide"
    >
      <div className="mb-6 flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 rounded-full transition-colors active:bg-slate-200">
            <ArrowLeft size={24} />
          </button>
        )}
        <div>
          <h1 className="text-2xl font-bold text-slate-900 mb-0.5">Withdraw Funds</h1>
          <p className="text-slate-500 text-sm">Send your funds to an external wallet or account.</p>
        </div>
      </div>



      <div className="mb-6">
        <h3 className="font-bold text-slate-700 mb-3 text-sm tracking-wide">1. Select Asset</h3>
        {isLoadingWallets ? (
           <p className="text-sm text-slate-500 bg-slate-100 p-4 rounded-xl text-center">Loading methods...</p>
        ) : wallets.filter(w => w.withdrawEnabled !== false).length === 0 ? (
           <p className="text-sm text-slate-500 bg-slate-100 p-4 rounded-xl text-center">No coin listing please wait</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
            {wallets.filter(w => w.withdrawEnabled !== false).map((w, idx) => {
              const isActive = activeTab === w.id;
              return (
                <button
                  key={w.id + '-wth-' + idx}
                  type="button"
                  onClick={() => { 
                    setActiveTab(w.id); 
                    setError(''); 
                    setSuccess('');
                    setNetwork('Polygon');
                  }}
                  className={`flex-1 flex flex-col items-center justify-center p-3 rounded-lg transition-all ${
                    isActive ? `bg-emerald-500 text-white shadow-md` : 'text-slate-500 hover:bg-white hover:text-slate-800'
                  }`}
                >
                  {w.iconUrl ? (
                    <img src={w.iconUrl} alt={w.name} className="w-5 h-5 object-contain rounded mb-1.5" />
                  ) : (
                    <Bitcoin size={20} className="mb-1.5" />
                  )}
                  <span className="text-[10px] sm:text-xs font-semibold truncate w-full px-1">{w.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activeTab && wallets.find(w => w.id === activeTab && w.withdrawEnabled !== false) ? (
        <>
            <div className="mb-6">
                {/* Available Balance Display */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200 mb-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-2 text-slate-500 font-bold tracking-tight uppercase text-xs">
                    <Wallet size={16} /> Available {activeWalletName} Balance
                  </div>
                  <p className="text-3xl font-black text-slate-900 tracking-tight">
                    {formatCoinBalance(currentBal)} <span className="text-sm font-bold text-slate-400">{activeWalletName}</span>
                  </p>
                </div>
            
                {/* Threshold Warnings */}
                <div className="mb-6">
                    {currentBal < 0 ? (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex gap-3 text-amber-800 text-xs items-start shadow-sm">
                        <AlertCircle size={18} className="shrink-0 text-amber-500 mt-0.5 animate-pulse" />
                        <div>
                            <span className="font-extrabold block text-amber-900 uppercase tracking-wider text-[10px] mb-1">Below Minimum Threshold</span>
                            <p className="font-medium text-amber-700/90 leading-relaxed">
                                Your available balance of <span className="font-bold">{formatCoinBalance(currentBal)} {activeWalletName}</span> is below the minimum withdrawal requirement of <span className="font-bold">0.00 {activeWalletName}</span>. Please increase your balance before requesting a withdrawal.
                            </p>
                        </div>
                    </div>
                    ) : currentBal < 0 ? (
                    <div className="bg-indigo-50 border border-indigo-150 rounded-2xl p-4 flex gap-3 text-indigo-800 text-xs items-start shadow-sm">
                        <AlertCircle size={18} className="shrink-0 text-indigo-500 mt-0.5" />
                        <div>
                            <span className="font-extrabold block text-indigo-950 uppercase tracking-wider text-[10px] mb-1">Near Minimum Limit Warning</span>
                            <p className="font-medium text-indigo-700/90 leading-relaxed">
                                Your balance is close to the minimum withdrawal limit of <span className="font-bold">0.00 {activeWalletName}</span>. Keep this in mind when specifying the amount to withdraw. Available: <span className="font-bold">{formatCoinBalance(currentBal)} {activeWalletName}</span>.
                            </p>
                        </div>
                    </div>
                    ) : null}
                </div>
            </div>
            
            <form onSubmit={handleWithdraw} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 pl-1">Withdraw Amount</label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="Enter amount"
                      className="w-full bg-white font-mono border border-slate-200 text-slate-900 text-lg rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 block p-3.5 transition-all outline-none shadow-sm"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <span className="text-xs font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded-md flex flex-col justify-center">
                        <span>{activeWalletName}</span>
                        {isZHC && amount && !isNaN(parseFloat(amount)) && (
                           <span className="text-[9px] text-emerald-600">≈ ${(parseFloat(amount) * zhcPrice).toFixed(2)}</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
        
                <AnimatePresence mode="popLayout">
                    <motion.div 
                       key="crypto"
                       initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}
                       className="space-y-4"
                    >
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 pl-1">Network</label>
                        <div className="relative">
                          <select
                            value={network}
                            onChange={(e) => setNetwork(e.target.value)}
                            className="w-full bg-white border border-slate-200 text-slate-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 block p-3.5 transition-all outline-none shadow-sm appearance-none"
                          >
                            <option value="Polygon">Polygon Mainnet</option>
                          </select>
                        </div>
                      </div>
        
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 pl-1">Wallet Address</label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <QrCode size={18} className="text-slate-400" />
                          </div>
                          <input
                            type="text"
                            value={walletAddress}
                            onChange={(e) => setWalletAddress(e.target.value)}
                            placeholder="Enter destination address"
                            className="w-full font-mono text-xs bg-white border border-slate-200 text-slate-900 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 block pl-10 p-3.5 transition-all outline-none shadow-sm"
                          />
                        </div>
                      </div>
                    </motion.div>
                </AnimatePresence>
        
                <button 
                  type="submit"
                  disabled={!activeTab || isSubmitting}
                  className="w-full mt-6 flex items-center justify-center gap-2 p-4 rounded-xl text-white font-bold bg-amber-500 hover:bg-amber-400 shadow-lg shadow-amber-500/20 transition-transform active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 text-amber-950"
                >
                  Submit Request <ArrowRight size={18} />
                </button>
            </form>
        </>
      ) : activeTab && (
          <div className="mt-4 p-4 bg-red-50 text-red-600 text-sm font-bold text-center rounded-xl border border-red-100">
            No coin listing please wait
          </div>
      )}


      {error && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="bg-red-50 border border-red-200 rounded-xl p-3 flex gap-3 text-red-600 text-sm mb-6 items-start shadow-sm">
           <AlertCircle size={18} className="shrink-0 mt-0.5" />
           <p className="leading-tight font-medium">{error}</p>
        </motion.div>
      )}

      {success && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center mb-6 shadow-sm">
           <div className="w-12 h-12 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
             <Wallet size={24} />
           </div>
           <h3 className="text-emerald-700 font-bold mb-1">Success!</h3>
           <p className="text-emerald-600/80 text-sm font-medium">{success}</p>
        </motion.div>
      )}

      <AnimatePresence>
        {showConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden"
            >
              <div className="p-5 border-b border-slate-100">
                <h3 className="text-lg font-bold text-slate-900">Confirm Withdrawal</h3>
                <p className="text-sm text-slate-500">Please review your transfer details.</p>
              </div>
              <div className="p-5 space-y-3 bg-slate-50 border-b border-slate-100">
                <div className="flex justify-between items-center text-sm">
                   <span className="text-slate-500 font-medium">Asset</span>
                   <span className="font-bold text-slate-900 capitalize">{activeWalletName}</span>
                </div>
              <div className="flex justify-between items-center text-sm">
                   <span className="text-slate-500 font-medium">Amount</span>
                   <span className="font-bold text-slate-900">{amount} {activeWalletName}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                   <span className="text-slate-500 font-medium">Network Fee</span>
                  <span className="font-bold text-rose-600">2.00 {hasUsdcFee ? 'USDC' : activeWalletName}</span>
                </div>
                {hasUsdcFee && (
                  <div className="text-[10px] text-rose-500 font-medium text-right -mt-2 italic">
                    Fee will be deducted from your USDC balance
                  </div>
                )}
                <div className="flex justify-between items-center text-sm border-t border-slate-200/60 pt-2 mt-1">
                   <span className="text-slate-500 font-bold">Net Receive</span>
                   <span className="font-black text-emerald-600">
                     {hasUsdcFee 
                       ? parseFloat(amount).toFixed(2) 
                       : (parseFloat(amount) - 2).toFixed(2)
                     } {isZHC ? 'ZHR' : activeWalletName}
                   </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500 font-medium">Network</span>
                  <span className="font-bold text-slate-900">{network}</span>
                </div>
                <div className="flex flex-col gap-1 text-sm mt-2 border-t border-slate-200/60 pt-2">
                  <span className="text-slate-500 font-medium text-xs">Address</span>
                  <span className="font-mono text-xs text-slate-900 break-all bg-white p-2 rounded border border-slate-100 shadow-sm">{walletAddress}</span>
                </div>
              </div>
              <div className="p-4 flex gap-3">
                <button 
                  type="button"
                  onClick={() => setShowConfirm(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="button"
                  onClick={confirmWithdraw}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-500/20 active:scale-95 transition-transform disabled:opacity-50 disabled:active:scale-100"
                >
                  {isSubmitting ? 'Processing...' : 'Confirm'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

