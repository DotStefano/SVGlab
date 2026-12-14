import { PathwayProject } from '../types/pathway';
import { renderPathwayFrame } from './canvasRenderer';
import { darkenHex, getBorderDashArray } from './geometry';
import {
  buildComplexShapeStandaloneSvg,
  isComplexVectorShape,
} from './shapes';

export interface VideoCodecInfo {
  mimeType: string;
  extension: 'mp4' | 'webm';
  label: string;
}

/**
 * Picks the best PowerPoint-compatible MediaRecorder codec available in this browser.
 * Prefers MP4 (H.264) when supported, then falls back cleanly to WebM (VP9/VP8).
 */
export function detectBestVideoCodec(): VideoCodecInfo {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', extension: 'webm', label: 'No soportado' };
  }

  const candidates: VideoCodecInfo[] = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4', label: 'MP4 (H.264 · PowerPoint nativo)' },
    { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4 (PowerPoint nativo)' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm', label: 'WebM (VP9 Alta Calidad)' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm', label: 'WebM (VP8)' },
    { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
  ];

  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    } catch {
      // Continue
    }
  }
  return { mimeType: '', extension: 'webm', label: 'WebM (estándar)' };
}

export interface RecordedClip {
  id: string;
  title: string;
  fileName: string;
  extension: 'mp4' | 'webm';
  blob: Blob;
  url: string;
  posterDataUrl: string;
  sizeKb: string;
  durationSec: number;
  step?: number;
}

export interface VideoRecordOptions {
  theme: 'light' | 'dark';
  futureVisibility: 'dimmed' | 'hidden';
  durationPerStepSec: number;
  globalSpeed: number;
  resolution: 'hd' | 'fhd';
  fps?: number;
}

/**
 * Preloads rasterized images for all ImportedSvgLayers AND any custom node/compartment fill images.
 */
export async function preloadSvgLayerImages(
  project: PathwayProject
): Promise<Record<string, HTMLImageElement>> {
  const layers = project.svgLayers || [];
  const result: Record<string, HTMLImageElement> = {};

  const loadDataUrl = (key: string, src: string) =>
    new Promise<void>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        result[key] = img;
        resolve();
      };
      img.onerror = () => resolve();
      img.src = src;
    });

  const tasks: Promise<void>[] = layers.map(
    (layer) =>
      new Promise<void>((resolve) => {
        const blob = new Blob([layer.sanitizedSvg], {
          type: 'image/svg+xml;charset=utf-8',
        });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          result[layer.id] = img;
          URL.revokeObjectURL(url);
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve();
        };
        img.src = url;
      })
  );

  project.nodes.forEach((n) => {
    if (n.fillType === 'image' && n.fillImage) {
      tasks.push(loadDataUrl(`fill-n-${n.id}`, n.fillImage));
    }
    if (n.customGraphic) {
      tasks.push(loadDataUrl(`cgraphic-${n.id}`, n.customGraphic));
    }
    if (isComplexVectorShape(n.shape)) {
      const border =
        n.borderStyle === 'none'
          ? 'none'
          : n.borderColor || darkenHex(n.color, 0.72);
      const svgStr = buildComplexShapeStandaloneSvg(
        n,
        border,
        n.borderWidth ?? 1.6,
        getBorderDashArray(n.borderStyle, n.borderDashLength, n.borderDashGap)
      );
      const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
      tasks.push(loadDataUrl(`complex-${n.id}`, dataUri));
    }
  });
  project.compartments.forEach((c) => {
    if (c.fillType === 'image' && c.fillImage) {
      tasks.push(loadDataUrl(`fill-c-${c.id}`, c.fillImage));
    }
  });

  await Promise.all(tasks);
  return result;
}

function makeEven(n: number): number {
  const r = Math.round(n);
  return r % 2 === 0 ? r : r + 1;
}

/**
 * Records a single video clip onto an offscreen HiDPI Canvas via MediaRecorder.
 */
