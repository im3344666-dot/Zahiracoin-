import React from 'react';
import { ArrowLeft, ShieldCheck, Clock, AlertCircle, FileText, CheckCircle2, User, Mail, MapPin, Wallet, Sparkles, Image as ImageIcon, Settings, ChevronRight } from 'lucide-react';
import { formatCoinBalance } from '../utils/formatters';

interface ProfileProps {
  userName: string;
  userEmail: string;
  balance: number;
  onBack: () => void;
  onNavigateSettings?: () => void;
}

export default function Profile({ userName, userEmail, balance, onBack, onNavigateSettings }: ProfileProps) {

  const [photo, setPhoto] = React.useState<string | null>(localStorage.getItem(`profile_photo_${userEmail}`));

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const data = e.target?.result as string;
        setPhoto(data);
        localStorage.setItem(`profile_photo_${userEmail}`, data);
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 font-sans">
      {/* Top Header Navigation */}
      <div className="sticky top-0 z-45 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="text-left">
            <h1 className="text-base font-black text-slate-900 dark:text-white tracking-tight">Customer Profile</h1>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Account Credentials</p>
          </div>
        </div>

        {onNavigateSettings && (
          <button
            onClick={onNavigateSettings}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            title="System Settings"
          >
            <Settings size={20} className="hover:rotate-45 duration-300 transition-transform" />
          </button>
        )}
      </div>

      {/* Profile Body Containers */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5 pb-32">
        
        {/* User Identity Main Card */}
        <div className="bg-white border border-slate-200/60 rounded-3xl p-5 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50/40 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
          
          <div className="flex items-center gap-4 relative z-10">
            {/* Profile Avatar */}
            <div className="relative w-14 h-14 group">
              {photo ? (
                <img src={photo} alt="Profile" className="w-14 h-14 rounded-full object-cover border-2 border-slate-300 shadow-sm" />
              ) : (
                <div className="w-14 h-14 rounded-full flex items-center justify-center font-black text-lg shadow-sm shrink-0 border-2 bg-slate-50 text-slate-600 border-slate-300">
                  {(userName || userEmail || "U").substring(0, 2).toUpperCase()}
                </div>
              )}
              <label className="absolute bottom-0 right-0 bg-white p-1 rounded-full shadow-md cursor-pointer hover:bg-slate-100 border border-slate-200">
                <ImageIcon size={12} className="text-slate-600" />
                <input type="file" className="hidden" accept="image/*" onChange={handlePhotoChange} />
              </label>
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="text-base font-black text-slate-800 tracking-tight truncate">
                {userName}
              </h2>
              <p className="text-xs text-slate-500 font-medium truncate flex items-center gap-1 mt-0.5">
                <Mail size={12} className="text-slate-400" />
                <span>{userEmail}</span>
              </p>
            </div>
          </div>
        </div>

        {/* User Balance Wallet Summary block */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-3xl p-5 shadow-sm text-left">
          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">Total System Balance</span>
          <div className="flex items-center justify-between">
            <div className="flex items-baseline gap-1 pt-0.5">
              <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{formatCoinBalance(balance)}</span>
              <span className="text-xs font-black text-indigo-600 dark:text-indigo-450 uppercase">ZHR</span>
            </div>
            <div className="bg-indigo-50 dark:bg-slate-850 px-2.5 py-1 rounded-full flex items-center gap-1 text-[10px] font-black text-indigo-700 dark:text-indigo-400">
              <Wallet size={12} />
              <span>Standard Wallet</span>
            </div>
          </div>
        </div>

        {/* Settings Entry tile */}
        {onNavigateSettings && (
          <button
            onClick={onNavigateSettings}
            className="w-full bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-3xl p-5 shadow-sm text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 rounded-2xl group-hover:scale-105 duration-200 transition-transform">
                <Settings size={22} className="group-hover:rotate-45 duration-300 transition-transform" />
              </div>
              <div className="text-left">
                <span className="text-sm font-black text-slate-850 dark:text-white block">System Preferences & Theme</span>
                <span className="text-[10px] font-semibold text-slate-450 dark:text-slate-500 uppercase tracking-wider block mt-0.5">Toggle Dark Theme, Clear Buffers, Voice Lang</span>
              </div>
            </div>
            <div className="p-1 text-slate-450 dark:text-slate-500 group-hover:text-indigo-505 duration-200 transition-colors">
              <ChevronRight size={20} />
            </div>
          </button>
        )}

      </div>
    </div>
  );
}
