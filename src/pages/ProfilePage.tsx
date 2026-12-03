import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Bookmark,
  FolderHeart,
  Heart,
  Star,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Download,
  Sparkles,
} from 'lucide-react';
import { SavedPlace, Collection, VisitRecord } from '../types';
import { restaurantService } from '../services/restaurantService';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { formatDate, formatCurrency } from '../utils/formatters';
import { ConfirmDialog } from '../components/feedback/ConfirmDialog';
import { useToast } from '../components/feedback/ToastProvider';

interface ProfilePageProps {
  places: SavedPlace[];
  collections: Collection[];
  userEmail?: string;
  onOpenAuth: () => void;
  onResetData: () => void;
  onSeedSampleData: () => Promise<void>;
  onSelectPlace: (place: SavedPlace) => void;
  installPromptEvent: any;
  onInstallApp: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  places,
  collections,
  userEmail,
  onOpenAuth,
  onResetData,
  onSeedSampleData,
  onSelectPlace,
  installPromptEvent,
  onInstallApp,
}) => {
  const { showToast } = useToast();
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  const loadVisits = async () => {
    const data = await restaurantService.getAllVisits();
    setVisits(data);
  };

  useEffect(() => {
    loadVisits();
  }, [places, userEmail]);

  const handleDeleteVisit = async (e: React.MouseEvent, visitId: string) => {
    e.stopPropagation();
    await restaurantService.deleteVisit(visitId);
    await loadVisits();
    showToast('Visit memory removed', 'info');
  };

  const handleSeedSamples = async () => {
    try {
      setIsSeeding(true);
      await onSeedSampleData();
      showToast('Imported sample Kerala hotspots to your account!');
    } finally {
      setIsSeeding(false);
    }
  };

  const visitedCount = places.filter((p) => p.visitStatus === 'visited').length;
  const favoriteCount = places.filter((p) => p.isFavorite).length;
  const totalSpent = visits.reduce((acc, curr) => acc + (curr.spentAmount || 0), 0);
  const visitedPct = places.length > 0 ? Math.round((visitedCount / places.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Editorial Profile Header Card */}
      <section className="relative rounded-4xl overflow-hidden bg-gradient-to-br from-forest-950 via-forest-900 to-forest-800 text-cream-100 p-6 sm:p-8 shadow-card-hover border border-forest-800">
        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="w-20 h-20 rounded-3xl bg-white/15 backdrop-blur-md text-food-honey flex items-center justify-center font-serif italic text-4xl font-bold border border-white/20 shadow-soft shrink-0">
            {userEmail ? userEmail.charAt(0).toUpperCase() : 'F'}
          </div>

          <div className="flex-1 text-center sm:text-left space-y-3 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-food-honey block mb-0.5">
                  Culinary Passport
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {userEmail ? userEmail.split('@')[0] : 'Kerala Food Explorer'}
                </h2>
                <p className="text-xs text-stone-300 font-medium mt-0.5">
                  {userEmail ||
                    (isSupabaseConfigured
                      ? 'Demo Mode • Sign in to sync across devices'
                      : 'Local Demo Account • Kerala')}
                </p>
              </div>

              <div className="flex items-center justify-center sm:justify-end gap-2">
                {installPromptEvent && (
                  <button
                    onClick={onInstallApp}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-food-orange text-white hover:bg-food-darkOrange transition-colors shadow-soft-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Install App</span>
                  </button>
                )}
                <button
                  onClick={onOpenAuth}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-forest-950 hover:bg-cream-200 transition-colors shadow-soft-sm"
                >
                  {userEmail ? 'Account Settings' : isSupabaseConfigured ? 'Sign In / Sync' : 'Account Mode'}
                </button>
              </div>
            </div>

            {/* 4 Clean Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-300 font-medium">
                  <Bookmark className="w-3.5 h-3.5 text-food-honey" /> Saved
                </div>
                <div className="text-lg font-extrabold text-white mt-0.5">{places.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-300 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Visited
                </div>
                <div className="text-lg font-extrabold text-white mt-0.5">
                  {visitedCount}{' '}
                  <span className="text-[11px] font-semibold text-stone-300">({visitedPct}%)</span>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-300 font-medium">
                  <Heart className="w-3.5 h-3.5 text-red-400" /> Favorites
                </div>
                <div className="text-lg font-extrabold text-white mt-0.5">{favoriteCount}</div>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-300 font-medium">
                  <FolderHeart className="w-3.5 h-3.5 text-sage-200" /> Collections
                </div>
                <div className="text-lg font-extrabold text-white mt-0.5">{collections.length}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="absolute -right-14 -bottom-16 w-64 h-64 rounded-full bg-food-orange/15 blur-3xl pointer-events-none" />
      </section>

      {/* Empty cloud account quick-import card */}
      {userEmail && places.length === 0 && (
        <div className="p-5 rounded-3xl bg-forest-50 border border-forest-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="text-sm font-bold text-forest-950 flex items-center justify-center sm:justify-start gap-1.5">
              <Sparkles className="w-4 h-4 text-food-orange" />
              <span>Want starter Kerala spots in your cloud vault?</span>
            </h3>
            <p className="text-xs text-stone-600">
              Seed 4 sample restaurants from Kochi, Kozhikode, Thrissur, and Palakkad to try things right away.
            </p>
          </div>
          <button
            onClick={handleSeedSamples}
            disabled={isSeeding}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-forest-900 text-cream-100 hover:bg-forest-800 shrink-0 disabled:opacity-50"
          >
            {isSeeding ? 'Importing...' : 'Import Sample Spots'}
          </button>
        </div>
      )}

      {/* Food Memory Journal Section */}
      <div className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-food-orange block mb-0.5">
              Dining History
            </span>
            <h3 className="text-xl font-extrabold text-forest-950 tracking-tight">
              Culinary Memory{' '}
              <span className="font-serif italic font-semibold text-forest-700">journal</span>
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Personal ratings, ordered dishes, and dining notes
            </p>
          </div>

          {totalSpent > 0 && (
            <div className="text-right bg-white px-3.5 py-2 rounded-2xl border border-stone-200/80 shadow-soft-sm">
              <span className="text-[10px] uppercase font-bold tracking-wider text-stone-400 block">
                Logged Spend
              </span>
              <span className="text-sm font-extrabold text-forest-950">
                {formatCurrency(totalSpent)}
              </span>
            </div>
          )}
        </div>

        {visits.length > 0 ? (
          <div className="space-y-3">
            {visits.map((v) => {
              const matchedPlace = places.find((p) => p.restaurantId === v.restaurantId);
              const name = matchedPlace ? matchedPlace.restaurant.name : 'Saved Eatery';
              const city = matchedPlace ? matchedPlace.restaurant.city : 'Kerala';

              return (
                <article
                  key={v.id}
                  onClick={() => matchedPlace && onSelectPlace(matchedPlace)}
                  className="p-4 sm:p-5 rounded-3xl bg-white border border-stone-200/80 shadow-soft-sm hover:shadow-card transition-all cursor-pointer group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                    <div>
                      <h4 className="font-extrabold text-base text-forest-950 group-hover:text-forest-700">
                        {name}
                      </h4>
                      <p className="text-[11px] font-medium text-stone-400">
                        {city} &bull; {formatDate(v.visitDate)}
                      </p>
                    </div>

                    <div className="flex items-center flex-wrap gap-2">
                      <div className="flex items-center gap-1 bg-cream-100 px-2.5 py-1 rounded-full border border-stone-200">
                        <Star className="w-3.5 h-3.5 fill-food-gold text-food-gold" />
                        <span className="text-xs font-bold text-stone-800">{v.rating}/5</span>
                      </div>

                      {v.spentAmount !== undefined && (
                        <span className="text-xs font-bold text-forest-900 bg-forest-50 px-2.5 py-1 rounded-full border border-forest-200">
                          {formatCurrency(v.spentAmount, v.currency)}
                        </span>
                      )}

                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                          v.wouldRevisit
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {v.wouldRevisit ? 'Would Revisit ✓' : 'One-time visit'}
                      </span>

                      <button
                        onClick={(e) => handleDeleteVisit(e, v.id)}
                        className="p-1.5 rounded-full text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Delete memory"
                        aria-label="Delete visit memory"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {v.orderedDishes && v.orderedDishes.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                        Ordered:
                      </span>
                      {v.orderedDishes.map((dish, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-cream-200/75 text-stone-800 border border-stone-200/60"
                        >
                          {dish}
                        </span>
                      ))}
                    </div>
                  )}

                  {v.notes && (
                    <p className="text-xs text-stone-600 leading-relaxed italic bg-cream-50 p-3 rounded-2xl border border-stone-100">
                      “{v.notes}”
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center bg-white rounded-3xl border border-stone-200 text-stone-500 text-xs">
            <p>
              No food memories logged yet. Visit any restaurant and click "Log Memory" to keep records of your meals!
            </p>
          </div>
        )}
      </div>

      {/* System & Privacy Info */}
      <div className="p-5 rounded-3xl bg-cream-200/50 border border-stone-200/80 space-y-3">
        <h4 className="text-xs font-bold text-forest-900 uppercase tracking-wider flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-forest-700" />
          Zero-Cost & Privacy Guarantees
        </h4>
        <ul className="text-xs text-stone-600 space-y-1 list-disc list-inside">
          <li>Zero paid APIs: OpenStreetMap / CARTO tiles with free usage attribution.</li>
          <li>No social media content scraping: Works cleanly on manual attribution and user URLs.</li>
          <li>Offline-ready: User-scoped local cache keeps your places accessible when disconnected.</li>
          <li>Privacy-first: Only you have access to your personal restaurant notes and memories.</li>
        </ul>

        <div className="pt-3 border-t border-stone-200/80 flex items-center justify-between">
          {!userEmail ? (
            <button
              onClick={() => setShowResetConfirm(true)}
              className="inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-800 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          ) : (
            <span className="text-[11px] text-emerald-700 font-semibold">
              Cloud Sync Active
            </span>
          )}

          <span className="text-[11px] text-stone-400">Foodeee v1.0.0</span>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showResetConfirm}
        title="Reset Demo Data?"
        description="This will restore the sample Kerala restaurants, collections, and visit logs back to defaults. Any local demo additions will be cleared."
        confirmLabel="Reset Demo Data"
        variant="warning"
        onConfirm={() => {
          setShowResetConfirm(false);
          onResetData();
        }}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  );
};
