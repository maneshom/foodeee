import type {
  AutomaticSpeechRecognitionPipeline,
  Florence2ForConditionalGeneration,
  Florence2Processor,
} from '@huggingface/transformers';

const SPEECH_MODEL_ID = 'onnx-community/whisper-tiny';
const VISION_MODEL_ID = 'onnx-community/Florence-2-base-ft';
const MAX_VIDEO_AUDIO_SECONDS = 120;

interface VisionRuntime {
  model: Florence2ForConditionalGeneration;
  processor: Florence2Processor;
}

export interface LocalVisionResult {
  text: string;
  description: string;
}

let speechModelPromise: Promise<AutomaticSpeechRecognitionPipeline> | undefined;
let visionModelPromise: Promise<VisionRuntime> | undefined;

function getModelDevice(
  env: typeof import('@huggingface/transformers').env
): 'webgpu' | 'wasm' {
  const devices = env.backends.onnx.getSupportedDevices?.() || [];
  return devices.includes('webgpu') ? 'webgpu' : 'wasm';
}

function reportModelProgress(
  progress: { status: string; progress?: number },
  onProgress?: (detail: string) => void,
  modelName = 'AI model'
): void {
  if (progress.status === 'progress_total' && progress.progress !== undefined) {
    onProgress?.(`Downloading ${modelName}: ${Math.round(progress.progress)}%`);
  }
}

async function loadSpeechModel(
  onProgress?: (detail: string) => void
): Promise<AutomaticSpeechRecognitionPipeline> {
  if (!speechModelPromise) {
    speechModelPromise = import('@huggingface/transformers').then(({ env, pipeline }) =>
      pipeline('automatic-speech-recognition', SPEECH_MODEL_ID, {
        device: getModelDevice(env),
        dtype: 'q4',
        progress_callback: (progress) =>
          reportModelProgress(progress, onProgress, 'speech model'),
      })
    );
  }

  try {
    return await speechModelPromise;
  } catch (error) {
    speechModelPromise = undefined;
    throw error;
  }
}

async function loadVisionModel(
  onProgress?: (detail: string) => void
): Promise<VisionRuntime> {
  if (!visionModelPromise) {
    const pending = import('@huggingface/transformers').then(
      async ({
        AutoProcessor,
        env,
        Florence2ForConditionalGeneration,
      }) => {
        const options = {
          device: getModelDevice(env),
          dtype: 'q4' as const,
          progress_callback: (progress: { status: string; progress?: number }) =>
            reportModelProgress(progress, onProgress, 'image model'),
        };
        const [model, processor] = await Promise.all([
          Florence2ForConditionalGeneration.from_pretrained(VISION_MODEL_ID, options),
          AutoProcessor.from_pretrained(VISION_MODEL_ID, options),
        ]);
        if (!(model instanceof Florence2ForConditionalGeneration)) {
          throw new Error('The downloaded image model is not a Florence-2 model.');
        }

        return {
          model,
          processor: processor as Florence2Processor,
        };
      }
    );
    visionModelPromise = pending;
  }

  const pending = visionModelPromise;
  try {
    return await pending;
  } catch (error) {
    if (visionModelPromise === pending) visionModelPromise = undefined;
    throw error;
  }
}

