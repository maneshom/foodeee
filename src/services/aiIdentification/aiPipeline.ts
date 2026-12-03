import type {
  AiIdentificationResult,
  ExtractionConfidence,
  ExtractionStage,
  RestaurantCandidate,
  SavedPlace,
} from '../../types/index.ts';
import { detectSocialPlatform } from '../../utils/urlHelper.ts';
import { fetchSocialMetadata } from './oembedService.ts';
import {
  extractSignboardPatterns,
  extractTextFromImage,
  extractTextFromVideo,
} from './ocrService.ts';
import {
  analyzeImageWithLocalModel,
  captureVideoAudio,
  transcribeAudioFile,
} from './localAiService.ts';
import { extractRestaurantCandidatesFromText } from './nlpExtractor.ts';
import { searchOsmLocations } from './geocodingService.ts';
import { checkDuplicateRestaurant } from './duplicateDetector.ts';

export interface PipelineOptions {
  url?: string;
  sharedText?: string;
  imageFile?: File | Blob;
  videoFile?: File;
  audioFile?: File;
  existingPlaces?: SavedPlace[];
  onStageChange?: (stage: ExtractionStage, detail?: string) => void;
}

/**
 * Master multi-signal social media to restaurant identification engine.
 * Pure zero-cost architecture: Web oEmbed + Client-side OCR + NLP Heuristics + OpenStreetMap Geocoding + Deduplication.
 */
