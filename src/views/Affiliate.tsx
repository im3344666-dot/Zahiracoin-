import React, { useState } from 'react';
import { ArrowLeft, Users, Copy, CheckCircle2, Gift } from 'lucide-react';
import { motion } from 'motion/react';

interface AffiliateProps {
  userEmail: string;
  onBack: () => void;
}

export default function Affiliate({ userEmail, onBack }: AffiliateProps) {
  const [copied, setCopied] = useState(false);
  
  // Use email as a dummy referral code for UI illusion
  const refCode = btoa(userEmail).substring(0, 10).toUpperCase();
  const affiliateLink = `${window.location.origin}/?ref=${refCode}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(affiliateLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 relative pb-24">
      <div className="bg-white px-5 py-4 flex items-center justify-between border-b border-slate-100 shadow-sm z-10 sticky top-0">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors font-semibold"
        >
          <ArrowLeft size={20} />
          Back
        </button>
      </div>

      <div className="flex-1 p-5 overflow-y-auto">
        <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl p-6 text-white mb-6 shadow-lg relative overflow-hidden">
            <div className="relative z-10">
                <h1 className="text-2xl font-black mb-2">Refer & Earn</h1>
                <p className="text-indigo-100 text-sm mb-6 leading-relaxed">
                    Invite your friends to use our platform and earn a bonus for each successful registration and deposit.
                </p>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-indigo-200 block mb-1">Your Earnings</span>
                    <span className="text-3xl font-black">Rs. 0.00</span>
                </div>
            </div>
            <Users size={120} className="absolute -right-6 -bottom-6 text-white opacity-10" />
        </div>

        <h3 className="font-bold text-slate-800 mb-3 ml-1">Your Affiliate Link</h3>
        <div className="bg-white p-2 rounded-2xl flex items-center shadow-sm border border-slate-100 mb-8">
            <input 
                type="text" 
                readOnly 
                value={affiliateLink} 
                className="flex-1 bg-transparent px-3 text-sm text-slate-600 outline-none truncate"
            />
            <button 
                onClick={copyToClipboard}
                className="bg-indigo-50 text-indigo-600 p-3 rounded-xl hover:bg-indigo-100 transition-colors shrink-0"
            >
                {copied ? <CheckCircle2 size={20} /> : <Copy size={20} />}
            </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
            <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm text-center">
                <div className="w-10 h-10 bg-indigo-50 text-indigo-600 flex items-center justify-center rounded-xl mx-auto mb-2">
                    <Users size={20} />
                </div>
                <div className="text-xl font-bold text-slate-800">0</div>
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Referrals</div>
            </div>
            <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm text-center">
                <div className="w-10 h-10 bg-emerald-50 text-emerald-600 flex items-center justify-center rounded-xl mx-auto mb-2">
                    <Gift size={20} />
                </div>
                <div className="text-xl font-bold text-slate-800">0%</div>
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Commission</div>
            </div>
        </div>

        <div className="mt-8 bg-slate-100 rounded-2xl p-5 border border-slate-200">
            <h4 className="font-bold text-slate-700 mb-2 text-sm uppercase tracking-wider">How it works</h4>
            <ul className="text-sm text-slate-600 space-y-3">
                <li className="flex items-start gap-2">
                    <span className="bg-indigo-200 text-indigo-800 text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full mt-0.5 shrink-0">1</span>
                    Share your unique link with friends or on social media.
                </li>
                <li className="flex items-start gap-2">
                    <span className="bg-indigo-200 text-indigo-800 text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full mt-0.5 shrink-0">2</span>
                    Friends click the link and register on our platform.
                </li>
                <li className="flex items-start gap-2">
                    <span className="bg-indigo-200 text-indigo-800 text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full mt-0.5 shrink-0">3</span>
                    Earn commissions automatically when they make a deposit.
                </li>
            </ul>
        </div>
      </div>
    </div>
  );
}
