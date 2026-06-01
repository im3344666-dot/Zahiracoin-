import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Coins, Loader2 } from 'lucide-react';

export default function SpinWheel({ userEmail }: { userEmail?: string }) {
  const [spinning, setSpinning] = useState(false);
  const [degree, setDegree] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const [error, setError] = useState('');

  const handleSpin = async () => {
    if (spinning) return;
    setError('');
    setResult(null);
    setSpinning(true);

    try {
      const res = await fetch('/api/games/spin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail })
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      
      if (!data.success) {
        setError(data.message);
        setSpinning(false);
        return;
      }

      // data.prize is the amount won. We can map prize to a degree segment.
      // Prizes: 0, 5, 10, 20, 50, 100
      const segments = [0, 5, 10, 20, 50, 100];
      const idx = segments.indexOf(data.prize);
      if (idx !== -1) {
        const segmentDegree = 360 / segments.length;
        const targetDeg = idx * segmentDegree + (segmentDegree/2);
        // Spin a few times
        const fullSpins = 360 * 5;
        // The array goes clockwise, so finding the angle means subtracting from 360
        const finalDeg = fullSpins + (360 - targetDeg);
        setDegree(prev => prev + finalDeg);
        
        setTimeout(() => {
          setResult(data.prize);
          setSpinning(false);
        }, 3000);
      } else {
         setSpinning(false);
         setError('Failed to compute spin');
      }
    } catch(e) {
      
      setError('Connection error');
      setSpinning(false);
    }
  };

  const segments = [0, 5, 10, 20, 50, 100];

  return (
    <div className="flex flex-col items-center justify-center p-4 pt-10">
      
      <div className="relative w-64 h-64 mb-10">
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 bg-slate-800 text-white flex items-center justify-center font-bold rotate-180 z-10" style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }}></div>
        
        <motion.div 
          animate={{ rotate: degree }}
          transition={{ duration: 3, ease: 'easeOut' }}
          className="w-full h-full rounded-full border-8 border-slate-800 overflow-hidden relative shadow-2xl bg-white"
        >
           {segments.map((num, i) => {
             const angle = 360 / segments.length;
             return (
               <div 
                 key={i}
                 className={`absolute inset-0 flex flex-col items-center justify-start py-4 font-bold text-lg`}
                 style={{
                   transform: `rotate(${i * angle}deg)`,
                   transformOrigin: '50% 50%',
                   background: `conic-gradient(from ${i * angle - angle/2}deg, ${i % 2 === 0 ? '#f59e0b' : '#3b82f6'} ${angle}deg, transparent 0)`
                 }}
               >
                 <span className="text-white drop-shadow-md z-10 transform" style={{ transform: 'translateY(10px) rotate(-90deg)'}}>{num}</span>
               </div>
             )
           })}
           {/* Center pin */}
           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 bg-white rounded-full z-20 shadow-inner border-4 border-slate-800"></div>
        </motion.div>
      </div>

      {error && <p className="text-rose-500 font-bold mb-4">{error}</p>}
      
      {result !== null && (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="mb-6 p-4 bg-emerald-100 border border-emerald-300 rounded-xl text-center">
            <h3 className="font-bold text-emerald-800">You won {result} coins!</h3>
        </motion.div>
      )}

      <button 
        onClick={handleSpin}
        disabled={spinning}
        className="bg-purple-600 disabled:bg-slate-400 hover:bg-purple-700 text-white font-bold py-4 px-12 rounded-full shadow-lg active:scale-95 transition-all text-xl flex items-center gap-2"
      >
        {spinning ? <Loader2 className="animate-spin" /> : 'SPIN FOR 10 COINS'}
      </button>

      <p className="text-slate-500 text-sm mt-6 text-center px-6">
        Every spin costs 10 coins. Prizes map to random amounts. Fair play guaranteed.
      </p>
    </div>
  )
}
