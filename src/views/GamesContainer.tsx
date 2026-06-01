import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, Coins, Dices, RotateCcw } from 'lucide-react';
import SpinWheel from './Games/SpinWheel';
import CoinFlip from './Games/CoinFlip';

interface GamesContainerProps {
  balance: number;
  userName?: string;
  userEmail?: string;
  onBack: () => void;
}

export default function GamesContainer({ balance, userEmail, onBack }: GamesContainerProps) {
  const [activeGame, setActiveGame] = useState<string | null>(null);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex flex-col h-full bg-slate-50 relative pb-20 overflow-y-auto w-full"
    >
      <div className="bg-indigo-600 w-full p-4 flex items-center justify-between text-white rounded-b-3xl shadow-lg sticky top-0 z-20">
        <button onClick={() => activeGame ? setActiveGame(null) : onBack()} className="p-2 hover:bg-white/20 rounded-full transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-xl font-bold">{activeGame === 'spin' ? 'Spin to Win' : activeGame === 'coinflip' ? 'Coin Flip' : 'Arcade'}</h1>
        <div className="flex items-center gap-1 font-bold bg-white/20 px-3 py-1.5 rounded-xl">
          <Coins size={16} className="text-amber-300" />
          <span>{balance}</span>
        </div>
      </div>

      <div className="p-4 flex-1">
        <AnimatePresence mode="wait">
          {!activeGame && (
            <motion.div 
              key="menu"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-4"
            >
              <h2 className="text-xl font-bold text-slate-800 mb-6">Play & Earn</h2>

              <button 
                onClick={() => setActiveGame('spin')}
                className="w-full flex items-center p-4 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-[24px] shadow-lg active:scale-95 transition-transform relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:bg-white/20 transition-colors"></div>
                <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mr-4 shadow-inner">
                  <RotateCcw size={32} className="text-amber-200" />
                </div>
                <div className="text-left flex-1 relative z-10">
                  <h3 className="text-xl font-bold mb-1">Spin The Wheel</h3>
                  <p className="text-purple-100 text-sm">Bet 10 coins • Win up to 500</p>
                </div>
              </button>

              <button 
                onClick={() => setActiveGame('coinflip')}
                className="w-full flex items-center p-4 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-[24px] shadow-lg active:scale-95 transition-transform relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:bg-white/20 transition-colors"></div>
                <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mr-4 shadow-inner">
                  <Coins size={32} className="text-yellow-300" />
                </div>
                <div className="text-left flex-1 relative z-10">
                  <h3 className="text-xl font-bold mb-1">Heads or Tails</h3>
                  <p className="text-emerald-100 text-sm">Bet 10 coins • Win 18</p>
                </div>
              </button>
            </motion.div>
          )}

          {activeGame === 'spin' && (
            <motion.div 
              key="spin"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="h-full"
            >
              <SpinWheel userEmail={userEmail} />
            </motion.div>
          )}

          {activeGame === 'coinflip' && (
            <motion.div 
              key="coin"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="h-full"
            >
              <CoinFlip userEmail={userEmail} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
