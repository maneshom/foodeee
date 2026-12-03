import { createWorker } from 'tesseract.js';

export interface OcrResult {
  text: string;
  confidence: number;
  signboardCandidates: string[];
  keyframes?: string[];
}

/**
 * Runs OCR on an image (File, Blob, or Data URL) directly in the browser.
 * Zero-cost, privacy-first, 100% client-side.
 */
export async function extractTextFromImage(
  imageInput: File | Blob | string,
  onProgress?: (progress: number) => void
): Promise<OcrResult> {
  try {
    const worker = await createWorker('eng');
    
    // Tesseract.js v5+ worker logger
    if (onProgress) {
      // Progress reporting
      onProgress(30);
    }

    const ret = await worker.recognize(imageInput);
    if (onProgress) onProgress(90);

    const fullText = ret.data.text || '';
    const confidence = ret.data.confidence || 0;

    await worker.terminate();
    if (onProgress) onProgress(100);

    const signboardCandidates = extractSignboardPatterns(fullText);

    return {
      text: fullText.trim(),
      confidence: Math.round(confidence),
      signboardCandidates,
    };
  } catch (err) {
    console.warn('[Foodeee OCR] Optical character recognition error or worker unavailable:', err);
    return {
      text: '',
      confidence: 0,
      signboardCandidates: [],
    };
  }
}

/**
 * Extracts evenly spaced video keyframes from a user-uploaded video file using HTML5 Video + Canvas.
 */
export async function extractKeyframesFromVideo(
  videoFile: File,
  numFrames: number = 4
): Promise<string[]> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    const objectUrl = URL.createObjectURL(videoFile);
    video.src = objectUrl;

    const frames: string[] = [];

    video.onloadedmetadata = async () => {
      const duration = video.duration || 1;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      // Cap dimensions for speed & memory
      const scale = Math.min(1, 800 / Math.max(video.videoWidth || 640, video.videoHeight || 480));
      canvas.width = (video.videoWidth || 640) * scale;
      canvas.height = (video.videoHeight || 480) * scale;

      const timestamps: number[] = [];
      for (let i = 1; i <= numFrames; i++) {
        timestamps.push((duration * i) / (numFrames + 1));
      }

      for (const time of timestamps) {
        await new Promise<void>((res) => {
          video.currentTime = time;
          video.onseeked = () => {
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              frames.push(canvas.toDataURL('image/jpeg', 0.8));
            }
            res();
          };
        });
      }

      URL.revokeObjectURL(objectUrl);
      resolve(frames);
    };

    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve([]);
    };
  });
}

/**
 * Samples keyframes from a video file and runs OCR to extract signboards and overlay text.
 */
export async function extractTextFromVideo(
  videoFile: File,
  onProgress?: (progress: number) => void
): Promise<OcrResult> {
  const frames = await extractKeyframesFromVideo(videoFile, 4);
  if (frames.length === 0) {
    return { text: '', confidence: 0, signboardCandidates: [], keyframes: [] };
  }

  const allTexts: string[] = [];
  const candidates: string[] = [];
  let totalConfidence = 0;
  let validResults = 0;

  for (let i = 0; i < frames.length; i++) {
    if (onProgress) {
      onProgress(Math.round(((i + 1) / frames.length) * 100));
    }
    const result = await extractTextFromImage(frames[i]);
    if (result.text) {
      allTexts.push(result.text);
      candidates.push(...result.signboardCandidates);
      totalConfidence += result.confidence;
      validResults++;
    }
  }

  const combinedText = allTexts.join('\n');
  const uniqueCandidates = Array.from(new Set(candidates));

  return {
    text: combinedText.trim(),
    confidence: validResults > 0 ? Math.round(totalConfidence / validResults) : 0,
    signboardCandidates: uniqueCandidates,
    keyframes: frames,
  };
}

/**
 * Identifies high-probability restaurant and business names from OCR text
 * (looks for capitalized words, common food venue suffixes).
 */
export function extractSignboardPatterns(rawText: string): string[] {
  if (!rawText) return [];

  const candidates: string[] = [];
  const lines = rawText.split('\n').map((l) => l.trim()).filter((l) => l.length >= 3 && l.length <= 60);

  const VENUE_PATTERNS = [
    /\b([A-Z][a-zA-Z'\s]{2,30}\s+(Restaurant|Cafe|Hotel|Kitchen|Bakehouse|Bistro|Dhaba|Mess|Eatery|Barbeque|Grill|Biriyani|House|Bakery|Treats))\b/i,
    /\b(Paragon|Dhe Puttu|Kayees|Rahmath|Arippa|Sagar|Topform|Sulaimani|Zamorin|Malabar|Al Taza|Zaatar)\b/i,
  ];

  for (const line of lines) {
    for (const pat of VENUE_PATTERNS) {
      const m = line.match(pat);
      if (m && m[1]) {
        const cleaned = m[1].replace(/[^a-zA-Z0-9\s'&.-]/g, ' ').replace(/\s+/g, ' ').trim();
        // Convert all-caps OCR to Title Case for clean presentation
        const titleCased = cleaned.replace(
          /\w\S*/g,
          (txt) => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase()
        );
        if (titleCased.length >= 3 && !candidates.includes(titleCased)) {
          candidates.push(titleCased);
        }
      }
    }
  }

  return candidates;
}
