import React, { useState } from 'react';
import {
  FolderHeart,
  Plus,
  Lock,
  Globe,
  ChevronRight,
  X,
  ArrowLeft,
  Utensils,
  Pencil,
  Trash2,
  Check,
} from 'lucide-react';
import { Collection, SavedPlace } from '../types';
import { RestaurantCard } from '../features/restaurants/RestaurantCard';
import { ConfirmDialog } from '../components/feedback/ConfirmDialog';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface CollectionsPageProps {
  collections: Collection[];
  places: SavedPlace[];
  onCreateCollection: (
    name: string,
    description: string,
    icon: string,
    isPublic: boolean
  ) => Promise<void>;
  onUpdateCollection: (
    collectionId: string,
    updates: { name: string; description: string; iconOrEmoji: string; isPublic: boolean }
  ) => Promise<void>;
  onDeleteCollection: (collectionId: string) => Promise<void>;
  onTogglePlaceInCollection: (collectionId: string, placeId: string) => Promise<void>;
  onSelectPlace: (place: SavedPlace) => void;
  onToggleFavorite: (placeId: string) => void;
  onToggleVisited: (placeId: string) => void;
  onLogVisit: (place: SavedPlace) => void;
}

const COLLECTION_EMOJIS = ['🍚', '☕', '🍲', '🥩', '🍃', '🌙', '🍬', '🥂'];

