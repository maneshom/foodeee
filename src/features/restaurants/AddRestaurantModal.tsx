import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Link as LinkIcon,
  MapPin,
  Check,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Plus,
  Trash2,
  FolderHeart,
  Instagram,
  Youtube,
  Video,
  MessageSquare,
  Sliders,
  Pencil,
  ClipboardPaste,
  Sparkles,
} from 'lucide-react';
import { Collection, SavedPlace, SocialPlatform, SourceInput } from '../../types';
import {
  parseSocialUrl,
  ParsedSocialUrlResult,
  normalizeUrl,
} from '../../services/socialUrlParser';
import { KERALA_CITY_CENTERS } from '../../utils/distance';
import { NewRestaurantInput } from '../../services/restaurantService';
import { MapPreview } from '../maps/MapPreview';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface AddRestaurantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: NewRestaurantInput, editingPlaceId?: string) => Promise<void>;
  collections: Collection[];
  existingPlaces?: SavedPlace[];
  prefilledUrl?: string;
  prefilledNote?: string;
  editingPlace?: SavedPlace | null;
  onOpenAiModal?: () => void;
}

const emptySource = (): SourceInput => ({
  platform: 'instagram',
  sourceUrl: '',
  authorName: '',
});

const QUICK_CUISINES = [
  'Malabar Biriyani',
  'Kerala Traditional',
  'Seafood',
  'South Indian',
  'Café & Coffee',
  'Street Food',
];