export async function analyzeImageWithLocalModel(
  image: File | Blob | string,
  onProgress?: (detail: string) => void
): Promise<LocalVisionResult> {
  onProgress?.('Loading the on-device image model (first use downloads it)...');
  const [{ load_image, Tensor }, runtime] = await Promise.all([
    import('@huggingface/transformers'),
    loadVisionModel(onProgress),
  ]);
  const rawImage = await load_image(image);

  const runTask = async (task: string, maxNewTokens: number): Promise<string> => {
    const prompts = runtime.processor.construct_prompts(task);
    const inputs = await runtime.processor(rawImage, prompts);
    const generated = await runtime.model.generate({
      ...inputs,
      max_new_tokens: maxNewTokens,
    });
    if (!(generated instanceof Tensor)) {
      throw new Error('The image model returned an unsupported output format.');
    }
    const decoded = runtime.processor.batch_decode(generated, {
      skip_special_tokens: false,
    })[0];
    if (!decoded) return '';

    const processed = runtime.processor.post_process_generation(decoded, task, rawImage.size);
    const result = processed[task];
    return typeof result === 'string' ? result.trim() : '';
  };

  onProgress?.('AI is reading image text and describing the scene...');
  const [recognizedText, description] = await Promise.all([
    runTask('<OCR>', 128),
    runTask('<MORE_DETAILED_CAPTION>', 96),
  ]);

  return { text: recognizedText, description };
}

export async function transcribeAudioFile(
  audioFile: Blob,
  onProgress?: (detail: string) => void
): Promise<string> {
  onProgress?.('Loading the on-device speech model (first use downloads it)...');
  const transcriber = await loadSpeechModel(onProgress);
  const audioUrl = URL.createObjectURL(audioFile);

  try {
    onProgress?.('AI is transcribing speech locally...');
    const result = await transcriber(audioUrl, {
      chunk_length_s: 30,
      stride_length_s: 5,
    });
    return result.text.trim();
  } finally {
    URL.revokeObjectURL(audioUrl);
  }
}

/**
 * Captures a video's audio track locally. This must start directly from the
 * user's Analyze action so browsers allow playback without exposing it aloud.
 */
export async function captureVideoAudio(videoFile: File): Promise<Blob> {
  if (typeof AudioContext === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error('This browser cannot capture video audio. Upload an audio file instead.');
  }

  const video = document.createElement('video');
  const objectUrl = URL.createObjectURL(videoFile);
  const audioContext = new AudioContext();
  const destination = audioContext.createMediaStreamDestination();
  const source = audioContext.createMediaElementSource(video);
  source.connect(destination);
  video.preload = 'auto';
  video.playsInline = true;
  video.src = objectUrl;

  const mimeType = ['audio/webm;codecs=opus', 'audio/mp4'].find((type) =>
    MediaRecorder.isTypeSupported(type)
  );
  const recorder = new MediaRecorder(
    destination.stream,
    mimeType ? { mimeType } : undefined
  );
  const chunks: Blob[] = [];
  let durationTimer: number | undefined;

  try {
    const recordedAudio = new Promise<Blob>((resolve, reject) => {
      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      });
      recorder.addEventListener(
        'stop',
        () => resolve(new Blob(chunks, { type: recorder.mimeType })),
        { once: true }
      );
      recorder.addEventListener(
        'error',
        () => reject(new Error('The browser failed to record audio from this video.')),
        { once: true }
      );
      video.addEventListener(
        'ended',
        () => {
          if (recorder.state !== 'inactive') recorder.stop();
        },
        { once: true }
      );
      video.addEventListener(
        'error',
        () => reject(new Error('The browser could not read the uploaded video.')),
        { once: true }
      );

      recorder.start(1000);
      void audioContext.resume();
      durationTimer = window.setTimeout(() => {
        if (recorder.state !== 'inactive') {
          video.pause();
          recorder.stop();
        }
      }, MAX_VIDEO_AUDIO_SECONDS * 1000);

      void video.play().catch(reject);
    });

    const audio = await recordedAudio;
    if (audio.size === 0) {
      throw new Error('No audio track was detected in the uploaded video.');
    }
    return audio;
  } finally {
    if (durationTimer !== undefined) window.clearTimeout(durationTimer);
    if (recorder.state !== 'inactive') recorder.stop();
    video.pause();
    video.removeAttribute('src');
    video.load();
    destination.stream.getTracks().forEach((track) => track.stop());
    await audioContext.close();
    URL.revokeObjectURL(objectUrl);
  }
}
