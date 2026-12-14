import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Gauge,
  Layers,
  Pause,
  Play,
  Waves,
} from 'lucide-react';
import { PlaybackMode } from '../../types/pathway';

interface TimelineBarProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  playbackMode: PlaybackMode;
  onChangePlaybackMode: (mode: PlaybackMode) => void;
  currentStep: number;
  maxStep: number;
  onChangeStep: (step: number) => void;
  autoAdvanceSteps: boolean;
  onToggleAutoAdvance: () => void;
  globalSpeed: number;
  onChangeSpeed: (speed: number) => void;
  onOpenExport: () => void;
  onOpenVideoExport: () => void;
}

export const TimelineBar: React.FC<TimelineBarProps> = ({
  isPlaying,
  onTogglePlay,
  playbackMode,
  onChangePlaybackMode,
  currentStep,
  maxStep,
  onChangeStep,
  autoAdvanceSteps,
  onToggleAutoAdvance,
  globalSpeed,
  onChangeSpeed,
  onOpenExport,
  onOpenVideoExport,
}) => {
  return (
    <footer className="timeline-bar">
      <div className="timeline-left">
        <button
          className={`play-btn ${isPlaying ? 'playing' : ''}`}
          onClick={onTogglePlay}
          title={isPlaying ? 'Pausar animación (Espacio)' : 'Reproducir animación (Espacio)'}
        >
          {isPlaying ? <Pause size={15} /> : <Play size={15} />}
          <span>{isPlaying ? 'Pausar' : 'Reproducir'}</span>
        </button>

        <div className="segmented-control compact">
          <button
            className={playbackMode === 'continuous' ? 'active' : ''}
            onClick={() => onChangePlaybackMode('continuous')}
          >
            <Waves size={13} />
            <span>Flujo continuo</span>
          </button>
          <button
            className={playbackMode === 'steps' ? 'active' : ''}
            onClick={() => onChangePlaybackMode('steps')}
          >
            <Layers size={13} />
            <span>Paso a paso</span>
          </button>
        </div>
      </div>

      <div className="timeline-center">
        {playbackMode === 'steps' ? (
          <div className="steps-scrubber">
            <button
              className="icon-btn"
              onClick={() => onChangeStep(currentStep <= 1 ? maxStep : currentStep - 1)}
              title="Paso anterior (← / RePág)"
            >
              <ChevronLeft size={15} />
            </button>
            <div className="step-pills">
              {Array.from({ length: maxStep }).map((_, i) => {
                const s = i + 1;
                const isActive = s === currentStep;
                const isDone = s < currentStep;
                return (
                  <button
                    key={s}
                    className={`step-pill ${isActive ? 'active' : isDone ? 'done' : ''}`}
                    onClick={() => onChangeStep(s)}
                    title={`Activar paso ${s}`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
            <button
              className="icon-btn"
              onClick={() => onChangeStep(currentStep >= maxStep ? 1 : currentStep + 1)}
              title="Paso siguiente (→ / AvPág)"
            >
              <ChevronRight size={15} />
            </button>
            <span className="step-label">
              Paso {currentStep}/{maxStep}
            </span>
            <button
              className={`chip-btn step-auto-btn ${autoAdvanceSteps ? 'active' : ''}`}
              onClick={onToggleAutoAdvance}
              title="Alternar entre avanzar manualmente (clic / teclas →) o automáticamente"
            >
              {autoAdvanceSteps ? 'Auto' : 'Al clic (→)'}
            </button>
          </div>
        ) : (
          <div className="speed-control">
            <Gauge size={14} className="muted-icon" />
            <span>Velocidad global</span>
            <input
              type="range"
              min={0.25}
              max={2.5}
              step={0.05}
              value={globalSpeed}
              onChange={(e) => onChangeSpeed(Number(e.target.value))}
            />
            <span className="mono-badge">{globalSpeed.toFixed(2)}×</span>
          </div>
        )}
      </div>

      <div className="timeline-right">
        <button
          className="btn-secondary compact-cta"
          onClick={onOpenVideoExport}
          title="Grabar clips de video por paso listos para PowerPoint"
        >
          <Film size={14} />
          <span>Video PowerPoint</span>
        </button>
        <button className="btn-primary compact-cta" onClick={onOpenExport}>
          <Download size={14} />
          <span>Exportar SVG</span>
        </button>
      </div>
    </footer>
  );
};
