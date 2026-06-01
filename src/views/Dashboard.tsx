import { formatCoinBalance } from '../utils/formatters';
import React, { useState, useEffect } from 'react';
import { Coins, ArrowUpRight, ArrowDownLeft, Clock, CheckCircle2, LogOut, Wallet, Gamepad2, ArrowLeftRight, CreditCard, Menu, X, Bell, Users, MessagesSquare, Sparkles, ArrowDownUp, AlertCircle, ShieldCheck, UploadCloud, FileText, Smartphone, Camera, RefreshCw, BookOpen, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ClickToCopy from '../components/ClickToCopy';
import { Transaction } from '../types';

interface DashboardProps {
  balance: number;
  zhcPrice?: number;
  usdcPrice?: number;
  cryptoBalances?: Record<string, number>;
  transactions: Transaction[];
  navigateTo: (view: string) => void;
  onNavigateAction?: (view: string, id: string) => void;
  userName?: string;
  userEmail?: string;
  onLogout?: () => void;
  onRefreshUser?: () => void;
}

export default function Dashboard({ balance, zhcPrice = 1, usdcPrice = 1.0, cryptoBalances, transactions, navigateTo, onNavigateAction, userName, userEmail, onLogout, onRefreshUser }: DashboardProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [txLimit, setTxLimit] = useState(5);
  const [wallets, setWallets] = useState<any[]>([]);

  useEffect(() => {
    const fetchWallets = async () => {
      try {
        const res = await fetch(`/api/wallets?t=${Date.now()}`);
        const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false}; } });
        if (data.success && data.data) {
          setWallets(data.data);
        }
      } catch (e) {
        // Safe catch
      }
    };
    fetchWallets();
  }, []);

  // Daily Check-In States & Handlers
  const [userCheckInInfo, setUserCheckInInfo] = useState<{ lastCheckInDate?: string; checkInStreak?: number }>({});
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [checkInReward, setCheckInReward] = useState<number | null>(null);

  const fetchUserCheckInStatus = () => {
    if (!userEmail) return;
    fetch(`/api/user/${encodeURIComponent(userEmail)}?t=${Date.now()}`)
      .then(async res => { const t = await res.text(); try { return JSON.parse(t); } catch { return {success: false}; } })
      .then(data => {
        if (data.success && data.data) {
          setUserCheckInInfo({
            lastCheckInDate: data.data.lastCheckInDate,
            checkInStreak: data.data.checkInStreak || 0
          });
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchUserCheckInStatus();
  }, [userEmail, balance]);

  const handleDailyCheckIn = async () => {
    if (!userEmail || isCheckingIn) return;
    setIsCheckingIn(true);
    try {
      const res = await fetch('/api/user/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail })
      });
      const data = await res.json();
      if (data.success) {
        setCheckInReward(data.reward);
        setUserCheckInInfo({
          lastCheckInDate: data.lastCheckInDate,
          checkInStreak: data.checkInStreak
        });
        setShowCheckInModal(true);
        if (onRefreshUser) {
          onRefreshUser();
        }
      } else {
        alert(data.message || 'Check-in failed');
      }
    } catch (e) {
      console.error(e);
      alert('Error connecting to check-in server.');
    } finally {
      setIsCheckingIn(false);
    }
  };

  // Promoted Ads state
  const [promotedAds, setPromotedAds] = useState<any[]>([]);
  const [currentAdIndex, setCurrentAdIndex] = useState(0);

  useEffect(() => {
    // Fetch live promoted ads
    fetch(`/api/promoted-ads?t=${Date.now()}`)
      .then(async res => { const t = await res.text(); try { return JSON.parse(t); } catch { return {success: false}; } })
      .then(data => {
        if (data.success && data.data) {
          setPromotedAds(data.data);
        }
      })
      .catch(() => {});
  }, []);

  // Slide interval
  useEffect(() => {
     if (promotedAds.length <= 1) return;
     const timer = setInterval(() => {
        setCurrentAdIndex(prev => (prev + 1) % promotedAds.length);
     }, 6000);
     return () => clearInterval(timer);
  }, [promotedAds]);

  const handlePromoButtonClick = (btnLink: string) => {
     if (!btnLink) return;
     const clean = btnLink.replace('#', '').trim();
     navigateTo(clean);
  };

  useEffect(() => {
    if (!userEmail) return;
    const fetchNotifs = () => {
        fetch(`/api/notifications/${encodeURIComponent(userEmail)}?t=${Date.now()}`)
          .then(async res => { const t = await res.text(); try { return JSON.parse(t); } catch { return {success: false}; } })
          .then(data => {
            if (data.success) {
              setNotifications(data.data);
            }
          })
          .catch(() => {});
          
        fetch(`/api/p2p/orders?t=${Date.now()}`)
          .then(async res => { const t = await res.text(); try { return JSON.parse(t); } catch { return {success: false}; } })
          .then(data => {
            if (data.success && data.data) {
                const actionNeeded = data.data.filter((o:any) => o.sellerEmail === userEmail && o.status === 'paid');
                setPendingOrders(actionNeeded);            
            }
          })
          .catch(() => {});
    };
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 3000);
    return () => clearInterval(interval);
  }, [userEmail]);
  const unreadCount = notifications.filter(n => !n.read).length;

  const toggleNotifications = () => {
    if (!showNotifications && unreadCount > 0 && userEmail) {
      fetch(`/api/notifications/${encodeURIComponent(userEmail)}/read`, { method: 'POST' });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    }
    setShowNotifications(!showNotifications);
    setIsMenuOpen(false);
  };


  const totalEarned = transactions
    .filter((t) => t.type === 'earn')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalWithdrawn = transactions
    .filter((t) => t.type === 'withdraw')
    .reduce((sum, t) => sum + t.amount, 0);

  const recentTxs = transactions.slice(0, txLimit);

  const handleMenuClick = (view: string) => {
    setIsMenuOpen(false);
    navigateTo(view);
  };

  const COIN_RATE = 28000;
  let totalUsdcValue = 0;
  if (cryptoBalances) {
    Object.keys(cryptoBalances).forEach(key => {
       const val = cryptoBalances[key];
       if (key === 'Zahiracoin') {
           totalUsdcValue += val * zhcPrice;
       } else {
           totalUsdcValue += val * usdcPrice;
       }
    });
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="p-5 overflow-y-auto pb-24 h-full scrollbar-hide relative"
    >
      <AnimatePresence>
         {notifications.filter(n => !n.read).slice(0,1).map((n) => (
             <motion.div 
                key={n.id + '-notif-top'}
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="mb-4 bg-indigo-600 text-white p-4 rounded-2xl shadow-xl flex items-center justify-between cursor-pointer"
                onClick={() => {
                   fetch(`/api/notifications/${encodeURIComponent(userEmail!)}/read`, { method: 'POST' });
                   setNotifications(prev => prev.map(notif => notif.id === n.id ? { ...notif, read: true } : notif));
                   if (n.title.includes("P2P") || n.title.includes("Buyer Paid") || n.title.includes("Order Completed")) {
                       navigateTo('p2p');
                   }
                }}
             >
                <div className="flex items-center gap-3">
                   <div className="bg-white/20 p-2 rounded-full"><Bell size={20} className="text-white" /></div>
                   <div>
                       <div className="font-bold text-sm">{n.title}</div>
                       <div className="text-xs text-indigo-100 line-clamp-1">{n.message}</div>
                   </div>
                </div>
                <button 
                  onClick={(e) => {
                     e.stopPropagation();
                     fetch(`/api/notifications/${encodeURIComponent(userEmail!)}/read`, { method: 'POST' });
                     setNotifications(prev => prev.map(notif => notif.id === n.id ? { ...notif, read: true } : notif));
                  }}
                  className="p-1 rounded-full hover:bg-white/20 ml-2"
                >
                    <X size={16} />
                </button>
             </motion.div>
         ))}
      </AnimatePresence>

      {/* Header Profile Area (Mock) */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-tr from-emerald-400 to-blue-500 rounded-full border-2 border-white p-0.5 shadow-sm">
            <div className="w-full h-full bg-slate-50 rounded-full flex items-center justify-center">
              <span className="text-emerald-600 font-bold text-sm">{(userName || "US").substring(0,2).toUpperCase()}</span>
            </div>
          </div>
          <div>
            <h2 className="text-slate-900 font-bold leading-tight">Welcome back!</h2>
            <p className="text-slate-500 text-xs">{userName || "User_9921"}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-1">
          <div className="relative">
             <button 
                onClick={toggleNotifications}
                className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-full transition-colors relative z-50"
             >
                <Bell size={24} />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-2 w-2 h-2 bg-rose-500 rounded-full animate-pulse border border-white"></span>
                )}
             </button>
             
             <AnimatePresence>
               {showNotifications && (
                 <>
                   <motion.div 
                     initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                     onClick={() => setShowNotifications(false)}
                     className="fixed inset-0 z-30" 
                   />
                   <motion.div 
                     initial={{ opacity: 0, scale: 0.95, y: -10 }}
                     animate={{ opacity: 1, scale: 1, y: 0 }}
                     exit={{ opacity: 0, scale: 0.95, y: -10 }}
                     className="absolute right-0 mt-2 w-72 max-h-[400px] overflow-y-auto bg-white rounded-2xl shadow-xl border border-slate-100 z-40 p-2"
                   >
                     <div className="flex justify-between items-center mb-2 px-2 mt-1">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Notifications</h3>
                        {notifications.length > 0 && (
                          <button 
                            onClick={(e) => {
                                e.stopPropagation();
                                if (window.confirm("Clear all notifications?")) {
                                    fetch(`/api/notifications/${encodeURIComponent(userEmail!)}/clear`, { method: 'POST' })
                                        .then(() => setNotifications([]));
                                }
                            }}
                            className="text-[10px] font-bold text-rose-500 hover:text-rose-600 bg-rose-50 px-2 py-1 rounded-lg transition-colors"
                          >
                            Clear All
                          </button>
                        )}
                      </div>
                     {notifications.length === 0 ? (
                       <div className="text-center py-6 text-slate-400 text-sm">No notifications</div>
                     ) : (
                       <div className="space-y-1">
                         {notifications.map((n, i) => (
                           <div key={(n.id || i) + '-n-lst-' + i} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                             <div className="flex justify-between items-start mb-1">
                                <h4 className="font-bold text-slate-800 text-sm">{n.title}</h4>
                                {!n.read && <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block mt-1 shrink-0"></span>}
                             </div>
                             <p className="text-slate-600 text-xs">{n.message}</p>
                             <span className="text-[10px] text-slate-400 block mt-2">{new Date(n.date).toLocaleString()}</span>
                           </div>
                         ))}
                       </div>
                     )}
                   </motion.div>
                 </>
               )}
             </AnimatePresence>
          </div>

          <div className="relative">
            <button 
              onClick={() => { setIsMenuOpen(!isMenuOpen); setShowNotifications(false); }}
              className="p-2 text-slate-700 hover:text-emerald-600 hover:bg-emerald-50 rounded-full transition-colors relative z-50"
              title="Menu"
            >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
          
          <AnimatePresence>
            {isMenuOpen && (
              <>
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }} 
                  exit={{ opacity: 0 }}
                  onClick={() => setIsMenuOpen(false)}
                  className="fixed inset-0 z-30" 
                />
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 z-40 overflow-hidden"
                >
                  <div className="p-2 space-y-1">
                    <button onClick={() => handleMenuClick('wallet')} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl transition-colors">
                      <Wallet size={18} /> Wallet
                    </button>
                    <button onClick={() => handleMenuClick('deposit')} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl transition-colors">
                      <CreditCard size={18} /> Deposit
                    </button>
                    <button onClick={() => handleMenuClick('withdraw')} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-600 rounded-xl transition-colors">
                      <Wallet size={18} className="text-emerald-600" /> Withdraw
                    </button>
                    <button onClick={() => handleMenuClick('history')} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-600 rounded-xl transition-colors">
                      <ArrowLeftRight size={18} /> History
                    </button>
                    <button onClick={() => handleMenuClick('p2p')} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-purple-600 hover:bg-purple-50 rounded-xl transition-colors">
                      <ArrowDownUp size={18} /> P2P Trade
                    </button>
                    <button onClick={() => handleMenuClick('support')} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-blue-600 hover:bg-blue-50 rounded-xl transition-colors">
                      <MessagesSquare size={18} /> Live Support
                    </button>
                    <button onClick={() => handleMenuClick('affiliate')} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-purple-600 hover:bg-purple-50 rounded-xl transition-colors">
                      <Users size={18} /> Affiliate
                    </button>
                    <button onClick={() => handleMenuClick('settings')} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-xl transition-colors">
                      <Settings size={18} /> Settings
                    </button>
                    <div className="h-px bg-slate-100 dark:bg-slate-800 my-2 mx-2"></div>
                    <button onClick={() => { setIsMenuOpen(false); if (onLogout) onLogout(); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-500 hover:bg-slate-50 rounded-xl transition-colors">
                      <LogOut size={18} /> Log Out
                    </button>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
        </div>
      </div>

      <AnimatePresence>
         {pendingOrders.map(order => (
             <motion.div 
                 key={order.id}
                 initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                 animate={{ opacity: 1, height: 'auto', marginBottom: 24 }}
                 exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                 className="bg-amber-100 border-2 border-amber-300 rounded-[28px] p-5 shadow-lg relative overflow-hidden"
             >
                 <div className="flex items-start justify-between relative z-10">
                     <div>
                         <div className="flex items-center gap-2 text-amber-800 font-bold mb-1">
                             <AlertCircle size={20} />
                             ACTION REQUIRED
                         </div>
                         <p className="text-amber-900 text-sm font-medium mb-3">
                             Buyer <b>{order.buyer}</b> has marked the payment as complete. Please verify the payment and release <b>{formatCoinBalance(order.amount)} Zahiracoins</b> immediately.
                         </p>
                         <button 
                             onClick={() => {
                                 if (onNavigateAction) onNavigateAction('p2p', order.id);
                                 else navigateTo('p2p');
                             }}
                             className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 px-6 rounded-xl shadow-md transition-colors"
                         >
                             Release Zahiracoins Now
                         </button>
                     </div>
                     <div className="bg-amber-200 text-amber-800 font-black text-xl px-4 py-2 rounded-xl">
                         {formatCoinBalance(order.amount)}
                     </div>
                 </div>
                 <div className="absolute -right-6 -bottom-6 text-amber-200 opacity-50">
                     <Clock size={100} />
                 </div>
             </motion.div>
         ))}
      </AnimatePresence>

      {/* Promoted Ads Showcase */}
      {promotedAds.length > 0 && (
        <div className="mb-6 relative overflow-hidden rounded-3xl group border border-slate-100">
           <AnimatePresence mode="wait">
              {promotedAds.map((ad, idx) => {
                 if (idx !== currentAdIndex) return null;
                 const colorMap: Record<string, string> = {
                    indigo: 'from-indigo-600 to-blue-700 text-white',
                    emerald: 'from-emerald-600 to-teal-800 text-white',
                    purple: 'from-purple-600 to-indigo-800 text-white',
                    rose: 'from-rose-600 to-red-700 text-white',
                    amber: 'from-amber-500 to-orange-600 text-white',
                    slate: 'from-slate-800 to-slate-950 text-white'
                 };
                 const bgStyle = colorMap[ad.color || 'indigo'] || colorMap.indigo;

                 return (
                    <motion.div
                       key={ad.id + '-promo-dash'}
                       initial={{ opacity: 0, x: 20 }}
                       animate={{ opacity: 1, x: 0 }}
                       exit={{ opacity: 0, x: -25 }}
                       transition={{ duration: 0.35 }}
                       className={`p-6 bg-gradient-to-br ${bgStyle} relative overflow-hidden rounded-3xl shadow-xl flex flex-col justify-between min-h-[140px]`}
                    >
                       {/* Background design elements */}
                       <div className="absolute right-0 top-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none"></div>
                       <div className="absolute left-1/4 bottom-0 w-20 h-20 bg-black/10 rounded-full blur-xl pointer-events-none"></div>

                       <div className="flex items-start justify-between gap-4 relative z-10 w-full">
                          <div className="flex items-center gap-3">
                             {ad.imageUrl ? (
                                <img 
                                   src={ad.imageUrl} 
                                   alt="" 
                                   className="w-12 h-12 rounded-xl object-contain bg-white/10 p-1 shrink-0" 
                                   referrerPolicy="no-referrer" 
                                />
                             ) : (
                                <div className="p-2.5 bg-white/10 rounded-xl shrink-0">
                                   <Sparkles size={24} className="text-white animate-pulse" />
                                </div>
                             )}
                             <div>
                                <span className="text-[10px] font-extrabold tracking-widest text-white/50 bg-black/10 px-2 py-0.5 rounded-full uppercase">PROMOTED</span>
                                <h4 className="font-extrabold text-white text-base leading-tight mt-1">{ad.title}</h4>
                             </div>
                          </div>
                       </div>

                       <p className="text-xs text-white/85 text-left font-medium mt-3 leading-relaxed relative z-10 max-w-sm line-clamp-2">{ad.description}</p>
                       
                       {ad.buttonText && (
                          <div className="flex justify-start mt-4 relative z-10">
                             <button
                                onClick={() => handlePromoButtonClick(ad.buttonLink)}
                                className="bg-white hover:bg-slate-50 text-slate-900 font-extrabold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md active:scale-95 cursor-pointer block"
                             >
                                {ad.buttonText}
                             </button>
                          </div>
                       )}
                    </motion.div>
                 );
              })}
           </AnimatePresence>
           
           {/* Dots indicator */}
           {promotedAds.length > 1 && (
              <div className="absolute right-4 bottom-4 flex gap-1.5 z-20">
                 {promotedAds.map((_, idx) => (
                    <button
                       key={idx}
                       onClick={() => setCurrentAdIndex(idx)}
                       className={`w-1.5 h-1.5 rounded-full transition-all ${
                          idx === currentAdIndex ? 'bg-white w-4' : 'bg-white/40'
                       }`}
                       title={`Go to slide ${idx + 1}`}
                    />
                 ))}
              </div>
           )}
        </div>
      )}

      {/* Main Balance Card */}
      <div className="bg-gradient-to-br from-emerald-600 to-teal-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden mb-6 text-left">
        <div className="absolute -right-10 -top-10 bg-white/10 w-40 h-40 rounded-full blur-2xl"></div>
        <div className="absolute -left-10 -bottom-10 bg-black/20 w-32 h-32 rounded-full blur-xl"></div>
        
         <div className="relative z-10">
           <p className="text-emerald-50 flex items-center gap-2 mb-1">
             <Wallet size={16} /> Estimated Balance
           </p>
           <div className="flex items-end gap-2 mb-6">
             <h1 className="text-3xl font-extrabold text-white tracking-tight">{formatCoinBalance(totalUsdcValue)}</h1>
             <span className="text-emerald-100 text-sm font-bold mb-0.5 opacity-80">USDC</span>
             <span className="text-emerald-200 text-xs font-bold mb-0.5 opacity-70 ml-2">(${usdcPrice.toFixed(4)})</span>
           </div>

           <div className="flex bg-black/20 backdrop-blur-sm rounded-2xl p-4 justify-between items-center border border-white/10">
            <div>
              <p className="text-xs text-emerald-100/70 mb-1">Status</p>
              <p className="text-lg font-semibold text-white">Active</p>
            </div>
            <button 
              onClick={() => navigateTo('deposit')}
              className="bg-emerald-500 text-white border border-emerald-400/50 px-4 py-2 rounded-xl text-sm font-bold shadow-lg active:scale-95 transition-transform cursor-pointer"
            >
              Deposit
            </button>
          </div>
        </div>
      </div>

      {/* Daily Check-In Section */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 mb-6">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-full bg-amber-50 flex items-center justify-center text-amber-500">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Daily Check-In</h3>
              <p className="text-[11px] text-slate-400">Claim consecutive login bonus coins!</p>
            </div>
          </div>
          <div className="bg-indigo-50 text-indigo-700 text-xs font-black px-3 py-1 rounded-full flex items-center gap-1">
            <span>Streak:</span>
            <span className="text-sm font-sans">{userCheckInInfo.checkInStreak || 0} Days</span>
          </div>
        </div>

        {/* 7-Days Streak Grid */}
        <div className="grid grid-cols-7 gap-1.5 mb-5 mt-2">
          {[1, 2, 3, 4, 5, 6, 7].map((day) => {
            const isCompleted = (userCheckInInfo.checkInStreak || 0) >= day;
            let dayReward = 10;
            if (day === 2) dayReward = 20;
            else if (day === 3) dayReward = 35;
            else if (day === 4) dayReward = 50;
            else if (day === 5) dayReward = 70;
            else if (day === 6) dayReward = 100;
            else if (day === 7) dayReward = 150;

            const isCurrent = (userCheckInInfo.checkInStreak || 0) + 1 === day || ((userCheckInInfo.checkInStreak || 0) === 0 && day === 1);
            const isTodayChecked = userCheckInInfo.lastCheckInDate === new Date().toISOString().split('T')[0];
            const isTargetDay = isCurrent && !isTodayChecked;

            return (
              <div 
                key={day} 
                className={`relative flex flex-col items-center justify-between p-2 rounded-xl border text-center transition-all ${
                  isCompleted 
                    ? 'bg-emerald-50 border-emerald-100 text-emerald-800' 
                    : isTargetDay 
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-800 scale-102 ring-2 ring-indigo-100 animate-pulse'
                      : 'bg-slate-50/50 border-slate-100 text-slate-500'
                }`}
              >
                <div className="text-[9px] font-bold uppercase tracking-tight opacity-80 mb-1">D{day}</div>
                
                <div className="my-1 flex items-center justify-center">
                  {isCompleted ? (
                    <CheckCircle2 size={16} className="text-emerald-500" />
                  ) : (
                    <Coins size={14} className={isTargetDay ? 'text-indigo-500' : 'text-slate-300'} />
                  )}
                </div>

                <div className="text-[10px] font-mono font-black">+{dayReward}</div>
              </div>
            );
          })}
        </div>

        {/* Action Button */}
        {(() => {
          const todayStr = new Date().toISOString().split('T')[0];
          const hasCheckedInToday = userCheckInInfo.lastCheckInDate === todayStr;

          return (
            <button
              disabled={hasCheckedInToday || isCheckingIn}
              onClick={handleDailyCheckIn}
              className={`w-full py-3.5 rounded-2xl font-bold text-xs select-none shadow-sm transition-all flex items-center justify-center gap-2 ${
                hasCheckedInToday
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  : 'bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white cursor-pointer active:scale-98 shadow-lg shadow-indigo-100 animate-pulse'
              }`}
            >
              {isCheckingIn ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Verifying Check-In...</span>
                </>
              ) : hasCheckedInToday ? (
                <>
                  <CheckCircle2 size={14} className="text-slate-400" />
                  <span>Checked In Today! Come back tomorrow</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} className="text-indigo-200" />
                  <span>Claim Daily Check-In Reward</span>
                </>
              )}
            </button>
          );
        })()}
      </div>

      {/* Check-In Success Modal */}
      <AnimatePresence>
        {showCheckInModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-6 max-w-sm w-full border border-slate-100 shadow-2xl relative overflow-hidden"
            >
              {/* Sparkle background elements */}
              <div className="absolute -left-10 -top-10 w-24 h-24 rounded-full bg-indigo-50 blur-xl"></div>
              <div className="absolute -right-10 -bottom-10 w-24 h-24 rounded-full bg-emerald-50 blur-xl"></div>

              <div className="text-center relative z-10 py-4 flex flex-col items-center">
                <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center text-amber-500 mb-4 animate-bounce">
                  <Coins size={32} />
                </div>
                
                <h3 className="text-xl font-black text-slate-800 mb-1">Check-In Successful!</h3>
                <p className="text-xs text-slate-400 max-w-xs mb-6">
                  You successfully checked in on consecutive days! Your check-in streak has increased.
                </p>

                {/* Reward details */}
                <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl w-full mb-6">
                  <div className="flex justify-between items-center mb-2 px-2">
                    <span className="text-xs text-slate-500">Streak Day:</span>
                    <span className="text-sm font-extrabold text-indigo-600">Day {userCheckInInfo.checkInStreak}</span>
                  </div>
                  <div className="flex justify-between items-center px-2">
                    <span className="text-xs text-slate-500">Bonus rewarded:</span>
                    <span className="text-sm font-black text-emerald-600 flex items-center gap-1">
                      <Sparkles size={12} />+{checkInReward} Coins
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => setShowCheckInModal(false)}
                  className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-xl text-xs cursor-pointer shadow-md select-none active:scale-98 transition-all"
                >
                  Awesome, Thanks!
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Identity Verification Portal (KYC) Card */}

      {/* Social Tasks Earning Banner */}
      <div className="bg-gradient-to-r from-indigo-650 to-purple-650 dark:from-indigo-950/40 dark:to-purple-950/40 rounded-3xl p-5 border border-indigo-150/20 hover:border-indigo-250 dark:border-indigo-900/60 dark:hover:border-indigo-850 shadow-sm flex items-center justify-between mb-6 text-left relative overflow-hidden h-[120px]">
        <div className="absolute right-[-20px] top-[-20px] bg-white/10 dark:bg-indigo-500/5 w-24 h-24 rounded-full blur-xl pointer-events-none"></div>
        <div className="z-10 flex-1 flex flex-col justify-between h-full">
          <div>
            <span className="bg-white/15 text-white dark:text-indigo-400 text-[8.5px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full inline-block mb-1 border border-white/5 dark:border-indigo-950">
              Limited Time Bonus
            </span>
            <h4 className="text-sm font-black text-white dark:text-slate-100 leading-tight">Social Media Tasks Hub</h4>
            <p className="text-[10px] text-indigo-100 dark:text-slate-400 font-bold tracking-tight opacity-95 mt-0.5">
              Follow official channels & claim up to +3,700 ZHR instantly!
            </p>
          </div>
          <button 
            onClick={() => navigateTo('social')}
            className="w-fit bg-white hover:bg-slate-50 text-indigo-600 font-black text-[10.5px] px-4 py-2 rounded-xl transition-all shadow-md hover:scale-102 active:scale-98 cursor-pointer flex items-center gap-1 mt-1.5"
          >
            <span>Start Earning</span>
            <Sparkles size={11} className="text-amber-500 animate-pulse" />
          </button>
        </div>
        
        {/* Animated Coins Visual on Right Side */}
        <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
          <div className="absolute w-12 h-12 bg-white/10 dark:bg-purple-500/10 rounded-full blur-xl animate-pulse"></div>
          <Coins size={40} className="text-amber-300 dark:text-amber-500 animate-bounce" />
        </div>
      </div>
      
      {/* Quick Actions */}
      <div className="grid grid-cols-4 gap-2 mb-8">
        <button 
          onClick={() => navigateTo('wallet')}
          className="flex flex-col items-center justify-center gap-2 bg-white p-3 py-4 rounded-3xl border border-slate-100 hover:border-emerald-100 group transition-all"
        >
          <div className="w-11 h-11 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
            <Wallet size={22} />
          </div>
          <span className="font-bold text-slate-700 text-[11px] text-center leading-tight">My Wallet</span>
        </button>
        <button 
          onClick={() => navigateTo('quran')}
          className="flex flex-col items-center justify-center gap-2 bg-white p-3 py-4 rounded-3xl border border-slate-100 hover:border-indigo-100 group transition-all"
        >
          <div className="w-11 h-11 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
            <BookOpen size={22} />
          </div>
          <span className="font-bold text-slate-700 text-[11px] text-center leading-tight">Quran Pak</span>
        </button>
        <button 
          onClick={() => navigateTo('p2p')}
          className="flex flex-col items-center justify-center gap-2 bg-white p-3 py-4 rounded-3xl border border-slate-100 hover:border-indigo-100 group transition-all"
        >
          <div className="w-11 h-11 bg-purple-50 text-purple-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
            <ArrowDownUp size={22} />
          </div>
          <span className="font-bold text-slate-700 text-[11px] text-center leading-tight">P2P Trade</span>
        </button>

        <button 
          onClick={() => navigateTo('affiliate')}
          className="flex flex-col items-center justify-center gap-2 bg-white p-3 py-4 rounded-3xl border border-slate-100 hover:border-indigo-100 group transition-all"
        >
          <div className="w-11 h-11 bg-pink-50 text-pink-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
            <Users size={22} />
          </div>
          <span className="font-bold text-slate-700 text-[11px] text-center leading-tight">Referrals</span>
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-tighter mb-1">Total Earned</div>
          <div className="text-xl font-bold text-slate-900">{formatCoinBalance(totalEarned)}</div>
        </div>
        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-tighter mb-1">Withdrawn</div>
          <div className="text-xl font-bold text-slate-900">{formatCoinBalance(totalWithdrawn)}</div>
        </div>
      </div>
      {/* Recent Transactions */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-slate-900">Recent History</h3>
          <button 
            onClick={() => navigateTo('history')}
            className="text-emerald-600 text-xs font-medium cursor-pointer hover:underline"
          >
            View All
          </button>
        </div>
        
        {recentTxs.length === 0 ? (
          <div className="text-center py-10 bg-white rounded-2xl border border-slate-200 border-dashed shadow-sm">
            <Clock size={32} className="text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">No transactions yet.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col shadow-sm">
           <div className="flex justify-between items-center px-2 mb-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
             <span>Transaction</span>
             <span>Amount</span>
           </div>
           <div className="w-full space-y-3">
            {recentTxs.map((tx, idx) => (
              <div key={tx.id + '-dash-' + idx} className="flex items-center justify-between text-xs py-2 border-b border-slate-50 last:border-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${
                    tx.type === 'earn' ? 'bg-emerald-50 text-emerald-600' : 
                    tx.type === 'deposit' ? 'bg-indigo-50 text-indigo-600' : 
                    'bg-rose-50 text-rose-600'
                  }`}>
                    {tx.type === 'earn' || tx.type === 'deposit' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                  </div>

                  <div>
                    <span className="text-slate-900 font-bold block mb-0.5">{tx.title}</span>
                    <div className="flex items-center gap-2 mt-1">
                       <span className="text-[10px] font-medium text-slate-400">{new Date(tx.date).toLocaleDateString()}</span>
                       {tx.trxId && (
                         <ClickToCopy 
                           text={tx.trxId} 
                           label="ID: " 
                           className="font-mono text-[9px] font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded inline-flex shadow-sm"
                         />
                       )}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <span className={`font-bold tracking-tight block mb-0.5 ${tx.type === 'earn' || tx.type === 'deposit' ? 'text-emerald-600' : 'text-slate-700'}`}>
                    {tx.type === 'earn' || tx.type === 'deposit' ? '+' : '-'}{formatCoinBalance(tx.amount)} {tx.coinName || 'Coins'}
                  </span>
                  <span className={`text-[10px] flex items-center justify-end gap-1 uppercase tracking-wider font-bold ${
                    tx.status === 'confirmed' || tx.status === 'approved' ? 'text-emerald-500' : 
                    tx.status === 'pending' ? 'text-amber-500' : 'text-slate-400'
                  }`}>
                    {tx.status}
                  </span>
                </div>
              </div>
            ))}
           </div>

           {transactions.length > txLimit && (
              <button
                onClick={() => setTxLimit(prev => prev + 5)}
                className="mt-4 w-full bg-slate-50 border border-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2.5 px-4 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-sm animate-fade-in"
              >
                <span>More Show</span>
                <span className="text-[10px] text-slate-400 font-semibold bg-white border border-slate-200 px-1.5 py-0.5 rounded-full">{transactions.length - txLimit} left</span>
              </button>
           )}
          </div>
        )}
      </div>

    </motion.div>
  );
}
