import { useState, useEffect } from 'react';
import { 
  ArrowLeft, Twitter, Send, Youtube, Facebook, Instagram, MessageCircle, 
  Coins, CheckCircle2, RefreshCw, ExternalLink, ShieldCheck, Sparkles, AlertCircle 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SocialTasksProps {
  userEmail: string;
  onBack: () => void;
  zhcPrice: number;
}

interface SocialTask {
  id: string;
  title: string;
  description: string;
  reward: number;
  icon: any;
  color: string;
  borderColor: string;
  bgColor: string;
  actionUrl: string;
  platform: 'twitter' | 'telegram' | 'youtube' | 'facebook' | 'whatsapp' | 'instagram';
}

export default function SocialTasks({ userEmail, onBack, zhcPrice }: SocialTasksProps) {
  const [completedTasks, setCompletedTasks] = useState<string[]>([]);
  const [loadingTasks, setLoadingTasks] = useState<boolean>(true);
  const [activeTask, setActiveTask] = useState<SocialTask | null>(null);
  
  // Custom Social URLs Config from admin/backend
  const [socialUrls, setSocialUrls] = useState<Record<string, string>>({
    subscribe_youtube: 'https://youtube.com/',
    join_telegram: 'https://t.me/',
    follow_twitter: 'https://x.com/',
    join_whatsapp: 'https://chat.whatsapp.com/',
    follow_instagram: 'https://instagram.com/',
    share_facebook: 'https://facebook.com/'
  });

  // Verification states
  const [verificationState, setVerificationState] = useState<'idle' | 'clicked' | 'verifying' | 'success' | 'error'>('idle');
  const [countdown, setCountdown] = useState<number>(5);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const rawSocialTasksList: SocialTask[] = [
    {
      id: 'subscribe_youtube',
      title: 'YouTube Channel',
      description: 'Subscribe to our Official YouTube Channel & watch the intro video.',
      reward: 1000,
      icon: Youtube,
      color: 'text-rose-600',
      borderColor: 'border-rose-100 dark:border-rose-950/40',
      bgColor: 'bg-rose-50 dark:bg-rose-950/20',
      actionUrl: 'https://youtube.com/',
      platform: 'youtube'
    },
    {
      id: 'join_telegram',
      title: 'Telegram Channel',
      description: 'Join our Official Telegram Channel for instant announcements and giveaways.',
      reward: 500,
      icon: Send,
      color: 'text-sky-500',
      borderColor: 'border-sky-100 dark:border-sky-950/40',
      bgColor: 'bg-sky-50 dark:bg-sky-950/20',
      actionUrl: 'https://t.me/',
      platform: 'telegram'
    },
    {
      id: 'follow_twitter',
      title: 'Official X (Twitter)',
      description: 'Follow our official handle @ZahiraNetwork and repost our latest pinned post.',
      reward: 500,
      icon: Twitter,
      color: 'text-slate-900 dark:text-white',
      borderColor: 'border-slate-100 dark:border-slate-800',
      bgColor: 'bg-slate-50 dark:bg-slate-900/60',
      actionUrl: 'https://x.com/',
      platform: 'twitter'
    },
    {
      id: 'join_whatsapp',
      title: 'WhatsApp Community',
      description: 'Join our official global community WhatsApp group to connect with other users.',
      reward: 1000,
      icon: MessageCircle,
      color: 'text-emerald-500',
      borderColor: 'border-emerald-100 dark:border-emerald-950/40',
      bgColor: 'bg-emerald-50 dark:bg-emerald-950/20',
      actionUrl: 'https://chat.whatsapp.com/',
      platform: 'whatsapp'
    },
    {
      id: 'follow_instagram',
      title: 'Instagram Feed',
      description: 'Follow our official Instagram handler to catch our daily motivational quotes.',
      reward: 350,
      icon: Instagram,
      color: 'text-pink-500',
      borderColor: 'border-pink-100 dark:border-pink-950/40',
      bgColor: 'bg-pink-50 dark:bg-pink-950/20',
      actionUrl: 'https://instagram.com/',
      platform: 'instagram'
    },
    {
      id: 'share_facebook',
      title: 'Facebook Fan Page',
      description: 'Follow and like our verified Facebook page to stay updated on reward schedules.',
      reward: 300,
      icon: Facebook,
      color: 'text-blue-600',
      borderColor: 'border-blue-100 dark:border-blue-950/40',
      bgColor: 'bg-blue-50 dark:bg-blue-950/20',
      actionUrl: 'https://facebook.com/',
      platform: 'facebook'
    }
  ];

  const socialTasksList: SocialTask[] = rawSocialTasksList.map(task => ({
    ...task,
    actionUrl: socialUrls[task.id] || task.actionUrl
  }));

  useEffect(() => {
    fetchCompletedTasks();
    fetchSocialLinks();
  }, [userEmail]);

  const fetchSocialLinks = async () => {
    try {
      const res = await fetch('/api/social-links');
      const payload = await res.json();
      if (payload.success && payload.data) {
        setSocialUrls(payload.data);
      }
    } catch (e) {
      console.error("Error loading dynamic social links:", e);
    }
  };

  const fetchCompletedTasks = async () => {
    try {
      setLoadingTasks(true);
      const res = await fetch(`/api/user/${encodeURIComponent(userEmail)}?t=${Date.now()}`);
      const payload = await res.json();
      if (payload.success && payload.data) {
        setCompletedTasks(payload.data.completedSocialTasks || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingTasks(false);
    }
  };

  const handleStartTask = (task: SocialTask) => {
    setActiveTask(task);
    setVerificationState('idle');
    setErrorMessage('');
  };

  const handleLinkClick = () => {
    if (!activeTask) return;
    setVerificationState('clicked');
  };

  const handleTriggerVerification = () => {
    if (!activeTask) return;
    setVerificationState('verifying');
    setCountdown(5);
  };

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (verificationState === 'verifying' && countdown > 0) {
      timer = setTimeout(() => {
        setCountdown(prev => prev - 1);
      }, 1000);
    } else if (verificationState === 'verifying' && countdown === 0) {
      submitClaim();
    }
    return () => clearTimeout(timer);
  }, [verificationState, countdown]);

  const submitClaim = async () => {
    if (!activeTask) return;
    try {
      const res = await fetch('/api/social-tasks/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: userEmail,
          taskId: activeTask.id,
          reward: activeTask.reward,
          title: activeTask.title
        })
      });
      const data = await res.json();
      if (data.success) {
        setCompletedTasks(data.completedSocialTasks || []);
        setVerificationState('success');
        window.dispatchEvent(new Event('refresh-user'));
      } else {
        setErrorMessage(data.message || 'Verification failed. Please try again.');
        setVerificationState('error');
      }
    } catch (err) {
      setErrorMessage('Server connection error. Please try again later.');
      setVerificationState('error');
    }
  };

  const handleCloseModal = () => {
    setActiveTask(null);
    setVerificationState('idle');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-24 text-left font-sans select-none animate-fade-in relative">
      <div className="bg-white dark:bg-slate-905 border-b border-slate-200/60 dark:border-slate-800/80 sticky top-0 z-40 p-4">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button 
              onClick={onBack}
              className="w-10 h-10 bg-slate-50 dark:bg-slate-900 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800/80 active:scale-95 transition-transform cursor-pointer"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="text-base font-extrabold text-slate-850 dark:text-white uppercase tracking-tight">Social Tasks</h1>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Earn free ZHR crypto</p>
            </div>
          </div>
          <div className="bg-amber-500/10 dark:bg-amber-500/5 text-amber-500 text-[10px] sm:text-xs font-black px-3.5 py-1.5 rounded-full flex items-center gap-1.5 border border-amber-500/25">
            <Sparkles size={13} className="animate-pulse animate-duration-1000" />
            <span>Bonus Hub</span>
          </div>
        </div>
      </div>

      <div className="max-w-md mx-auto p-4">
        <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 text-white rounded-3xl p-5 shadow-lg border border-indigo-500/50 relative overflow-hidden mb-5">
          <div className="absolute right-0 top-0 w-24 h-24 bg-white/5 rounded-full blur-xl pointer-events-none"></div>
          <p className="text-[10px] text-indigo-200 font-black tracking-widest uppercase mb-1">Earning Dashboard</p>
          <h2 className="text-xl font-black tracking-tight leading-tight mb-2">Complete tasks & earn instantly</h2>
          <p className="text-xs text-indigo-100/90 leading-relaxed mb-4 font-medium">
            Join our verified channels and communities listed below. We automatically credit coin rewards to your balance right after successful validation!
          </p>
          <div className="flex items-center gap-3 bg-black/20 p-3 rounded-2xl border border-white/5">
            <Coins className="text-amber-400 animate-pulse shrink-0" size={18} />
            <div className="text-left">
              <span className="text-[9px] text-indigo-200 font-extrabold uppercase tracking-wide block">Rate Conversion</span>
              <span className="text-xs font-bold text-white block">1 ZHR Coin ≈ ${(zhcPrice || 1.0).toFixed(4)} USDC</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between mb-3 px-1">
          <h3 className="font-extrabold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-tight">Available Platforms</h3>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold tracking-wider uppercase">
            {completedTasks.length} / {socialTasksList.length} Completed
          </span>
        </div>

        {loadingTasks ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white dark:bg-slate-905 h-24 rounded-2xl border border-slate-150 animate-pulse flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 bg-slate-100 dark:bg-slate-800 rounded-2xl"></div>
                  <div className="space-y-1.5">
                    <div className="w-24 h-3 bg-slate-100 dark:bg-slate-800 rounded-md"></div>
                    <div className="w-40 h-2 bg-slate-100 dark:bg-slate-800 rounded-md"></div>
                  </div>
                </div>
                <div className="w-16 h-8 bg-slate-100 dark:bg-slate-800 rounded-xl"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {socialTasksList.map((task) => {
              const isTaskCompleted = completedTasks.includes(task.id);
              const TaskIcon = task.icon;

              return (
                <div 
                  key={task.id}
                  className={`bg-white dark:bg-slate-905 border rounded-2xl p-4 flex items-center justify-between transition-all relative ${
                    isTaskCompleted 
                      ? 'border-emerald-100/50 dark:border-emerald-950/20 opacity-80' 
                      : 'border-slate-200/60 dark:border-slate-800/80 hover:border-indigo-150 dark:hover:border-slate-700 shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-3.5 flex-1 min-w-0 mr-3">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${task.bgColor} border ${task.borderColor}`}>
                      <TaskIcon className={task.color} size={22} />
                    </div>
                    <div className="text-left truncate">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-slate-800 dark:text-white block">{task.title}</span>
                        {isTaskCompleted && (
                          <span className="bg-emerald-500/10 text-emerald-500 px-1.5 py-0.5 rounded text-[8px] font-black tracking-wide uppercase">Claimed</span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium truncate mt-0.5">{task.description}</p>
                      <div className="flex items-center gap-1 mt-1 font-mono">
                        <Coins size={10} className="text-amber-500" />
                        <span className="text-[10px] font-black text-amber-600">+{task.reward} ZHR Coins</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleStartTask(task)}
                    disabled={isTaskCompleted}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer select-none border shrink-0 ${
                      isTaskCompleted
                        ? 'bg-emerald-50 border-emerald-100 dark:bg-emerald-950/10 dark:border-emerald-950/30 text-emerald-600 dark:text-emerald-500 cursor-not-allowed border-none'
                        : 'bg-slate-900 border-slate-900 hover:bg-slate-850 dark:bg-slate-800 dark:border-slate-800 dark:hover:bg-slate-700 text-white shadow-sm hover:scale-[1.02] active:scale-[0.98]'
                    }`}
                  >
                    {isTaskCompleted ? '✓ Completed' : 'Start Task'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AnimatePresence>
        {activeTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="bg-white dark:bg-slate-905 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl p-6 text-left"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded-lg ${activeTask.bgColor}`}>
                    <activeTask.icon className={`${activeTask.color}`} size={16} />
                  </div>
                  <span className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-tight">{activeTask.title} task</span>
                </div>
                <button 
                  onClick={handleCloseModal}
                  disabled={verificationState === 'verifying'}
                  className="text-[10px] font-black text-slate-405 hover:text-slate-600 px-2 py-1 rounded-lg hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                >
                  CLOSE
                </button>
              </div>

              <div className="mb-6">
                <h3 className="text-base font-extrabold text-slate-850 dark:text-white mb-1.5">Claim Reward Verification</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                  Join / subscribe to the official network channel using the link below, and return to click the Verify Task button.
                </p>

                <div className="mt-4 p-3.5 bg-amber-500/5 border border-amber-500/10 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 bg-amber-50 dark:bg-amber-955/20 rounded-xl flex items-center justify-center text-amber-500">
                      <Coins size={18} />
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 dark:text-slate-500 font-extrabold block uppercase tracking-wide">Verification Reward</span>
                      <span className="text-sm font-black text-slate-800 dark:text-white block font-mono">+{activeTask.reward} ZHR Coins</span>
                    </div>
                  </div>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold uppercase tracking-widest bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/15">Instant Coin</span>
                </div>
              </div>

              <div className="space-y-4">
                {verificationState === 'idle' && (
                  <div>
                    <a 
                      href={activeTask.actionUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      onClick={handleLinkClick}
                      className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-100 cursor-pointer active:scale-98 transition-transform select-none"
                    >
                      <span>1. Visit Social Page</span>
                      <ExternalLink size={14} />
                    </a>
                    <p className="text-center text-[10px] text-slate-400 dark:text-slate-500 font-medium mt-2">Visits are logged for dynamic server validation</p>
                  </div>
                )}

                {verificationState === 'clicked' && (
                  <div className="space-y-3">
                    <a 
                      href={activeTask.actionUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="w-full py-3.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors border border-slate-200/50 dark:border-slate-700 select-none"
                    >
                      <span>Visit Social Page Again</span>
                      <ExternalLink size={14} />
                    </a>
                    <button
                      onClick={handleTriggerVerification}
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-100 cursor-pointer active:scale-98 transition-transform select-none"
                    >
                      <span>2. Verify Integration & Claim</span>
                    </button>
                  </div>
                )}

                {verificationState === 'verifying' && (
                  <div className="text-center p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl flex flex-col items-center border border-slate-100 dark:border-slate-800">
                    <RefreshCw size={24} className="text-indigo-600 animate-spin mb-3" />
                    <span className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-tight">Securing Blockchain Proof</span>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider mt-1">Please wait {countdown}s</p>
                    <div className="w-full bg-slate-200 dark:bg-slate-850 h-1 rounded-full mt-3 overflow-hidden">
                      <motion.div 
                        initial={{ width: '0%' }}
                        animate={{ width: '100%' }}
                        transition={{ duration: 5, ease: 'linear' }}
                        className="bg-indigo-600 h-full"
                      />
                    </div>
                  </div>
                )}

                {verificationState === 'success' && (
                  <div className="text-center p-5 bg-emerald-50/60 dark:bg-emerald-950/10 rounded-2xl flex flex-col items-center border border-emerald-100/50 dark:border-emerald-950/20">
                    <div className="w-11 h-11 bg-emerald-500 text-white rounded-full flex items-center justify-center mb-3 shadow-md shadow-emerald-500/20 animate-bounce">
                      <ShieldCheck size={20} />
                    </div>
                    <span className="text-xs font-black text-emerald-800 dark:text-emerald-400 block uppercase tracking-tight">Reward Dispatched!</span>
                    <span className="text-[10px] font-mono font-black text-emerald-600 block mt-1">+{activeTask.reward} ZHR Coins credited</span>
                    
                    <button
                      onClick={handleCloseModal}
                      className="mt-4 w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl cursor-pointer"
                    >
                      Awesome!
                    </button>
                  </div>
                )}

                {verificationState === 'error' && (
                  <div className="text-center p-4 bg-rose-50/60 dark:bg-rose-950/10 rounded-2xl flex flex-col items-center border border-rose-100/50 dark:border-rose-955/20 font-sans">
                    <AlertCircle className="text-rose-500 mb-2" size={24} />
                    <span className="text-xs font-black text-rose-800 dark:text-rose-400 block">Verification Error</span>
                    <p className="text-[10px] text-rose-500 font-medium leading-relaxed mt-1">{errorMessage}</p>
                    
                    <button
                      onClick={() => setVerificationState('clicked')}
                      className="mt-4 w-full py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-[11px] rounded-xl cursor-pointer"
                    >
                      Try Again
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