export async function recordPathwayClip(
  project: PathwayProject,
  opts: VideoRecordOptions & {
    mode: 'continuous' | 'single-step' | 'all-sequence';
    step?: number;
    maxStep: number;
    title: string;
    fileBaseName: string;
    svgImages?: Record<string, HTMLImageElement>;
    onProgress?: (pct: number) => void;
    signal?: AbortSignal;
  }
): Promise<RecordedClip> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Este navegador no soporta MediaRecorder para grabar video.');
  }

  const codec = detectBestVideoCodec();
  const svgLayerImages = opts.svgImages || (await preloadSvgLayerImages(project));

  const targetWidth = opts.resolution === 'fhd' ? 1920 : 1280;
  const scale = targetWidth / project.canvasWidth;
  const canvasW = makeEven(targetWidth);
  const canvasH = makeEven(project.canvasHeight * scale);
  const fps = opts.fps || 30;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el contexto Canvas 2D.');

  const totalDurationSec =
    opts.mode === 'all-sequence'
      ? Math.max(2, opts.maxStep * opts.durationPerStepSec)
      : Math.max(1.5, opts.durationPerStepSec);

  const stream = canvas.captureStream(fps);
  const recorderOptions: MediaRecorderOptions = {
    videoBitsPerSecond: opts.resolution === 'fhd' ? 8_000_000 : 4_500_000,
  };
  if (codec.mimeType) {
    recorderOptions.mimeType = codec.mimeType;
  }

  const recorder = new MediaRecorder(stream, recorderOptions);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<RecordedClip>((resolve, reject) => {
    let rafId = 0;
    let finished = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
    };

    recorder.onerror = () => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error('Error durante la codificación de video.'));
    };

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      cleanup();
      const blob = new Blob(chunks, {
        type: codec.mimeType || 'video/webm',
      });
      const url = URL.createObjectURL(blob);
      resolve({
        id: `${opts.fileBaseName}-${Date.now()}`,
        title: opts.title,
        fileName: `${opts.fileBaseName}.${codec.extension}`,
        extension: codec.extension,
        blob,
        url,
        posterDataUrl,
        sizeKb: (blob.size / 1024).toFixed(0),
        durationSec: totalDurationSec,
        step: opts.step,
      });
    };

    if (opts.signal) {
      opts.signal.addEventListener('abort', () => {
        if (finished) return;
        finished = true;
        cleanup();
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          // Ignore
        }
        reject(new Error('Grabación cancelada por el usuario.'));
      });
    }

    // Capture crisp academic poster frame (at steady-state t = 0.6s) for PowerPoint video cover
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    renderPathwayFrame(ctx, project, {
      theme: opts.theme,
      mode: opts.mode === 'continuous' ? 'continuous' : 'step',
      activeStep: opts.mode === 'single-step' ? opts.step || 1 : 1,
      futureVisibility: opts.futureVisibility,
      timeSec: 0.6,
      globalSpeed: opts.globalSpeed,
      svgLayerImages,
    });
    const posterDataUrl = canvas.toDataURL('image/png');

    // Draw initial frame (t = 0) before starting recorder so fade-in starts cleanly
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    renderPathwayFrame(ctx, project, {
      theme: opts.theme,
      mode: opts.mode === 'continuous' ? 'continuous' : 'step',
      activeStep: opts.mode === 'single-step' ? opts.step || 1 : 1,
      futureVisibility: opts.futureVisibility,
      timeSec: 0,
      globalSpeed: opts.globalSpeed,
      svgLayerImages,
    });

    recorder.start(100);
    const startMs = performance.now();

    const tick = (now: number) => {
      if (finished) return;
      const elapsedSec = (now - startMs) / 1000;

      let activeStep = opts.step || 1;
      let frameTime = elapsedSec;
      if (opts.mode === 'all-sequence') {
        const idx = Math.min(
          opts.maxStep - 1,
          Math.floor(elapsedSec / opts.durationPerStepSec)
        );
        activeStep = idx + 1;
        frameTime = elapsedSec - idx * opts.durationPerStepSec;
      }

      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      renderPathwayFrame(ctx, project, {
        theme: opts.theme,
        mode: opts.mode === 'continuous' ? 'continuous' : 'step',
        activeStep,
        futureVisibility: opts.futureVisibility,
        timeSec: frameTime,
        globalSpeed: opts.globalSpeed,
        svgLayerImages,
      });

      opts.onProgress?.(Math.min(100, (elapsedSec / totalDurationSec) * 100));

      if (elapsedSec >= totalDurationSec) {
        recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}

/**
 * Records one video clip for every step (Step 1 .. maxStep), ready to drop onto consecutive PowerPoint slides.
 */
export async function recordAllStepClips(
  project: PathwayProject,
  maxStep: number,
  opts: VideoRecordOptions,
  callbacks: {
    onStepStart?: (step: number, total: number) => void;
    onStepProgress?: (step: number, stepPct: number, overallPct: number) => void;
    onStepDone?: (clip: RecordedClip) => void;
    signal?: AbortSignal;
  }
): Promise<RecordedClip[]> {
  const svgImages = await preloadSvgLayerImages(project);
  const safeBase = (project.id || 'ruta')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .toLowerCase();
  const clips: RecordedClip[] = [];

  for (let s = 1; s <= maxStep; s++) {
    if (callbacks.signal?.aborted) {
      throw new Error('Grabación cancelada.');
    }
    callbacks.onStepStart?.(s, maxStep);
    const clip = await recordPathwayClip(project, {
      ...opts,
      mode: 'single-step',
      step: s,
      maxStep,
      title: `Diapositiva ${s} — Paso ${s} de ${maxStep}`,
      fileBaseName: `${safeBase}_paso_${String(s).padStart(2, '0')}`,
      svgImages,
      signal: callbacks.signal,
      onProgress: (pct) => {
        const overall = (((s - 1) + pct / 100) / maxStep) * 100;
        callbacks.onStepProgress?.(s, pct, overall);
      },
    });
    clips.push(clip);
    callbacks.onStepDone?.(clip);
  }

  return clips;
}

/**
 * Records one animated video clip per slide in a multi-slide deck (preserving each slide's Focus/Zoom region!).
 */
export async function recordMultiSlideDeckClips(
  slides: PathwayProject[],
  opts: VideoRecordOptions,
  callbacks: {
    onSlideStart?: (idx: number, total: number, title: string) => void;
    onSlideProgress?: (idx: number, pct: number, overallPct: number) => void;
    onSlideDone?: (clip: RecordedClip) => void;
    signal?: AbortSignal;
  }
): Promise<RecordedClip[]> {
  const clips: RecordedClip[] = [];
  for (let i = 0; i < slides.length; i++) {
    if (callbacks.signal?.aborted) {
      throw new Error('Grabación cancelada.');
    }
    const sl = slides[i];
    callbacks.onSlideStart?.(i + 1, slides.length, sl.name);
    const svgImages = await preloadSvgLayerImages(sl);
    const maxStep = Math.max(
      1,
      ...sl.nodes.map((n) => n.step || 1),
      ...sl.edges.map((e) => e.step || 1)
    );
    const safeBase = (sl.id || `slide_${i + 1}`)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .toLowerCase();

    const clip = await recordPathwayClip(sl, {
      ...opts,
      mode: 'continuous',
      maxStep,
      title: `Slide ${i + 1}: ${sl.name}`,
      fileBaseName: `slide_${String(i + 1).padStart(2, '0')}_${safeBase}`,
      svgImages,
      signal: callbacks.signal,
      onProgress: (pct) => {
        const overall = ((i + pct / 100) / slides.length) * 100;
        callbacks.onSlideProgress?.(i + 1, pct, overall);
      },
    });
    clips.push(clip);
    callbacks.onSlideDone?.(clip);
  }
  return clips;
}
