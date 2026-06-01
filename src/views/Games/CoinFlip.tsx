import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Coins, Loader2 } from 'lucide-react';

export default function CoinFlip({ userEmail }: { userEmail?: string }) {
  const [flipping, setFlipping] = useState(false);
  const [side, setSide] = useState<'heads' | 'tails'>('heads');
  const [result, setResult] = useState<'win' | 'lose' | null>(null);
  const [error, setError] = useState('');

  const handleFlip = async () => {
    if (flipping) return;
    setError('');
    setResult(null);
    setFlipping(true);

    try {
      const res = await fetch('/api/games/coinflip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, betSide: side })
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      
      if (!data.success) {
        setError(data.message);
        setFlipping(false);
        return;
      }

      setTimeout(() => {
        setResult(data.outcome === side ? 'win' : 'lose');
        setSide(data.outcome);
        setFlipping(false);
      }, 2000);
    } catch(e) {
      
      setError('Connection error');
      setFlipping(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-4 pt-10">
      
      <div className="relative w-48 h-48 mb-10 perspective-1000">
        <motion.div 
          animate={{ rotateY: flipping ? [0, 360, 720, 1080] : 0 }}
          transition={{ duration: 2, ease: "linear" }}
          className="w-full h-full relative preserve-3d"
        >
            <div className={`absolute inset-0 bg-yellow-400 rounded-full border-8 border-yellow-500 shadow-xl flex items-center justify-center ${side === 'heads' ? 'z-10' : 'opacity-0'}`}>
                <span className="text-4xl font-bold text-yellow-700">HEADS</span>
            </div>
            <div className={`absolute inset-0 bg-slate-300 rounded-full border-8 border-slate-400 shadow-xl flex items-center justify-center ${side === 'tails' ? 'z-10' : 'opacity-0'}`} style={{ transform: 'rotateY(180deg)' }}>
                <span className="text-4xl font-bold text-slate-600">TAILS</span>
            </div>
        </motion.div>
      </div>

      {error && <p className="text-rose-500 font-bold mb-4">{error}</p>}
      
      <div className="flex gap-4 mb-8">
          <button 
             onClick={() => !flipping && setSide('heads')}
             className={`px-6 py-2 rounded-xl font-bold shadow-sm transition-all ${side === 'heads' ? 'bg-yellow-400 text-yellow-900 border-2 border-yellow-500' : 'bg-white text-slate-400 border-2 border-slate-200'}`}
          >
              HEADS
          </button>
          <button 
             onClick={() => !flipping && setSide('tails')}
             className={`px-6 py-2 rounded-xl font-bold shadow-sm transition-all ${side === 'tails' ? 'bg-slate-300 text-slate-700 border-2 border-slate-400' : 'bg-white text-slate-400 border-2 border-slate-200'}`}
          >
              TAILS
          </button>
      </div>

      {result && (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className={`mb-6 p-4 border rounded-xl text-center ${result === 'win' ? 'bg-emerald-100 border-emerald-300' : 'bg-rose-100 border-rose-300'}`}>
            <h3 className={`font-bold ${result === 'win' ? 'text-emerald-800' : 'text-rose-800'}`}>
                You {result}! {result === 'win' ? '+18 coins' : '-10 coins'}
            </h3>
        </motion.div>
      )}

      <button 
        onClick={handleFlip}
        disabled={flipping}
        className="bg-emerald-600 disabled:bg-slate-400 hover:bg-emerald-700 text-white font-bold py-4 px-12 rounded-full shadow-lg active:scale-95 transition-all text-xl flex items-center gap-2"
      >
        {flipping ? <Loader2 className="animate-spin" /> : 'FLIP FOR 10 COINS'}
      </button>

    </div>
  )
}