export const CollectionsPage: React.FC<CollectionsPageProps> = ({
  collections,
  places,
  onCreateCollection,
  onUpdateCollection,
  onDeleteCollection,
  onTogglePlaceInCollection,
  onSelectPlace,
  onToggleFavorite,
  onToggleVisited,
  onLogVisit,
}) => {
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showManagePlacesModal, setShowManagePlacesModal] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newEmoji, setNewEmoji] = useState('🍽️');
  const [isPublic, setIsPublic] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEscapeKey(showFormModal, () => setShowFormModal(false));
  useEscapeKey(showManagePlacesModal, () => setShowManagePlacesModal(false));

  const activeCollection = collections.find((c) => c.id === activeCollectionId);
  const collectionPlaces = activeCollection
    ? places.filter((p) => activeCollection.placeIds?.includes(p.id))
    : [];

  const openCreateModal = () => {
    setEditingCollectionId(null);
    setNewTitle('');
    setNewDesc('');
    setNewEmoji('🍽️');
    setIsPublic(true);
    setShowFormModal(true);
  };

  const openEditModal = (coll: Collection) => {
    setEditingCollectionId(coll.id);
    setNewTitle(coll.name);
    setNewDesc(coll.description || '');
    setNewEmoji(coll.iconOrEmoji || '🍽️');
    setIsPublic(coll.isPublic);
    setShowFormModal(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      setIsSubmitting(true);
      if (editingCollectionId) {
        await onUpdateCollection(editingCollectionId, {
          name: newTitle,
          description: newDesc,
          iconOrEmoji: newEmoji,
          isPublic,
        });
      } else {
        await onCreateCollection(newTitle, newDesc, newEmoji, isPublic);
      }
      setShowFormModal(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (activeCollection) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setActiveCollectionId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600 hover:text-forest-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All Collections</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowManagePlacesModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-forest-900 text-cream-100 hover:bg-forest-800 transition-colors shadow-soft-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add / Remove Spots</span>
            </button>
            <button
              onClick={() => openEditModal(activeCollection)}
              className="p-2 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-forest-900 transition-colors"
              title="Edit Collection"
              aria-label="Edit Collection"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="p-2 rounded-xl bg-white border border-stone-200 text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors"
              title="Delete Collection"
              aria-label="Delete Collection"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Collection Header Banner */}
        <div className="relative rounded-4xl overflow-hidden bg-gradient-to-br from-forest-950 via-forest-900 to-forest-800 text-white p-6 sm:p-8 border border-forest-800 shadow-card-hover">
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="space-y-2.5 max-w-xl">
              <div className="w-12 h-12 rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 flex items-center justify-center text-2xl">
                {activeCollection.iconOrEmoji || '🍽️'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-sans">
                {activeCollection.name}
              </h2>
              {activeCollection.description && (
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  {activeCollection.description}
                </p>
              )}
              <div className="flex items-center gap-2 pt-1 text-xs text-stone-300">
                <span className="font-bold text-food-honey">
                  {collectionPlaces.length} restaurant{collectionPlaces.length === 1 ? '' : 's'}
                </span>
                <span>&bull;</span>
                <span className="flex items-center gap-1">
                  {activeCollection.isPublic ? (
                    <>
                      <Globe className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Public Collection</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                      <span>Private Collection</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>
          <div className="absolute -right-12 -bottom-12 w-56 h-56 rounded-full bg-food-orange/15 blur-3xl pointer-events-none" />
        </div>

        {/* Collection Restaurants Grid */}
        {collectionPlaces.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {collectionPlaces.map((place) => (
              <RestaurantCard
                key={place.id}
                place={place}
                onClick={() => onSelectPlace(place)}
                onToggleFavorite={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(place.id);
                }}
                onToggleVisited={(e) => {
                  e.stopPropagation();
                  onToggleVisited(place.id);
                }}
                onLogVisitClick={(e) => {
                  e.stopPropagation();
                  onLogVisit(place);
                }}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 px-4 bg-white rounded-3xl border border-stone-200 shadow-soft-sm space-y-3">
            <div className="w-16 h-16 rounded-full bg-cream-200 text-forest-800 flex items-center justify-center mx-auto">
              <Utensils className="w-8 h-8 text-food-orange" />
            </div>
            <h3 className="text-base font-bold text-forest-950">
              No restaurants in this collection yet
            </h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              Add saved restaurants to organize them into this culinary trail.
            </p>
            <button
              onClick={() => setShowManagePlacesModal(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-forest-900 text-cream-100 hover:bg-forest-800 transition-colors"
            >
              + Add Saved Spots
            </button>
          </div>
        )}

        {/* Manage Saved Places Picker Sheet */}
        {showManagePlacesModal && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setShowManagePlacesModal(false)}
          >
            <div
              className="w-full sm:max-w-md bg-white rounded-t-[2rem] sm:rounded-3xl shadow-soft-lg border border-stone-200 overflow-hidden animate-sheet-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-cream-100">
                <div className="w-10 h-1 rounded-full bg-stone-300" />
              </div>
              <div className="px-6 py-4 bg-cream-100 border-b border-stone-200 flex items-center justify-between">
                <h3 className="font-bold text-sm text-forest-950">
                  Manage "{activeCollection.name}"
                </h3>
                <button
                  onClick={() => setShowManagePlacesModal(false)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-stone-100 flex items-center justify-center text-stone-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 max-h-80 overflow-y-auto space-y-2">
                {places.length > 0 ? (
                  places.map((p) => {
                    const isMember = Boolean(activeCollection.placeIds?.includes(p.id));
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onTogglePlaceInCollection(activeCollection.id, p.id)}
                        className={`w-full flex items-center justify-between p-3 rounded-2xl border text-left transition-all ${
                          isMember
                            ? 'bg-forest-50 border-forest-300'
                            : 'bg-white border-stone-200 hover:bg-cream-50'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-bold text-forest-950 truncate">
                            {p.restaurant.name}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {p.restaurant.city} &bull; {p.restaurant.cuisine}
                          </p>
                        </div>
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                            isMember
                              ? 'bg-forest-900 text-white'
                              : 'bg-stone-100 text-stone-400'
                          }`}
                        >
                          {isMember ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <p className="text-xs text-stone-500 text-center py-6">
                    Save some restaurants first to organize them into collections.
                  </p>
                )}
              </div>
              <div className="p-4 bg-cream-50 border-t border-stone-200 flex justify-end">
                <button
                  onClick={() => setShowManagePlacesModal(false)}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-forest-900 text-cream-100"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        <ConfirmDialog
          isOpen={showDeleteConfirm}
          title="Delete Collection?"
          description={`Delete "${activeCollection.name}"? Your saved restaurants inside it will stay safely in your vault.`}
          confirmLabel="Delete Collection"
          onConfirm={async () => {
            setShowDeleteConfirm(false);
            await onDeleteCollection(activeCollection.id);
            setActiveCollectionId(null);
          }}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-food-orange block mb-0.5">
            Food Trails
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-forest-950 tracking-tight">
            Curated{' '}
            <span className="font-serif italic font-semibold text-forest-700">collections</span>
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Organize recommendations into weekend trails, cravings, and city guides
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold bg-forest-900 hover:bg-forest-800 text-cream-100 shadow-soft transition-all active:scale-95"
        >
          <Plus className="w-4 h-4 stroke-[2.75]" />
          <span>New Collection</span>
        </button>
      </div>

      {/* Grid of Collections */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {collections.map((coll) => {
          const count = coll.placeIds?.length ?? coll.itemCount ?? 0;
          const firstLinkedPlace = places.find((p) => coll.placeIds?.includes(p.id));
          const coverPhoto = coll.coverImageUrl || firstLinkedPlace?.restaurant.coverImageUrl;

          return (
            <article
              key={coll.id}
              onClick={() => setActiveCollectionId(coll.id)}
              className="group relative bg-white rounded-3xl overflow-hidden border border-stone-200/80 shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between"
            >
              {/* Cover Banner */}
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-forest-950 flex items-center justify-center">
                {coverPhoto ? (
                  <img
                    src={coverPhoto}
                    alt={coll.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-85"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-tr from-forest-950 via-forest-900 to-sage-800 flex items-center justify-center">
                    <span className="text-4xl">{coll.iconOrEmoji}</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/15" />

                <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/45 backdrop-blur-md text-white border border-white/15">
                    {coll.isPublic ? (
                      <>
                        <Globe className="w-2.5 h-2.5 text-emerald-400" /> Public
                      </>
                    ) : (
                      <>
                        <Lock className="w-2.5 h-2.5 text-amber-400" /> Private
                      </>
                    )}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/20 backdrop-blur-md text-white border border-white/20">
                    {count} {count === 1 ? 'spot' : 'spots'}
                  </span>
                </div>

                <div className="absolute bottom-3.5 left-4 right-4 text-white flex items-end gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center text-xl shrink-0">
                    {coll.iconOrEmoji}
                  </div>
                  <h3 className="font-extrabold text-lg leading-tight group-hover:text-food-honey transition-colors line-clamp-2">
                    {coll.name}
                  </h3>
                </div>
              </div>

              {/* Description & Action */}
              <div className="p-4 flex-1 flex flex-col justify-between bg-white">
                <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed mb-3">
                  {coll.description || 'Curated personal food trail.'}
                </p>

                <div className="flex items-center justify-between text-xs font-bold text-forest-800 pt-2.5 border-t border-stone-100">
                  <span className="group-hover:text-food-orange transition-colors">
                    Explore Collection
                  </span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-food-orange" />
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Create / Edit Collection Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowFormModal(false)}
        >
          <div
            className="relative w-full sm:max-w-md bg-white rounded-t-[2rem] sm:rounded-3xl shadow-soft-lg overflow-hidden border border-stone-200 animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-cream-100">
              <div className="w-10 h-1 rounded-full bg-stone-300" />
            </div>
            <div className="px-6 py-4 bg-cream-100 border-b border-stone-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderHeart className="w-5 h-5 text-food-orange" />
                <h3 className="font-bold text-base text-forest-950">
                  {editingCollectionId ? 'Edit Collection' : 'Create New Collection'}
                </h3>
              </div>
              <button
                onClick={() => setShowFormModal(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-stone-100 flex items-center justify-center text-stone-500 hover:text-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Collection Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Best Biriyani in Kerala or Weekend Food Hunt"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Emoji Icon</label>
                <div className="flex items-center gap-2 flex-wrap">
                  {COLLECTION_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setNewEmoji(em)}
                      className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center transition-all ${
                        newEmoji === em
                          ? 'bg-food-lightOrange border-2 border-food-orange scale-110'
                          : 'bg-cream-100 border border-stone-200 hover:bg-cream-200'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="e.g. The most aromatic biriyanis tried and tested across Malabar"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white resize-none"
                />
              </div>

              {/* Public / Private Visibility Toggle */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-cream-100 border border-stone-200/70">
                <div className="flex items-center gap-2">
                  {isPublic ? (
                    <Globe className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-700" />
                  )}
                  <div>
                    <span className="text-xs font-bold text-stone-800 block">Visibility</span>
                    <span className="text-[11px] text-stone-500">
                      {isPublic ? 'Public (shareable)' : 'Private (only you)'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsPublic(true)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                      isPublic ? 'bg-forest-900 text-white' : 'bg-white text-stone-600'
                    }`}
                  >
                    Public
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPublic(false)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                      !isPublic ? 'bg-forest-900 text-white' : 'bg-white text-stone-600'
                    }`}
                  >
                    Private
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-forest-900 hover:bg-forest-800 text-cream-100 shadow-soft active:scale-95 disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : editingCollectionId
                    ? 'Save Changes'
                    : 'Create Collection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