export async function runAiIdentificationPipeline(
  options: PipelineOptions
): Promise<AiIdentificationResult> {
  const {
    url = '',
    sharedText = '',
    imageFile,
    videoFile,
    audioFile,
    existingPlaces = [],
    onStageChange,
  } = options;

  const timings: Record<string, number> = {};
  const startTime = Date.now();

  const notify = (stage: ExtractionStage, detail?: string) => {
    timings[stage] = Date.now() - startTime;
    if (onStageChange) onStageChange(stage, detail);
  };

  // -------------------------------------------------------------
  // STAGE 1: Receiving & Parsing Inputs
  // -------------------------------------------------------------
  notify('receiving', 'Reading shared link and social payload...');
  const cleanUrl = url.trim();
  const detection = detectSocialPlatform(cleanUrl);
  const platform = detection.platform;

  // -------------------------------------------------------------
  // STAGE 2: Multimodal Content Analysis (oEmbed + Vision/OCR)
  // -------------------------------------------------------------
  notify('analysing', 'Fetching public post metadata & analyzing visual frames...');

  const analysisNotices: string[] = [];
  const videoAudioPromise = videoFile
    ? captureVideoAudio(videoFile)
        .then((audio) => ({ audio }))
        .catch((error: unknown) => {
          const message =
            error instanceof Error ? error.message : 'Video audio could not be captured.';
          console.warn('[Foodeee AI] Video speech transcription unavailable:', error);
          analysisNotices.push(message);
          return { audio: undefined };
        })
    : undefined;
  
  // A. Public oEmbed / URL inspection
  const socialMeta = await fetchSocialMetadata(cleanUrl, sharedText);

  // B. Visual OCR if screenshot or video provided
  let ocrText = '';
  let visionText = '';
  let speechText = '';
  let signboardCandidates: string[] = [];

  if (imageFile) {
    notify('analysing', 'Running local image OCR and AI vision...');
    const imgOcr = await extractTextFromImage(imageFile);
    ocrText = imgOcr.text;
    signboardCandidates = imgOcr.signboardCandidates;
    try {
      const vision = await analyzeImageWithLocalModel(imageFile, (detail) =>
        notify('analysing', detail)
      );
      ocrText = [ocrText, vision.text].filter(Boolean).join('\n');
      visionText = [vision.text, vision.description].filter(Boolean).join('\n');
      signboardCandidates = Array.from(
        new Set([...signboardCandidates, ...extractSignboardPatterns(vision.text)])
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'The local image model could not run.';
      console.warn('[Foodeee AI] Local image model unavailable; using OCR results:', error);
      analysisNotices.push(`Image AI model unavailable; OCR was used instead. ${message}`);
    }
  }

  if (videoFile) {
    notify('analysing', 'Sampling keyframes and detecting video signboards...');
    const vidOcr = await extractTextFromVideo(videoFile);
    ocrText = [ocrText, vidOcr.text].filter(Boolean).join('\n');
    signboardCandidates = Array.from(
      new Set([...signboardCandidates, ...vidOcr.signboardCandidates])
    );

    const videoFrames = vidOcr.keyframes || [];
    const visionFrames =
      videoFrames.length > 2
        ? [videoFrames[0], videoFrames[videoFrames.length - 1]]
        : videoFrames;
    for (const [index, frame] of visionFrames.entries()) {
      try {
        const vision = await analyzeImageWithLocalModel(frame, (detail) =>
          notify('analysing', `Video frame ${index + 1}: ${detail}`)
        );
        ocrText = [ocrText, vision.text].filter(Boolean).join('\n');
        visionText = [visionText, vision.text, vision.description].filter(Boolean).join('\n');
        signboardCandidates = Array.from(
          new Set([...signboardCandidates, ...extractSignboardPatterns(vision.text)])
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'The local image model could not run.';
        console.warn('[Foodeee AI] Video frame vision model unavailable:', error);
        analysisNotices.push(`Video frame AI model unavailable. ${message}`);
        break;
      }
    }

    const videoAudio = await videoAudioPromise;
    if (videoAudio?.audio) {
      try {
        speechText = await transcribeAudioFile(videoAudio.audio, (detail) =>
          notify('analysing', detail)
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Speech transcription could not run.';
        console.warn('[Foodeee AI] Video speech transcription unavailable:', error);
        analysisNotices.push(`Video speech was not transcribed. ${message}`);
      }
    } else if (!audioFile && !analysisNotices.length) {
      analysisNotices.push('No audio was found in the uploaded video.');
    }
  }
  if (audioFile) {
    try {
      const audioTranscript = await transcribeAudioFile(audioFile, (detail) =>
        notify('analysing', detail)
      );
      speechText = [speechText, audioTranscript].filter(Boolean).join('\n');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Speech transcription could not run.';
      console.warn('[Foodeee AI] Audio transcription unavailable:', error);
      analysisNotices.push(`Audio was not transcribed. ${message}`);
    }
  }

  // -------------------------------------------------------------
  // STAGE 3: Restaurant Entity Identification & NLP
  // -------------------------------------------------------------
  notify('identifying', 'Extracting restaurant entities, dishes & cuisine...');

  // Combine shared text, public metadata, local vision, OCR, and speech signals.
  const combinedContext = [
    sharedText,
    socialMeta.title,
    socialMeta.captionText,
    ocrText,
    visionText,
    speechText,
  ]
    .filter(Boolean)
    .join('\n');

  const candidateDrafts = extractRestaurantCandidatesFromText(
    combinedContext,
    platform,
    signboardCandidates,
    socialMeta.locationHint
  );

  // If no candidates found, return low confidence with clear instructions
  if (candidateDrafts.length === 0) {
    notify('failed', 'No restaurant identified. Please provide a screenshot or manual details.');
    return {
      sourceId: `source_${Date.now()}`,
      originalUrl: cleanUrl,
      platform,
      postTitle: socialMeta.title,
      authorName: socialMeta.authorName,
      captionText: sharedText,
      ocrText,
      speechText,
      analysisNotices,
      candidates: [],
      overallConfidence: 'low',
      status: 'failed',
      message: 'Could not detect an identifiable restaurant name from this post. Please verify manually or upload a signboard photo.',
      stageTimingsMs: timings,
    };
  }

  // -------------------------------------------------------------
  // STAGE 4: Location Verification & Branch Matching via OSM
  // -------------------------------------------------------------
  notify('locating', 'Matching locations and branches on OpenStreetMap...');

  const existingRestaurants = existingPlaces.map((p) => p.restaurant);
  const candidates: RestaurantCandidate[] = [];

  for (let i = 0; i < candidateDrafts.length; i++) {
    const draft = candidateDrafts[i];

    // Check if coordinates were already in the Google Maps link
    let branches = [];
    if (socialMeta.coordinates && platform === 'google_maps') {
      branches = [
        {
          name: draft.name,
          address: draft.locality ? `${draft.locality}, ${draft.city}` : `${draft.city}, Kerala`,
          city: draft.city,
          latitude: socialMeta.coordinates.lat,
          longitude: socialMeta.coordinates.lng,
          source: 'maps_coords' as const,
        },
      ];
    } else {
      // Query OSM Nominatim
      const osmResult = await searchOsmLocations(draft.name, draft.city, draft.locality);
      branches = osmResult.branches;
    }

    const primaryBranch = branches[0];
    const initialLat = primaryBranch?.latitude || 10.0;
    const initialLng = primaryBranch?.longitude || 76.3;

    // -------------------------------------------------------------
    // STAGE 5: Duplicate Detection against Existing Collection
    // -------------------------------------------------------------
    notify('duplicate_check', `Checking duplicates for "${draft.name}"...`);

    const dupCheck = checkDuplicateRestaurant(
      draft.name,
      draft.city,
      initialLat,
      initialLng,
      existingRestaurants
    );

    const isExisting = dupCheck.isDuplicate;
    const existingRest = dupCheck.existingRestaurant;

    if (isExisting && existingRest) {
      draft.extractedFacts.push(
        `Matched with existing saved restaurant: "${existingRest.name}" (${dupCheck.matchReason})`
      );
    }

    // Determine candidate confidence level
    let conf: ExtractionConfidence = 'low';
    if (draft.confidenceScore >= 0.85) {
      conf = 'high';
    } else if (draft.confidenceScore >= 0.6) {
      conf = 'medium';
    }

    candidates.push({
      tempId: `cand_${Date.now()}_${i}`,
      name: isExisting && existingRest ? existingRest.name : draft.name,
      branchName: draft.branchName,
      city: isExisting && existingRest ? existingRest.city : draft.city,
      state: 'Kerala',
      country: 'India',
      address: isExisting && existingRest ? existingRest.address : primaryBranch.address,
      latitude: isExisting && existingRest ? existingRest.latitude : initialLat,
      longitude: isExisting && existingRest ? existingRest.longitude : initialLng,
      cuisine: isExisting && existingRest ? existingRest.cuisine : draft.cuisine,
      priceRange: isExisting && existingRest ? existingRest.priceRange : draft.priceRange,
      mustTryDishes: draft.mustTryDishes,
      notes: draft.notes,
      confidence: conf,
      confidenceScore: draft.confidenceScore,
      identificationMethod: draft.identificationMethod,
      isExistingMatch: isExisting,
      existingRestaurant: existingRest,
      branches,
      extractedFacts: draft.extractedFacts,
      inferredDetails: draft.inferredDetails,
      selectedBranchIndex: 0,
      selectedToSave: true,
    });
  }

  // -------------------------------------------------------------
  // STAGE 6: Final Verification & Result Construction
  // -------------------------------------------------------------
  notify('complete', `Successfully identified ${candidates.length} restaurant${candidates.length > 1 ? 's' : ''}!`);

  const hasHighConfidence = candidates.some((c) => c.confidence === 'high');
  const overallConfidence: ExtractionConfidence = hasHighConfidence
    ? 'high'
    : candidates.some((c) => c.confidence === 'medium')
    ? 'medium'
    : 'low';

  return {
    sourceId: `source_${Date.now()}`,
    originalUrl: cleanUrl,
    platform,
    postTitle: socialMeta.title,
    authorName: socialMeta.authorName,
    captionText: sharedText,
    ocrText,
    speechText,
    analysisNotices,
    candidates,
    overallConfidence,
    status: 'completed',
    message:
      candidates.length > 1
        ? `Identified ${candidates.length} restaurants from this roundup!`
        : `Identified "${candidates[0]?.name}" with ${Math.round(candidates[0]?.confidenceScore * 100)}% confidence.`,
    stageTimingsMs: timings,
  };
}
