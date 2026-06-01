import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PlaySquare } from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

interface AuthProps {
  onLogin: (name: string, email: string) => void;
}

export default function Auth({ onLogin }: AuthProps) {
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    try {
      setError('');
      setIsLoading(true);
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      
      const email = user.email || '';
      const res = await fetch(`/api/user/${encodeURIComponent(email)}`);
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      
      if (data.success && !data.data) {
        // Register the new user
        await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: user.displayName || 'Google User',
            email: email,
            password: 'google_sso_no_password'
          })
        });
      } else if (data.success && data.data && data.data.isBlocked) {
        setError('Your account has been blocked. Please contact support.');
        auth.signOut();
        setIsLoading(false);
        return;
      }

      onLogin(user.displayName || 'Google User', email);
    } catch (err: any) {
      console.error("Auth error:", err);
      
      if (err.message === "Failed to fetch") {
          setError("Network error. Please try again (the server might be restarting or ad blocker enabled).");
      } else {
          setError(err.message || 'Google Sign-In failed');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full w-full bg-slate-50 flex flex-col items-center justify-center p-6 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-50 to-slate-50">
      
      {/* Brand Header */}
      <div className="flex flex-col items-center mb-10 text-center">
        <div className="w-16 h-16 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-xl shadow-emerald-500/20 mb-4">
          <PlaySquare size={32} className="text-white" />
        </div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">RewardPlay</h1>
        <p className="text-slate-500 mt-2 font-medium">Watch Ads and complete tasks to earn real cash today.</p>
      </div>

      <motion.div 
        className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-sm border border-slate-200"
        layout
      >
        <AnimatePresence mode="wait">
          {error && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }} 
              animate={{ height: 'auto', opacity: 1 }} 
              exit={{ height: 0, opacity: 0 }}
              className="bg-red-50 border border-red-200 text-red-600 text-sm font-medium p-3 rounded-xl mb-4 text-center"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-4 text-center">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold py-3.5 rounded-xl shadow-sm flex items-center justify-center gap-3 transition-transform active:scale-95"
          >
            {isLoading ? (
              <span className="text-slate-500">Sign in with Google...</span>
            ) : (
              <>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25C22.56 11.47 22.49 10.72 22.36 10H12V14.26H17.92C17.67 15.63 16.89 16.8 15.72 17.58V20.34H19.28C21.36 18.42 22.56 15.6 22.56 12.25Z" fill="#4285F4"/>
                  <path d="M12 23C14.97 23 17.46 22.02 19.28 20.34L15.72 17.58C14.73 18.24 13.48 18.66 12 18.66C9.13 18.66 6.7 16.72 5.84 14.13H2.17V16.98C3.99 20.59 7.7 23 12 23Z" fill="#34A853"/>
                  <path d="M5.84 14.13C5.62 13.47 5.5 12.75 5.5 12C5.5 11.25 5.62 10.53 5.84 9.87V7.02H2.17C1.42 8.52 1 10.21 1 12C1 13.79 1.42 15.48 2.17 16.98L5.84 14.13Z" fill="#FBBC05"/>
                  <path d="M12 5.34C13.62 5.34 15.06 5.89 16.2 7L19.35 3.85C17.45 2.08 14.96 1 12 1C7.7 1 3.99 3.41 2.17 7.02L5.84 9.87C6.7 7.28 9.13 5.34 12 5.34Z" fill="#EA4335"/>
                </svg>
                Continue with Google
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
