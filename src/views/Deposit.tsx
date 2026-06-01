import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Copy, Wallet, QrCode } from 'lucide-react';

interface DepositProps {
  userName?: string;
  userEmail?: string;
  onDeposit: (amount: number, method: string, trxId: string, senderAccount: string, id: string) => boolean;
  onBack: () => void;
}

export default function Deposit({ userName, userEmail, onDeposit, onBack }: DepositProps) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [trxId, setTrxId] = useState('');
  const [senderAccount, setSenderAccount] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [wallets, setWallets] = useState<any[]>([]);
  const [isLoadingWallets, setIsLoadingWallets] = useState(true);

  const COIN_RATE = 28000;
  const selectedWallet = wallets.find(w => w.id === method);
  const selectedWalletName = selectedWallet?.name || 'Asset';
  const selectedWalletAddress = selectedWallet?.address || 'Address not configured';

  useEffect(() => {
    const fetchWallets = async () => {
      try {
        const res = await fetch(`/api/wallets?t=${Date.now()}`);
        const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
        if (data.success && data.data) {
          setWallets(data.data);
          if (data.data.length > 0) {
            setMethod(data.data[0].id);
          }
        }
      } catch (e) {
        
      } finally {
        setIsLoadingWallets(false);
      }
    };
    fetchWallets();
  }, []);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!trxId.trim()) {
      setError('Please provide a Transaction Hash (TxID) to verify.');
      return;
    }
    
    if (!method) {
      setError('Please select a payment method/wallet.');
      return;
    }
    
    setIsLoading(true);
    const depositId = Date.now().toString() + Math.random().toString(36).substring(2, 7);

    const selectedWallet = wallets.find(w => w.id === method);
    const methodName = selectedWallet ? selectedWallet.name : method;

    try {
      const res = await fetch('/api/deposit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: depositId,
          method: methodName,
          trxId,
          userName,
          userEmail
        })
      });
      
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      
      if (!res.ok) {
        setError(data.message || 'Deposit verification failed');
        setIsLoading(false);
        return;
      }
      
      onDeposit(data.amount || 0, methodName, trxId, '', depositId);
      setIsSuccess(true);
      if (data.amount) setAmount(data.amount.toString());
    } catch (err) {
      setError('Network error. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 bg-emerald-50 text-center">
        <motion.div
           initial={{ scale: 0, opacity: 0 }}
           animate={{ scale: 1, opacity: 1 }}
           transition={{ type: "spring", stiffness: 200, damping: 20 }}
           className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 mb-6"
        >
          <CheckCircle2 size={48} strokeWidth={2.5} />
        </motion.div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Deposit Approved!</h2>
        <p className="text-slate-600 mb-8 max-w-[280px]">
          Your deposit of <strong className="text-emerald-600">{amount} {selectedWalletName}</strong> has been auto-verified on the {selectedWallet?.network || 'Polygon'} blockchain and credited to your account instantly!
        </p>
        <button
          onClick={onBack}
          className="w-full max-w-[240px] py-3.5 bg-emerald-600 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 active:scale-95 transition-transform"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="h-full bg-slate-50 flex flex-col pt-12 pb-24 overflow-y-auto">
      <div className="px-5 mb-6 flex items-center gap-3">
        <button onClick={onBack} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 rounded-full transition-colors active:bg-slate-200">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-2xl font-bold tracking-tight text-slate-800">Deposit Crypto</h1>
      </div>

      <div className="mx-5 mb-6 p-4 bg-white rounded-2xl shadow-sm border border-slate-100">
        <h3 className="font-bold text-slate-700 mb-3 text-sm tracking-wide">1. Select Asset & Network</h3>
        {isLoadingWallets ? (
           <p className="text-sm text-slate-500 text-center py-2">Loading networks...</p>
        ) : wallets.filter(w => w.depositEnabled !== false).length === 0 ? (
           <p className="text-sm text-slate-500 text-center py-2">No coin listing please wait</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {wallets.filter(w => w.depositEnabled !== false).map((w, idx) => (
              <button
                key={w.id + '-dep-' + idx}
                type="button"
                onClick={() => setMethod(w.id)}
                className={`py-3 text-xs font-bold rounded-lg border-2 transition-all flex items-center justify-center gap-2 ${
                  method === w.id
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                    : 'border-slate-100 bg-white text-slate-500 hover:border-slate-200'
                }`}
              >
                {w.iconUrl ? (
                  <img src={w.iconUrl} alt={w.name} className="w-4 h-4 object-contain rounded" />
                ) : (
                  <Wallet size={16} />
                )}
                {w.name}
              </button>
            ))}
          </div>
        )}
        
        {method && wallets.find(w => w.id === method && w.depositEnabled !== false) ? (
          <div className="mt-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col items-center text-center">
                     <QrCode size={32} className="text-slate-400 mb-2" />
                     <p className="text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Deposit Wallet Address</p>
                     <div className="flex items-center justify-center gap-2 w-full mt-1 bg-white p-2 border border-slate-200 rounded">
                        <div className="font-mono text-xs text-slate-800 break-all select-all flex-1 text-left line-clamp-2">{selectedWalletAddress}</div>
                        <button type="button" onClick={() => handleCopy(selectedWalletAddress)} className="text-emerald-600 p-2 shrink-0 hover:bg-emerald-100 rounded transition-colors">
                            <Copy size={16} />
                        </button>
                     </div>
                     
                     <p className="text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider mt-3.5">Network</p>
                     <div className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-full border border-indigo-100 font-mono">
                        {selectedWallet?.network || 'Polygon'} (Blockchain)
                     </div>
      
                     <p className="text-[10px] text-amber-600 mt-3.5 font-semibold px-2">To avoid loss of funds, send only the selected asset via {selectedWallet?.network || 'Polygon'} network to this address.</p>
                </div>
          </div>
        ) : method && (
          <div className="mt-4 p-4 bg-red-50 text-red-600 text-sm font-bold text-center rounded-xl border border-red-100">
            No coin listing please wait
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="px-5 flex flex-col gap-5">
        {error && (
          <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between ml-1 leading-none mb-1">
            <label className="text-sm font-bold text-slate-700">2. Transaction Hash (TxID)</label>
            <span className="text-[10px] font-black text-indigo-500 bg-indigo-50 px-1.5 py-0.5 rounded uppercase tracking-tighter">{selectedWallet?.network || 'Polygon'} Network</span>
          </div>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              <CheckCircle2 size={18} />
            </span>
            <input
              type="text"
              required
              value={trxId}
              onChange={(e) => setTrxId(e.target.value)}
              placeholder={`Paste ${selectedWallet?.network || 'Polygon'} Transaction Hash here`}
              className="w-full pl-11 pr-4 py-4 bg-white border border-slate-200 rounded-2xl font-mono text-sm focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 shadow-sm transition-all"
            />
          </div>
          <p className="text-[10px] text-slate-400 ml-1 italic font-medium">Automatic system will detect deposited amount from blockchain.</p>
        </div>

        <button
          type="submit"
          disabled={isLoading || !method}
          className="w-full mt-2 py-4 bg-slate-900 border-b-4 border-slate-950 text-white rounded-2xl font-bold shadow-lg shadow-slate-900/20 disabled:bg-slate-700 disabled:border-slate-800 transition-all active:translate-y-1 active:border-b-0 flex items-center justify-center gap-2 tracking-wide"
        >
          {isLoading ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              <span>Verifying Blockchain...</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={20} />
              <span>Confirm & Credit Deposit</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
