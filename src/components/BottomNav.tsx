import { Home, PlaySquare, Wallet, History, ShieldAlert, Download, Dices, Gamepad2, Pickaxe, Activity, User, BookOpen, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';

interface BottomNavProps {
  currentView: string;
  userEmail?: string;
  isAdmin: boolean;
  onChangeView: (view: string) => void;
}

export default function BottomNav({ currentView, userEmail, isAdmin, onChangeView }: BottomNavProps) {
  const navItems = [
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'watch', icon: PlaySquare, label: 'Ads' },
    { id: 'mining', icon: Pickaxe, label: 'Mining' },
    { id: 'social', icon: Sparkles, label: 'Tasks' },
    { id: 'wallet', icon: Wallet, label: 'Wallet' },
    { id: 'profile', icon: User, label: 'Profile' },
    ...(isAdmin ? [{ id: 'admin', icon: ShieldAlert, label: 'Admin' }] : []),
  ];

  return (
    <div className="absolute bottom-0 w-full bg-white border-t border-slate-200 pb-safe">
      <div className="flex justify-around items-center px-1 py-1.5">
        {navItems.map((item) => {
          const isActive = currentView === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onChangeView(item.id)}
              className={`flex-1 min-w-0 max-w-[64px] flex flex-col items-center p-2.5 relative transition-colors duration-300 ${
                isActive ? 'text-emerald-600 font-extrabold' : 'text-slate-500 hover:text-slate-850'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-pill"
                  className="absolute inset-x-0.5 inset-y-1 bg-emerald-50 rounded-xl"
                  transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                />
              )}
              <Icon className="z-10 mb-0.5" size={20} strokeWidth={isActive ? 2.5 : 2} />
              <span className="text-[9px] font-bold z-10 tracking-tight truncate w-full block text-center">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
