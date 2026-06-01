import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Coins, ShieldCheck, Zap } from 'lucide-react';

interface LandingProps {
  onGetStarted: () => void;
}

export default function Landing({ onGetStarted }: LandingProps) {
  return (
    <div className="flex flex-col h-full bg-slate-900 text-white relative overflow-hidden font-sans">
      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-full h-[50dvh] bg-gradient-to-b from-indigo-600/40 to-transparent pointer-events-none"></div>
      <div className="absolute -top-32 -right-32 w-96 h-96 bg-emerald-500/20 blur-[100px] rounded-full"></div>
      <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-purple-500/20 blur-[100px] rounded-full"></div>

      <div className="flex-1 flex flex-col justify-between relative z-10 px-6 py-12 hide-scrollbar overflow-y-auto">
        
        {/* Header / Logo */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 mb-12"
        >
          <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/30">
             <Coins className="text-white" size={24} />
          </div>
          <span className="font-extrabold text-xl tracking-tight">Reward<span className="text-indigo-400">Hub</span></span>
        </motion.div>

        {/* Hero Content */}
        <div className="flex-1 flex flex-col justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1 }}
              className="mb-8 relative"
            >
              {/* Main Image / Graphic */}
              <div className="relative w-full aspect-square max-w-[280px] mx-auto">
                  <div className="absolute inset-0 bg-indigo-500/20 rounded-full animate-pulse border border-indigo-500/30"></div>
                  <img 
                    src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop" 
                    alt="Abstract Crypto" 
                    className="w-full h-full object-cover rounded-full p-4 drop-shadow-[0_0_30px_rgba(99,102,241,0.5)]"
                  />
                  <div className="absolute -bottom-2 -right-2 bg-slate-800 p-3 rounded-2xl border border-slate-700 shadow-xl">
                      <Zap className="text-amber-400" size={24} />
                  </div>
                  <div className="absolute -top-2 -left-2 bg-slate-800 p-3 rounded-2xl border border-slate-700 shadow-xl">
                      <ShieldCheck className="text-emerald-400" size={24} />
                  </div>
              </div>
            </motion.div>

            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-4xl md:text-5xl font-black mb-4 leading-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400"
            >
              Play, Earn & <br /> Multiply.
            </motion.h1>
            
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-slate-400 text-base md:text-lg mb-8 leading-relaxed font-medium"
            >
              Join the most rewarding platform. Play Ludo, Candy Crush, watch ads, and withdraw instantly to your favorite wallets.
            </motion.p>

            {/* Features Row */}
            <motion.div 
               initial={{ opacity: 0, y: 20 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: 0.4 }}
               className="grid grid-cols-3 gap-3 mb-10"
            >
               <div className="bg-slate-800/70 border border-slate-700 p-3 rounded-2xl text-center backdrop-blur-sm">
                  <div className="text-indigo-400 font-black text-xl mb-1">100+</div>
                  <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Games</div>
               </div>
               <div className="bg-slate-800/70 border border-slate-700 p-3 rounded-2xl text-center backdrop-blur-sm">
                  <div className="text-emerald-400 font-black text-xl mb-1">24/7</div>
                  <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Support</div>
               </div>
               <div className="bg-slate-800/70 border border-slate-700 p-3 rounded-2xl text-center backdrop-blur-sm">
                  <div className="text-amber-400 font-black text-xl mb-1">Fast</div>
                  <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Payouts</div>
               </div>
            </motion.div>
        </div>

        {/* CTA */}
        <motion.div
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           transition={{ delay: 0.5 }}
           className="mt-4"
        >
          <button 
            onClick={onGetStarted}
            className="w-full bg-white text-slate-900 font-black text-lg py-5 px-6 rounded-2xl flex items-center justify-between group hover:bg-slate-100 transition-colors shadow-[0_0_40px_rgba(255,255,255,0.2)]"
          >
            Get Started Now
            <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white group-hover:translate-x-1 transition-transform">
               <ArrowRight size={20} />
            </div>
          </button>
          
          <p className="text-center text-xs text-slate-500 mt-6 font-medium">
             By joining, you agree to our Terms & Conditions and Privacy Policy.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
