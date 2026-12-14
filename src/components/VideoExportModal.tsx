import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Film,
  Loader2,
  Play,
  Presentation,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { PathwayProject } from '../types/pathway';
import {
  buildInstantMultiSlidePptx,
  buildInstantStepImagePptx,
  buildVideoStepPptx,
} from '../utils/buildStepPptx';
import {
  detectBestVideoCodec,
  RecordedClip,
  recordAllStepClips,
  recordMultiSlideDeckClips,
  recordPathwayClip,
} from '../utils/recordStepVideo';

interface VideoExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: PathwayProject;
  slides?: PathwayProject[];
  currentStep: number;
  maxStep: number;
  globalSpeed: number;
}

type ExportScope =
  | 'all-slides'
  | 'all-steps'
  | 'single-step'
  | 'full-sequence'
  | 'continuous';

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const VideoExportModal: React.FC<VideoExportModalProps> = ({
  isOpen,
  onClose,
  project,
  slides,
  currentStep,
  maxStep,
  globalSpeed,
}) => {
  const hasMultiSlides = Boolean(slides && slides.length > 1);
  const [scope, setScope] = useState<ExportScope>('all-steps');
  const [selectedStep, setSelectedStep] = useState<number>(currentStep);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [futureVisibility, setFutureVisibility] = useState<'dimmed' | 'hidden'>('dimmed');
  const [durationPerStepSec, setDurationPerStepSec] = useState<number>(3.6);
  const [resolution, setResolution] = useState<'hd' | 'fhd'>('hd');

  // Optional automated PPTX generation (1 slide per step!)
  const [autoBuildPptx, setAutoBuildPptx] = useState<boolean>(true);
  const [includeSlideHeader, setIncludeSlideHeader] = useState<boolean>(true);

  const [isRecording, setIsRecording] = useState(false);
  const [isPackagingPptx, setIsPackagingPptx] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [clips, setClips] = useState<RecordedClip[]>([]);
  const [generatedPptx, setGeneratedPptx] = useState<{
    blob: Blob;
    fileName: string;
    sizeMb: string;
  } | null>(null);
  const [previewClipId, setPreviewClipId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const codec = useMemo(() => detectBestVideoCodec(), []);

  useEffect(() => {
    setSelectedStep(currentStep);
  }, [currentStep]);

  const clearResults = () => {
    clips.forEach((c) => URL.revokeObjectURL(c.url));
    setClips([]);
    setGeneratedPptx(null);
    setPreviewClipId(null);
  };

  useEffect(() => {
    return () => {
      clips.forEach((c) => URL.revokeObjectURL(c.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isOpen) return null;

  const packageClipsToPptx = async (targetClips: RecordedClip[]) => {
    if (targetClips.length === 0) return;
    setIsPackagingPptx(true);
    setStatusLabel(
      `Empaquetando ${targetClips.length} diapositivas en archivo .pptx...`
    );
    try {
      const built = await buildVideoStepPptx(project, targetClips, {
        theme,
        includeHeader: includeSlideHeader,
        autoPlayLoop: true,
      });
      const sizeMb = (built.blob.size / (1024 * 1024)).toFixed(2);
      setGeneratedPptx({ ...built, sizeMb });
      setStatusLabel(
        `¡Presentación .pptx lista (${targetClips.length} slides · ${sizeMb} MB)!`
      );
      triggerBlobDownload(built.blob, built.fileName);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el archivo .pptx.'
      );
    } finally {
      setIsPackagingPptx(false);
    }
  };

  const handleStartRecording = async () => {
    clearResults();
    setErrorMsg(null);
    setIsRecording(true);
    setProgressPct(0);

    const controller = new AbortController();
    abortRef.current = controller;

    const commonOpts = {
      theme,
      futureVisibility,
      durationPerStepSec,
      globalSpeed,
      resolution,
    };

    try {
      if (scope === 'all-slides' && slides && slides.length > 0) {
        const result = await recordMultiSlideDeckClips(slides, commonOpts, {
          signal: controller.signal,
          onSlideStart: (i, total, title) =>
            setStatusLabel(`Grabando Slide ${i} de ${total}: ${title}...`),
          onSlideProgress: (_i, _p, overall) => setProgressPct(overall),
          onSlideDone: (clip) => {
            setClips((prev) => [...prev, clip]);
            setPreviewClipId((cur) => cur || clip.id);
          },
        });
        setIsRecording(false);
        abortRef.current = null;

        if (result.length > 0 && autoBuildPptx) {
          await packageClipsToPptx(result);
        } else if (result.length > 0) {
          setStatusLabel(`¡Listo! ${result.length} slides grabadas.`);
        }
        return;
      } else if (scope === 'all-steps') {
        const result = await recordAllStepClips(project, maxStep, commonOpts, {
          signal: controller.signal,
          onStepStart: (s, total) =>
            setStatusLabel(`Grabando Diapositiva ${s} de ${total} (Paso ${s})...`),
          onStepProgress: (_s, _sp, overall) => setProgressPct(overall),
          onStepDone: (clip) => {
            setClips((prev) => [...prev, clip]);
            setPreviewClipId((cur) => cur || clip.id);
          },
        });
        setIsRecording(false);
        abortRef.current = null;

        if (result.length > 0 && autoBuildPptx) {
          await packageClipsToPptx(result);
        } else if (result.length > 0) {
          setStatusLabel(`¡Listo! ${result.length} clips listos para PowerPoint.`);
        }
        return;
      } else {
        const safeBase = (project.id || 'ruta')
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .toLowerCase();
        const mode =
          scope === 'single-step'
            ? 'single-step'
            : scope === 'full-sequence'
            ? 'all-sequence'
            : 'continuous';
        const title =
          scope === 'single-step'
            ? `Paso ${selectedStep} de ${maxStep}`
            : scope === 'full-sequence'
            ? `Secuencia completa (Pasos 1 → ${maxStep})`
            : 'Flujo continuo';
        const fileBaseName =
          scope === 'single-step'
            ? `${safeBase}_paso_${String(selectedStep).padStart(2, '0')}`
            : scope === 'full-sequence'
            ? `${safeBase}_secuencia_completa`
            : `${safeBase}_flujo_continuo`;

        setStatusLabel(`Grabando ${title}...`);
        const clip = await recordPathwayClip(project, {
          ...commonOpts,
          mode,
          step: selectedStep,
          maxStep,
          title,
          fileBaseName,
          signal: controller.signal,
          onProgress: (pct) => setProgressPct(pct),
        });
        setClips([clip]);
        setPreviewClipId(clip.id);
        setIsRecording(false);
        abortRef.current = null;

        if (autoBuildPptx) {
          await packageClipsToPptx([clip]);
        } else {
          setStatusLabel('¡Clip grabado correctamente!');
        }
        return;
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo completar la grabación.'
      );
    } finally {
      setIsRecording(false);
      abortRef.current = null;
    }
  };

  const handleInstantImagePptx = async () => {
    setErrorMsg(null);
    setIsPackagingPptx(true);
    try {
      if (scope === 'all-slides' && slides && slides.length > 0) {
        setStatusLabel(`Creando .pptx rápido de ${slides.length} slides HD...`);
        const built = await buildInstantMultiSlidePptx(slides, {
          theme,
          includeHeader: includeSlideHeader,
          globalSpeed,
        });
        triggerBlobDownload(built.blob, built.fileName);
        setStatusLabel(`¡Descargado ${built.fileName} (${slides.length} slides)!`);
      } else {
        setStatusLabel(`Creando .pptx rápido de ${maxStep} diapositivas HD...`);
        const built = await buildInstantStepImagePptx(project, maxStep, {
          theme,
          futureVisibility,
          includeHeader: includeSlideHeader,
          globalSpeed,
        });
        triggerBlobDownload(built.blob, built.fileName);
        setStatusLabel(`¡Descargado ${built.fileName} (${maxStep} diapositivas)!`);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el PowerPoint.'
      );
    } finally {
      setIsPackagingPptx(false);
    }
  };

  const handleCancelRecording = () => {
    abortRef.current?.abort();
  };

  const downloadClip = (clip: RecordedClip) => {
    const a = document.createElement('a');
    a.href = clip.url;
    a.download = clip.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const downloadAllClips = () => {
    clips.forEach((clip, idx) => {
      window.setTimeout(() => downloadClip(clip), idx * 240);
    });
  };

  const activePreviewClip = clips.find((c) => c.id === previewClipId) || clips[0];
  const busy = isRecording || isPackagingPptx;

  const totalEstSec =
    scope === 'all-slides' && slides
      ? (slides.length * durationPerStepSec).toFixed(0)
      : scope === 'all-steps' || scope === 'full-sequence'
      ? (maxStep * durationPerStepSec).toFixed(0)
      : durationPerStepSec.toFixed(1);

  return (
    <div className="modal-backdrop" onClick={busy ? undefined : onClose}>
      <div
        className="modal-card video-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Presentation size={18} className="accent-icon" />
            <div>
              <h3>Exportar para PowerPoint (1 Diapositiva por Paso)</h3>
              <p className="modal-subtitle">
                Formato de video: <b>{codec.label}</b> · Generación automática de <code>.pptx</code> opcional
              </p>
            </div>
          </div>
          <button
            className="icon-btn"
            onClick={isRecording ? handleCancelRecording : onClose}
            disabled={isPackagingPptx}
            title="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Configuration Controls */}
        <div className="video-config-grid">
          <div className="field-group">
            <label>Modo de grabación</label>
            <select
              disabled={busy}
              value={scope}
              onChange={(e) => setScope(e.target.value as ExportScope)}
            >
              {hasMultiSlides && slides && (
                <option value="all-slides">
                  Todas tus Slides ({slides.length} diapositivas con Zoom/Énfasis)
                </option>
              )}
              <option value="all-steps">
                1 diapositiva/clip por cada paso (Pasos 1..{maxStep}) — Recomendado
              </option>
              <option value="single-step">Solo un paso específico</option>
              <option value="full-sequence">
                Un solo video con secuencia 1 → {maxStep}
              </option>
              <option value="continuous">Un solo video en flujo continuo</option>
            </select>
          </div>

          {scope === 'single-step' && (
            <div className="field-group">
              <label>Paso a grabar</label>
              <select
                disabled={busy}
                value={selectedStep}
                onChange={(e) => setSelectedStep(Number(e.target.value))}
              >
                {Array.from({ length: maxStep }).map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    Paso {i + 1} de {maxStep}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field-group">
            <label>Pasos futuros en cada diapositiva</label>
            <div className="segmented-control">
              <button
                disabled={busy}
                className={futureVisibility === 'dimmed' ? 'active' : ''}
                onClick={() => setFutureVisibility('dimmed')}
              >
                Atenuados (20%)
              </button>
              <button
                disabled={busy}
                className={futureVisibility === 'hidden' ? 'active' : ''}
                onClick={() => setFutureVisibility('hidden')}
              >
                Ocultos (revelar)
              </button>
            </div>
          </div>

          <div className="field-group">
            <label>Duración por paso ({durationPerStepSec.toFixed(1)}s)</label>
            <input
              type="range"
              disabled={busy}
              min={2}
              max={6}
              step={0.2}
              value={durationPerStepSec}
              onChange={(e) => setDurationPerStepSec(Number(e.target.value))}
            />
          </div>

          <div className="field-group">
            <label>Fondo y Resolución</label>
            <div className="inline-dual-controls">
              <div className="segmented-control">
                <button
                  disabled={busy}
                  className={theme === 'light' ? 'active' : ''}
                  onClick={() => setTheme('light')}
                >
                  Blanco
                </button>
                <button
                  disabled={busy}
                  className={theme === 'dark' ? 'active' : ''}
                  onClick={() => setTheme('dark')}
                >
                  Oscuro
                </button>
              </div>
              <div className="segmented-control">
                <button
                  disabled={busy}
                  className={resolution === 'hd' ? 'active' : ''}
                  onClick={() => setResolution('hd')}
                >
                  720p
                </button>
                <button
                  disabled={busy}
                  className={resolution === 'fhd' ? 'active' : ''}
                  onClick={() => setResolution('fhd')}
                >
                  1080p
                </button>
              </div>
            </div>
          </div>

          {/* Optional Auto-PPTX Controls */}
          <div className="pptx-option-banner">
            <label className="checkbox-row pptx-main-check">
              <input
                type="checkbox"
                disabled={busy}
                checked={autoBuildPptx}
                onChange={(e) => setAutoBuildPptx(e.target.checked)}
              />
              <span>
                <b>Automatizar en un archivo <code>.pptx</code></b> (1 diapositiva por paso, con reproducción automática en bucle al pasar con el presentador)
              </span>
            </label>

            {autoBuildPptx && (
              <label className="checkbox-row pptx-sub-check">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={includeSlideHeader}
                  onChange={(e) => setIncludeSlideHeader(e.target.checked)}
                />
                <span>Incluir encabezado académico con título y número de paso en cada diapositiva</span>
              </label>
            )}
          </div>
        </div>

        {/* Recording / Packaging Progress */}
        {busy && (
          <div className="record-progress-box">
            <div className="record-progress-head">
              <span className="record-status-text">
                <Loader2 size={14} className="spin-icon" />
                {statusLabel}
              </span>
              {isRecording && (
                <span className="mono-badge">{Math.round(progressPct)}%</span>
              )}
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${isPackagingPptx ? 100 : Math.min(100, progressPct)}%`,
                }}
              />
            </div>
          </div>
        )}

        {!busy && generatedPptx && (
          <div className="pptx-ready-banner">
            <div className="pptx-ready-info">
              <CheckCircle2 size={16} className="green-icon" />
              <div>
                <strong>{generatedPptx.fileName}</strong>
                <span>
                  {clips.length} diapositivas listas · {generatedPptx.sizeMb} MB · Auto-reproducción configurada
                </span>
              </div>
            </div>
            <button
              className="btn-primary"
              onClick={() =>
                triggerBlobDownload(generatedPptx.blob, generatedPptx.fileName)
              }
            >
              <Download size={14} />
              Descargar .pptx
            </button>
          </div>
        )}

        {errorMsg && <div className="video-error-box">{errorMsg}</div>}

        {/* Generated Clips List + Live Video Preview */}
        {clips.length > 0 && (
          <div className="video-results-grid">
            <div className="clips-list-col">
              <div className="clips-list-header">
                <span>
                  <CheckCircle2 size={14} className="green-icon" /> {clips.length}{' '}
                  {clips.length === 1 ? 'clip listo' : 'clips listos'}
                </span>
                {clips.length > 1 && (
                  <button
                    className="link-mini-btn"
                    onClick={downloadAllClips}
                  >
                    Clips sueltos
                  </button>
                )}
              </div>
              <div className="clips-scroll">
                {clips.map((clip) => (
                  <div
                    key={clip.id}
                    className={`clip-row ${
                      activePreviewClip?.id === clip.id ? 'active' : ''
                    }`}
                  >
                    <button
                      className="clip-select-btn"
                      onClick={() => setPreviewClipId(clip.id)}
                    >
                      <Play size={12} />
                      <div className="clip-meta">
                        <strong>{clip.title}</strong>
                        <span>
                          {clip.fileName} · {clip.sizeKb} KB
                        </span>
                      </div>
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => downloadClip(clip)}
                      title={`Descargar ${clip.fileName}`}
                    >
                      <Download size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="clip-preview-col">
              {activePreviewClip && (
                <>
                  <video
                    key={activePreviewClip.url}
                    src={activePreviewClip.url}
                    controls
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="clip-video-player"
                  />
                  <div className="clip-preview-caption">
                    <span>{activePreviewClip.title}</span>
                    <button
                      className="btn-secondary mini-dl-btn"
                      onClick={() => downloadClip(activePreviewClip)}
                    >
                      <Download size={13} />
                      Descargar .{codec.extension}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <div className="modal-actions modal-actions-split">
          <button
            className="btn-secondary"
            disabled={busy}
            onClick={handleInstantImagePptx}
            title="Genera al instante un .pptx con 1 imagen HD por paso (sin videos)"
          >
            <Sparkles size={14} />
            .pptx rápido (solo imágenes HD)
          </button>

          <div className="modal-actions-right">
            {isRecording ? (
              <button className="btn-danger" onClick={handleCancelRecording}>
                <Square size={14} />
                Cancelar grabación
              </button>
            ) : (
              <>
                <button className="btn-secondary" disabled={busy} onClick={onClose}>
                  Cerrar
                </button>
                {clips.length > 0 && !generatedPptx && (
                  <button
                    className="btn-secondary"
                    disabled={busy}
                    onClick={() => packageClipsToPptx(clips)}
                  >
                    <FileSpreadsheet size={14} />
                    Empaquetar en .pptx
                  </button>
                )}
                <button
                  className="btn-primary"
                  disabled={busy}
                  onClick={handleStartRecording}
                >
                  <Film size={15} />
                  {clips.length > 0
                    ? 'Volver a grabar'
                    : autoBuildPptx
                    ? `Grabar y crear .pptx (~${totalEstSec}s)`
                    : `Grabar ${
                        scope === 'all-steps'
                          ? `${maxStep} clips (~${totalEstSec}s)`
                          : `video (~${totalEstSec}s)`
                      }`}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
