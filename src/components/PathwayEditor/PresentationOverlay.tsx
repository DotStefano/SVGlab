import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Moon,
  Pause,
  Play,
  Sun,
  X,
} from 'lucide-react';
import { PathwayProject } from '../../types/pathway';
import { PathwayCanvas } from './PathwayCanvas';

interface PresentationOverlayProps {
  slides: PathwayProject[];
  initialSlideIndex: number;
  globalSpeed: number;
  svgPathLengths: Record<string, Record<string, number>>;
  onMeasuredSvgLengths: (layerId: string, lengths: Record<string, number>) => void;
  onClose: () => void;
}

export const PresentationOverlay: React.FC<PresentationOverlayProps> = ({
  slides,
  initialSlideIndex,
  globalSpeed,
  svgPathLengths,
  onMeasuredSvgLengths,
  onClose,
}) => {
  const [slideIdx, setSlideIdx] = useState(initialSlideIndex);
  const [stepMode, setStepMode] = useState(true);
  const [currentStep, setCurrentStep] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);
  const [darkBackdrop, setDarkBackdrop] = useState(true);
  const [laserEnabled, setLaserEnabled] = useState(false);
  const [laserPos, setLaserPos] = useState<{ x: number; y: number } | null>(null);

  const project = slides[slideIdx] || slides[0];

  const maxStep = useMemo(() => {
    return Math.max(
      1,
      ...project.nodes.map((n) => n.step || 1),
      ...project.edges.map((e) => e.step || 1)
    );
  }, [project.nodes, project.edges]);

  const goNext = () => {
    if (stepMode && currentStep < maxStep) {
      setCurrentStep((s) => s + 1);
    } else if (slideIdx < slides.length - 1) {
      setSlideIdx((i) => i + 1);
      setCurrentStep(1);
    } else if (stepMode) {
      setCurrentStep(1);
    }
  };

  const goPrev = () => {
    if (stepMode && currentStep > 1) {
      setCurrentStep((s) => s - 1);
    } else if (slideIdx > 0) {
      const prevProj = slides[slideIdx - 1];
      const prevMax = Math.max(
        1,
        ...prevProj.nodes.map((n) => n.step || 1),
        ...prevProj.edges.map((e) => e.step || 1)
      );
      setSlideIdx((i) => i - 1);
      setCurrentStep(prevMax);
    }
  };

  useEffect(() => {
    // Request native browser fullscreen when entering presentation mode
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goPrev();
      } else if (e.key.toLowerCase() === 'l') {
        setLaserEnabled((v) => !v);
      } else if (e.key.toLowerCase() === 'p') {
        setIsPlaying((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div
      className={`presentation-overlay ${darkBackdrop ? 'pres-dark' : 'pres-light'} ${
        laserEnabled ? 'pres-laser-cursor' : ''
      }`}
      onMouseMove={(e) => {
        if (laserEnabled) {
          setLaserPos({ x: e.clientX, y: e.clientY });
        }
      }}
      onMouseLeave={() => setLaserPos(null)}
    >
      <div className="presentation-stage-wrap">
        <PathwayCanvas
          project={project}
          activeTool="pan"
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
          canvasTheme={darkBackdrop ? 'dark' : 'light'}
          showGrid={false}
          showRulers={false}
          showGuides={false}
          snapToGrid={false}
        />
      </div>

      {/* Laser pointer dot */}
      {laserEnabled && laserPos && (
        <div
          className="presentation-laser-dot"
          style={{ left: laserPos.x, top: laserPos.y }}
        />
      )}

      {/* Floating Presenter Controls HUD */}
      <div className="presentation-hud">
        <span className="pres-title">
          {project.name} · Slide {slideIdx + 1}/{slides.length}
          {stepMode && maxStep > 1 ? ` · Paso ${currentStep}/${maxStep}` : ''}
        </span>

        <div className="pres-hud-sep" />

        <button className="pres-btn" onClick={goPrev} title="Anterior (← / RePág)">
          <ChevronLeft size={15} />
        </button>
        <button
          className="pres-btn"
          onClick={() => setIsPlaying((p) => !p)}
          title="Pausar / Reanudar animación (P)"
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <button className="pres-btn" onClick={goNext} title="Siguiente (→ / Espacio / AvPág)">
          <ChevronRight size={15} />
        </button>

        <div className="pres-hud-sep" />

        <button
          className={`pres-btn text-btn ${stepMode ? 'active' : ''}`}
          onClick={() => setStepMode((v) => !v)}
          title="Alternar entre modo Paso a paso y Flujo continuo"
        >
          {stepMode ? 'Paso a paso' : 'Continuo'}
        </button>

        <button
          className={`pres-btn ${laserEnabled ? 'active-laser' : ''}`}
          onClick={() => setLaserEnabled((v) => !v)}
          title="Puntero láser (L)"
        >
          <Crosshair size={14} />
        </button>

        <button
          className="pres-btn"
          onClick={() => setDarkBackdrop((d) => !d)}
          title="Cambiar fondo oscuro / claro"
        >
          {darkBackdrop ? <Sun size={14} /> : <Moon size={14} />}
        </button>

        <button className="pres-btn exit-btn" onClick={onClose} title="Salir (Esc)">
          <X size={15} />
          <span>Salir</span>
        </button>
      </div>
    </div>
  );
};
