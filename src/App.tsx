import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Dashboard from './views/Dashboard';
import WatchAd from './views/WatchAd';
import Withdraw from './views/Withdraw';
import Deposit from './views/Deposit';
import History from './views/History';
import Auth from './views/Auth';
import Landing from './views/Landing';
import AdminPanel from './views/AdminPanel';
import P2P from './views/P2P';
import Support from './views/Support';
import Affiliate from './views/Affiliate';
import Mining from './views/Mining';
import UserWallet from './views/UserWallet';
import BottomNav from './components/BottomNav';
import LiveTransactions from './views/LiveTransactions';
import { Transaction } from './types';
import Quran from './views/Quran';
import Profile from './views/Profile';
import Settings from './views/Settings';
import SocialTasks from './views/SocialTasks';

export default function App() {
  const [currentView, setCurrentView] = useState('home');
  const [isAdmin, setIsAdmin] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  const viewNames: Record<string, string> = {
    watch: 'Watch Ads & Earn',
    deposit: 'Coin Deposit',
    wallet: 'My Wallet',
    withdraw: 'Coin Withdrawal',
    affiliate: 'Affiliate & Referrals',
    history: 'Transaction History',
    mining: 'Cloud Mining',
    'live-trans': 'Live Transactions Feed',
    p2p: 'P2P Trading Exchange',
    support: 'Support Chat',
    profile: 'User Profile',
    settings: 'System Settings',
    social: 'Social Tasks'
  };

  const handleViewChange = (view: string) => {
    setCurrentView(view);
  };

  // ... (rest of App component)
  // Initialize with some demo balance or 0
  const [balance, setBalance] = useState<number>(0);
  const [cryptoBalances, setCryptoBalances] = useState<Record<string, number>>({});
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isUserDataReady, setIsUserDataReady] = useState(false);

  const [showLanding, setShowLanding] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [zhcPrice, setZhcPrice] = useState<number>(1);
  const [usdcPrice, setUsdcPrice] = useState<number>(1.0);

  // Fetch Prices
  useEffect(() => {
    const fetchPrices = async () => {
        try {
            const res = await fetch('/api/market/prices');
            const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, zhcPrice: 1, usdcPrice: 1.0}; } });
            if (data.success) {
                setZhcPrice(data.zhcPrice);
                setUsdcPrice(data.usdtPrice || data.usdcPrice); // use either if legacy server returns usdtPrice
            }
        } catch (e) {
            
        }
    };
    fetchPrices();
    const interval = setInterval(fetchPrices, 60000); // refresh every minute
    return () => clearInterval(interval);
  }, []);

  // Load auth state from local storage on mount
  useEffect(() => {
    const savedAuth = localStorage.getItem('ad_rewards_auth');
    const savedName = localStorage.getItem('ad_rewards_name');
    const savedEmail = localStorage.getItem('ad_rewards_email');
    
    if (savedAuth === 'true' && savedEmail) {
      setIsAuthenticated(true);
      setUserName(savedName || '');
      setUserEmail(savedEmail);
    } else {
      setIsUserDataReady(true);
    }
    
    setIsLoaded(true);
  }, []);

  // Set up polling for user data
  const refreshUser = () => {
    if (!userEmail) return;
    
    // Refresh user's own data
    fetch(`/api/user/${encodeURIComponent(userEmail)}?t=${Date.now()}`)
      .then(async res => { const t = await res.text(); try { return JSON.parse(t); } catch { return {success: false}; } })
      .then(data => {
          if (data.success) {
            if (data.data) {
              if (data.data.isBlocked) {
                alert("Your account has been blocked. Please contact support.");
                handleLogout();
                return;
              }
              // Update local state purely from server
              setBalance(data.data.balance || 0);
              setCryptoBalances(data.data.cryptoBalances || {});
              setTransactions(data.data.transactions || []);
            } else {
              // User exists in local storage but not in backend... silently register them!
              fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  name: userName || 'User',
                  email: userEmail,
                  password: 'google_sso_no_password'
                })
              }).catch(() => {});
            }
          }
          setIsUserDataReady(true);
        })
        .catch(() => {});

    // Refresh admin status
    fetch('/api/admin/admins')
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          setIsAdmin(!!d.data[userEmail?.trim().toLowerCase() || '']);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!isAuthenticated || !userEmail) return;

    // Fetch immediately
    refreshUser();

    const handleRefresh = () => {
       refreshUser();
    };
    window.addEventListener('refresh-user', handleRefresh);

    // Poll every 10 seconds
    const interval = setInterval(refreshUser, 10000);

    return () => {
      clearInterval(interval);
      window.removeEventListener('refresh-user', handleRefresh);
    };
  }, [isAuthenticated, userEmail, currentView]);

  const handleLogin = (name: string, email: string) => {
    setIsAuthenticated(true);
    setUserName(name);
    setUserEmail(email);
    localStorage.setItem('ad_rewards_auth', 'true');
    localStorage.setItem('ad_rewards_name', name);
    localStorage.setItem('ad_rewards_email', email);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUserName('');
    setUserEmail('');
    setBalance(0);
    setCryptoBalances({});
    setTransactions([]);
    localStorage.removeItem('ad_rewards_auth');
    localStorage.removeItem('ad_rewards_name');
    localStorage.removeItem('ad_rewards_email');
    setCurrentView('home');
    setIsUserDataReady(true);
  };

  // Handlers
  const handleEarn = (amount: number, title: string, skipServerPost: boolean = false) => {
    const id = Math.random().toString(36).substr(2, 9);
    const trxId = 'EARN-' + Date.now() + Math.floor(Math.random()*1000);
    
    // Immediate UI update
    setBalance(prev => prev + amount);
    setTransactions(prev => [
      {
        id,
        trxId,
        type: 'earn',
        amount,
        title,
        date: new Date().toISOString(),
        status: 'confirmed'
      },
      ...prev
    ]);

    // Send to server immediately
    if (!skipServerPost) {
      fetch('/api/user/earn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, amount, title, id, trxId })
      }).catch(() => {});
    }
  };

  const handleWithdraw = (amount: number, title: string, method: string, id: string, trxId: string) => {
    let cleanMethod = method;
    const normMethod = String(method || '').toLowerCase();
    if (normMethod.includes('usdc') || normMethod.includes('usd coin')) {
      cleanMethod = 'USDC';
    } else if (normMethod.includes('usdt') || normMethod.includes('tether')) {
      cleanMethod = 'USDT';
    } else if (normMethod.includes('zahira') || normMethod.includes('zhc') || normMethod.includes('zhr')) {
      cleanMethod = 'Zahiracoin';
    }

    // For local optimisic update
    setCryptoBalances(prev => ({
        ...prev,
        [cleanMethod]: (prev[cleanMethod] || 0) - amount
    }));

    setTransactions(prev => [
      {
        id,
        trxId,
        type: 'withdraw',
        amount,
        title,
        date: new Date().toISOString(),
        status: 'pending',
        method: cleanMethod
      },
      ...prev
    ]);
    return true;
  };

  const handleDeposit = (amount: number, method: string, trxId: string, senderAccount: string, id: string) => {
    setTransactions(prev => [
      {
        id,
        trxId,
        type: 'deposit',
        amount,
        title: `Deposit via ${method}`,
        date: new Date().toISOString(),
        status: 'confirmed',
        method
      },
      ...prev
    ]);
    // Instantly sync the user's updated balance from the server
    setTimeout(() => {
       refreshUser();
    }, 500);
    return true;
  };



  if (!isLoaded) return null; // Avoid hydration mismatch visually briefly

  if (!isAuthenticated) {
    if (showLanding) {
      return (
          <div className="flex justify-center bg-slate-900 min-h-screen font-sans selection:bg-indigo-500/30 text-white">
            <div className="w-full max-w-[440px] md:max-w-2xl bg-slate-900 min-h-[100dvh] relative shadow-2xl overflow-hidden flex flex-col font-sans">
              <Landing onGetStarted={() => setShowLanding(false)} />
            </div>
          </div>
      );
    }

    return (
        <div className={`flex justify-center min-h-screen font-sans selection:bg-emerald-500/30 transition-colors duration-300 ${darkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-800'}`}>
          <div className={`w-full max-w-[440px] md:max-w-2xl min-h-[100dvh] relative shadow-2xl overflow-hidden flex flex-col font-sans transition-colors duration-300 ${darkMode ? 'dark bg-slate-950 text-slate-100 border-x border-slate-900/40' : 'bg-slate-50 text-slate-800'}`}>
            <Auth onLogin={handleLogin} />
          </div>
        </div>
    );
  }

  return (
    <div className={`flex justify-center min-h-screen font-sans selection:bg-emerald-500/30 transition-colors duration-300 ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-800'}`}>
      {/* Mobile App Container */}
      <div className={`w-full max-w-[440px] md:max-w-2xl min-h-[100dvh] relative shadow-2xl overflow-hidden flex flex-col font-sans transition-colors duration-300 ${darkMode ? 'dark bg-slate-950 text-slate-100 border-x border-slate-900/40' : 'bg-slate-50 text-slate-800'}`}>
        
        {/* Dynamic Content Area */}
        <div className="flex-1 relative overflow-hidden">
          <AnimatePresence mode="wait">
            {currentView === 'home' && (
              <motion.div key="home" className="h-full">
                <Dashboard 
                    balance={balance} 
                    zhcPrice={zhcPrice}
                    usdcPrice={usdcPrice}
                    cryptoBalances={cryptoBalances}
                    transactions={transactions} 
                    navigateTo={handleViewChange} 
                    onNavigateAction={(view, id) => {
                        handleViewChange(view);
                    }}
                    userName={userName} 
                    userEmail={userEmail}
                    onLogout={handleLogout} 
                    onRefreshUser={refreshUser}
                />
              </motion.div>
            )}
            {currentView === 'watch' && (
              <motion.div key="watch" className="h-full">
                <WatchAd onEarn={handleEarn} userEmail={userEmail} balance={balance} />
              </motion.div>
            )}
            {currentView === 'deposit' && (
              <motion.div key="deposit" className="h-full">
                <Deposit userName={userName} userEmail={userEmail} onDeposit={handleDeposit} onBack={() => handleViewChange('home')} />
              </motion.div>
            )}
            {currentView === 'wallet' && (
              <motion.div key="wallet" className="h-full">
                <UserWallet balance={balance} zhcPrice={zhcPrice} cryptoBalances={cryptoBalances} navigateTo={handleViewChange} onBack={() => handleViewChange('home')} />
              </motion.div>
            )}
            {currentView === 'withdraw' && (
              <motion.div key="withdraw" className="h-full">
                <Withdraw balance={balance} zhcPrice={zhcPrice} cryptoBalances={cryptoBalances} userName={userName} userEmail={userEmail} onWithdraw={handleWithdraw} onBack={() => handleViewChange('home')} />
              </motion.div>
            )}
            {currentView === 'support' && (
              <motion.div key="support" className="h-full bg-slate-50 rounded-[40px] shadow-2xl border-4 border-slate-900/10 overflow-hidden">
                <Support userEmail={userEmail} onBack={() => handleViewChange('home')} />
              </motion.div>
            )}
            {currentView === 'affiliate' && (
              <motion.div key="affiliate" className="h-full bg-slate-50 rounded-[40px] shadow-2xl border-4 border-slate-900/10 overflow-hidden">
                <Affiliate userEmail={userEmail} onBack={() => handleViewChange('home')} />
              </motion.div>
            )}
            {currentView === 'history' && (
              <motion.div key="history" className="h-full">
                <History transactions={transactions} onBack={() => handleViewChange('home')} />
              </motion.div>
            )}
            {currentView === 'mining' && (
              <motion.div key="mining" className="h-full">
                <Mining 
                  balance={balance} 
                  userName={userName} 
                  userEmail={userEmail}
                  onEarn={handleEarn}
                  onBack={() => handleViewChange('home')} 
                  refreshUser={refreshUser}
                />
              </motion.div>
            )}
            {currentView === 'live-trans' && (
              <motion.div key="live-trans" className="h-full">
                <LiveTransactions onBack={() => handleViewChange('home')} />
              </motion.div>
            )}
            {currentView === 'p2p' && (
              <motion.div key="p2p" className="h-full">
                <P2P 
                  balance={balance} 
                  cryptoBalances={cryptoBalances}
                  userName={userName} 
                  userEmail={userEmail}
                  onRefresh={refreshUser}
                  onBack={() => {
                      handleViewChange('home');
                  }} 
                />
              </motion.div>
            )}
            {currentView === 'admin' && (
              <motion.div key="admin" className="h-full overflow-y-auto bg-white p-4 pb-32">
                <AdminPanel />
              </motion.div>
            )}
            {currentView === 'quran' && (
              <motion.div key="quran" className="h-full">
                <Quran onEarn={handleEarn} onBack={() => handleViewChange('home')} />
              </motion.div>
            )}
            {currentView === 'profile' && (
              <motion.div key="profile" className="h-full">
                <Profile 
                  userName={userName}
                  userEmail={userEmail}
                  balance={balance}
                  onBack={() => handleViewChange('home')}
                  onNavigateSettings={() => handleViewChange('settings')}
                />
              </motion.div>
            )}
            {currentView === 'settings' && (
              <motion.div key="settings" className="h-full">
                <Settings 
                  onBack={() => handleViewChange('profile')}
                  darkMode={darkMode}
                  setDarkMode={setDarkMode}
                  userEmail={userEmail}
                  userName={userName}
                />
              </motion.div>
            )}
            {currentView === 'social' && (
              <motion.div key="social" className="h-full">
                <SocialTasks 
                  userEmail={userEmail}
                  zhcPrice={zhcPrice}
                  onBack={() => handleViewChange('home')}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Floating Bottom Nav */}
        <BottomNav currentView={currentView} userEmail={userEmail} isAdmin={isAdmin} onChangeView={handleViewChange} />
      </div>
    </div>
  );
}
