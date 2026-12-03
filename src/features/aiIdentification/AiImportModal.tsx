import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  X,
  Upload,
  Link,
  MapPin,
  Check,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  Layers,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Film,
  Compass,
  ArrowRight,
  BookmarkCheck,
  Tag,
  ExternalLink,
} from 'lucide-react';
import type {
  ExtractionStage,
  RestaurantCandidate,
  SavedPlace,
  Collection,
  SocialPlatform,
  ExtractionConfidence,
} from '../../types';
import { runAiIdentificationPipeline } from '../../services/aiIdentification/aiPipeline';
import { detectSocialPlatform, isValidUrl } from '../../utils/urlHelper';
import { restaurantService } from '../../services/restaurantService';
import { useToast } from '../../components/feedback/ToastProvider';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface AiImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (newPlaces: SavedPlace[]) => void;
  existingPlaces: SavedPlace[];
  collections: Collection[];
  prefilledUrl?: string;
  prefilledCaption?: string;
}

export const AiImportModal: React.FC<AiImportModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  existingPlaces,
  collections,
  prefilledUrl = '',
  prefilledCaption = '',
}) => {
  const { showToast } = useToast();
  useEscapeKey(isOpen, onClose);

  // Input states
  const [urlInput, setUrlInput] = useState('');
  const [captionInput, setCaptionInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [attachedVideo, setAttachedVideo] = useState<File | null>(null);
  const [attachedAudio, setAttachedAudio] = useState<File | null>(null);

  // Processing states
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStage, setCurrentStage] = useState<ExtractionStage>('idle');
  const [stageDetail, setStageDetail] = useState<string>('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Results state
  const [candidates, setCandidates] = useState<RestaurantCandidate[]>([]);
  const [overallConfidence, setOverallConfidence] = useState<ExtractionConfidence>('medium');
  const [detectedPlatform, setDetectedPlatform] = useState<SocialPlatform>('instagram');
  const [socialTitle, setSocialTitle] = useState<string>('');
  const [socialAuthor, setSocialAuthor] = useState<string>('');
  const [ocrTextFound, setOcrTextFound] = useState<string>('');
  const [speechTextFound, setSpeechTextFound] = useState<string>('');
  const [analysisNotices, setAnalysisNotices] = useState<string[]>([]);
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [expandedFacts, setExpandedFacts] = useState<Record<string, boolean>>({});

  const timerRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  // Initialize with prefilled props if provided
  useEffect(() => {
    if (isOpen) {
      if (prefilledUrl) {
        setUrlInput(prefilledUrl);
      }
      if (prefilledCaption) {
        setCaptionInput(prefilledCaption);
      }
      // If prefilled with a valid URL, auto-trigger analysis
      if (prefilledUrl && isValidUrl(prefilledUrl)) {
        handleRunPipeline(prefilledUrl, prefilledCaption);
      }
    } else {
      // Reset state on close
      resetForm();
    }
  }, [isOpen, prefilledUrl, prefilledCaption]);

  // Handle live platform detection badge
  useEffect(() => {
    if (urlInput.trim()) {
      const det = detectSocialPlatform(urlInput.trim());
      setDetectedPlatform(det.platform);
    }
  }, [urlInput]);

  // Elapsed timer during processing
  useEffect(() => {
    if (isProcessing) {
      setElapsedSeconds(0);
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isProcessing]);

  const resetForm = () => {
    setUrlInput('');
    setCaptionInput('');
    setAttachedImage(null);
    setImagePreview(null);
    setAttachedVideo(null);
    setAttachedAudio(null);
    setIsProcessing(false);
    setCurrentStage('idle');
    setStageDetail('');
    setCandidates([]);
    setOcrTextFound('');
    setSpeechTextFound('');
    setAnalysisNotices([]);
    setSelectedCollections([]);
  };

  const handleImageUpload = (file: File) => {
    setAttachedImage(file);
    setAttachedVideo(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      setImagePreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleVideoUpload = (file: File) => {
    setAttachedVideo(file);
    setAttachedImage(null);
    setImagePreview(null);
  };

  const handleAudioUpload = (file: File) => {
    setAttachedAudio(file);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        const urlMatch = text.match(/https?:\/\/[^\s]+/i);
        if (urlMatch) {
          setUrlInput(urlMatch[0]);
          const remaining = text.replace(urlMatch[0], '').trim();
          if (remaining && !captionInput) {
            setCaptionInput(remaining);
          }
        } else {
          setCaptionInput(text);
        }
        showToast('Pasted from clipboard', 'info');
      }
    } catch {
      showToast('Clipboard access was not granted', 'warning');
    }
  };

  const handleRunPipeline = async (overrideUrl?: string, overrideCaption?: string) => {
    const targetUrl = (overrideUrl !== undefined ? overrideUrl : urlInput).trim();
    const targetCaption = overrideCaption !== undefined ? overrideCaption : captionInput;

    if (!targetUrl && !targetCaption && !attachedImage && !attachedVideo && !attachedAudio) {
      showToast('Please paste a link, enter a caption, or upload media.', 'warning');
      return;
    }

    setIsProcessing(true);
    setCurrentStage('receiving');
    setStageDetail('Initializing multi-signal content analysis...');
    setCandidates([]);

    try {
      const result = await runAiIdentificationPipeline({
        url: targetUrl,
        sharedText: targetCaption,
        imageFile: attachedImage || undefined,
        videoFile: attachedVideo || undefined,
        audioFile: attachedAudio || undefined,
        existingPlaces,
        onStageChange: (stage, detail) => {
          setCurrentStage(stage);
          if (detail) setStageDetail(detail);
        },
      });

      setCandidates(result.candidates);
      setOverallConfidence(result.overallConfidence);
      setDetectedPlatform(result.platform);
      setSocialTitle(result.postTitle || '');
      setSocialAuthor(result.authorName || '');
      setOcrTextFound(result.ocrText || '');
      setSpeechTextFound(result.speechText || '');
      setAnalysisNotices(result.analysisNotices || []);

      if (result.candidates.length > 0) {
        showToast(result.message, 'success');
      } else {
        showToast('No clear restaurant detected. Please review manual inputs.', 'warning');
      }
    } catch (err) {
      console.error('AI Identification Pipeline error:', err);
      setCurrentStage('failed');
      setStageDetail(
        err instanceof Error
          ? `Local AI analysis failed: ${err.message}`
          : 'Local AI analysis failed. Please enter the restaurant details manually.'
      );
      showToast('Failed to analyze social content.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  // Branch selector handler
  const handleSelectBranch = (candidateIndex: number, branchIndex: number) => {
    setCandidates((prev) =>
      prev.map((c, i) => {
        if (i !== candidateIndex) return c;
        const chosen = c.branches[branchIndex];
        return {
          ...c,
          selectedBranchIndex: branchIndex,
          address: chosen.address,
          city: chosen.city,
          latitude: chosen.latitude,
          longitude: chosen.longitude,
        };
      })
    );
  };

  // Dish toggle handler
  const handleRemoveDish = (candidateIndex: number, dishIndex: number) => {
    setCandidates((prev) =>
      prev.map((c, i) =>
        i === candidateIndex
          ? {
              ...c,
              mustTryDishes: c.mustTryDishes.filter((_, idx) => idx !== dishIndex),
            }
          : c
      )
    );
  };

  // Candidate save checkbox toggle
  const handleToggleSelectCandidate = (candidateIndex: number) => {
    setCandidates((prev) =>
      prev.map((c, i) => (i === candidateIndex ? { ...c, selectedToSave: !c.selectedToSave } : c))
    );
  };

  // Final Save Handler
  const handleSaveSelected = async () => {
    const toSave = candidates.filter((c) => c.selectedToSave);
    if (toSave.length === 0) {
      showToast('Please select at least one restaurant to save.', 'warning');
      return;
    }

    setIsSaving(true);
    const savedPlaces: SavedPlace[] = [];

    try {
      for (const candidate of toSave) {
        const saved = await restaurantService.saveAiIdentifiedCandidate(
          candidate,
          {
            url: urlInput.trim(),
            platform: detectedPlatform,
            author: socialAuthor,
            title: socialTitle,
            caption: captionInput,
          },
          selectedCollections
        );
        savedPlaces.push(saved);
      }

      showToast(
        toSave.length === 1
          ? `Saved "${toSave[0].name}" to your food collection!`
          : `Saved ${toSave.length} restaurants to your food collection!`,
        'success'
      );

      onSaved(savedPlaces);
      onClose();
    } catch (err) {
      console.error('Error saving identified restaurants:', err);
      showToast('Failed to save restaurants. Check your connection.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-cream rounded-3xl shadow-2xl border border-sage/20 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-forest to-forest-light text-cream flex items-center justify-between relative border-b border-forest-light/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-terracotta/20 border border-terracotta/40 flex items-center justify-center shadow-inner">
              <Sparkles className="w-5 h-5 text-terracotta animate-pulse" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-serif tracking-tight flex items-center gap-2">
                AI Restaurant Identifier
                <span className="text-xs font-sans font-medium px-2 py-0.5 rounded-full bg-terracotta text-white shadow-sm">
                  Zero Cost
                </span>
              </h2>
              <p className="text-xs text-sage-light">
                Turn Reels, Shorts, TikToks & Maps into verified map pins
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-forest-light/50 transition-colors text-sage-light hover:text-cream"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* STEP 1: Input section (if not yet processed or editing) */}
          {candidates.length === 0 && !isProcessing && (
            <div className="space-y-4">
              {/* URL Input */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Social Media URL</span>
                  <button
                    type="button"
                    onClick={handlePasteClipboard}
                    className="text-xs text-forest hover:text-terracotta font-medium flex items-center gap-1 transition-colors"
                  >
                    <Link className="w-3.5 h-3.5" />
                    Paste Clipboard
                  </button>
                </label>
                <div className="relative flex items-center">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://www.instagram.com/reel/... or https://youtube.com/shorts/..."
                    className="w-full px-4 py-3 rounded-2xl bg-white border border-stone-200 focus:outline-none focus:ring-2 focus:ring-forest text-sm text-stone-900 pr-24 shadow-sm"
                  />
                  {urlInput.trim() && (
                    <span className="absolute right-3 px-2 py-1 text-xs font-semibold uppercase rounded-lg bg-stone-100 text-stone-700 border border-stone-200">
                      {detectedPlatform}
                    </span>
                  )}
                </div>

                {detectedPlatform === 'instagram' && !captionInput.trim() && (
                  <div className="mt-2.5 p-3 rounded-2xl bg-gradient-to-r from-pink-50 to-orange-50 border border-pink-200/80 text-xs text-stone-700 flex items-start gap-2.5 animate-fade-in">
                    <Sparkles className="w-4 h-4 text-pink-600 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-stone-900">
                        Instagram Link Detected
                      </div>
                      <div className="text-[11px] text-stone-600 mt-0.5">
                        Instagram does not provide public video captions to Foodeee. Shared title/text is analyzed automatically; add the caption or upload a screenshot or clip for more details.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handlePasteClipboard}
                      className="px-2.5 py-1 rounded-xl bg-pink-100 hover:bg-pink-200 text-pink-800 text-[11px] font-bold shrink-0 transition-colors"
                    >
                      Paste Caption
                    </button>
                  </div>
                )}
                {detectedPlatform === 'youtube' && !captionInput.trim() && (
                  <div className="mt-2.5 p-3 rounded-2xl bg-red-50 border border-red-200/80 text-[11px] text-stone-700">
                    YouTube provides the public video title and channel name for free, but not its transcript here. Share the description or upload a clip/screenshot to extract more details.
                  </div>
                )}
              </div>

              {/* Caption / Shared Text */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <span>Shared Caption / Notes (Optional)</span>
                  <span className="text-[10px] text-stone-400 font-normal lowercase">
                    (helps detect dishes & multi-restaurant lists)
                  </span>
                </label>
                <textarea
                  value={captionInput}
                  onChange={(e) => setCaptionInput(e.target.value)}
                  placeholder="e.g. 'Must try places in Kochi: 1. Paragon for fish curry meals 2. Dhe Puttu...'"
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-stone-200 focus:outline-none focus:ring-2 focus:ring-forest text-sm text-stone-800 resize-none shadow-sm"
                />
              </div>

              {/* Multimodal Upload (Screenshot OCR or Video Frames) */}
              <div className="bg-sage/10 rounded-2xl p-4 border border-sage/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-forest" />
                    <span className="text-xs font-semibold text-stone-800">
                      On-Device AI Media Analysis
                    </span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-forest/10 text-forest font-medium">
                    Florence-2 + Whisper
                  </span>
                </div>

                <p className="text-[11px] leading-relaxed text-stone-600">
                  Images and sampled video frames are read and described by a local vision model.
                  Speech is transcribed from uploaded audio or the first two minutes of video
                  locally. Models download from Hugging Face on first use; your media stays in
                  this browser.
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-3 rounded-xl border border-dashed border-stone-300 hover:border-forest bg-white/70 hover:bg-white text-xs font-medium text-stone-700 flex items-center justify-center gap-2 transition-all shadow-sm"
                  >
                    <Upload className="w-4 h-4 text-forest" />
                    <span>Upload Screenshot</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])}
                  />

                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="p-3 rounded-xl border border-dashed border-stone-300 hover:border-forest bg-white/70 hover:bg-white text-xs font-medium text-stone-700 flex items-center justify-center gap-2 transition-all shadow-sm"
                  >
                    <Film className="w-4 h-4 text-forest" />
                    <span>Sample Video Clip</span>
                  </button>
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleVideoUpload(e.target.files[0])}
                  />

                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="p-3 rounded-xl border border-dashed border-stone-300 hover:border-forest bg-white/70 hover:bg-white text-xs font-medium text-stone-700 flex items-center justify-center gap-2 transition-all shadow-sm"
                  >
                    <Upload className="w-4 h-4 text-forest" />
                    <span>Upload Audio</span>
                  </button>
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleAudioUpload(e.target.files[0])}
                  />
                </div>

                {imagePreview && (
                  <div className="relative inline-block mt-2">
                    <img
                      src={imagePreview}
                      alt="Signboard preview"
                      className="w-24 h-24 object-cover rounded-xl border border-stone-200 shadow-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setAttachedImage(null);
                        setImagePreview(null);
                      }}
                      className="absolute -top-1.5 -right-1.5 bg-stone-800 text-white rounded-full p-0.5 hover:bg-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {attachedVideo && (
                  <div className="flex items-center gap-2 text-xs text-forest bg-white px-3 py-2 rounded-xl border border-stone-200">
                    <Film className="w-4 h-4" />
                    <span className="truncate flex-1 font-medium">{attachedVideo.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachedVideo(null)}
                      className="text-stone-400 hover:text-stone-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {attachedAudio && (
                  <div className="flex items-center gap-2 text-xs text-forest bg-white px-3 py-2 rounded-xl border border-stone-200">
                    <Upload className="w-4 h-4" />
                    <span className="truncate flex-1 font-medium">{attachedAudio.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachedAudio(null)}
                      className="text-stone-400 hover:text-stone-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Identify Action Button */}
              <button
                type="button"
                onClick={() => handleRunPipeline()}
                className="w-full py-3.5 px-6 rounded-2xl bg-forest hover:bg-forest-light text-cream font-semibold text-sm tracking-wide shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 group"
              >
                <Sparkles className="w-4 h-4 text-terracotta group-hover:rotate-12 transition-transform" />
                <span>Analyze & Identify Restaurants</span>
              </button>
            </div>
          )}

          {/* STEP 2: Live Processing Stage Indicator */}
          {isProcessing && (
            <div className="py-8 px-4 text-center space-y-6">
              <div className="relative w-20 h-20 mx-auto">
                <div className="absolute inset-0 rounded-full border-4 border-sage/20 animate-spin border-t-terracotta" />
                <div className="absolute inset-2 rounded-full bg-forest flex items-center justify-center text-terracotta">
                  <Compass className="w-8 h-8 animate-pulse" />
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-forest font-serif">
                  {currentStage === 'receiving' && 'Reading Social Payload...'}
                  {currentStage === 'analysing' && 'Analyzing Content & OCR Signboards...'}
                  {currentStage === 'identifying' && 'Extracting Restaurants & Food Details...'}
                  {currentStage === 'locating' && 'Verifying Locations on OpenStreetMap...'}
                  {currentStage === 'duplicate_check' && 'Checking Duplicate Catalog...'}
                  {currentStage === 'complete' && 'Finalizing Recommendations...'}
                </h3>
                <p className="text-xs text-stone-600 max-w-sm mx-auto">{stageDetail}</p>
                <div className="text-[11px] text-stone-400 font-mono mt-1">
                  Elapsed: {elapsedSeconds}s
                </div>
              </div>

              {/* Progress Steps Dots */}
              <div className="flex items-center justify-center gap-2 pt-2">
                {['receiving', 'analysing', 'identifying', 'locating', 'duplicate_check'].map(
                  (s, idx) => {
                    const isPassed =
                      (s === 'receiving' && currentStage !== 'receiving') ||
                      (s === 'analysing' &&
                        !['receiving', 'analysing'].includes(currentStage)) ||
                      (s === 'identifying' &&
                        !['receiving', 'analysing', 'identifying'].includes(currentStage)) ||
                      (s === 'locating' && currentStage === 'duplicate_check');
                    const isCurrent = currentStage === s;

                    return (
                      <div
                        key={s}
                        className={`h-2 rounded-full transition-all duration-300 ${
                          isPassed
                            ? 'w-6 bg-forest'
                            : isCurrent
                            ? 'w-8 bg-terracotta animate-pulse'
                            : 'w-2 bg-stone-300'
                        }`}
                      />
                    );
                  }
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Identification Results & Verification Review */}
          {!isProcessing && candidates.length > 0 && (
            <div className="space-y-5 animate-fade-in">
              {/* Overall Confidence Banner */}
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  overallConfidence === 'high'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : overallConfidence === 'medium'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-stone-100 border-stone-200 text-stone-800'
                }`}
              >
                {overallConfidence === 'high' ? (
                  <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : overallConfidence === 'medium' ? (
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <HelpCircle className="w-5 h-5 text-stone-500 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 text-xs">
                  <div className="font-bold text-sm">
                    {candidates.length > 1
                      ? `Discovered ${candidates.length} Restaurants from this Post!`
                      : `Identified: ${candidates[0].name}`}
                  </div>
                  <div className="mt-0.5 opacity-90">
                    {overallConfidence === 'high' &&
                      'High confidence. Coordinates verified with OpenStreetMap.'}
                    {overallConfidence === 'medium' &&
                      'Suggested match. Please verify the branch location below.'}
                    {overallConfidence === 'low' &&
                      'Inferred from context. Review details before saving.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRunPipeline()}
                  className="text-xs font-semibold underline hover:opacity-80 flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Re-scan
                </button>
              </div>

              {(analysisNotices.length > 0 || ocrTextFound || speechTextFound) && (
                <details className="rounded-2xl border border-stone-200 bg-stone-50 p-3 text-xs">
                  <summary className="cursor-pointer font-semibold text-stone-700">
                    Local AI analysis details
                  </summary>
                  {analysisNotices.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-800">
                      {analysisNotices.map((notice, index) => (
                        <li key={index}>{notice}</li>
                      ))}
                    </ul>
                  )}
                  {ocrTextFound && (
                    <p className="mt-2 whitespace-pre-wrap text-stone-600">
                      <strong>Image/video text:</strong> {ocrTextFound}
                    </p>
                  )}
                  {speechTextFound && (
                    <p className="mt-2 whitespace-pre-wrap text-stone-600">
                      <strong>Speech transcript:</strong> {speechTextFound}
                    </p>
                  )}
                </details>
              )}

              {/* Detected Candidate Cards */}
              <div className="space-y-4">
                {candidates.map((cand, idx) => (
                  <div
                    key={cand.tempId}
                    className={`p-4 rounded-2xl border transition-all ${
                      cand.selectedToSave
                        ? 'bg-white border-forest/30 shadow-md ring-1 ring-forest/20'
                        : 'bg-stone-50 border-stone-200 opacity-60'
                    }`}
                  >
                    {/* Header: Checkbox + Name + Badges */}
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={cand.selectedToSave}
                        onChange={() => handleToggleSelectCandidate(idx)}
                        className="mt-1 rounded text-forest focus:ring-forest w-4 h-4 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={cand.name}
                            onChange={(e) => {
                              const newName = e.target.value;
                              setCandidates((prev) =>
                                prev.map((c, i) => (i === idx ? { ...c, name: newName } : c))
                              );
                            }}
                            className="font-bold text-stone-900 text-base font-serif bg-transparent border-b border-transparent hover:border-stone-300 focus:border-forest focus:outline-none w-full"
                          />
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                              cand.confidence === 'high'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {Math.round(cand.confidenceScore * 100)}% Match
                          </span>
                        </div>

                        {/* Duplicate Alert */}
                        {cand.isExistingMatch && (
                          <div className="mt-2 text-xs bg-forest/5 text-forest border border-forest/20 px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 font-medium">
                            <BookmarkCheck className="w-3.5 h-3.5 text-forest shrink-0" />
                            <span>
                              Already in your saved places! Attaching this new source to it.
                            </span>
                          </div>
                        )}

                        {/* Location / Branch Selector */}
                        <div className="mt-2.5 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-xs text-stone-600">
                            <MapPin className="w-3.5 h-3.5 text-terracotta shrink-0" />
                            <span className="font-medium text-stone-800">
                              {cand.address}
                            </span>
                          </div>

                          {cand.branches && cand.branches.length > 1 && (
                            <div className="mt-2 text-xs bg-stone-50 p-2 rounded-xl border border-stone-200">
                              <span className="text-[11px] font-semibold text-stone-600 block mb-1">
                                Multiple Branches Found on OpenStreetMap:
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {cand.branches.map((b, bIdx) => (
                                  <button
                                    key={bIdx}
                                    type="button"
                                    onClick={() => handleSelectBranch(idx, bIdx)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                                      cand.selectedBranchIndex === bIdx
                                        ? 'bg-forest text-cream shadow-sm'
                                        : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
                                    }`}
                                  >
                                    {b.name}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Must-Try Dishes Chips */}
                        {cand.mustTryDishes.length > 0 && (
                          <div className="mt-3">
                            <span className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider block mb-1">
                              Featured Dishes Detected:
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {cand.mustTryDishes.map((dish, dIdx) => (
                                <span
                                  key={dIdx}
                                  className="px-2 py-0.5 rounded-md bg-sage/15 text-forest text-xs font-medium flex items-center gap-1"
                                >
                                  {dish}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveDish(idx, dIdx)}
                                    className="hover:text-terracotta"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Cuisine & Price */}
                        <div className="mt-2.5 flex items-center gap-2 text-xs text-stone-600">
                          <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-800 font-medium">
                            {cand.cuisine}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-800 font-medium">
                            {cand.priceRange}
                          </span>
                        </div>

                        {/* Facts vs Inferences Toggle */}
                        <div className="mt-3 border-t border-stone-100 pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedFacts((prev) => ({
                                ...prev,
                                [cand.tempId]: !prev[cand.tempId],
                              }))
                            }
                            className="text-[11px] text-stone-500 hover:text-forest flex items-center gap-1 font-medium"
                          >
                            <span>Extraction Evidence & Signals</span>
                            {expandedFacts[cand.tempId] ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>

                          {expandedFacts[cand.tempId] && (
                            <div className="mt-2 p-2.5 bg-stone-50 rounded-xl space-y-1.5 text-[11px] border border-stone-200">
                              <div>
                                <span className="font-bold text-emerald-800">Verified Facts:</span>
                                <ul className="list-disc list-inside text-stone-700 pl-1 mt-0.5">
                                  {cand.extractedFacts.map((f, fIdx) => (
                                    <li key={fIdx}>{f}</li>
                                  ))}
                                </ul>
                              </div>
                              {cand.inferredDetails.length > 0 && (
                                <div className="pt-1 border-t border-stone-200">
                                  <span className="font-bold text-amber-800">
                                    Inferred Attributes:
                                  </span>
                                  <ul className="list-disc list-inside text-stone-700 pl-1 mt-0.5">
                                    {cand.inferredDetails.map((inf, iIdx) => (
                                      <li key={iIdx}>{inf}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Collections Assignment */}
              {collections.length > 0 && (
                <div className="bg-white p-4 rounded-2xl border border-stone-200 space-y-2">
                  <span className="text-xs font-semibold text-stone-700 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-forest" />
                    Add directly to Collections:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {collections.map((col) => {
                      const isSelected = selectedCollections.includes(col.id);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => {
                            setSelectedCollections((prev) =>
                              isSelected ? prev.filter((id) => id !== col.id) : [...prev, col.id]
                            );
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all ${
                            isSelected
                              ? 'bg-forest text-cream shadow-sm'
                              : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                          }`}
                        >
                          <span>{col.iconOrEmoji || '📁'}</span>
                          <span>{col.name}</span>
                          {isSelected && <Check className="w-3 h-3" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-3 rounded-2xl border border-stone-200 text-stone-700 font-semibold text-xs hover:bg-stone-100 transition-colors"
                >
                  Start Over
                </button>
                <button
                  type="button"
                  disabled={isSaving || candidates.filter((c) => c.selectedToSave).length === 0}
                  onClick={handleSaveSelected}
                  className="flex-1 py-3.5 px-6 rounded-2xl bg-forest hover:bg-forest-light disabled:opacity-50 text-cream font-semibold text-sm shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 group"
                >
                  {isSaving ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-terracotta" />
                  ) : (
                    <BookmarkCheck className="w-4 h-4 text-terracotta group-hover:scale-110 transition-transform" />
                  )}
                  <span>
                    Save {candidates.filter((c) => c.selectedToSave).length} Restaurant(s) to Map
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Fallback View with Assisted Quick-Fill */}
          {currentStage === 'failed' && !isProcessing && (
            <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 space-y-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="flex-1 text-xs">
                  <h4 className="font-bold text-amber-900 font-serif text-sm">
                    {socialAuthor
                      ? `${detectedPlatform === 'youtube' ? 'YouTube' : 'Instagram'} post by ${socialAuthor}`
                      : 'Video details unavailable'}
                  </h4>
                  <p className="text-amber-800 mt-0.5 leading-relaxed">
                    {stageDetail ||
                      'The platform does not expose enough public video text to identify a restaurant. Enter the restaurant name, share the caption, or upload a screenshot/clip to scan locally:'}
                  </p>
                  {analysisNotices.map((notice, index) => (
                    <p key={index} className="mt-1 text-amber-800">
                      {notice}
                    </p>
                  ))}
                </div>
              </div>

              {(ocrTextFound || speechTextFound) && (
                <details className="rounded-xl border border-amber-200 bg-white/70 p-3 text-xs">
                  <summary className="cursor-pointer font-semibold text-amber-900">
                    Show text found in your media
                  </summary>
                  {ocrTextFound && (
                    <p className="mt-2 whitespace-pre-wrap text-stone-700">
                      <strong>Image/video:</strong> {ocrTextFound}
                    </p>
                  )}
                  {speechTextFound && (
                    <p className="mt-2 whitespace-pre-wrap text-stone-700">
                      <strong>Speech:</strong> {speechTextFound}
                    </p>
                  )}
                </details>
              )}

              {/* Quick Venue Input */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={captionInput}
                    onChange={(e) => setCaptionInput(e.target.value)}
                    placeholder="e.g. Puttopia or paste the full caption..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest shadow-sm"
                  />
                  <button
                    type="button"
                    onClick={() => handleRunPipeline(urlInput, captionInput)}
                    className="px-4 py-2.5 rounded-xl bg-forest hover:bg-forest-light text-cream font-bold text-xs shrink-0 shadow-sm transition-all"
                  >
                    Identify Now
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1">
                  <button
                    type="button"
                    onClick={handlePasteClipboard}
                    className="text-forest hover:text-terracotta font-semibold flex items-center gap-1"
                  >
                    <Link className="w-3 h-3" /> Paste from Clipboard
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-stone-600 hover:text-forest font-medium flex items-center gap-1"
                  >
                    <Upload className="w-3 h-3" /> Upload Signboard Photo
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
