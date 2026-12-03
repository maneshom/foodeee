import React from 'react';
import { Compass, Map, Bookmark, FolderHeart, Plus, User, Sparkles } from 'lucide-react';
import { ActiveTab } from '../../types';

interface BottomNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onOpenAddModal: () => void;
  onOpenAiModal?: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'map', label: 'Map', icon: Map },
  { id: 'saved', label: 'Saved', icon: Bookmark },
  { id: 'collections', label: 'Lists', icon: FolderHeart },
  { id: 'profile', label: 'Profile', icon: User },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onTabChange,
  onOpenAddModal,
  onOpenAiModal,
}) => {
  return (
    <>
      {/* Floating Add FAB on non-Map views */}
      {activeTab !== 'map' && (
        <button
          onClick={onOpenAiModal || onOpenAddModal}
          className="md:hidden fixed bottom-[5.25rem] right-4 z-40 inline-flex items-center gap-2 pl-3.5 pr-4 py-3 rounded-full bg-forest-900 hover:bg-forest-800 text-cream-100 shadow-soft-lg border border-forest-700/60 active:scale-95 transition-all"
          aria-label="AI Restaurant Identifier"
        >
          <span className="w-6 h-6 rounded-full bg-food-orange text-white flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
          </span>
          <span className="text-xs font-bold tracking-tight">AI Save</span>
        </button>
      )}

      {/* 5-Tab Symmetrical Mobile Navigation Dock */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-stone-200/80 px-2 bottom-bar-safe shadow-[0_-8px_24px_-6px_rgba(22,52,43,0.08)]">
        <nav aria-label="Primary mobile navigation" className="flex items-center justify-around h-16 max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center flex-1 h-12 rounded-2xl transition-all duration-200 active:scale-95 relative ${
                  isActive
                    ? 'text-forest-950'
                    : 'text-stone-400 hover:text-stone-700'
                }`}
              >
                <div
                  className={`px-3.5 py-1 rounded-full transition-all duration-200 flex items-center justify-center ${
                    isActive ? 'bg-forest-900/10' : 'bg-transparent'
                  }`}
                >
                  <Icon
                    className={`w-[19px] h-[19px] transition-transform duration-200 ${
                      isActive ? 'text-food-orange scale-105 stroke-[2.25]' : 'stroke-[1.9]'
                    }`}
                  />
                </div>
                <span
                  className={`text-[10px] mt-0.5 tracking-tight transition-colors ${
                    isActive ? 'font-extrabold text-forest-950' : 'font-medium text-stone-500'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
};
