import React from 'react';
import { useAuth } from '../context/AuthContext';
import { DriverBeeLogo } from './DriverBeeLogo';
import { MapPin, ChevronDown, User } from 'lucide-react';

interface HeroProps {
  onQuickBook?: () => void;
  selectedCity?: string;
  onOpenCitySelector?: () => void;
  onOpenNotifications?: () => void;
  onOpenAuth?: (mode?: 'login' | 'signup') => void;
  onOpenProfile?: () => void;
}

export const Hero: React.FC<HeroProps> = ({
  selectedCity = 'Warangal',
  onOpenCitySelector,
  onOpenAuth,
  onOpenProfile,
}) => {
  const { user, profile } = useAuth();
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Sign In';

  return (
    <section className="relative overflow-hidden bg-[#FCFCFC] pt-4 sm:pt-12 pb-24 sm:pb-28">
      {/* Subtle warm DriverBee yellow concentric arc accent on the right */}
      <div
        className="pointer-events-none absolute -top-20 -right-24 sm:-top-10 sm:right-0 w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] opacity-80"
        aria-hidden="true"
      >
        <svg viewBox="0 0 460 460" fill="none" className="w-full h-full">
          <circle cx="290" cy="210" r="175" stroke="#FEF3C7" strokeWidth="36" />
          <circle cx="290" cy="210" r="105" stroke="#FEF9C3" strokeWidth="26" />
        </svg>
      </div>

      <div className="max-w-[960px] mx-auto px-4 sm:px-6 relative z-10">
        {/* Compact mobile top bar when Header desktop bar is hidden */}
        <div className="lg:hidden flex items-center justify-between gap-2 pb-5">
          <DriverBeeLogo
            height={26}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCitySelector}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-full text-xs font-semibold text-gray-800 shadow-2xs"
            >
              <MapPin className="w-3.5 h-3.5 text-amber-500" />
              <span className="max-w-[90px] truncate">{selectedCity.split(',')[0]}</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            <button
              type="button"
              onClick={() => (user ? onOpenProfile?.() : onOpenAuth?.('login'))}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-gray-200 rounded-full text-xs font-bold text-gray-900 shadow-2xs"
            >
              <span className="w-5 h-5 rounded-full bg-[#F59E0B] text-white flex items-center justify-center text-[10px] font-black">
                {user ? displayName.charAt(0).toUpperCase() : <User className="w-3 h-3" />}
              </span>
              <span className="max-w-[72px] truncate">{user ? displayName.split(' ')[0] : 'Sign In'}</span>
            </button>
          </div>
        </div>

        {/* Clean Hero Heading matching driverbee.in */}
        <div className="max-w-2xl">
          <h1 className="text-[36px] sm:text-[50px] font-black tracking-tight text-[#0A0A0A] leading-[1.08] font-display">
            Book Your Driver
          </h1>
          <p className="mt-2 text-sm sm:text-base text-gray-500 font-medium">
            Your car. Your route. Your driver.
          </p>
        </div>
      </div>
    </section>
  );
};
