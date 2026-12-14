import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { PathwayProject, PlaybackMode } from '../../types/pathway';
import { PathwayCanvas } from './PathwayCanvas';

interface PresentationOverlayProps {
  slides: PathwayProject[];
  initialSlideIndex: number;
  initialMode: PlaybackMode;
  canvasTheme: 'light' | 'dark';
  globalSpeed: number;
  svgPathLengths: Record<string, Record<string, number>>;
  onMeasuredSvgLengths: (layerId: string, lengths: Record<string, number>) => void;
  onClose: () => void;
}

export const PresentationOverlay: React.FC<PresentationOverlayProps> = ({
  slides,
  initialSlideIndex,
  initialMode,
  canvasTheme,
  globalSpeed,
  svgPathLengths,
  onMeasuredSvgLengths,
  onClose,
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const laserDotRef = useRef<HTMLDivElement | null>(null);
  const enteredFsRef = useRef(false);

  const [slideIdx, setSlideIdx] = useState(
    Math.max(0, Math.min(slides.length - 1, initialSlideIndex))
  );
  const [stepMode, setStepMode] = useState<boolean>(initialMode === 'steps');
  const [hideFutureSteps, setHideFutureSteps] = useState<boolean>(true);
  const [currentStep, setCurrentStep] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [laserEnabled, setLaserEnabled] = useState(false);

  const project = slides[slideIdx] || slides[0];

  const maxStep = useMemo(() => {
    return Math.max(
      1,
      ...project.nodes.map((n) => n.step || 1),
      ...project.edges.map((e) => e.step || 1)
    );
  }, [project.nodes, project.edges]);

  const goNext = useCallback(() => {
    if (stepMode && maxStep > 1 && currentStep < maxStep) {
      setCurrentStep((s) => s + 1);
    } else if (slideIdx < slides.length - 1) {
      setSlideIdx((i) => i + 1);
      setCurrentStep(1);
    } else if (stepMode && maxStep > 1) {
      setCurrentStep(1);
    }
  }, [stepMode, maxStep, currentStep, slideIdx, slides.length]);

  const goPrev = useCallback(() => {
    if (stepMode && maxStep > 1 && currentStep > 1) {
      setCurrentStep((s) => s - 1);
    } else if (slideIdx > 0) {
      const prevProj = slides[slideIdx - 1];
      const prevMax = Math.max(
        1,
        ...prevProj.nodes.map((n) => n.step || 1),
        ...prevProj.edges.map((e) => e.step || 1)
      );
      setSlideIdx((i) => i - 1);
      setCurrentStep(stepMode ? prevMax : 1);
    }
  }, [stepMode, maxStep, currentStep, slideIdx, slides]);

  const handleClose = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    onClose();
  }, [onClose]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      const target = overlayRef.current || document.documentElement;
      target.requestFullscreen?.().catch(() => {});
    }
  }, []);

  // Enter fullscreen cleanly on mount and listen for Esc / fullscreen exit
  useEffect(() => {
    const target = overlayRef.current || document.documentElement;
    if (target.requestFullscreen && !document.fullscreenElement) {
      target
        .requestFullscreen()
        .then(() => {
          enteredFsRef.current = true;
          setIsFullscreen(true);
        })
        .catch(() => {
          // Browser blocked automatic fullscreen — presentation still works cleanly windowed!
        });
    }

    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) {
        enteredFsRef.current = true;
      } else if (enteredFsRef.current) {
        // User pressed Esc to exit fullscreen -> exit presentation seamlessly on first Esc!
        enteredFsRef.current = false;
        onClose();
      }
    };

    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (
        e.key === 'ArrowRight' ||
        e.key === 'PageDown' ||
        e.key === ' ' ||
        e.key === 'Enter'
      ) {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'Backspace') {
        e.preventDefault();
        goPrev();
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setLaserEnabled((v) => !v);
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsPlaying((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [goNext, goPrev, handleClose, toggleFullscreen]);

  const progressPct = useMemo(() => {
    const totalUnits = Math.max(1, slides.length * (stepMode ? maxStep : 1));
    const currentUnit = slideIdx * (stepMode ? maxStep : 1) + (stepMode ? currentStep : 1);
    return Math.min(100, Math.max(4, (currentUnit / totalUnits) * 100));
  }, [slides.length, slideIdx, stepMode, maxStep, currentStep]);

  return (
    <div
      ref={overlayRef}
      className={`presentation-overlay pres-cinema ${
        laserEnabled ? 'pres-laser-cursor' : ''
      }`}
      onMouseMove={(e) => {
        if (laserEnabled && laserDotRef.current) {
          laserDotRef.current.style.opacity = '1';
          laserDotRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
        }
      }}
      onMouseLeave={() => {
        if (laserDotRef.current) {
          laserDotRef.current.style.opacity = '0';
        }
      }}
    >
      <div
        className="presentation-stage-wrap"
        onClick={() => goNext()}
        onContextMenu={(e) => {
          e.preventDefault();
          goPrev();
        }}
        title="Clic izquierdo: avanzar · Clic derecho: retroceder"
      >
        <PathwayCanvas
          project={project}
          activeTool="select"
          selection={null}
          selectedNodeIds={[]}
          onSelect={() => {}}
          onToggleSelectNodeId={() => {}}
          onClearFocusRegion={() => {}}
          onChangeProject={() => {}}
          onResetToolToSelect={() => {}}
          onDropSvgFile={() => {}}
          svgPathLengths={svgPathLengths}
          onMeasuredSvgLengths={onMeasuredSvgLengths}
          isPlaying={isPlaying}
          playbackMode={stepMode ? 'steps' : 'continuous'}
          currentStep={currentStep}
          globalSpeed={globalSpeed}
          canvasTheme={canvasTheme}
          showGrid={false}
          showRulers={false}
          showGuides={false}
          snapToGrid={false}
          presentationMode
          futureStepOpacity={hideFutureSteps ? 0 : 0.18}
        />
      </div>

      {/* Zero-rerender GPU Laser Pointer */}
      {laserEnabled && (
        <div
          ref={laserDotRef}
          className="presentation-laser-dot"
          style={{ left: 0, top: 0, opacity: 0 }}
        />
      )}

      {/* Slim Presentation Progress Bar */}
      <div className="presentation-progress-track">
        <div
          className="presentation-progress-fill"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Floating Presenter Controls HUD */}
      <div
        className="presentation-hud"
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.stopPropagation()}
      >
        <span className="pres-title">
          {project.name} · Slide {slideIdx + 1}/{slides.length}
          {stepMode && maxStep > 1 ? ` · Paso ${currentStep}/${maxStep}` : ''}
        </span>

        <div className="pres-hud-sep" />

        <button className="pres-btn" onClick={goPrev} title="Anterior (← / RePág / Clic der.)">
          <ChevronLeft size={15} />
        </button>
        <button
          className="pres-btn"
          onClick={() => setIsPlaying((p) => !p)}
          title="Pausar / Reanudar animación (P)"
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <button className="pres-btn" onClick={goNext} title="Siguiente (→ / Espacio / Clic)">
          <ChevronRight size={15} />
        </button>

        <div className="pres-hud-sep" />

        <button
          className={`pres-btn text-btn ${stepMode ? 'active' : ''}`}
          onClick={() => {
            setStepMode((v) => !v);
            setCurrentStep(1);
          }}
          title="Alternar entre modo Paso a paso y Flujo continuo"
        >
          {stepMode ? 'Paso a paso' : 'Continuo'}
        </button>

        {stepMode && maxStep > 1 && (
          <button
            className={`pres-btn text-btn ${hideFutureSteps ? 'active' : ''}`}
            onClick={() => setHideFutureSteps((v) => !v)}
            title="Ocultar o atenuar pasos futuros antes de hacer clic"
          >
            {hideFutureSteps ? <EyeOff size={13} /> : <Eye size={13} />}
            <span>{hideFutureSteps ? 'Ocultos' : 'Atenuados'}</span>
          </button>
        )}

        <button
          className={`pres-btn ${laserEnabled ? 'active-laser' : ''}`}
          onClick={() => setLaserEnabled((v) => !v)}
          title="Puntero láser (L)"
        >
          <Crosshair size={14} />
        </button>

        <button
          className="pres-btn"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Salir de pantalla completa (F)' : 'Pantalla completa (F)'}
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>

        <button className="pres-btn exit-btn" onClick={handleClose} title="Salir (Esc)">
          <X size={15} />
          <span>Salir</span>
        </button>
      </div>
    </div>
  );
};
