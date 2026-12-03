import React from 'react';
import { Compass, Map, Bookmark, FolderHeart, Plus, User, CheckCircle2, Sparkles } from 'lucide-react';
import { ActiveTab } from '../../types';

interface DesktopSidebarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onOpenAddModal: () => void;
  onOpenAiModal?: () => void;
  savedCount: number;
  visitedCount: number;
  collectionsCount: number;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeTab,
  onTabChange,
  onOpenAddModal,
  onOpenAiModal,
  savedCount,
  visitedCount,
  collectionsCount,
}) => {
  const navItems: { id: ActiveTab; label: string; icon: React.FC<any>; count?: number }[] = [
    { id: 'explore', label: 'Explore Nearby', icon: Compass },
    { id: 'map', label: 'Interactive Map', icon: Map },
    { id: 'saved', label: 'Saved Places', icon: Bookmark, count: savedCount },
    { id: 'collections', label: 'Collections', icon: FolderHeart, count: collectionsCount },
    { id: 'profile', label: 'Memory & Profile', icon: User },
  ];

  const completionPct = savedCount > 0 ? Math.round((visitedCount / savedCount) * 100) : 0;

  return (
    <aside className="hidden md:flex flex-col w-64 bg-cream-50/70 border-r border-stone-200/70 p-5 shrink-0 sticky top-[61px] h-[calc(100vh-61px)]">
      {/* Primary CTAs: AI Import & Manual Entry */}
      <div className="space-y-2 mb-6">
        {onOpenAiModal && (
          <button
            onClick={onOpenAiModal}
            className="w-full flex items-center justify-center gap-2.5 bg-food-orange hover:bg-food-darkOrange text-white font-bold px-4 py-3 rounded-2xl shadow-soft hover:shadow-card transition-all active:scale-[0.98] group"
          >
            <div className="w-6 h-6 rounded-full bg-white/20 text-white flex items-center justify-center group-hover:scale-110 transition-transform">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span className="text-sm tracking-tight">AI Magic Identify</span>
          </button>
        )}
        <button
          onClick={onOpenAddModal}
          className="w-full flex items-center justify-center gap-2 bg-white hover:bg-cream-100 text-forest-900 border border-stone-200/80 font-semibold px-4 py-2.5 rounded-2xl shadow-soft-sm transition-all active:scale-[0.98] text-xs"
        >
          <Plus className="w-3.5 h-3.5 text-stone-500" />
          <span>Manual Entry</span>
        </button>
      </div>

      {/* Navigation List */}
      <nav aria-label="Primary desktop navigation" className="space-y-1 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm transition-all relative ${
                isActive
                  ? 'bg-white text-forest-950 font-bold shadow-soft-sm border border-stone-200/80'
                  : 'text-stone-600 font-semibold hover:bg-white/60 hover:text-forest-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-[18px] h-[18px] transition-colors ${
                    isActive ? 'text-food-orange' : 'text-stone-400'
                  }`}
                />
                <span>{item.label}</span>
              </div>
              {item.count !== undefined && (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                    isActive
                      ? 'bg-food-lightOrange text-food-darkOrange'
                      : 'bg-stone-200/70 text-stone-600'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Exploration Progress Card */}
      <div className="mt-auto pt-5 border-t border-stone-200/70">
        <div className="p-4 rounded-2xl bg-white border border-stone-200/80 shadow-soft-sm space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-forest-950">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Taste Progress
            </span>
            <span className="text-[11px] font-extrabold text-food-orange">{completionPct}%</span>
          </div>

          <div className="w-full h-1.5 bg-cream-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-forest-700 to-food-orange rounded-full transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>

          <p className="text-[11px] text-stone-500 leading-snug">
            <strong className="text-stone-700">{visitedCount}</strong> of{' '}
            <strong className="text-stone-700">{savedCount}</strong> saved places visited
          </p>
        </div>
      </div>
    </aside>
  );
};
