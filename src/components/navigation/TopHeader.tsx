import React, { useState } from 'react';
import { MapPin, Compass, User, ChevronDown, WifiOff, Plus, Sparkles } from 'lucide-react';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { KERALA_CITY_CENTERS } from '../../utils/distance';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface TopHeaderProps {
  currentCityName: string | null;
  onSelectCity: (cityKey: string) => void;
  onRequestGPS: () => void;
  isGpsLoading: boolean;
  onOpenAuth: () => void;
  onOpenAddModal: () => void;
  onOpenAiModal?: () => void;
  userEmail?: string;
  isOnline?: boolean;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  currentCityName,
  onSelectCity,
  onRequestGPS,
  isGpsLoading,
  onOpenAuth,
  onOpenAddModal,
  onOpenAiModal,
  userEmail,
  isOnline = true,
}) => {
  const [showCityMenu, setShowCityMenu] = useState(false);

  useEscapeKey(showCityMenu, () => setShowCityMenu(false));

  const isLiveGps = currentCityName === 'Current Location';

  return (
    <header className="sticky top-0 z-30 bg-cream-100/90 backdrop-blur-xl border-b border-stone-200/70 px-4 py-2.5 transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        {/* Brand Logo & Tagline */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-forest-900 flex items-center justify-center shadow-soft-sm shrink-0 border border-forest-800">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
              <path
                d="M12 2.5C7.86 2.5 4.5 5.86 4.5 10c0 5.25 6.4 10.6 7.12 11.18a.6.6 0 0 0 .76 0C13.1 20.6 19.5 15.25 19.5 10c0-4.14-3.36-7.5-7.5-7.5Z"
                fill="#e85934"
              />
              <circle cx="12" cy="10" r="3.4" fill="#fdfbf7" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-extrabold text-[19px] leading-none text-forest-950 tracking-tight flex items-baseline">
                Foodeee
                <span className="text-food-orange font-serif italic ml-0.5 tracking-normal">
                  .....
                </span>
              </h1>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                  <WifiOff className="w-2.5 h-2.5" /> Offline
                </span>
              )}
              {!userEmail && (
                <span className="hidden xs:inline-block text-[10px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded-full bg-sage-100 text-forest-800 border border-sage-200/80">
                  {isSupabaseConfigured ? 'Demo' : 'Local Demo'}
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-stone-500 hidden sm:block mt-0.5">
              Good food. Found anywhere.
            </p>
          </div>
        </div>

        {/* Right Controls: Location Switcher, Mobile Quick Save, Auth */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Location Selector Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowCityMenu(!showCityMenu)}
              className="flex items-center gap-1.5 bg-white hover:bg-cream-50 text-stone-700 px-3 py-1.5 rounded-full text-xs font-semibold shadow-soft-sm border border-stone-200/90 transition-all active:scale-95"
              title="Change active location"
              aria-expanded={showCityMenu}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isLiveGps ? 'bg-emerald-500 animate-pulse' : 'bg-food-orange'
                }`}
              />
              <span className="max-w-[95px] sm:max-w-[155px] truncate">
                {currentCityName || 'Kochi'}
              </span>
              <ChevronDown className="w-3 h-3 text-stone-400 shrink-0" />
            </button>

            {showCityMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowCityMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-card-hover border border-stone-200/80 p-2 z-50 animate-sheet-up">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 px-3 py-1.5">
                    Active Location
                  </div>

                  <button
                    onClick={() => {
                      setShowCityMenu(false);
                      onRequestGPS();
                    }}
                    disabled={isGpsLoading}
                    className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-forest-900 bg-forest-50/70 hover:bg-forest-100/70 transition-colors"
                  >
                    <Compass
                      className={`w-3.5 h-3.5 text-food-orange ${
                        isGpsLoading ? 'animate-spin' : ''
                      }`}
                    />
                    <span>{isGpsLoading ? 'Locating GPS...' : 'Use Current GPS'}</span>
                  </button>

                  <div className="h-px bg-stone-100 my-1.5" />

                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 px-3 py-1">
                    Kerala Hubs
                  </div>
                  {Object.entries(KERALA_CITY_CENTERS).map(([key, item]) => (
                    <button
                      key={key}
                      onClick={() => {
                        onSelectCity(key);
                        setShowCityMenu(false);
                      }}
                      className="w-full text-left flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-stone-700 hover:bg-cream-200/70 transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <MapPin className="w-3 h-3 text-stone-400" />
                        {item.name}
                      </span>
                      <span className="text-[10px] text-stone-400">Kerala</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* AI Magic Save CTA (Primary feature) */}
          {onOpenAiModal && (
            <button
              onClick={onOpenAiModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-food-orange hover:bg-food-darkOrange text-white shadow-soft transition-all active:scale-95"
              aria-label="AI Restaurant Identifier"
              title="Auto-extract restaurant from Reel or Short"
            >
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              <span className="hidden sm:inline">AI Import</span>
            </button>
          )}

          {/* Mobile Quick Add Action (always reachable from header) */}
          <button
            onClick={onOpenAddModal}
            className="md:hidden w-8 h-8 rounded-full bg-forest-900 hover:bg-forest-800 text-cream-100 flex items-center justify-center shadow-soft-sm active:scale-95 transition-all"
            aria-label="Save restaurant manually"
            title="Manual restaurant entry"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" />
          </button>

          {/* User Sign In / Account Pill */}
          <button
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-forest-900 text-cream-100 hover:bg-forest-800 transition-all shadow-soft-sm active:scale-95"
            aria-label={userEmail ? `Account: ${userEmail}` : 'Sign in'}
          >
            <User className="w-3.5 h-3.5 text-food-orange" />
            <span className="hidden sm:inline max-w-[110px] truncate">
              {userEmail ? userEmail.split('@')[0] : 'Sign In'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
