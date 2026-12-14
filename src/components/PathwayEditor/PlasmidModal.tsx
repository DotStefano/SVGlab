import React, { useMemo, useState } from 'react';
import { Check, Dna, Plus, Trash2, X } from 'lucide-react';
import {
  GeneticFeature,
  GeneticFeatureKind,
  GeneticMapModel,
  getDemoGeneticMap,
  renderGeneticMapToSvg,
} from '../../utils/plasmidRenderer';
import { sanitizeSvgMarkup } from '../../utils/sanitizeSvg';

interface PlasmidModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertGeneticSvg: (svgCode: string, name: string, preferredMaxSize?: number) => void;
}

const FEATURE_KIND_COLORS: Record<GeneticFeatureKind, string> = {
  gene: '#6366f1',
  promoter: '#2563eb',
  ori: '#f59e0b',
  resistance: '#16a34a',
  terminator: '#991b1b',
  site: '#dc2626',
};

export const PlasmidModal: React.FC<PlasmidModalProps> = ({
  isOpen,
  onClose,
  onInsertGeneticSvg,
}) => {
  const [model, setModel] = useState<GeneticMapModel>(() => getDemoGeneticMap('puc19'));

  const svgMarkup = useMemo(() => renderGeneticMapToSvg(model), [model]);

  if (!isOpen) return null;

  const updateFeature = (id: string, patch: Partial<GeneticFeature>) => {
    setModel((prev) => ({
      ...prev,
      features: prev.features.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  };

  const addFeature = () => {
    const start = Math.round(model.totalBp * 0.1);
    const end = Math.round(model.totalBp * 0.25);
    const feat: GeneticFeature = {
      id: `gf-${Date.now()}`,
      name: 'Nuevo Gen',
      kind: 'gene',
      start,
      end,
      strand: 1,
      color: '#0e7490',
    };
    setModel((prev) => ({ ...prev, features: [...prev.features, feat] }));
  };

  const removeFeature = (id: string) => {
    setModel((prev) => ({
      ...prev,
      features: prev.features.filter((f) => f.id !== id),
    }));
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card spectrum-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Dna size={18} className="accent-icon" />
            <div>
              <h3>Mapa Genético · Plásmido Circular / Operón Lineal</h3>
              <p className="modal-subtitle">
                Diseña mapas de plásmidos, casetes CRISPR u operones en SVG vectorial editable
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="pdb-source-bar">
          <div className="segmented-control mini-toggle-seg">
            <button
              type="button"
              className={model.topology === 'circular' ? 'active' : ''}
              onClick={() => setModel((p) => ({ ...p, topology: 'circular' }))}
            >
              Plásmido Circular
            </button>
            <button
              type="button"
              className={model.topology === 'linear' ? 'active' : ''}
              onClick={() => setModel((p) => ({ ...p, topology: 'linear' }))}
            >
              Operón / Gen Lineal
            </button>
          </div>

          <div className="pdb-demos">
            <span className="small-muted">Plantillas:</span>
            <button
              className="link-mini-btn"
              onClick={() => setModel(getDemoGeneticMap('puc19'))}
            >
              pUC19
            </button>
            <button
              className="link-mini-btn"
              onClick={() => setModel(getDemoGeneticMap('crispr'))}
            >
              CRISPR-Cas9
            </button>
            <button
              className="link-mini-btn"
              onClick={() => setModel(getDemoGeneticMap('lac-operon'))}
            >
              Operón lac
            </button>
          </div>
        </div>

        <div className="spectrum-body-grid">
          <div className="spectrum-preview-col">
            <div
              className="spectrum-svg-stage"
              dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(svgMarkup) }}
            />
          </div>

          <div className="spectrum-controls-col">
            <div className="field-row-2">
              <div className="field-group">
                <label>Nombre del mapa</label>
                <input
                  type="text"
                  value={model.title}
                  onChange={(e) => setModel((p) => ({ ...p, title: e.target.value }))}
                />
              </div>
              <div className="field-group">
                <label>Longitud total (pb)</label>
                <input
                  type="number"
                  min={200}
                  max={500000}
                  step={100}
                  value={model.totalBp}
                  onChange={(e) =>
                    setModel((p) => ({
                      ...p,
                      totalBp: Math.max(200, Number(e.target.value) || 2686),
                    }))
                  }
                />
              </div>
            </div>

            <div className="format-section-head">
              <span className="format-section-title">
                Elementos ({model.features.length})
              </span>
              <button
                type="button"
                className="chip-btn primary-chip gallery-mini-chip"
                onClick={addFeature}
              >
                <Plus size={12} />
                <span>Añadir elemento</span>
              </button>
            </div>

            <div className="plasmid-features-list">
              {model.features.map((f) => (
                <div key={f.id} className="plasmid-feature-row">
                  <input
                    type="color"
                    className="color-input-mini"
                    value={f.color}
                    onChange={(e) => updateFeature(f.id, { color: e.target.value })}
                  />
                  <input
                    type="text"
                    className="pf-name-input"
                    value={f.name}
                    onChange={(e) => updateFeature(f.id, { name: e.target.value })}
                  />
                  <select
                    className="pf-kind-select"
                    value={f.kind}
                    onChange={(e) => {
                      const nextKind = e.target.value as GeneticFeatureKind;
                      updateFeature(f.id, {
                        kind: nextKind,
                        color: FEATURE_KIND_COLORS[nextKind],
                      });
                    }}
                  >
                    <option value="gene">Gen</option>
                    <option value="promoter">Promotor</option>
                    <option value="ori">Ori</option>
                    <option value="resistance">Resistencia</option>
                    <option value="terminator">Terminador</option>
                    <option value="site">Sitio</option>
                  </select>
                  <input
                    type="number"
                    className="pf-bp-input"
                    title="Inicio (pb)"
                    value={f.start}
                    onChange={(e) =>
                      updateFeature(f.id, { start: Math.max(0, Number(e.target.value) || 0) })
                    }
                  />
                  <input
                    type="number"
                    className="pf-bp-input"
                    title="Fin (pb)"
                    value={f.end}
                    onChange={(e) =>
                      updateFeature(f.id, { end: Math.max(10, Number(e.target.value) || 100) })
                    }
                  />
                  <button
                    type="button"
                    className="mini-action-btn pf-strand-btn"
                    onClick={() =>
                      updateFeature(f.id, { strand: f.strand === 1 ? -1 : 1 })
                    }
                    title="Cambiar hebra (+ / -)"
                  >
                    {f.strand === 1 ? '→' : '←'}
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger mini-icon"
                    onClick={() => removeFeature(f.id)}
                    title="Eliminar"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              onInsertGeneticSvg(
                svgMarkup,
                model.title || 'Mapa Genético',
                model.topology === 'circular' ? 420 : 580
              );
              onClose();
            }}
          >
            <Check size={14} />
            <span>Insertar en el lienzo (SVG editable)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
