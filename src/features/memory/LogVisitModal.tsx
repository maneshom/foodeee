import React, { useState, useEffect } from 'react';
import { X, Star, Calendar, IndianRupee, Utensils, Heart, Sparkles, Plus, Check } from 'lucide-react';
import { SavedPlace } from '../../types';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface LogVisitModalProps {
  place: SavedPlace | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveVisit: (
    restaurantId: string,
    visitData: {
      visitDate: string;
      orderedDishes: string[];
      spentAmount?: number;
      rating: number;
      wouldRevisit: boolean;
      notes?: string;
    }
  ) => Promise<void>;
}

export const LogVisitModal: React.FC<LogVisitModalProps> = ({
  place,
  isOpen,
  onClose,
  onSaveVisit,
}) => {
  const [visitDate, setVisitDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [orderedDishesInput, setOrderedDishesInput] = useState('');
  const [spentAmount, setSpentAmount] = useState<string>('');
  const [rating, setRating] = useState<number>(5);
  const [wouldRevisit, setWouldRevisit] = useState<boolean>(true);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEscapeKey(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      setVisitDate(new Date().toISOString().split('T')[0]);
      setOrderedDishesInput('');
      setSpentAmount('');
      setRating(5);
      setWouldRevisit(true);
      setNotes('');
    }
  }, [isOpen, place]);

  if (!isOpen || !place) return null;

  const currentDishes = orderedDishesInput
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean);

  const toggleSuggestedDish = (dish: string) => {
    const exists = currentDishes.some((d) => d.toLowerCase() === dish.toLowerCase());
    const next = exists
      ? currentDishes.filter((d) => d.toLowerCase() !== dish.toLowerCase())
      : [...currentDishes, dish];
    setOrderedDishesInput(next.join(', '));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSaveVisit(place.restaurantId, {
        visitDate,
        orderedDishes: currentDishes,
        spentAmount: spentAmount ? parseFloat(spentAmount) : undefined,
        rating,
        wouldRevisit,
        notes: notes.trim() || undefined,
      });

      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-visit-title"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-lg bg-white rounded-t-[2rem] sm:rounded-3xl shadow-soft-lg overflow-hidden border border-stone-200 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-cream-100">
          <div className="w-10 h-1 rounded-full bg-stone-300" />
        </div>

        {/* Header */}
        <div className="px-6 py-4 bg-cream-100 border-b border-stone-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-forest-900 text-food-orange flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 id="log-visit-title" className="font-bold text-base text-forest-950">
                Record Food Memory
              </h3>
              <p className="text-xs text-stone-500">{place.restaurant.name}</p>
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
          {/* Star Rating */}
          <div className="text-center py-3 bg-cream-50 rounded-2xl border border-stone-200/70">
            <label className="block text-xs font-bold text-stone-600 mb-2">
              Overall Culinary Experience
            </label>
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 hover:scale-125 active:scale-95 transition-transform"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`w-7 h-7 transition-colors ${
                      star <= rating
                        ? 'fill-food-gold text-food-gold'
                        : 'text-stone-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <span className="text-[11px] font-semibold text-stone-500 mt-1 block">
              {rating === 5
                ? 'Exceptional! Worth every bite'
                : rating === 4
                ? 'Really delicious & satisfying'
                : rating === 3
                ? 'Decent, average flavors'
                : rating === 2
                ? 'Below expectations'
                : 'Not recommended'}
            </span>
          </div>

          {/* Date & Amount Spent */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-forest-700" />
                Visit Date
              </label>
              <input
                type="date"
                required
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1 flex items-center gap-1">
                <IndianRupee className="w-3.5 h-3.5 text-forest-700" />
                Amount Spent (₹)
              </label>
              <input
                type="number"
                min="0"
                step="10"
                placeholder="e.g. 850"
                value={spentAmount}
                onChange={(e) => setSpentAmount(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
              />
            </div>
          </div>

          {/* Ordered Dishes with 1-tap must-try suggestion chips */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-stone-700 flex items-center gap-1">
              <Utensils className="w-3.5 h-3.5 text-forest-700" />
              What did you order? (comma separated)
            </label>
            {place.restaurant.mustTryDishes && place.restaurant.mustTryDishes.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {place.restaurant.mustTryDishes.map((dish, idx) => {
                  const isPicked = currentDishes.some(
                    (d) => d.toLowerCase() === dish.toLowerCase()
                  );
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleSuggestedDish(dish)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all active:scale-95 ${
                        isPicked
                          ? 'bg-forest-900 text-cream-100'
                          : 'bg-cream-200/80 text-stone-700 hover:bg-cream-300'
                      }`}
                    >
                      {isPicked ? <Check className="w-3 h-3 text-food-honey" /> : <Plus className="w-3 h-3" />}
                      <span>{dish}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <input
              type="text"
              placeholder="e.g. Dum Biriyani, Porotta, Sulaimani Chaya"
              value={orderedDishesInput}
              onChange={(e) => setOrderedDishesInput(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white"
            />
          </div>

          {/* Would Revisit Toggle */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-cream-100 border border-stone-200/60">
            <span className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-food-orange" />
              Would you revisit?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWouldRevisit(true)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  wouldRevisit
                    ? 'bg-forest-900 text-cream-100'
                    : 'bg-white text-stone-600 hover:bg-stone-50'
                }`}
              >
                Yes, Definitely!
              </button>
              <button
                type="button"
                onClick={() => setWouldRevisit(false)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  !wouldRevisit
                    ? 'bg-stone-700 text-white'
                    : 'bg-white text-stone-600 hover:bg-stone-50'
                }`}
              >
                Probably Not
              </button>
            </div>
          </div>

          {/* Comments */}
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Personal Comments & Highlights
            </label>
            <textarea
              rows={3}
              placeholder="Memorable tastes, favorite table, best parking spot, crowd timing..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-forest-700 bg-white resize-none"
            />
          </div>

          {/* Form Actions */}
          <div className="pt-3 border-t border-stone-200 flex items-center justify-end gap-2">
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
              className="px-6 py-2.5 rounded-xl text-xs font-bold bg-forest-900 hover:bg-forest-800 text-cream-100 shadow-soft transition-all active:scale-95 disabled:opacity-50"
            >
              {isSubmitting ? 'Saving Memory...' : 'Save Food Memory'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
