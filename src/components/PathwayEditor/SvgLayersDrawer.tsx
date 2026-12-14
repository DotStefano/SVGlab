import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  FileCode2,
  Layers,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ImportedSvgLayer } from '../../types/pathway';
import { SelectionTarget } from './PathwayCanvas';

interface SvgLayersDrawerProps {
  layers: ImportedSvgLayer[];
  selection: SelectionTarget;
  onSelect: (sel: SelectionTarget) => void;
  onDeleteLayer: (layerId: string) => void;
  onUploadSvgClick: () => void;
  onPasteSvgClick: () => void;
  onClose: () => void;
}

export const SvgLayersDrawer: React.FC<SvgLayersDrawerProps> = ({
  layers,
  selection,
  onSelect,
  onDeleteLayer,
  onUploadSvgClick,
  onPasteSvgClick,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const q = query.trim().toLowerCase();

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalAnimated = useMemo(() => {
    return layers.reduce(
      (sum, l) =>
        sum +
        Object.values(l.configs).filter((c) => c && c.effect !== 'none').length,
      0
    );
  }, [layers]);

  return (
    <aside className="layers-panel">
      <div className="inspector-header">
        <div className="inspector-title">
          <Layers size={15} className="accent-icon" />
          <span>Capas SVG ({layers.length})</span>
        </div>
        <button className="icon-btn" onClick={onClose} title="Ocultar panel de capas">
          <X size={14} />
        </button>
      </div>

      <div className="drawer-import-actions">
        <button className="chip-btn primary-chip full-btn" onClick={onUploadSvgClick}>
          <Upload size={13} />
          <span>Subir .svg</span>
        </button>
        <button className="chip-btn full-btn" onClick={onPasteSvgClick}>
          <Code2 size={13} />
          <span>Pegar SVG</span>
        </button>
      </div>

      {layers.length > 0 && (
        <div className="layer-search-box">
          <Search size={13} />
          <input
            type="text"
            placeholder="Filtrar trazos o IDs..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      <div className="layers-list">
        {layers.length === 0 ? (
          <div className="empty-drawer-state">
            <FileCode2 size={24} className="muted-icon" />
            <p>
              Importa cualquier <b>.svg</b> (BioRender, Inkscape, Illustrator) o
              arrástralo al lienzo para animar sus trazos junto a tus rutas.
            </p>
          </div>
        ) : (
          layers.map((layer) => {
            const isLayerSel =
              selection?.type === 'svg-layer' && selection.layerId === layer.id;
            const isClosed = Boolean(collapsed[layer.id]);
            const visibleElements = q
              ? layer.elements.filter(
                  (el) =>
                    el.displayName.toLowerCase().includes(q) ||
                    el.tag.toLowerCase().includes(q)
                )
              : layer.elements;

            return (
              <div key={layer.id} className="svg-layer-group">
                <div className={`svg-layer-header ${isLayerSel ? 'selected' : ''}`}>
                  <button
                    className="collapse-btn"
                    onClick={() => toggleCollapse(layer.id)}
                  >
                    {isClosed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                  </button>
                  <button
                    className="svg-layer-title-btn"
                    onClick={() => onSelect({ type: 'svg-layer', layerId: layer.id })}
                    title="Seleccionar capa SVG completa"
                  >
                    <FileCode2 size={13} />
                    <span className="truncate">{layer.name}</span>
                  </button>
                  <button
                    className="icon-btn danger mini-icon"
                    onClick={() => onDeleteLayer(layer.id)}
                    title="Eliminar capa SVG"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>

                {!isClosed && (
                  <div className="svg-layer-children">
                    {visibleElements.map((el) => {
                      const cfg = layer.configs[el.uid];
                      const isAnim = Boolean(cfg && cfg.effect !== 'none');
                      const isSel =
                        selection?.type === 'svg-element' &&
                        selection.layerId === layer.id &&
                        selection.uid === el.uid;
                      return (
                        <button
                          key={el.uid}
                          className={`layer-row ${isSel ? 'selected' : ''}`}
                          style={{
                            paddingLeft: `${12 + Math.min(el.depth, 3) * 8}px`,
                          }}
                          onClick={() =>
                            onSelect({
                              type: 'svg-element',
                              layerId: layer.id,
                              uid: el.uid,
                            })
                          }
                        >
                          <span className="tag-badge mini">{el.tag}</span>
                          <span className="layer-name">{el.displayName}</span>
                          {isAnim && (
                            <span
                              className="anim-dot"
                              style={{ backgroundColor: cfg.color || '#1d4ed8' }}
                              title={`Animación: ${cfg.effect}`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {layers.length > 0 && (
        <div className="drawer-footer">
          <span>{totalAnimated} elementos SVG animados</span>
        </div>
      )}
    </aside>
  );
};
