import React from 'react';
import { Copy, Focus, Plus, Trash2 } from 'lucide-react';
import { PathwayProject } from '../../types/pathway';

interface SlideStripProps {
  slides: PathwayProject[];
  activeIndex: number;
  onSelectSlide: (idx: number) => void;
  onAddSlide: () => void;
  onDuplicateSlide: (idx: number) => void;
  onDeleteSlide: (idx: number) => void;
}

export const SlideStrip: React.FC<SlideStripProps> = ({
  slides,
  activeIndex,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
}) => {
  return (
    <div className="slide-strip">
      <span className="slide-strip-label">Slides ({slides.length}):</span>

      <div className="slide-tabs-scroll">
        {slides.map((sl, idx) => {
          const active = idx === activeIndex;
          return (
            <div
              key={`${sl.id}-${idx}`}
              className={`slide-tab ${active ? 'active' : ''}`}
            >
              <button
                className="slide-tab-btn"
                onClick={() => onSelectSlide(idx)}
                title={sl.name}
              >
                <span className="slide-num">{idx + 1}</span>
                <span className="slide-name">{sl.name}</span>
                {sl.focusRegion && (
                  <span className="slide-focus-badge" title="Slide con Zoom / Énfasis">
                    <Focus size={11} />
                  </span>
                )}
              </button>
              {active && (
                <div className="slide-tab-actions">
                  <button
                    className="slide-mini-btn"
                    onClick={() => onDuplicateSlide(idx)}
                    title="Duplicar slide (ideal para crear un paso con zoom/énfasis)"
                  >
                    <Copy size={11} />
                  </button>
                  {slides.length > 1 && (
                    <button
                      className="slide-mini-btn danger"
                      onClick={() => onDeleteSlide(idx)}
                      title="Eliminar slide"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        className="chip-btn slide-add-btn"
        onClick={onAddSlide}
        title="Añadir nueva diapositiva"
      >
        <Plus size={12} />
        <span>Nueva slide</span>
      </button>
    </div>
  );
};