export const AddRestaurantModal: React.FC<AddRestaurantModalProps> = ({
  isOpen,
  onClose,
  onSave,
  collections,
  existingPlaces = [],
  prefilledUrl,
  prefilledNote,
  editingPlace,
  onOpenAiModal,
}) => {
  const isEditing = Boolean(editingPlace);

  const [sources, setSources] = useState<SourceInput[]>([emptySource()]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('Kochi');
  const [stateName, setStateName] = useState('Kerala');
  const [country, setCountry] = useState('India');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number>(KERALA_CITY_CENTERS.kochi.lat);
  const [longitude, setLongitude] = useState<number>(KERALA_CITY_CENTERS.kochi.lng);
  const [showCoordPicker, setShowCoordPicker] = useState(false);

  const [cuisine, setCuisine] = useState('Kerala Traditional');
  const [priceRange, setPriceRange] = useState<'₹' | '₹₹' | '₹₹₹' | '₹₹₹₹'>('₹₹');
  const [mustTryInput, setMustTryInput] = useState('');
  const [personalNotes, setPersonalNotes] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [visitStatus, setVisitStatus] = useState<'want_to_visit' | 'visited'>('want_to_visit');
  const [selectedCollectionIds, setSelectedCollectionIds] = useState<string[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);

  useEscapeKey(isOpen, onClose);

  // Parse all current source URLs live for rich inline feedback
  const parsedSources: ParsedSocialUrlResult[] = useMemo(
    () => sources.map((s) => parseSocialUrl(s.sourceUrl)),
    [sources]
  );

  // Check if any entered URL already exists in another saved restaurant
  const duplicateMatches = useMemo(() => {
    const matches: { url: string; placeName: string }[] = [];
    parsedSources.forEach((parsed) => {
      if (!parsed.isValid || !parsed.originalUrl) return;
      const normalizedTarget = parsed.originalUrl.replace(/\/+$/, '').toLowerCase();
      const found = existingPlaces.find(
        (p) =>
          p.id !== editingPlace?.id &&
          p.sources?.some(
            (src) => src.sourceUrl.replace(/\/+$/, '').toLowerCase() === normalizedTarget
          )
      );
      if (found) {
        matches.push({ url: parsed.originalUrl, placeName: found.restaurant.name });
      }
    });
    return matches;
  }, [parsedSources, existingPlaces, editingPlace]);

  // Apply parsed URL hints cleanly to empty fields
  const applyParsedHints = (parsed: ParsedSocialUrlResult, idx: number, currentAuthor?: string) => {
    if (parsed.extractedPlaceName && !name.trim()) {
      setName(parsed.extractedPlaceName);
    }
    if (parsed.extractedCoords) {
      setLatitude(parsed.extractedCoords.lat);
      setLongitude(parsed.extractedCoords.lng);
    }
    if (parsed.extractedNoteHint && !personalNotes.trim()) {
      setPersonalNotes(parsed.extractedNoteHint);
    }
    if (parsed.extractedAuthor && !currentAuthor?.trim()) {
      setSources((prev) =>
        prev.map((s, i) => (i === idx ? { ...s, authorName: parsed.extractedAuthor } : s))
      );
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setClipboardNotice(null);

    if (editingPlace) {
      const r = editingPlace.restaurant;
      setName(r.name);
      setDescription(r.description || '');
      setCity(r.city);
      setStateName(r.state || 'Kerala');
      setCountry(r.country || 'India');
      setAddress(r.address);
      setLatitude(r.latitude);
      setLongitude(r.longitude);
      setCuisine(r.cuisine);
      setPriceRange(r.priceRange);
      setMustTryInput((r.mustTryDishes || []).join(', '));
      setPersonalNotes(editingPlace.personalNotes || '');
      setCoverImageUrl(r.coverImageUrl || '');
      setVisitStatus(editingPlace.visitStatus);
      setSources(
        editingPlace.sources && editingPlace.sources.length > 0
          ? editingPlace.sources.map((s) => ({
              id: s.id,
              platform: s.platform,
              sourceUrl: s.sourceUrl,
              authorName: s.authorName || '',
              postTitle: s.postTitle || '',
            }))
          : [emptySource()]
      );
      const assigned = collections
        .filter((c) => c.placeIds?.includes(editingPlace.id))
        .map((c) => c.id);
      setSelectedCollectionIds(assigned);
    } else {
      setName('');
      setDescription('');
      setCity('Kochi');
      setStateName('Kerala');
      setCountry('India');
      setAddress('');
      setLatitude(KERALA_CITY_CENTERS.kochi.lat);
      setLongitude(KERALA_CITY_CENTERS.kochi.lng);
      setCuisine('Kerala Traditional');
      setPriceRange('₹₹');
      setMustTryInput('');
      setPersonalNotes(prefilledNote || '');
      setCoverImageUrl('');
      setVisitStatus('want_to_visit');
      setSelectedCollectionIds([]);

      if (prefilledUrl) {
        const parsed = parseSocialUrl(prefilledUrl);
        if (parsed.extractedPlaceName) setName(parsed.extractedPlaceName);
        if (parsed.extractedCoords) {
          setLatitude(parsed.extractedCoords.lat);
          setLongitude(parsed.extractedCoords.lng);
        }
        if (parsed.extractedNoteHint && !prefilledNote) {
          setPersonalNotes(parsed.extractedNoteHint);
        }
        setSources([
          {
            platform: parsed.platform,
            sourceUrl: parsed.isValid ? parsed.originalUrl : prefilledUrl,
            authorName: parsed.extractedAuthor || '',
          },
        ]);
      } else {
        setSources([emptySource()]);
      }
    }
  }, [isOpen, editingPlace, prefilledUrl, prefilledNote, collections]);

  if (!isOpen) return null;

  const handleSourceChange = (idx: number, field: keyof SourceInput, value: string) => {
    setClipboardNotice(null);

    if (field === 'sourceUrl') {
      const parsed = parseSocialUrl(value);
      // If user pasted a share caption containing an embedded URL, extract clean URL while keeping raw input if invalid
      const nextUrl = parsed.isValid ? parsed.originalUrl : value;

      setSources((prev) =>
        prev.map((src, i) => {
          if (i !== idx) return src;
          return {
            ...src,
            sourceUrl: nextUrl,
            platform: value.trim().length > 0 && parsed.isValid ? parsed.platform : src.platform,
            authorName:
              parsed.extractedAuthor && !src.authorName?.trim()
                ? parsed.extractedAuthor
                : src.authorName,
          };
        })
      );

      if (parsed.isValid) {
        applyParsedHints(parsed, idx, sources[idx]?.authorName);
      }
      return;
    }

    setSources((prev) =>
      prev.map((src, i) => (i === idx ? { ...src, [field]: value } : src))
    );
  };

  const handlePasteFromClipboard = async (idx: number) => {
    setClipboardNotice(null);
    if (!navigator.clipboard?.readText) {
      setClipboardNotice('Clipboard paste button is unavailable here — paste directly into the box.');
      return;
    }
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText || !clipText.trim()) {
        setClipboardNotice('Your clipboard appears empty.');
        return;
      }
      handleSourceChange(idx, 'sourceUrl', clipText);
    } catch {
      setClipboardNotice('Browser blocked clipboard access — tap inside the input and paste manually.');
    }
  };

  const handleCityQuickSelect = (cityName: string) => {
    setCity(cityName);
    const key = cityName.toLowerCase();
    const match = Object.entries(KERALA_CITY_CENTERS).find(([k]) => key.includes(k));
    if (match && !isEditing) {
      const jitterLat = (Math.random() - 0.5) * 0.012;
      const jitterLng = (Math.random() - 0.5) * 0.012;
      setLatitude(Number((match[1].lat + jitterLat).toFixed(6)));
      setLongitude(Number((match[1].lng + jitterLng).toFixed(6)));
    }
  };

  const toggleCollection = (id: string) => {
    setSelectedCollectionIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Validate all non-empty URLs first
    const cleanedSources: SourceInput[] = [];
    for (let i = 0; i < sources.length; i++) {
      const src = sources[i];
      if (!src.sourceUrl.trim()) continue;
      const parsed = parsedSources[i];
      if (!parsed.isValid) {
        setFormError(
          parsed.errorMessage ||
            `Source link #${i + 1} ("${src.sourceUrl}") is not a valid URL. Fix or clear it to save manually.`
        );
        return;
      }
      cleanedSources.push({
        ...src,
        sourceUrl: normalizeUrl(parsed.originalUrl || src.sourceUrl),
      });
    }

    if (!name.trim()) {
      setFormError('Please enter a restaurant name.');
      return;
    }
    if (!address.trim()) {
      setFormError('Please provide an address or landmark.');
      return;
    }
    if (!city.trim()) {
      setFormError('Please specify a city.');
      return;
    }

    if (
      isNaN(latitude) ||
      isNaN(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setFormError('Please enter valid latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }

    const dishes = mustTryInput
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);

    try {
      setIsSubmitting(true);
      await onSave(
        {
          name,
          description,
          address,
          city,
          state: stateName,
          country,
          latitude,
          longitude,
          cuisine,
          priceRange,
          mustTryDishes: dishes,
          coverImageUrl: coverImageUrl.trim() || undefined,
          sources: cleanedSources,
          personalNotes: personalNotes.trim() || undefined,
          visitStatus,
          isFavorite: editingPlace?.isFavorite ?? false,
          collectionIds: selectedCollectionIds,
        },
        editingPlace?.id
      );

      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save restaurant.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const platformOptions: { id: SocialPlatform; label: string; icon: React.FC<any> }[] = [
    { id: 'instagram', label: 'Instagram', icon: Instagram },
    { id: 'youtube', label: 'YouTube', icon: Youtube },
    { id: 'tiktok', label: 'TikTok', icon: Video },
    { id: 'google_maps', label: 'Maps', icon: MapPin },
    { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
    { id: 'other', label: 'Other', icon: LinkIcon },
  ];

  const renderUrlFeedback = (parsed: ParsedSocialUrlResult, idx: number) => {
    if (parsed.status === 'empty') return null;

    if (parsed.status === 'invalid') {
      return (
        <div className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-700">
          <div className="flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{parsed.errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => handleSourceChange(idx, 'sourceUrl', '')}
            className="font-bold underline shrink-0"
          >
            Clear
          </button>
        </div>
      );
    }

    if (parsed.status === 'shortlink' || parsed.status === 'ephemeral_or_restricted' || parsed.status === 'unsupported_platform') {
      return (
        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-[11px] text-amber-900">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold block">
              {parsed.platformLabel} &bull; {parsed.contentKind}
            </span>
            <p className="leading-snug">{parsed.statusMessage}</p>
          </div>
        </div>
      );
    }

    return (
      <div className="flex items-start gap-2 p-2.5 rounded-xl bg-forest-50 border border-forest-200/80 text-[11px] text-forest-900">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <span className="font-bold block">
            {parsed.platformLabel} &bull; {parsed.contentKind}
          </span>
          <p className="leading-snug text-stone-600">{parsed.statusMessage}</p>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-restaurant-title"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-xl bg-white rounded-t-[2rem] sm:rounded-3xl shadow-soft-lg overflow-hidden border border-stone-200 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-cream-100">
          <div className="w-10 h-1 rounded-full bg-stone-300" />
        </div>

        {/* Modal Header */}
        <div className="px-6 py-4 bg-cream-100 border-b border-stone-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-forest-900 text-food-orange flex items-center justify-center">
              {isEditing ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4 stroke-[3]" />}
            </div>
            <div>
              <h2 id="add-restaurant-title" className="font-bold text-lg text-forest-950">
                {isEditing ? 'Edit Restaurant' : 'Save Restaurant Recommendation'}
              </h2>
              <p className="text-xs text-stone-500">
                {isEditing
                  ? 'Update location, social sources, or personal notes'
                  : 'Capture an Instagram, YouTube, TikTok, or Google Maps link — or enter manually'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-stone-100 flex items-center justify-center text-stone-500 hover:text-stone-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {formError && (
            <div className="p-3 rounded-2xl bg-red-50 text-red-700 text-xs flex items-center gap-2 border border-red-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {!isEditing && onOpenAiModal && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-forest-900 to-forest-800 text-cream-100 flex items-center justify-between gap-3 shadow-soft-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-food-orange/20 text-food-orange flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 animate-pulse" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">Have a Reel, Short or TikTok?</div>
                  <div className="text-[11px] text-sage-200 truncate">
                    Auto-extract venue, location & dishes with AI
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAiModal();
                }}
                className="px-3 py-1.5 rounded-xl bg-food-orange hover:bg-food-darkOrange text-white text-xs font-bold shrink-0 transition-all active:scale-95 shadow-soft-sm"
              >
                Use AI
              </button>
            </div>
          )}

          {/* Duplicate URL Advisory */}
          {duplicateMatches.length > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Already in your food vault:</span> This link is already saved under{' '}
                <strong>{duplicateMatches.map((m) => m.placeName).join(', ')}</strong>. You can still save this entry or cancel to edit the existing one.
              </div>
            </div>
          )}

          {/* Social Media Links Capture Section */}
          <div className="p-4 rounded-2xl bg-cream-50 border border-stone-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-forest-800 flex items-center gap-1.5">
                <LinkIcon className="w-3.5 h-3.5 text-food-orange" />
                Social Media Source Links
              </label>
              <button
                type="button"
                onClick={() => setSources((prev) => [...prev, emptySource()])}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-forest-800 hover:text-food-orange transition-colors"
              >
                <Plus className="w-3 h-3" /> Add Another Link
              </button>
            </div>

            {clipboardNotice && (
              <p className="text-[11px] text-amber-800 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                {clipboardNotice}
              </p>
            )}

            {sources.map((src, idx) => {
              const parsed = parsedSources[idx];
              return (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-white border border-stone-200/80 space-y-2.5 relative"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={src.sourceUrl}
                      onChange={(e) => handleSourceChange(idx, 'sourceUrl', e.target.value)}
                      placeholder="Paste Instagram Reel, YouTube Short, TikTok, or Maps URL..."
                      aria-label={`Source URL ${idx + 1}`}
                      className={`flex-1 text-xs px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 bg-white ${
                        parsed.status === 'invalid'
                          ? 'border-red-300 focus:ring-red-500'
                          : 'border-stone-300 focus:ring-forest-700'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => handlePasteFromClipboard(idx)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-bold bg-cream-100 hover:bg-cream-200 text-forest-900 border border-stone-200 shrink-0 transition-colors"
                      title="Paste link from clipboard"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 text-food-orange" />
                      <span className="hidden xs:inline">Paste</span>
                    </button>
                    {sources.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSources((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Remove link"
                        aria-label="Remove link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Live Link Verification & Honest Extraction Notice */}
                  {renderUrlFeedback(parsed, idx)}

                  {/* Platform Selector Pills */}
                  <div className="flex flex-wrap items-center gap-1">
                    {platformOptions.map((plat) => {
                      const Icon = plat.icon;
                      const isSelected = src.platform === plat.id;
                      return (
                        <button
                          key={plat.id}
                          type="button"
                          onClick={() => handleSourceChange(idx, 'platform', plat.id)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                            isSelected
                              ? 'bg-forest-900 text-white font-semibold'
                              : 'bg-cream-50 text-stone-600 border border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{plat.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={src.authorName || ''}
                    onChange={(e) => handleSourceChange(idx, 'authorName', e.target.value)}
                    placeholder="Creator / Recommender (e.g. @eat_kochi_eat)"
                    className="w-full text-xs px-3 py-1.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-1 focus:ring-forest-700 bg-cream-50/50"
                  />
                </div>
              );
            })}

            <p className="text-[11px] text-stone-500 leading-relaxed">
              Original URLs are always preserved intact. Manual restaurant entry works even if a social post is private, deleted, or offline.
            </p>
          </div>

          {/* Manual Restaurant Details */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Restaurant Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Paragon Restaurant or Kayees Rahmathulla"
                className="w-full text-sm font-semibold px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Short Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Heritage eatery famous for Dum Biriyani and warm hospitality"
                className="w-full text-xs px-3.5 py-2 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
              />
            </div>

            {/* City & Address */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  City *
                </label>
                <input
                  type="text"
                  required
                  list="kerala-cities-list"
                  value={city}
                  onChange={(e) => handleCityQuickSelect(e.target.value)}
                  placeholder="e.g. Kochi, Kozhikode, Thrissur"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
                />
                <datalist id="kerala-cities-list">
                  <option value="Kochi" />
                  <option value="Kozhikode" />
                  <option value="Thrissur" />
                  <option value="Palakkad" />
                  <option value="Thiruvananthapuram" />
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Address / Street / Landmark *
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Gujarati Street, Mattancherry"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
                />
              </div>
            </div>

            {/* State & Country */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">State</label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Country</label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
                />
              </div>
            </div>

            {/* Interactive Map Pin / Coordinates */}
            <div className="rounded-2xl border border-stone-200/80 bg-cream-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-700 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-food-orange" />
                  Pin Coordinates: {latitude.toFixed(4)}, {longitude.toFixed(4)}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCoordPicker(!showCoordPicker)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-forest-800 hover:text-food-orange"
                >
                  <Sliders className="w-3 h-3" />
                  <span>{showCoordPicker ? 'Hide Map Picker' : 'Adjust Pin on Map'}</span>
                </button>
              </div>

              {showCoordPicker && (
                <div className="space-y-2 pt-1">
                  <MapPreview
                    latitude={latitude}
                    longitude={longitude}
                    name={name || 'New Spot'}
                    interactive
                    heightClass="h-44"
                    onChangeCoords={(lat, lng) => {
                      setLatitude(lat);
                      setLongitude(lng);
                    }}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-stone-500">Latitude</label>
                      <input
                        type="number"
                        step="0.000001"
                        value={latitude}
                        onChange={(e) => setLatitude(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-stone-500">Longitude</label>
                      <input
                        type="number"
                        step="0.000001"
                        value={longitude}
                        onChange={(e) => setLongitude(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Cuisine & Price Range */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-stone-700">Cuisine</label>
                <input
                  type="text"
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  placeholder="e.g. Malabar Biriyani, Seafood, Café"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
                />
                <div className="flex flex-wrap gap-1">
                  {QUICK_CUISINES.slice(0, 4).map((qc) => (
                    <button
                      key={qc}
                      type="button"
                      onClick={() => setCuisine(qc)}
                      className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                        cuisine === qc
                          ? 'bg-forest-900 text-white border-forest-900 font-bold'
                          : 'bg-cream-100 text-stone-600 border-stone-200 hover:bg-cream-200'
                      }`}
                    >
                      {qc}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Price Range</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['₹', '₹₹', '₹₹₹', '₹₹₹₹'] as const).map((pr) => (
                    <button
                      key={pr}
                      type="button"
                      onClick={() => setPriceRange(pr)}
                      className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${
                        priceRange === pr
                          ? 'bg-forest-900 text-white'
                          : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                      }`}
                    >
                      {pr}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Must-Try Dishes */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Must-Try Dishes (comma-separated)
              </label>
              <input
                type="text"
                value={mustTryInput}
                onChange={(e) => setMustTryInput(e.target.value)}
                placeholder="e.g. Dum Mutton Biriyani, Mango Fish Curry, Elaneer Payasam"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
              />
            </div>

            {/* Personal Notes */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Personal Notes / Why you saved it
              </label>
              <textarea
                rows={2}
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                placeholder="e.g. Friend recommended the date lime pickle; visit on Saturday for lunch!"
                className="w-full text-xs px-3.5 py-2 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white resize-none"
              />
            </div>

            {/* Cover Image URL */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Photo URL (optional)
              </label>
              <input
                type="url"
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="https://... (or leave blank for default)"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
              />
            </div>

            {/* Visit Status Toggle */}
            <div className="flex items-center justify-between p-3 rounded-2xl bg-cream-100 border border-stone-200/60">
              <span className="text-xs font-bold text-stone-700">Visit Status:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisitStatus('want_to_visit')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    visitStatus === 'want_to_visit'
                      ? 'bg-food-orange text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  Want to Visit
                </button>
                <button
                  type="button"
                  onClick={() => setVisitStatus('visited')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    visitStatus === 'visited'
                      ? 'bg-forest-900 text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  Already Visited
                </button>
              </div>
            </div>

            {/* Collections Picker */}
            {collections.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1">
                  <FolderHeart className="w-3.5 h-3.5 text-food-orange" />
                  Organize into Collections
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {collections.map((col) => {
                    const isSelected = selectedCollectionIds.includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => toggleCollection(col.id)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                          isSelected
                            ? 'bg-forest-900 text-cream-100 font-bold'
                            : 'bg-cream-100 text-stone-700 hover:bg-cream-200 border border-stone-200'
                        }`}
                      >
                        <span>{col.iconOrEmoji}</span>
                        <span>{col.name}</span>
                        {isSelected && <Check className="w-3 h-3 text-food-orange" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Form Actions */}
          <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl text-xs font-bold bg-forest-900 hover:bg-forest-800 text-cream-100 shadow-soft transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
            >
              {isSubmitting
                ? 'Saving...'
                : isEditing
                ? 'Save Changes'
                : 'Save Recommendation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
