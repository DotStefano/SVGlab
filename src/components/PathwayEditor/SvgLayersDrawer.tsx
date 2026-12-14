import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Code2,
  Eye,
  EyeOff,
  FileCode2,
  GitBranch,
  Group,
  Layers,
  Lock,
  Search,
  Shapes,
  Square,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { PathwayProject } from '../../types/pathway';
import { SelectionTarget } from './PathwayCanvas';

interface SvgLayersDrawerProps {
  project: PathwayProject;
  selection: SelectionTarget;
  selectedNodeIds: string[];
  onSelect: (sel: SelectionTarget) => void;
  onDeleteLayer: (layerId: string) => void;
  onChangeProject: (
    updater: (prev: PathwayProject) => PathwayProject,
    recordHistory?: boolean
  ) => void;
  onUploadSvgClick: () => void;
  onPasteSvgClick: () => void;
  onClose: () => void;
}

type LayerFilter = 'all' | 'nodes' | 'svgs' | 'zones' | 'edges';

export const SvgLayersDrawer: React.FC<SvgLayersDrawerProps> = ({
  project,
  selection,
  selectedNodeIds,
  onSelect,
  onDeleteLayer,
  onChangeProject,
  onUploadSvgClick,
  onPasteSvgClick,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LayerFilter>('all');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const layers = project.svgLayers || [];
  const q = query.trim().toLowerCase();

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalCount =
    project.nodes.length +
    layers.length +
    project.compartments.length +
    project.edges.length;

  const totalAnimated = useMemo(() => {
    return layers.reduce(
      (sum, l) =>
        sum +
        Object.values(l.configs).filter((c) => c && c.effect !== 'none').length,
      0
    );
  }, [layers]);

  const moveNodeOrder = (nodeId: string, dir: 'up' | 'down') => {
    onChangeProject((prev) => {
      const idx = prev.nodes.findIndex((n) => n.id === nodeId);
      if (idx < 0) return prev;
      // Top of list = front (end of array)
      const swapIdx = dir === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= prev.nodes.length) return prev;
      const copy = [...prev.nodes];
      const [item] = copy.splice(idx, 1);
      copy.splice(swapIdx, 0, item);
      return { ...prev, nodes: copy };
    }, true);
  };

  const toggleNodeFlag = (nodeId: string, field: 'hidden' | 'locked') => {
    onChangeProject(
      (prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === nodeId ? { ...n, [field]: !n[field] } : n
        ),
      }),
      true
    );
  };

  const deleteNode = (nodeId: string) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== nodeId),
        edges: prev.edges.filter(
          (e) => e.sourceId !== nodeId && e.targetId !== nodeId
        ),
      }),
      true
    );
    if (selection?.type === 'node' && selection.id === nodeId) {
      onSelect(null);
    }
  };

  const toggleSvgFlag = (layerId: string, field: 'hidden' | 'locked') => {
    onChangeProject(
      (prev) => ({
        ...prev,
        svgLayers: (prev.svgLayers || []).map((l) =>
          l.id === layerId ? { ...l, [field]: !l[field] } : l
        ),
      }),
      true
    );
  };

  const toggleCompFlag = (compId: string, field: 'hidden' | 'locked') => {
    onChangeProject(
      (prev) => ({
        ...prev,
        compartments: prev.compartments.map((c) =>
          c.id === compId ? { ...c, [field]: !c[field] } : c
        ),
      }),
      true
    );
  };

  const deleteComp = (compId: string) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        compartments: prev.compartments.filter((c) => c.id !== compId),
      }),
      true
    );
    if (selection?.type === 'compartment' && selection.id === compId) {
      onSelect(null);
    }
  };

  const deleteEdge = (edgeId: string) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        edges: prev.edges.filter((e) => e.id !== edgeId),
      }),
      true
    );
    if (selection?.type === 'edge' && selection.id === edgeId) {
      onSelect(null);
    }
  };

  const nodeMap = useMemo(
    () => new Map(project.nodes.map((n) => [n.id, n])),
    [project.nodes]
  );

  // Show nodes top-to-bottom in visual Z-order (front-most first)
  const displayNodes = useMemo(() => {
    const rev = [...project.nodes].reverse();
    if (!q) return rev;
    return rev.filter(
      (n) =>
        (n.label || '').toLowerCase().includes(q) ||
        (n.shape || n.kind).toLowerCase().includes(q)
    );
  }, [project.nodes, q]);

  const displayComps = useMemo(() => {
    if (!q) return project.compartments;
    return project.compartments.filter((c) =>
      (c.label || '').toLowerCase().includes(q)
    );
  }, [project.compartments, q]);

  const displayEdges = useMemo(() => {
    if (!q) return project.edges;
    return project.edges.filter((ed) => {
      const s = nodeMap.get(ed.sourceId)?.label || '';
      const t = nodeMap.get(ed.targetId)?.label || '';
      return `${s} ${t} ${ed.label || ''}`.toLowerCase().includes(q);
    });
  }, [project.edges, nodeMap, q]);

  const showNodes = filter === 'all' || filter === 'nodes';
  const showSvgs = filter === 'all' || filter === 'svgs';
  const showZones = filter === 'all' || filter === 'zones';
  const showEdges = filter === 'all' || filter === 'edges';

  return (
    <aside className="layers-panel">
      <div className="inspector-header">
        <div className="inspector-title">
          <Layers size={15} className="accent-icon" />
          <span>Capas ({totalCount})</span>
        </div>
        <button className="icon-btn" onClick={onClose} title="Ocultar panel de capas">
          <X size={14} />
        </button>
      </div>

      <div className="drawer-import-actions">
        <button className="chip-btn primary-chip full-btn" onClick={onUploadSvgClick}>
          <Upload size={13} />
          <span>Importar</span>
        </button>
        <button className="chip-btn full-btn" onClick={onPasteSvgClick}>
          <Code2 size={13} />
          <span>Pegar SVG</span>
        </button>
      </div>

      <div className="layers-filter-bar">
        {(
          [
            ['all', 'Todo'],
            ['nodes', `Figuras (${project.nodes.length})`],
            ['svgs', `SVG (${layers.length})`],
            ['zones', `Zonas (${project.compartments.length})`],
            ['edges', `Flechas (${project.edges.length})`],
          ] as [LayerFilter, string][]
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            className={`layers-filter-pill ${filter === id ? 'active' : ''}`}
            onClick={() => setFilter(id)}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="layer-search-box">
        <Search size={13} />
        <input
          type="text"
          placeholder="Buscar capa, figura o trazo..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="layers-list">
        {/* 1. NODES / SHAPES */}
        {showNodes && displayNodes.length > 0 && (
          <div className="unified-layer-section">
            <div className="unified-layer-sec-title">
              <Shapes size={11} />
              <span>Figuras y Nodos ({displayNodes.length})</span>
            </div>
            {displayNodes.map((node) => {
              const isSel =
                selectedNodeIds.includes(node.id) ||
                (selection?.type === 'node' && selection.id === node.id);
              const label =
                node.label.replace(/\n/g, ' ').trim() ||
                (node.shape === 'custom-image' ? 'Imagen' : node.shape || node.kind);
              return (
                <div
                  key={node.id}
                  className={`unified-layer-row ${isSel ? 'selected' : ''} ${
                    node.hidden ? 'is-hidden' : ''
                  }`}
                >
                  <button
                    className="unified-layer-select"
                    onClick={() => onSelect({ type: 'node', id: node.id })}
                    title={label}
                  >
                    <span
                      className="layer-color-dot"
                      style={{ backgroundColor: node.color || '#cbd5e1' }}
                    />
                    <span className="truncate">{label}</span>
                    {node.groupId && (
                      <span className="layer-group-tag" title="Agrupado">
                        <Group size={10} />
                      </span>
                    )}
                  </button>
                  <div className="unified-layer-ctrls">
                    <button
                      className="layer-mini-btn"
                      onClick={() => moveNodeOrder(node.id, 'up')}
                      title="Traer hacia adelante"
                    >
                      <ArrowUp size={11} />
                    </button>
                    <button
                      className="layer-mini-btn"
                      onClick={() => moveNodeOrder(node.id, 'down')}
                      title="Enviar hacia atrás"
                    >
                      <ArrowDown size={11} />
                    </button>
                    <button
                      className={`layer-mini-btn ${node.hidden ? 'active' : ''}`}
                      onClick={() => toggleNodeFlag(node.id, 'hidden')}
                      title={node.hidden ? 'Mostrar' : 'Ocultar'}
                    >
                      {node.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
                    </button>
                    <button
                      className={`layer-mini-btn ${node.locked ? 'active' : ''}`}
                      onClick={() => toggleNodeFlag(node.id, 'locked')}
                      title={node.locked ? 'Desbloquear' : 'Bloquear'}
                    >
                      {node.locked ? <Lock size={11} /> : <Unlock size={11} />}
                    </button>
                    <button
                      className="layer-mini-btn danger"
                      onClick={() => deleteNode(node.id)}
                      title="Eliminar"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 2. IMPORTED SVG LAYERS (EXPANDABLE TO INTERNAL PATHS) */}
        {showSvgs && layers.length > 0 && (
          <div className="unified-layer-section">
            <div className="unified-layer-sec-title">
              <FileCode2 size={11} />
              <span>Capas SVG Editables ({layers.length})</span>
            </div>
            {layers.map((layer) => {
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
                <div
                  key={layer.id}
                  className={`svg-layer-group ${layer.hidden ? 'is-hidden' : ''}`}
                >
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
                      <FileCode2 size={12} />
                      <span className="truncate">{layer.name}</span>
                    </button>
                    <button
                      className={`layer-mini-btn ${layer.hidden ? 'active' : ''}`}
                      onClick={() => toggleSvgFlag(layer.id, 'hidden')}
                      title={layer.hidden ? 'Mostrar SVG' : 'Ocultar SVG'}
                    >
                      {layer.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
                    </button>
                    <button
                      className={`layer-mini-btn ${layer.locked ? 'active' : ''}`}
                      onClick={() => toggleSvgFlag(layer.id, 'locked')}
                      title={layer.locked ? 'Desbloquear SVG' : 'Bloquear SVG'}
                    >
                      {layer.locked ? <Lock size={11} /> : <Unlock size={11} />}
                    </button>
                    <button
                      className="layer-mini-btn danger"
                      onClick={() => onDeleteLayer(layer.id)}
                      title="Eliminar capa SVG"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>

                  {!isClosed && (
                    <div className="svg-layer-children">
                      {visibleElements.slice(0, 80).map((el) => {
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
                      {visibleElements.length > 80 && (
                        <div className="small-muted" style={{ padding: '4px 10px' }}>
                          +{visibleElements.length - 80} trazos (usa el buscador o clic directo en lienzo)
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 3. COMPARTMENTS / ZONES */}
        {showZones && displayComps.length > 0 && (
          <div className="unified-layer-section">
            <div className="unified-layer-sec-title">
              <Square size={11} />
              <span>Compartimentos ({displayComps.length})</span>
            </div>
            {displayComps.map((c) => {
              const isSel = selection?.type === 'compartment' && selection.id === c.id;
              return (
                <div
                  key={c.id}
                  className={`unified-layer-row ${isSel ? 'selected' : ''} ${
                    c.hidden ? 'is-hidden' : ''
                  }`}
                >
                  <button
                    className="unified-layer-select"
                    onClick={() => onSelect({ type: 'compartment', id: c.id })}
                  >
                    <span
                      className="layer-color-dot"
                      style={{ backgroundColor: c.color || '#dfeafa' }}
                    />
                    <span className="truncate">{c.label || 'Compartimento'}</span>
                  </button>
                  <div className="unified-layer-ctrls">
                    <button
                      className={`layer-mini-btn ${c.hidden ? 'active' : ''}`}
                      onClick={() => toggleCompFlag(c.id, 'hidden')}
                      title={c.hidden ? 'Mostrar' : 'Ocultar'}
                    >
                      {c.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
                    </button>
                    <button
                      className={`layer-mini-btn ${c.locked ? 'active' : ''}`}
                      onClick={() => toggleCompFlag(c.id, 'locked')}
                      title={c.locked ? 'Desbloquear' : 'Bloquear'}
                    >
                      {c.locked ? <Lock size={11} /> : <Unlock size={11} />}
                    </button>
                    <button
                      className="layer-mini-btn danger"
                      onClick={() => deleteComp(c.id)}
                      title="Eliminar"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 4. EDGES / ARROWS */}
        {showEdges && displayEdges.length > 0 && (
          <div className="unified-layer-section">
            <div className="unified-layer-sec-title">
              <GitBranch size={11} />
              <span>Flechas ({displayEdges.length})</span>
            </div>
            {displayEdges.map((ed) => {
              const isSel = selection?.type === 'edge' && selection.id === ed.id;
              const isFree = !ed.sourceId && !ed.targetId;
              const sLbl = ed.sourceId
                ? (nodeMap.get(ed.sourceId)?.label || '?').replace(/\n/g, ' ')
                : 'Libre';
              const tLbl = ed.targetId
                ? (nodeMap.get(ed.targetId)?.label || '?').replace(/\n/g, ' ')
                : 'Libre';
              const displayTitle = isFree
                ? ed.label || 'Línea libre'
                : `${sLbl} → ${tLbl}`;
              return (
                <div
                  key={ed.id}
                  className={`unified-layer-row ${isSel ? 'selected' : ''}`}
                >
                  <button
                    className="unified-layer-select"
                    onClick={() => onSelect({ type: 'edge', id: ed.id })}
                  >
                    <span
                      className="layer-color-dot"
                      style={{ backgroundColor: ed.color || '#334155' }}
                    />
                    <span className="truncate">
                      {displayTitle}
                    </span>
                  </button>
                  <div className="unified-layer-ctrls">
                    <button
                      className="layer-mini-btn danger"
                      onClick={() => deleteEdge(ed.id)}
                      title="Eliminar flecha"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {layers.length > 0 && (
        <div className="layers-footer">
          <span>
            {layers.length} SVG · {totalAnimated} trazo{totalAnimated === 1 ? '' : 's'}{' '}
            animado{totalAnimated === 1 ? '' : 's'}
          </span>
        </div>
      )}
    </aside>
  );
};
