import React, { useEffect, useState } from 'react';
import { ArrowLeft, Sun, Moon, Shield, Globe, Bell, Trash2, CheckCircle2, ChevronRight, Sliders, Smartphone } from 'lucide-react';

interface SettingsProps {
  onBack: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  userEmail?: string;
  userName?: string;
}

export default function Settings({ onBack, darkMode, setDarkMode, userEmail = '', userName = '' }: SettingsProps) {
  const [pushNotif, setPushNotif] = useState(true);
  const [lang, setLang] = useState('ur-PK');
  const [showFeedback, setShowFeedback] = useState(false);

  useEffect(() => {
    const savedLang = localStorage.getItem('ai_commander_speech_lang');
    if (savedLang) {
      setLang(savedLang);
    }
  }, []);

  const handleLangChange = (selectedLang: string) => {
    setLang(selectedLang);
    localStorage.setItem('ai_commander_speech_lang', selectedLang);
    // Dispatch a virtual event to notify speech systems
    window.dispatchEvent(new Event('refresh-user'));
  };

  const handleClearCache = () => {
    setShowFeedback(true);
    setTimeout(() => {
      setShowFeedback(false);
    }, 2500);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 font-sans transition-colors duration-350">
      {/* Top sticky Header */}
      <div className="sticky top-0 z-45 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-4 py-4 flex items-center gap-3">
        <button
          onClick={onBack}
          className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-base font-black text-slate-900 dark:text-white tracking-tight">System Settings</h1>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Preferences & Configuration</p>
        </div>
      </div>

      {/* Main Settings Body Container */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5 pb-32">
        
        {/* Appearance Card containing Theme Toggle */}
        <div className="bg-white dark:bg-slate-905 border border-slate-200/60 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
          <div className="flex items-center gap-2.5 mb-4">
            <Smartphone size={18} className="text-emerald-500 dark:text-emerald-400" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">Appearance Mode</h2>
          </div>

          <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-100 dark:border-slate-800/50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-50 dark:bg-slate-800 rounded-xl text-amber-500 dark:text-amber-400">
                {darkMode ? <Moon size={20} /> : <Sun size={20} />}
              </div>
              <div className="text-left">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {darkMode ? "Dark Theme Mode" : "Light Theme Mode"}
                </p>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold uppercase tracking-wide">
                  {darkMode ? "Optimized for night use" : "Bright clean readability"}
                </p>
              </div>
            </div>

            {/* Premium custom switch */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`w-14 h-8 rounded-full p-1 transition-colors duration-300 ease-in-out cursor-pointer relative ${
                darkMode ? 'bg-emerald-500' : 'bg-slate-200'
              }`}
              aria-label="Toggle dark mode"
            >
              <div
                className={`w-6 h-6 rounded-full bg-white flex items-center justify-center shadow-md transform transition-transform duration-300 ease-in-out ${
                  darkMode ? 'translate-x-6' : 'translate-x-0'
                }`}
              >
                {darkMode ? (
                  <Moon size={12} className="text-emerald-600 animate-pulse" />
                ) : (
                  <Sun size={12} className="text-amber-500" />
                )}
              </div>
            </button>
          </div>
        </div>

        {/* Global Language Card (Persists Speech synthesis language) */}
        <div className="bg-white dark:bg-slate-905 border border-slate-200/60 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
          <div className="flex items-center gap-2.5 mb-4">
            <Globe size={18} className="text-indigo-500 dark:text-indigo-400" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">Language Preference</h2>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 text-left">
            Select language for AI Commander speech response feedback readouts.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleLangChange('ur-PK')}
              className={`p-3.5 rounded-2xl border text-center transition-all cursor-pointer ${
                lang === 'ur-PK'
                  ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 font-extrabold'
                  : 'border-slate-200/70 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-400 font-semibold'
              }`}
            >
              <span className="block text-sm">Roman Urdu / standard</span>
              <span className="text-[9px] opacity-70 block mt-0.5">Urdu & Hindi dialects</span>
            </button>

            <button
              onClick={() => handleLangChange('en-US')}
              className={`p-3.5 rounded-2xl border text-center transition-all cursor-pointer ${
                lang === 'en-US'
                  ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 font-extrabold'
                  : 'border-slate-200/70 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-400 font-semibold'
              }`}
            >
              <span className="block text-sm">English Dialect</span>
              <span className="text-[9px] opacity-70 block mt-0.5">United States accents</span>
            </button>
          </div>
        </div>

        {/* System Utility Settings */}
        <div className="bg-white dark:bg-slate-905 border border-slate-200/60 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <Sliders size={18} className="text-blue-500 dark:text-blue-400" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">System Utilities</h2>
          </div>

          {/* Quick Toggle for Notifications indicator */}
          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 dark:bg-slate-800 rounded-xl text-blue-500">
                <Bell size={16} />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Push Notifications</p>
                <p className="text-[9px] text-slate-400 dark:text-slate-500 font-medium">Sound alert when rewards sync</p>
              </div>
            </div>
            <button
              onClick={() => setPushNotif(!pushNotif)}
              className={`w-10 h-6 rounded-full transition-colors relative cursor-pointer ${
                pushNotif ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-800'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform ${
                  pushNotif ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Clear Cache/Memory setting */}
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-rose-50 dark:bg-slate-800 rounded-xl text-rose-500">
                <Trash2 size={16} />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Clear Cache Media</p>
                <p className="text-[9px] text-slate-400 dark:text-slate-500 font-medium">Free up local application buffers</p>
              </div>
            </div>
            <button
              onClick={handleClearCache}
              className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 px-3 py-1.5 rounded-lg border border-rose-100 dark:border-rose-900/55 hover:bg-rose-100 hover:text-rose-700 transition-all cursor-pointer"
            >
              Optimize
            </button>
          </div>

          {showFeedback && (
            <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded-xl p-3 flex items-center gap-2 text-[11px] text-emerald-800 dark:text-emerald-400 font-bold transition-all">
              <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
              <span>Application registers storage optimized! Standard speed restored.</span>
            </div>
          )}
        </div>

        {/* Security Overview panel */}
        <div className="bg-white dark:bg-slate-905 border border-slate-200/60 dark:border-slate-800 rounded-3xl p-5 shadow-sm text-left">
          <div className="flex items-center gap-2.5 mb-3">
            <Shield size={18} className="text-amber-500 dark:text-amber-400" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">Device & Safety</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
            Account Email is tagged as <strong className="text-emerald-600 dark:text-emerald-400 font-bold">{userEmail || 'Guest'}</strong>. Security protocols are monitored by RewardHub Security Services.
          </p>
        </div>

      </div>
    </div>
  );
}
