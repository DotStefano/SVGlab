import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpToLine,
  Atom,
  Bold,
  BookOpen,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  FileCode2,
  FlipHorizontal2,
  FlipVertical2,
  Focus,
  GitBranch,
  Group,
  Italic,
  Lock,
  Paintbrush,
  Palette,
  PanelRightClose,
  Plus,
  RotateCcw,
  RotateCw,
  Send,
  ShieldBan,
  Sliders,
  Sparkles,
  Strikethrough,
  Subscript,
  Superscript,
  Trash2,
  Type,
  Underline,
  Ungroup,
  Unlock,
  Wand2,
  Waves,
} from 'lucide-react';
import {
  Compartment,
  CompartmentStyle,
  EdgeAnimation,
  EdgeKind,
  EdgeLineStyle,
  EdgeMarkerKind,
  EdgeStrokeStyle,
  ImportedSvgLayer,
  MolecularEvent,
  NodeAnimation,
  NodeKind,
  ObjectRole,
  PathwayEdge,
  PathwayNode,
  PathwayProject,
  PhosphateLevel,
  PtmBadge,
  ShapeKind,
  VectorInteraction,
  VectorTrajectory,
} from '../../types/pathway';
import {
  DEFAULT_SVG_ANIM_CONFIG,
  SvgAnimEffect,
  SvgElementAnimConfig,
} from '../../types/svgAnimator';
import {
  ACADEMIC_FONTS,
  computeEdgeGeometry,
  MOLECULAR_EVENTS,
  resolveEdgeEndpoints,
  VECTOR_CARGO_PRESETS,
  VECTOR_INTERACTIONS,
  VECTOR_TRAJECTORIES,
} from '../../utils/geometry';
import {
  deleteSvgElement,
  extractSvgPaletteColors,
  getSvgElementStyle,
  replaceSvgColor,
  SvgElementEditableStyle,
  updateSvgElementStyle,
} from '../../utils/exportImportedSvg';
import { FLUOR_SWATCHES, isMembraneShape, isZoomCalloutShape } from '../../utils/shapes';
import { SelectionTarget } from './PathwayCanvas';
import { PowerPointFillEditor } from './PowerPointFillEditor';

export type AlignDirection =
  | 'left'
  | 'center-h'
  | 'right'
  | 'top'
  | 'center-v'
  | 'bottom';
export type ArrangeAction = 'front' | 'forward' | 'backward' | 'back';

interface PathwayInspectorProps {
  project: PathwayProject;
  selection: SelectionTarget;
  selectedNodeIds: string[];
  onSelect: (sel: SelectionTarget) => void;
  onAlignNodes: (dir: AlignDirection) => void;
  onArrangeNode: (id: string, action: ArrangeAction) => void;
  onFocusSelection: () => void;
  onClearFocus: () => void;
  onConvertSvgNodeToLayer?: (node: PathwayNode) => void;
  /** Reopens a protein inserted from the PDB importer in the 3D viewer */
  onEditPdb3d?: (node: PathwayNode) => void;
  hasCopiedStyle?: boolean;
  onCopyStyle?: (node: PathwayNode) => void;
  onPasteStyle?: () => void;
  onGroupSelection?: () => void;
  onUngroupSelection?: () => void;
  onCollapse?: () => void;
  onChangeProject: (
    updater: (prev: PathwayProject) => PathwayProject,
    recordHistory?: boolean
  ) => void;
}

const ACADEMIC_NODE_SWATCHES = [
  '#c7e3f4',
  '#3c84a8',
  '#c7e3bc',
  '#5fa45b',
  '#d98555',
  '#c7683b',
  '#b84285',
  '#f2cfd3',
  '#dfd5ef',
  '#6b6cc2',
  '#f5e1b8',
  '#f4f0cc',
  '#e2e8f0',
  '#88909c',
];

const ACADEMIC_EDGE_SWATCHES = [
  '#1e293b',
  '#334155',
  '#475569',
  '#1d4ed8',
  '#0e7490',
  '#15803d',
  '#b45309',
  '#b91c1c',
  '#7c3aed',
  '#b84285',
];

const CANVAS_BG_SWATCHES = [
  '#ffffff',
  '#f8fafc',
  '#fefcf5',
  '#eef6ff',
  '#f0fdf4',
  '#fdf4ff',
  '#f1f5f9',
  '#1e293b',
  '#0f172a',
];

const COMPARTMENT_SWATCHES = [
  '#dfeafa',
  '#e8f5e9',
  '#f7efe5',
  '#f3e8ff',
  '#fef3c7',
  '#fce7f3',
  '#e5a957',
  '#c79a63',
  '#cbd5e1',
  '#1e293b',
];

const PTM_OPTIONS: { id: PtmBadge; label: string }[] = [
  { id: 'none', label: 'Ninguna' },
  { id: 'P', label: 'P (Monofosfato)' },
  { id: '2P', label: 'P–P (Difosfato)' },
  { id: '3P', label: 'P–P–P (Trifosfato)' },
  { id: 'Me', label: 'Me (Metilo)' },
  { id: 'Ub', label: 'Ub (Ubiquitina)' },
  { id: 'Ac', label: 'Ac (Acetilo)' },
  { id: 'GTP', label: 'GTP' },
];

const SVG_EFFECTS: {
  id: SvgAnimEffect;
  label: string;
  desc: string;
  pathOnly?: boolean;
}[] = [
  { id: 'none', label: 'Estático', desc: 'Sin animación' },
  { id: 'particles', label: 'Partículas', desc: 'Flujo sobre trazo', pathOnly: true },
  { id: 'dash-flow', label: 'Flujo punteado', desc: 'Trazo en movimiento', pathOnly: true },
  { id: 'draw', label: 'Dibujar trazo', desc: 'Revelado progresivo', pathOnly: true },
  { id: 'pulse', label: 'Pulso sutil', desc: 'Latido suave' },
  { id: 'glow', label: 'Resaltado', desc: 'Énfasis focal' },
  { id: 'spin', label: 'Rotación', desc: 'Rotores / enzimas' },
  { id: 'float', label: 'Flotación', desc: 'Oscilación leve' },
  { id: 'fade-step', label: 'Aparición', desc: 'Desvanecido cíclico' },
];

type NodeTab = 'shape' | 'fill' | 'anim';
type OverviewTab = 'canvas' | 'summary';

export const PathwayInspector: React.FC<PathwayInspectorProps> = ({
  project,
  selection,
  selectedNodeIds,
  onSelect,
  onAlignNodes,
  onArrangeNode,
  onFocusSelection,
  onClearFocus,
  onConvertSvgNodeToLayer,
  onEditPdb3d,
  hasCopiedStyle,
  onCopyStyle,
  onPasteStyle,
  onGroupSelection,
  onUngroupSelection,
  onCollapse,
  onChangeProject,
}) => {
  const [nodeTab, setNodeTab] = useState<NodeTab>('shape');
  const [overviewTab, setOverviewTab] = useState<OverviewTab>('canvas');
  const [svgElementTab, setSvgElementTab] = useState<'style' | 'anim'>('style');
  const labelTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const selectedNode =
    selection?.type === 'node'
      ? project.nodes.find((n) => n.id === selection.id)
      : undefined;
  const selectedEdge =
    selection?.type === 'edge'
      ? project.edges.find((e) => e.id === selection.id)
      : undefined;
  const selectedComp =
    selection?.type === 'compartment'
      ? project.compartments.find((c) => c.id === selection.id)
      : undefined;
  const selectedSvgLayer =
    selection?.type === 'svg-layer' || selection?.type === 'svg-element'
      ? (project.svgLayers || []).find((l) => l.id === selection.layerId)
      : undefined;
  const selectedSvgElement =
    selection?.type === 'svg-element' && selectedSvgLayer
      ? selectedSvgLayer.elements.find((el) => el.uid === selection.uid)
      : undefined;

  // Auto-open Animation/Role tab when user selects a Vector node
  useEffect(() => {
    if (selectedNode?.role === 'vector') {
      setNodeTab('anim');
    }
  }, [selectedNode?.id, selectedNode?.role]);

  const enzymes = project.nodes.filter((n) => n.kind === 'enzyme');
  const svgLayers = project.svgLayers || [];

  const renderCollapseBtn = () =>
    onCollapse ? (
      <button
        className="icon-btn"
        onClick={onCollapse}
        title="Ocultar panel derecho (I)"
      >
        <PanelRightClose size={14} />
      </button>
    ) : null;

  const updateNode = (id: string, patch: Partial<PathwayNode>, record = true) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      }),
      record
    );
  };

  const updateEdge = (id: string, patch: Partial<PathwayEdge>, record = true) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        edges: prev.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }),
      record
    );
  };

  const updateComp = (id: string, patch: Partial<Compartment>, record = true) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        compartments: prev.compartments.map((c) =>
          c.id === id ? { ...c, ...patch } : c
        ),
      }),
      record
    );
  };

  const updateSvgLayer = (
    layerId: string,
    patch: Partial<ImportedSvgLayer>,
    record = true
  ) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        svgLayers: (prev.svgLayers || []).map((l) =>
          l.id === layerId ? { ...l, ...patch } : l
        ),
      }),
      record
    );
  };

  const updateSvgElementConfig = (
    layerId: string,
    uid: string,
    patch: Partial<SvgElementAnimConfig>
  ) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        svgLayers: (prev.svgLayers || []).map((l) => {
          if (l.id !== layerId) return l;
          return {
            ...l,
            configs: {
              ...l.configs,
              [uid]: {
                ...DEFAULT_SVG_ANIM_CONFIG,
                ...(l.configs[uid] || {}),
                ...patch,
              },
            },
          };
        }),
      }),
      true
    );
  };

  const clearSvgElementConfig = (layerId: string, uid: string) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        svgLayers: (prev.svgLayers || []).map((l) => {
          if (l.id !== layerId) return l;
          const nextConfigs = { ...l.configs };
          delete nextConfigs[uid];
          return { ...l, configs: nextConfigs };
        }),
      }),
      true
    );
  };

  const deleteSvgLayer = (layerId: string) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        svgLayers: (prev.svgLayers || []).filter((l) => l.id !== layerId),
      }),
      true
    );
    onSelect(null);
  };

  const deleteNode = (id: string) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== id),
        edges: prev.edges.filter((e) => e.sourceId !== id && e.targetId !== id),
      }),
      true
    );
    onSelect(null);
  };

  const duplicateNode = (node: PathwayNode) => {
    const copy: PathwayNode = {
      ...node,
      id: `node-${Date.now()}`,
      x: node.x + 34,
      y: node.y + 34,
      label: `${node.label} (copia)`,
    };
    onChangeProject((prev) => ({ ...prev, nodes: [...prev.nodes, copy] }), true);
    onSelect({ type: 'node', id: copy.id });
  };

  const deleteEdge = (id: string) => {
    onChangeProject(
      (prev) => ({ ...prev, edges: prev.edges.filter((e) => e.id !== id) }),
      true
    );
    onSelect(null);
  };

  const deleteComp = (id: string) => {
    onChangeProject(
      (prev) => ({
        ...prev,
        compartments: prev.compartments.filter((c) => c.id !== id),
      }),
      true
    );
    onSelect(null);
  };

  const duplicateSvgLayer = (layer: ImportedSvgLayer) => {
    const copy: ImportedSvgLayer = {
      ...layer,
      id: `svg-layer-${Date.now()}`,
      name: `${layer.name} (copia)`,
      x: layer.x + 28,
      y: layer.y + 28,
      configs: { ...layer.configs },
      elements: layer.elements.map((e) => ({ ...e })),
    };
    onChangeProject(
      (prev) => ({ ...prev, svgLayers: [...(prev.svgLayers || []), copy] }),
      true
    );
    onSelect({ type: 'svg-layer', layerId: copy.id });
  };

  const applySvgElementStylePatch = (
    layer: ImportedSvgLayer,
    uid: string,
    patch: Partial<SvgElementEditableStyle>,
    record = true
  ) => {
    const updated = updateSvgElementStyle(layer.sanitizedSvg, uid, patch);
    updateSvgLayer(
      layer.id,
      {
        sanitizedSvg: updated.sanitizedSvg,
        elements: updated.elements.length > 0 ? updated.elements : layer.elements,
      },
      record
    );
  };

  const handleDeleteSvgElement = (layer: ImportedSvgLayer, uid: string) => {
    const updated = deleteSvgElement(layer.sanitizedSvg, uid);
    const nextConfigs = { ...layer.configs };
    delete nextConfigs[uid];
    updateSvgLayer(
      layer.id,
      {
        sanitizedSvg: updated.sanitizedSvg,
        elements: updated.elements,
        configs: nextConfigs,
      },
      true
    );
    onSelect({ type: 'svg-layer', layerId: layer.id });
  };

  const handleRecolorSvgLayer = (
    layer: ImportedSvgLayer,
    oldHex: string,
    newHex: string
  ) => {
    const updated = replaceSvgColor(layer.sanitizedSvg, oldHex, newHex);
    updateSvgLayer(
      layer.id,
      {
        sanitizedSvg: updated.sanitizedSvg,
        elements: updated.elements.length > 0 ? updated.elements : layer.elements,
      },
      false
    );
  };

  // ==================== 1. SVG ELEMENT INSPECTOR ====================
  if (selection?.type === 'svg-element' && selectedSvgLayer && selectedSvgElement) {
    const cfg: SvgElementAnimConfig = {
      ...DEFAULT_SVG_ANIM_CONFIG,
      ...(selectedSvgLayer.configs[selectedSvgElement.uid] || {}),
    };
    const elStyle = getSvgElementStyle(
      selectedSvgLayer.sanitizedSvg,
      selectedSvgElement.uid
    );

    return (
      <aside className="inspector-panel">
        <div className="inspector-header">
          <div className="inspector-title">
            <Wand2 size={15} className="accent-icon" />
            <span className="truncate">{selectedSvgElement.displayName}</span>
          </div>
          <div className="inspector-header-actions">
            <button
              className="icon-btn"
              onClick={() =>
                applySvgElementStylePatch(selectedSvgLayer, selectedSvgElement.uid, {
                  hidden: !elStyle.hidden,
                })
              }
              title={elStyle.hidden ? 'Mostrar elemento' : 'Ocultar elemento'}
            >
              {elStyle.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
            <button
              className="icon-btn danger"
              onClick={() =>
                handleDeleteSvgElement(selectedSvgLayer, selectedSvgElement.uid)
              }
              title="Eliminar este trazo del SVG"
            >
              <Trash2 size={14} />
            </button>
            {renderCollapseBtn()}
          </div>
        </div>

        <div className="inspector-tabs two-tabs">
          <button
            className={svgElementTab === 'style' ? 'active' : ''}
            onClick={() => setSvgElementTab('style')}
          >
            <Palette size={13} />
            <span>Estilo</span>
          </button>
          <button
            className={svgElementTab === 'anim' ? 'active' : ''}
            onClick={() => setSvgElementTab('anim')}
          >
            <Sparkles size={13} />
            <span>Animar</span>
          </button>
        </div>

        <div className="inspector-body">
          <div className="element-meta-bar">
            <span className="tag-badge">&lt;{selectedSvgElement.tag}&gt;</span>
            <button
              className="link-mini-btn"
              onClick={() =>
                onSelect({ type: 'svg-layer', layerId: selectedSvgLayer.id })
              }
            >
              ← Capa: {selectedSvgLayer.name}
            </button>
          </div>

          {svgElementTab === 'style' ? (
            <>
              {selectedSvgElement.tag === 'text' && (
                <div className="field-group">
                  <label>Texto del elemento</label>
                  <input
                    type="text"
                    value={elStyle.textContent}
                    onChange={(e) =>
                      applySvgElementStylePatch(
                        selectedSvgLayer,
                        selectedSvgElement.uid,
                        { textContent: e.target.value },
                        false
                      )
                    }
                  />
                </div>
              )}

              {/* Fill color */}
              <div className="format-section">
                <div className="format-section-head">
                  <span className="format-section-title">Relleno (Fill)</span>
                  <div className="segmented-control mini-toggle-seg">
                    <button
                      type="button"
                      className={elStyle.fill !== 'none' ? 'active' : ''}
                      onClick={() =>
                        applySvgElementStylePatch(
                          selectedSvgLayer,
                          selectedSvgElement.uid,
                          { fill: elStyle.fill === 'none' ? '#3c84a8' : elStyle.fill }
                        )
                      }
                    >
                      Color
                    </button>
                    <button
                      type="button"
                      className={elStyle.fill === 'none' ? 'active' : ''}
                      onClick={() =>
                        applySvgElementStylePatch(
                          selectedSvgLayer,
                          selectedSvgElement.uid,
                          { fill: 'none' }
                        )
                      }
                    >
                      Sin relleno
                    </button>
                  </div>
                </div>

                {elStyle.fill !== 'none' && (
                  <>
                  <div className="swatch-row">
                    {ACADEMIC_NODE_SWATCHES.map((c) => (
                      <button
                        key={c}
                        className={`swatch ${elStyle.fill === c ? 'active' : ''}`}
                        style={{ backgroundColor: c }}
                        onClick={() =>
                          applySvgElementStylePatch(
                            selectedSvgLayer,
                            selectedSvgElement.uid,
                            { fill: c }
                          )
                        }
                      />
                    ))}
                    <input
                      type="color"
                      className="color-input-mini"
                      value={elStyle.fill}
                      onChange={(e) =>
                        applySvgElementStylePatch(
                          selectedSvgLayer,
                          selectedSvgElement.uid,
                          { fill: e.target.value },
                          false
                        )
                      }
                    />
                  </div>
                  <div className="fluor-quick-strip">
                    <span className="fluor-quick-label">Flúor</span>
                    <div className="swatch-row">
                      {FLUOR_SWATCHES.map((f) => (
                        <button
                          key={f.hex}
                          type="button"
                          className={`swatch fluor-swatch ${
                            elStyle.fill.toLowerCase() === f.hex ? 'active' : ''
                          }`}
                          style={{ backgroundColor: f.hex }}
                          title={f.label}
                          onClick={() =>
                            applySvgElementStylePatch(
                              selectedSvgLayer,
                              selectedSvgElement.uid,
                              { fill: f.hex }
                            )
                          }
                        />
                      ))}
                    </div>
                  </div>
                </>
                )}
              </div>

              {/* Stroke color & width */}
              <div className="format-section">
                <div className="format-section-head">
                  <span className="format-section-title">Borde / Trazo (Stroke)</span>
                  <div className="segmented-control mini-toggle-seg">
                    <button
                      type="button"
                      className={elStyle.stroke !== 'none' ? 'active' : ''}
                      onClick={() =>
                        applySvgElementStylePatch(
                          selectedSvgLayer,
                          selectedSvgElement.uid,
                          {
                            stroke:
                              elStyle.stroke === 'none' ? '#1e293b' : elStyle.stroke,
                          }
                        )
                      }
                    >
                      Con borde
                    </button>
                    <button
                      type="button"
                      className={elStyle.stroke === 'none' ? 'active' : ''}
                      onClick={() =>
                        applySvgElementStylePatch(
                          selectedSvgLayer,
                          selectedSvgElement.uid,
                          { stroke: 'none' }
                        )
                      }
                    >
                      Sin borde
                    </button>
                  </div>
                </div>

                {elStyle.stroke !== 'none' && (
                  <>
                    <div className="swatch-row">
                      {ACADEMIC_EDGE_SWATCHES.map((c) => (
                        <button
                          key={c}
                          className={`swatch ${elStyle.stroke === c ? 'active' : ''}`}
                          style={{ backgroundColor: c }}
                          onClick={() =>
                            applySvgElementStylePatch(
                              selectedSvgLayer,
                              selectedSvgElement.uid,
                              { stroke: c }
                            )
                          }
                        />
                      ))}
                      <input
                        type="color"
                        className="color-input-mini"
                        value={elStyle.stroke}
                        onChange={(e) =>
                          applySvgElementStylePatch(
                            selectedSvgLayer,
                            selectedSvgElement.uid,
                            { stroke: e.target.value },
                            false
                          )
                        }
                      />
                    </div>
                    <div className="field-group">
                      <label>Grosor del trazo ({elStyle.strokeWidth.toFixed(1)}px)</label>
                      <input
                        type="range"
                        min={0.5}
                        max={12}
                        step={0.5}
                        value={elStyle.strokeWidth}
                        onChange={(e) =>
                          applySvgElementStylePatch(
                            selectedSvgLayer,
                            selectedSvgElement.uid,
                            { strokeWidth: Number(e.target.value) },
                            false
                          )
                        }
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Opacity */}
              <div className="field-group">
                <label>Opacidad ({Math.round(elStyle.opacity * 100)}%)</label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(elStyle.opacity * 100)}
                  onChange={(e) =>
                    applySvgElementStylePatch(
                      selectedSvgLayer,
                      selectedSvgElement.uid,
                      { opacity: Number(e.target.value) / 100 },
                      false
                    )
                  }
                />
              </div>
            </>
          ) : (
            <>
              {cfg.effect !== 'none' && (
                <div className="format-section-head">
                  <span className="small-muted">Animación activa</span>
                  <button
                    className="link-mini-btn"
                    onClick={() =>
                      clearSvgElementConfig(selectedSvgLayer.id, selectedSvgElement.uid)
                    }
                  >
                    Quitar animación
                  </button>
                </div>
              )}

              <div className="effect-grid">
                {SVG_EFFECTS.map((eff) => {
                  const disabled = Boolean(
                    eff.pathOnly && !selectedSvgElement.isPathLike
                  );
                  return (
                    <button
                      key={eff.id}
                      disabled={disabled}
                      className={`effect-card ${cfg.effect === eff.id ? 'active' : ''}`}
                      onClick={() =>
                        updateSvgElementConfig(
                          selectedSvgLayer.id,
                          selectedSvgElement.uid,
                          { effect: eff.id }
                        )
                      }
                    >
                      <strong>{eff.label}</strong>
                      <span>{eff.desc}</span>
                    </button>
                  );
                })}
              </div>

              {cfg.effect !== 'none' && (
                <>
                  <div className="field-row-2">
                    <div className="field-group">
                      <label>Duración ({cfg.duration.toFixed(1)}s)</label>
                      <input
                        type="range"
                        min={0.4}
                        max={10}
                        step={0.1}
                        value={cfg.duration}
                        onChange={(e) =>
                          updateSvgElementConfig(
                            selectedSvgLayer.id,
                            selectedSvgElement.uid,
                            { duration: Number(e.target.value) }
                          )
                        }
                      />
                    </div>
                    <div className="field-group">
                      <label>Retardo ({cfg.delay.toFixed(1)}s)</label>
                      <input
                        type="range"
                        min={0}
                        max={6}
                        step={0.1}
                        value={cfg.delay}
                        onChange={(e) =>
                          updateSvgElementConfig(
                            selectedSvgLayer.id,
                            selectedSvgElement.uid,
                            { delay: Number(e.target.value) }
                          )
                        }
                      />
                    </div>
                  </div>

                  {(cfg.effect === 'particles' ||
                    cfg.effect === 'dash-flow' ||
                    cfg.effect === 'draw' ||
                    cfg.effect === 'spin') && (
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={cfg.reverse}
                        onChange={(e) =>
                          updateSvgElementConfig(
                            selectedSvgLayer.id,
                            selectedSvgElement.uid,
                            { reverse: e.target.checked }
                          )
                        }
                      />
                      <span>Invertir sentido</span>
                    </label>
                  )}

                  {cfg.effect === 'particles' && (
                    <div className="field-row-2">
                      <div className="field-group">
                        <label>Marcadores ({cfg.particleCount})</label>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={cfg.particleCount}
                          onChange={(e) =>
                            updateSvgElementConfig(
                              selectedSvgLayer.id,
                              selectedSvgElement.uid,
                              { particleCount: Number(e.target.value) }
                            )
                          }
                        />
                      </div>
                      <div className="field-group">
                        <label>Radio ({cfg.particleSize}px)</label>
                        <input
                          type="range"
                          min={2}
                          max={8}
                          step={0.5}
                          value={cfg.particleSize}
                          onChange={(e) =>
                            updateSvgElementConfig(
                              selectedSvgLayer.id,
                              selectedSvgElement.uid,
                              { particleSize: Number(e.target.value) }
                            )
                          }
                        />
                      </div>
                    </div>
                  )}

                  {(cfg.effect === 'particles' || cfg.effect === 'glow') && (
                    <div className="field-group">
                      <label>Color del efecto</label>
                      <div className="swatch-row">
                        {ACADEMIC_EDGE_SWATCHES.map((c) => (
                          <button
                            key={c}
                            className={`swatch ${cfg.color === c ? 'active' : ''}`}
                            style={{ backgroundColor: c }}
                            onClick={() =>
                              updateSvgElementConfig(
                                selectedSvgLayer.id,
                                selectedSvgElement.uid,
                                { color: c }
                              )
                            }
                          />
                        ))}
                        <input
                          type="color"
                          className="color-input-mini"
                          value={cfg.color}
                          onChange={(e) =>
                            updateSvgElementConfig(
                              selectedSvgLayer.id,
                              selectedSvgElement.uid,
                              { color: e.target.value }
                            )
                          }
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </aside>
    );
  }

  // ==================== 2. SVG LAYER INSPECTOR ====================
  if (selection?.type === 'svg-layer' && selectedSvgLayer) {
    const animCount = Object.values(selectedSvgLayer.configs).filter(
      (c) => c && c.effect !== 'none'
    ).length;
    const detectedColors = extractSvgPaletteColors(selectedSvgLayer.sanitizedSvg);
    const curRot = selectedSvgLayer.rotation || 0;

    return (
      <aside className="inspector-panel">
        <div className="inspector-header">
          <div className="inspector-title">
            <FileCode2 size={15} className="accent-icon" />
            <span className="truncate">SVG · {selectedSvgLayer.name}</span>
          </div>
          <div className="inspector-header-actions">
            <button
              className="icon-btn"
              onClick={() => duplicateSvgLayer(selectedSvgLayer)}
              title="Duplicar capa SVG"
            >
              <Copy size={14} />
            </button>
            <button
              className="icon-btn"
              onClick={() =>
                updateSvgLayer(selectedSvgLayer.id, {
                  locked: !selectedSvgLayer.locked,
                })
              }
              title={selectedSvgLayer.locked ? 'Desbloquear' : 'Bloquear posición'}
            >
              {selectedSvgLayer.locked ? <Lock size={14} /> : <Unlock size={14} />}
            </button>
            <button
              className="icon-btn danger"
              onClick={() => deleteSvgLayer(selectedSvgLayer.id)}
              title="Eliminar capa SVG"
            >
              <Trash2 size={14} />
            </button>
            {renderCollapseBtn()}
          </div>
        </div>

        <div className="inspector-body">
          <div className="field-group">
            <label>Nombre</label>
            <input
              type="text"
              value={selectedSvgLayer.name}
              onChange={(e) =>
                updateSvgLayer(selectedSvgLayer.id, { name: e.target.value }, false)
              }
            />
          </div>

          {/* Detected Palette Recoloring (Canva / BioRender style) */}
          <div className="format-section">
            <div className="format-section-head">
              <span className="format-section-title">
                Colores del SVG ({detectedColors.length})
              </span>
              <span className="small-muted">Clic para recolorar</span>
            </div>
            {detectedColors.length > 0 ? (
              <div className="svg-palette-grid">
                {detectedColors.map((hex) => (
                  <label
                    key={hex}
                    className="svg-palette-chip"
                    title={`Cambiar color ${hex} en todo el SVG`}
                  >
                    <input
                      type="color"
                      value={hex}
                      onChange={(e) =>
                        handleRecolorSvgLayer(selectedSvgLayer, hex, e.target.value)
                      }
                    />
                    <span
                      className="svg-palette-dot"
                      style={{ backgroundColor: hex }}
                    />
                    <code>{hex}</code>
                  </label>
                ))}
              </div>
            ) : (
              <p className="small-muted" style={{ margin: 0 }}>
                Haz clic sobre un trazo individual del SVG para asignarle color.
              </p>
            )}
          </div>

          {/* Transform: Size, Rotation & Mirror */}
          <div className="format-section">
            <div className="format-section-title">Tamaño y Transformación</div>
            <div className="field-row-2">
              <div className="field-group">
                <label>Ancho (px)</label>
                <input
                  type="number"
                  min={24}
                  value={selectedSvgLayer.width}
                  onChange={(e) =>
                    updateSvgLayer(selectedSvgLayer.id, {
                      width: Math.max(24, Number(e.target.value) || 120),
                    })
                  }
                />
              </div>
              <div className="field-group">
                <label>Alto (px)</label>
                <input
                  type="number"
                  min={24}
                  value={selectedSvgLayer.height}
                  onChange={(e) =>
                    updateSvgLayer(selectedSvgLayer.id, {
                      height: Math.max(24, Number(e.target.value) || 120),
                    })
                  }
                />
              </div>
            </div>

            <div className="field-group">
              <div className="format-section-head">
                <label>Rotación ({curRot}°)</label>
                {curRot !== 0 && (
                  <button
                    className="link-mini-btn"
                    onClick={() => updateSvgLayer(selectedSvgLayer.id, { rotation: 0 })}
                  >
                    0°
                  </button>
                )}
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={5}
                value={curRot}
                onChange={(e) =>
                  updateSvgLayer(
                    selectedSvgLayer.id,
                    { rotation: Number(e.target.value) },
                    false
                  )
                }
              />
            </div>

            <div className="action-icon-bar">
              <button
                className="mini-action-btn"
                onClick={() =>
                  updateSvgLayer(selectedSvgLayer.id, {
                    rotation: (curRot + 270) % 360,
                  })
                }
                title="Rotar -90°"
              >
                <RotateCcw size={12} />
                <span>-90°</span>
              </button>
              <button
                className="mini-action-btn"
                onClick={() =>
                  updateSvgLayer(selectedSvgLayer.id, {
                    rotation: (curRot + 90) % 360,
                  })
                }
                title="Rotar +90°"
              >
                <RotateCw size={12} />
                <span>+90°</span>
              </button>
              <button
                className={`mini-action-btn ${selectedSvgLayer.flipX ? 'active' : ''}`}
                onClick={() =>
                  updateSvgLayer(selectedSvgLayer.id, {
                    flipX: !selectedSvgLayer.flipX,
                  })
                }
                title="Voltear horizontalmente"
              >
                <FlipHorizontal2 size={12} />
                <span>Esp. H</span>
              </button>
              <button
                className={`mini-action-btn ${selectedSvgLayer.flipY ? 'active' : ''}`}
                onClick={() =>
                  updateSvgLayer(selectedSvgLayer.id, {
                    flipY: !selectedSvgLayer.flipY,
                  })
                }
                title="Voltear verticalmente"
              >
                <FlipVertical2 size={12} />
                <span>Esp. V</span>
              </button>
            </div>
          </div>

          {/* Glow / Resplandor Flúor for SVG Layer */}
          <div className="format-section glow-control-section">
            <div className="format-section-head">
              <span className="format-section-title glow-title-inline">
                <Sparkles size={12} />
                <span>Glow / Resplandor</span>
              </span>
              <div className="segmented-control mini-toggle-seg">
                <button
                  type="button"
                  className={!selectedSvgLayer.glowEnabled ? 'active' : ''}
                  onClick={() =>
                    updateSvgLayer(selectedSvgLayer.id, { glowEnabled: false })
                  }
                >
                  Off
                </button>
                <button
                  type="button"
                  className={selectedSvgLayer.glowEnabled ? 'active' : ''}
                  onClick={() =>
                    updateSvgLayer(selectedSvgLayer.id, {
                      glowEnabled: true,
                      glowColor: selectedSvgLayer.glowColor || '#39ff14',
                      glowRadius: selectedSvgLayer.glowRadius ?? 14,
                      glowIntensity: selectedSvgLayer.glowIntensity ?? 0.85,
                    })
                  }
                >
                  On
                </button>
              </div>
            </div>

            <div className="fluor-quick-strip">
              <span className="fluor-quick-label">Color Flúor (1 clic)</span>
              <div className="swatch-row">
                {FLUOR_SWATCHES.map((f) => (
                  <button
                    key={f.hex}
                    type="button"
                    className={`swatch fluor-swatch ${
                      selectedSvgLayer.glowEnabled &&
                      (selectedSvgLayer.glowColor || '').toLowerCase() === f.hex
                        ? 'active'
                        : ''
                    }`}
                    style={{ backgroundColor: f.hex }}
                    title={`Glow ${f.label}`}
                    onClick={() =>
                      updateSvgLayer(selectedSvgLayer.id, {
                        glowEnabled: true,
                        glowColor: f.hex,
                        glowRadius: selectedSvgLayer.glowRadius ?? 14,
                        glowIntensity: selectedSvgLayer.glowIntensity ?? 0.85,
                      })
                    }
                  />
                ))}
                <input
                  type="color"
                  className="color-input-mini"
                  value={selectedSvgLayer.glowColor || '#39ff14'}
                  onChange={(e) =>
                    updateSvgLayer(
                      selectedSvgLayer.id,
                      {
                        glowEnabled: true,
                        glowColor: e.target.value,
                        glowRadius: selectedSvgLayer.glowRadius ?? 14,
                        glowIntensity: selectedSvgLayer.glowIntensity ?? 0.85,
                      },
                      false
                    )
                  }
                />
              </div>
            </div>

            {selectedSvgLayer.glowEnabled && (
              <>
                <div className="glow-preset-row">
                  {[
                    { label: 'Suave', radius: 9, intensity: 0.55 },
                    { label: 'Flúor', radius: 15, intensity: 0.85 },
                    { label: 'Neón intenso', radius: 24, intensity: 1.0 },
                  ].map((pr) => (
                    <button
                      key={pr.label}
                      type="button"
                      className="mini-action-btn"
                      onClick={() =>
                        updateSvgLayer(selectedSvgLayer.id, {
                          glowEnabled: true,
                          glowRadius: pr.radius,
                          glowIntensity: pr.intensity,
                        })
                      }
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
                <div className="field-row-2">
                  <div className="field-group">
                    <label>Radio ({selectedSvgLayer.glowRadius ?? 14}px)</label>
                    <input
                      type="range"
                      min={4}
                      max={40}
                      step={1}
                      value={selectedSvgLayer.glowRadius ?? 14}
                      onChange={(e) =>
                        updateSvgLayer(
                          selectedSvgLayer.id,
                          { glowRadius: Number(e.target.value) },
                          false
                        )
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>
                      Intensidad (
                      {Math.round((selectedSvgLayer.glowIntensity ?? 0.85) * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      step={5}
                      value={Math.round(
                        (selectedSvgLayer.glowIntensity ?? 0.85) * 100
                      )}
                      onChange={(e) =>
                        updateSvgLayer(
                          selectedSvgLayer.id,
                          { glowIntensity: Number(e.target.value) / 100 },
                          false
                        )
                      }
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="field-group">
            <label>
              Transparencia ({Math.round((1 - selectedSvgLayer.opacity) * 100)}%)
            </label>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={Math.round((1 - selectedSvgLayer.opacity) * 100)}
              onChange={(e) =>
                updateSvgLayer(
                  selectedSvgLayer.id,
                  { opacity: Number((1 - Number(e.target.value) / 100).toFixed(2)) },
                  false
                )
              }
            />
          </div>

          <div className="svg-edit-tip">
            Haz clic sobre cualquier parte interna del SVG en el lienzo para cambiar su
            color, borde, ocultarla o animarla individualmente.
          </div>

          <div className="stats-grid">
            <div className="stat-box">
              <strong>{selectedSvgLayer.elements.length}</strong>
              <span>Trazos</span>
            </div>
            <div className="stat-box">
              <strong>{animCount}</strong>
              <span>Animados</span>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // ==================== 3. NODE INSPECTOR (CLEAN 3-TAB POWERPOINT LAYOUT) ====================
  if (selectedNode) {
    const curEvent: MolecularEvent = selectedNode.molecularEvent || 'none';
    const isDimer = curEvent === 'dimerize' || curEvent === 'dissociate';
    const isPhosphateEv =
      curEvent === 'phosphorylate' || curEvent === 'dephosphorylate';
    const curPhosphateCount: PhosphateLevel = selectedNode.phosphateCount || 1;
    const curRole: ObjectRole = selectedNode.role || 'none';
    const isVectorRole = curRole === 'vector';

    const candidateNodes = project.nodes.filter(
      (n) => n.id !== selectedNode.id && n.role !== 'vector'
    );
    const emittersFirst = [
      ...candidateNodes.filter((n) => n.role === 'emitter'),
      ...candidateNodes.filter((n) => n.role !== 'emitter'),
    ];
    const receptorsFirst = [
      ...candidateNodes.filter((n) => n.role === 'receptor'),
      ...candidateNodes.filter((n) => n.role !== 'receptor'),
    ];

    const outgoingVectors = project.nodes.filter(
      (n) => n.role === 'vector' && n.emitterId === selectedNode.id
    );
    const incomingVectors = project.nodes.filter(
      (n) => n.role === 'vector' && n.receptorId === selectedNode.id
    );

    const createLinkedVector = (opts: { emitterId?: string; receptorId?: string }) => {
      const newVec: PathwayNode = {
        id: `vec-${Date.now()}`,
        kind: 'cofactor',
        label: 'P',
        x: selectedNode.x + 56,
        y: selectedNode.y - 42,
        width: 34,
        height: 34,
        color: '#d4912a',
        role: 'vector',
        emitterId: opts.emitterId,
        receptorId: opts.receptorId,
        vectorTrajectory: 'arc',
        vectorInteraction: 'dock',
        vectorCount: 1,
        eventDuration: 2.8,
        step: selectedNode.step || 1,
        animation: 'none',
      };
      onChangeProject((prev) => ({ ...prev, nodes: [...prev.nodes, newVec] }), true);
      onSelect({ type: 'node', id: newVec.id });
    };

    const assignVectorEndpoint = (
      field: 'emitterId' | 'receptorId',
      targetId: string
    ) => {
      const targetRole: ObjectRole = field === 'emitterId' ? 'emitter' : 'receptor';
      onChangeProject(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => {
            if (n.id === selectedNode.id) {
              return { ...n, [field]: targetId || undefined };
            }
            if (targetId && n.id === targetId && (!n.role || n.role === 'none')) {
              return { ...n, role: targetRole };
            }
            return n;
          }),
        }),
        true
      );
    };

    const applyMolecularEvent = (ev: MolecularEvent) => {
      const patch: Partial<PathwayNode> = { molecularEvent: ev };
      if ((ev === 'dimerize' || ev === 'dissociate') && !selectedNode.partnerLabel) {
        patch.partnerLabel = selectedNode.label;
        patch.partnerColor = selectedNode.partnerColor || selectedNode.color;
        if (selectedNode.width < 136 && selectedNode.kind !== 'receptor') {
          patch.width = 148;
        }
      }
      if (
        (ev === 'phosphorylate' || ev === 'dephosphorylate') &&
        !selectedNode.phosphateCount
      ) {
        patch.phosphateCount = 1;
      }
      if (ev !== 'none' && !selectedNode.eventDuration) {
        patch.eventDuration = 3.2;
      }
      updateNode(selectedNode.id, patch);
    };

    return (
      <aside className="inspector-panel">
        <div className="inspector-header">
          <div className="inspector-title">
            {isVectorRole ? (
              <Send size={14} className="accent-icon" />
            ) : (
              <Sliders size={14} className="accent-icon" />
            )}
            <span className="truncate">
              {selectedNode.label.replace('\n', ' ')}
            </span>
          </div>
          <div className="inspector-header-actions">
            {onCopyStyle && (
              <button
                className="icon-btn"
                onClick={() => onCopyStyle(selectedNode)}
                title="Copiar estilo (Alt+Cmd/Ctrl+C)"
              >
                <Paintbrush size={13} />
              </button>
            )}
            {onPasteStyle && hasCopiedStyle && (
              <button
                className="icon-btn"
                onClick={onPasteStyle}
                title="Pegar estilo copiado (Alt+Cmd/Ctrl+V)"
              >
                <ClipboardPaste size={13} />
              </button>
            )}
            <button
              className="icon-btn"
              onClick={() => duplicateNode(selectedNode)}
              title="Duplicar (Cmd/Ctrl+D)"
            >
              <Copy size={14} />
            </button>
            <button
              className="icon-btn danger"
              onClick={() => deleteNode(selectedNode.id)}
              title="Eliminar"
            >
              <Trash2 size={14} />
            </button>
            {renderCollapseBtn()}
          </div>
        </div>

        {(selectedNodeIds.length > 1 || Boolean(selectedNode.groupId)) &&
          (onGroupSelection || onUngroupSelection) && (
            <div className="group-action-bar">
              <span className="small-muted">
                {selectedNodeIds.length > 1
                  ? `${selectedNodeIds.length} seleccionados`
                  : 'Grupo activo'}
              </span>
              <div className="group-action-btns">
                {selectedNodeIds.length > 1 && onGroupSelection && (
                  <button
                    type="button"
                    className="mini-action-btn"
                    onClick={onGroupSelection}
                    title="Agrupar selección (Cmd/Ctrl+G)"
                  >
                    <Group size={12} />
                    <span>Agrupar</span>
                  </button>
                )}
                {Boolean(selectedNode.groupId) && onUngroupSelection && (
                  <button
                    type="button"
                    className="mini-action-btn"
                    onClick={onUngroupSelection}
                    title="Desagrupar (Cmd/Ctrl+Shift+G)"
                  >
                    <Ungroup size={12} />
                    <span>Desagrupar</span>
                  </button>
                )}
              </div>
            </div>
          )}

        {/* Clean 3-Tab Switcher */}
        <div className="inspector-tabs">
          <button
            className={nodeTab === 'shape' ? 'active' : ''}
            onClick={() => setNodeTab('shape')}
          >
            <Type size={13} />
            <span>Forma</span>
          </button>
          <button
            className={nodeTab === 'fill' ? 'active' : ''}
            onClick={() => setNodeTab('fill')}
          >
            <Palette size={13} />
            <span>Relleno</span>
          </button>
          <button
            className={nodeTab === 'anim' ? 'active' : ''}
            onClick={() => setNodeTab('anim')}
          >
            <Sparkles size={13} />
            <span>Animación</span>
          </button>
        </div>

        <div className="inspector-body">
          {selectedNode.pdb3d && onEditPdb3d && (
            <div className="svg-convert-banner">
              <span>Proteína 3D{selectedNode.pdb3d.pdbId ? ` (${selectedNode.pdb3d.pdbId})` : ''}: gírala o cambia su estilo.</span>
              <button
                type="button"
                className="chip-btn primary-chip"
                onClick={() => onEditPdb3d(selectedNode)}
              >
                <Atom size={12} />
                <span>Editar en 3D</span>
              </button>
            </div>
          )}
          {selectedNode.shape === 'custom-image' &&
            selectedNode.customGraphic?.startsWith('data:image/svg+xml') &&
            onConvertSvgNodeToLayer && (
              <div className="svg-convert-banner">
                <span>Este icono es un SVG vectorial.</span>
                <button
                  type="button"
                  className="chip-btn primary-chip"
                  onClick={() => onConvertSvgNodeToLayer(selectedNode)}
                >
                  <Wand2 size={12} />
                  <span>Convertir a SVG editable</span>
                </button>
              </div>
            )}

          {/* TAB 1: FORMA Y TEXTO */}
          {nodeTab === 'shape' && (
            <>
              <div className="field-group">
                <div className="stops-header-row">
                  <label>{isDimer ? 'Subunidad A' : 'Texto / Etiqueta'}</label>
                  <span className="small-muted">Doble clic en lienzo</span>
                </div>
                <textarea
                  ref={labelTextareaRef}
                  rows={isDimer ? 1 : 2}
                  value={selectedNode.label}
                  onChange={(e) =>
                    updateNode(selectedNode.id, { label: e.target.value })
                  }
                />
                {!isDimer && (
                  <div className="text-format-bar">
                    <button
                      className={`mini-icon-btn ${
                        (selectedNode.fontWeight || 'bold') === 'bold' ? 'active' : ''
                      }`}
                      title="Negrita"
                      onClick={() =>
                        updateNode(selectedNode.id, {
                          fontWeight:
                            (selectedNode.fontWeight || 'bold') === 'bold'
                              ? 'normal'
                              : 'bold',
                        })
                      }
                    >
                      <Bold size={13} />
                    </button>
                    <button
                      className={`mini-icon-btn ${
                        selectedNode.fontStyle === 'italic' ? 'active' : ''
                      }`}
                      title="Cursiva"
                      onClick={() =>
                        updateNode(selectedNode.id, {
                          fontStyle:
                            selectedNode.fontStyle === 'italic' ? 'normal' : 'italic',
                        })
                      }
                    >
                      <Italic size={13} />
                    </button>
                    <button
                      className={`mini-icon-btn ${
                        selectedNode.textUnderline ? 'active' : ''
                      }`}
                      title="Subrayado"
                      onClick={() =>
                        updateNode(selectedNode.id, {
                          textUnderline: !selectedNode.textUnderline,
                        })
                      }
                    >
                      <Underline size={13} />
                    </button>
                    <button
                      className={`mini-icon-btn ${
                        selectedNode.textStrikethrough ? 'active' : ''
                      }`}
                      title="Tachado"
                      onClick={() =>
                        updateNode(selectedNode.id, {
                          textStrikethrough: !selectedNode.textStrikethrough,
                        })
                      }
                    >
                      <Strikethrough size={13} />
                    </button>

                    <span className="fmt-sep" />

                    <button
                      className={`mini-icon-btn ${
                        selectedNode.textAlign === 'left' ? 'active' : ''
                      }`}
                      title="Alinear texto a la izquierda"
                      onClick={() =>
                        updateNode(selectedNode.id, { textAlign: 'left' })
                      }
                    >
                      <AlignLeft size={13} />
                    </button>
                    <button
                      className={`mini-icon-btn ${
                        (selectedNode.textAlign || 'center') === 'center' ? 'active' : ''
                      }`}
                      title="Centrar texto"
                      onClick={() =>
                        updateNode(selectedNode.id, { textAlign: 'center' })
                      }
                    >
                      <AlignCenter size={13} />
                    </button>
                    <button
                      className={`mini-icon-btn ${
                        selectedNode.textAlign === 'right' ? 'active' : ''
                      }`}
                      title="Alinear texto a la derecha"
                      onClick={() =>
                        updateNode(selectedNode.id, { textAlign: 'right' })
                      }
                    >
                      <AlignRight size={13} />
                    </button>

                    <span className="fmt-sep" />

                    <button
                      className="mini-icon-btn"
                      title="Subíndice (selecciona texto o inserta _{2})"
                      onClick={() => {
                        const ta = labelTextareaRef.current;
                        const txt = selectedNode.label;
                        const s = ta?.selectionStart ?? txt.length;
                        const e = ta?.selectionEnd ?? txt.length;
                        const chosen = txt.slice(s, e) || '2';
                        const next = `${txt.slice(0, s)}_{${chosen}}${txt.slice(e)}`;
                        updateNode(selectedNode.id, { label: next });
                      }}
                    >
                      <Subscript size={13} />
                    </button>
                    <button
                      className="mini-icon-btn"
                      title="Superíndice (selecciona texto o inserta ^{2+})"
                      onClick={() => {
                        const ta = labelTextareaRef.current;
                        const txt = selectedNode.label;
                        const s = ta?.selectionStart ?? txt.length;
                        const e = ta?.selectionEnd ?? txt.length;
                        const chosen = txt.slice(s, e) || '2+';
                        const next = `${txt.slice(0, s)}^{${chosen}}${txt.slice(e)}`;
                        updateNode(selectedNode.id, { label: next });
                      }}
                    >
                      <Superscript size={13} />
                    </button>
                  </div>
                )}
              </div>

              {!isDimer && (
                <div className="field-group">
                  <label>Subtítulo / Fórmula</label>
                  <input
                    type="text"
                    placeholder="Ej. Ser473 · Thr308 o C₆H₁₂O₆"
                    value={selectedNode.subtitle || ''}
                    onChange={(e) =>
                      updateNode(selectedNode.id, { subtitle: e.target.value })
                    }
                  />
                </div>
              )}

              <div className="field-row-2">
                <div className="field-group">
                  <label>Categoría</label>
                  <select
                    value={selectedNode.kind}
                    onChange={(e) =>
                      updateNode(selectedNode.id, {
                        kind: e.target.value as NodeKind,
                      })
                    }
                  >
                    <option value="metabolite">Proteína / Metabolito</option>
                    <option value="receptor">Receptor</option>
                    <option value="enzyme">Quinasa / Enzima / Switch</option>
                    <option value="cofactor">Cofactor</option>
                    <option value="regulator">Regulador</option>
                    <option value="outcome">Resultado (óvalo)</option>
                    <option value="shape">Figura geométrica</option>
                    <option value="circuit">Componente circuito</option>
                  </select>
                </div>

                <div className="field-group">
                  <label>Paso (Slide)</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={selectedNode.step}
                    onChange={(e) =>
                      updateNode(selectedNode.id, {
                        step: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                  />
                </div>
              </div>

              {selectedNode.kind !== 'receptor' && !isDimer && (
                <div className="field-group">
                  <label>Geometría / Forma</label>
                  <select
                    value={selectedNode.shape || 'auto'}
                    onChange={(e) =>
                      updateNode(selectedNode.id, {
                        shape: e.target.value as ShapeKind,
                      })
                    }
                  >
                    <option value="auto">Automática (según categoría)</option>
                    <optgroup label="Formas básicas">
                      <option value="textbox">Texto libre</option>
                      <option value="rect">Rectángulo / Cuadrado</option>
                      <option value="rounded">Rectángulo redondeado</option>
                      <option value="pill">Cápsula</option>
                      <option value="circle">Círculo</option>
                      <option value="ellipse">Óvalo / Elipse</option>
                      <option value="pie-270">Sector 3/4 (270°)</option>
                      <option value="pie-90">Cuarto de círculo (90°)</option>
                      <option value="ring">Anillo / Plásmido</option>
                      <option value="ring-notch">Anillo abierto</option>
                      <option value="triangle">Triángulo</option>
                      <option value="right-triangle">Triángulo rectángulo</option>
                      <option value="diamond">Rombo</option>
                      <option value="pentagon">Pentágono</option>
                      <option value="hexagon">Hexágono</option>
                      <option value="octagon">Octágono</option>
                      <option value="parallelogram">Paralelogramo</option>
                      <option value="trapezoid">Trapecio</option>
                      <option value="star">Estrella (5 puntas)</option>
                      <option value="star-4">Destello (4 puntas)</option>
                      <option value="star-6">Estrella (6 puntas)</option>
                      <option value="starburst">Estallido (12 puntas)</option>
                      <option value="plus">Cruz (+)</option>
                      <option value="arch-top">Arco superior</option>
                      <option value="arch-bottom">Arco inferior</option>
                      <option value="block-arrow">Flecha bloque</option>
                      <option value="double-arrow">Flecha doble</option>
                      <option value="chevron">Chevrón</option>
                      <option value="double-chevron">Doble chevrón</option>
                      <option value="pentagon-arrow">Flecha pentagonal</option>
                      <option value="double-point">Bloque doble punta</option>
                      <option value="cloud">Nube</option>
                      <option value="callout">Nota / Bocadillo</option>
                      <option value="cylinder">Cilindro / Canal</option>
                    </optgroup>
                    <optgroup label="Callouts / Zoom científico">
                      <option value="callout-zoom-cone-circle">Cono sombreado + Círculo</option>
                      <option value="callout-zoom-point-circle">Cono punteado + Círculo (diagonal)</option>
                      <option value="callout-zoom-point-circle-center">Zoom simétrico + Círculo</option>
                      <option value="callout-zoom-circle-circle">Círculo a Círculo (punteado)</option>
                      <option value="callout-zoom-circle-circle-shaded">Círculo a Círculo (sombreado)</option>
                      <option value="callout-zoom-cone-square">Cono sombreado + Cuadrado</option>
                      <option value="callout-zoom-point-square">Cono punteado + Cuadrado</option>
                      <option value="callout-zoom-square-square">Cuadrado a Cuadrado (punteado)</option>
                      <option value="callout-zoom-point-rounded">Zoom punteado + Panel redondeado</option>
                      <option value="callout-pin-circle">Puntero + Círculo</option>
                      <option value="callout-pin-square">Puntero + Cuadrado</option>
                      <option value="callout-pin-bent-circle">Puntero angular + Círculo</option>
                    </optgroup>
                    <optgroup label="Corchetes, Ciclos y Bifurcaciones">
                      <option value="bracket-square">Corchete [</option>
                      <option value="bracket-round">Paréntesis (</option>
                      <option value="bracket-curly">Llave {'{'}</option>
                      <option value="bracket-fork-2">Llave 2 ramas</option>
                      <option value="bracket-fork-3">Llave 3 ramas</option>
                      <option value="cycle-270">Ciclo circular 270°</option>
                      <option value="cycle-2">Ciclo 2 flechas</option>
                      <option value="cycle-3">Ciclo 3 flechas</option>
                      <option value="cycle-loop">Bucle feedback</option>
                      <option value="fork-arrow-2">Bifurcación 1→2</option>
                      <option value="fork-arrow-3">Bifurcación 1→3</option>
                      <option value="merge-arrow-2">Convergencia 2→1</option>
                      <option value="merge-arrow-3">Convergencia 3→1</option>
                      <option value="line-wave">Onda sinusoidal</option>
                      <option value="line-bell">Curva campana</option>
                      <option value="line-arch">Arco en U</option>
                      <option value="line-neuron">Conexión sináptica</option>
                    </optgroup>
                    <optgroup label="Membranas y Fosfolípidos">
                      <option value="bio-membrane-flat">Bicapa Lipídica (plana)</option>
                      <option value="bio-membrane-curved">Membrana Curva (arco)</option>
                      <option value="bio-membrane-circle">Membrana Circular / Liposoma</option>
                      <option value="bio-membrane-invagination">Endocitosis / Invaginación</option>
                      <option value="bio-membrane-raft">Balsa Lipídica (Lipid Raft)</option>
                      <option value="bio-membrane-pore">Bicapa con Canal / Poro</option>
                      <option value="bio-phospholipid">Fosfolípido (detalle)</option>
                      <option value="bio-cholesterol">Colesterol</option>
                    </optgroup>
                    <optgroup label="Receptores">
                      <option value="bio-gpcr">Receptor GPCR (7-TM)</option>
                      <option value="bio-ion-channel">Canal Iónico</option>
                      <option value="bio-tnfr">Receptor TNFR / TLR</option>
                      <option value="bio-cytokine">Receptor Citoquina</option>
                      <option value="bio-antibody">Anticuerpo (IgG)</option>
                    </optgroup>
                    <optgroup label="Células y Organelos">
                      <option value="bio-cell-eukaryote">Célula Eucariota</option>
                      <option value="bio-cell-bacteria">Bacteria (Bacilo)</option>
                      <option value="bio-cell-neuron">Neurona</option>
                      <option value="bio-cell-immune">Célula Inmune / Macrófago</option>
                      <option value="bio-nucleus">Núcleo Celular</option>
                      <option value="bio-mitochondria">Mitocondria</option>
                      <option value="bio-vesicle">Vesícula / Endosoma</option>
                      <option value="bio-dna">Doble Hélice ADN</option>
                      <option value="bio-ribosome">Ribosoma</option>
                      <option value="bio-virus">Partícula Viral</option>
                    </optgroup>
                    <optgroup label="Circuitos eléctricos">
                      <option value="circuit-battery">Fuente DC / Batería</option>
                      <option value="circuit-resistor">Resistencia (R)</option>
                      <option value="circuit-capacitor">Capacitor (C)</option>
                      <option value="circuit-inductor">Inductor (L)</option>
                      <option value="circuit-diode">Diodo</option>
                      <option value="circuit-led">Diodo LED</option>
                      <option value="circuit-switch">Interruptor (Switch)</option>
                      <option value="circuit-ground">Tierra (GND)</option>
                    </optgroup>
                    {selectedNode.customGraphic && (
                      <option value="custom-image">Forma importada</option>
                    )}
                  </select>
                </div>
              )}

              <div className="field-row-2">
                <div className="field-group">
                  <label>Ancho ({selectedNode.width}px)</label>
                  <input
                    type="range"
                    min={28}
                    max={isZoomCalloutShape(selectedNode.shape) ? 560 : 360}
                    value={selectedNode.width}
                    onChange={(e) =>
                      updateNode(
                        selectedNode.id,
                        { width: Number(e.target.value) },
                        false
                      )
                    }
                  />
                </div>
                <div className="field-group">
                  <label>Alto ({selectedNode.height}px)</label>
                  <input
                    type="range"
                    min={24}
                    max={isZoomCalloutShape(selectedNode.shape) ? 420 : 280}
                    value={selectedNode.height}
                    onChange={(e) =>
                      updateNode(
                        selectedNode.id,
                        { height: Number(e.target.value) },
                        false
                      )
                    }
                  />
                </div>
              </div>

              {(selectedNode.shape === 'rect' ||
                selectedNode.shape === 'rounded' ||
                selectedNode.shape === 'callout-zoom-cone-square' ||
                selectedNode.shape === 'callout-zoom-point-square' ||
                selectedNode.shape === 'callout-zoom-square-square' ||
                selectedNode.shape === 'callout-zoom-point-rounded' ||
                selectedNode.shape === 'callout-pin-square' ||
                (!selectedNode.shape &&
                  selectedNode.kind !== 'outcome' &&
                  selectedNode.kind !== 'receptor')) && (
                <div className="field-group">
                  <label>
                    Redondez esquinas ({selectedNode.cornerRadius ?? 10}px)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={Math.round(Math.min(selectedNode.width, selectedNode.height) / 2)}
                    value={selectedNode.cornerRadius ?? 10}
                    onChange={(e) =>
                      updateNode(
                        selectedNode.id,
                        { cornerRadius: Number(e.target.value) },
                        false
                      )
                    }
                  />
                </div>
              )}

              {isMembraneShape(selectedNode.shape) && (
                <div className="format-section">
                  <div className="format-section-head">
                    <span className="format-section-title">
                      <Waves size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                      Fluidez de Membrana
                    </span>
                  </div>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.membraneFluid)}
                      onChange={(e) =>
                        updateNode(selectedNode.id, {
                          membraneFluid: e.target.checked,
                          membraneFluidSpeed: selectedNode.membraneFluidSpeed ?? 1,
                        })
                      }
                    />
                    <span>Movimiento fluido de fosfolípidos</span>
                  </label>
                  {selectedNode.membraneFluid && (
                    <div className="field-group">
                      <label>
                        Velocidad ({(selectedNode.membraneFluidSpeed ?? 1).toFixed(1)}×)
                      </label>
                      <input
                        type="range"
                        min={0.3}
                        max={2.5}
                        step={0.1}
                        value={selectedNode.membraneFluidSpeed ?? 1}
                        onChange={(e) =>
                          updateNode(
                            selectedNode.id,
                            { membraneFluidSpeed: Number(e.target.value) },
                            false
                          )
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Transform: Rotate & Mirror */}
              <div className="format-section">
                <div className="format-section-head">
                  <span className="format-section-title">Rotar y Espejo</span>
                  <span className="small-muted">{selectedNode.rotation || 0}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={15}
                  value={((selectedNode.rotation || 0) % 360 + 360) % 360}
                  onChange={(e) =>
                    updateNode(
                      selectedNode.id,
                      { rotation: Number(e.target.value) },
                      false
                    )
                  }
                />
                <div className="action-icon-bar">
                  <button
                    className="mini-action-btn"
                    onClick={() =>
                      updateNode(selectedNode.id, {
                        rotation: (((selectedNode.rotation || 0) - 90) % 360 + 360) % 360,
                      })
                    }
                    title="Rotar 90° a la izquierda"
                  >
                    <RotateCcw size={13} />
                    <span>−90°</span>
                  </button>
                  <button
                    className="mini-action-btn"
                    onClick={() =>
                      updateNode(selectedNode.id, {
                        rotation: ((selectedNode.rotation || 0) + 90) % 360,
                      })
                    }
                    title="Rotar 90° a la derecha"
                  >
                    <RotateCw size={13} />
                    <span>+90°</span>
                  </button>
                  <button
                    className={`mini-action-btn ${selectedNode.flipX ? 'active' : ''}`}
                    onClick={() =>
                      updateNode(selectedNode.id, { flipX: !selectedNode.flipX })
                    }
                    title="Voltear en espejo horizontal"
                  >
                    <FlipHorizontal2 size={13} />
                    <span>Esp. H</span>
                  </button>
                  <button
                    className={`mini-action-btn ${selectedNode.flipY ? 'active' : ''}`}
                    onClick={() =>
                      updateNode(selectedNode.id, { flipY: !selectedNode.flipY })
                    }
                    title="Voltear en espejo vertical"
                  >
                    <FlipVertical2 size={13} />
                    <span>Esp. V</span>
                  </button>
                </div>
              </div>

              {/* Align & Arrange */}
              <div className="format-section">
                <div className="format-section-head">
                  <span className="format-section-title">Alinear</span>
                  <span className="small-muted">
                    {selectedNodeIds.length > 1
                      ? `${selectedNodeIds.length} nodos (Shift+Clic)`
                      : 'Al lienzo (Shift+Clic multi)'}
                  </span>
                </div>
                <div className="align-icon-grid">
                  <button
                    className="mini-icon-btn"
                    onClick={() => onAlignNodes('left')}
                    title="Alinear a la izquierda"
                  >
                    <AlignStartVertical size={14} />
                  </button>
                  <button
                    className="mini-icon-btn"
                    onClick={() => onAlignNodes('center-h')}
                    title="Centrar horizontalmente"
                  >
                    <AlignCenterVertical size={14} />
                  </button>
                  <button
                    className="mini-icon-btn"
                    onClick={() => onAlignNodes('right')}
                    title="Alinear a la derecha"
                  >
                    <AlignEndVertical size={14} />
                  </button>
                  <button
                    className="mini-icon-btn"
                    onClick={() => onAlignNodes('top')}
                    title="Alinear arriba"
                  >
                    <AlignStartHorizontal size={14} />
                  </button>
                  <button
                    className="mini-icon-btn"
                    onClick={() => onAlignNodes('center-v')}
                    title="Centrar verticalmente"
                  >
                    <AlignCenterHorizontal size={14} />
                  </button>
                  <button
                    className="mini-icon-btn"
                    onClick={() => onAlignNodes('bottom')}
                    title="Alinear abajo"
                  >
                    <AlignEndHorizontal size={14} />
                  </button>
                </div>

                <div className="format-section-title" style={{ marginTop: 4 }}>
                  Organizar (Arrange)
                </div>
                <div className="action-icon-bar">
                  <button
                    className="mini-action-btn"
                    onClick={() => onArrangeNode(selectedNode.id, 'front')}
                    title="Traer al frente"
                  >
                    <ArrowUpToLine size={12} />
                    <span>Frente</span>
                  </button>
                  <button
                    className="mini-action-btn"
                    onClick={() => onArrangeNode(selectedNode.id, 'forward')}
                    title="Traer adelante"
                  >
                    <ArrowUp size={12} />
                    <span>Subir</span>
                  </button>
                  <button
                    className="mini-action-btn"
                    onClick={() => onArrangeNode(selectedNode.id, 'backward')}
                    title="Enviar atrás"
                  >
                    <ArrowDown size={12} />
                    <span>Bajar</span>
                  </button>
                  <button
                    className="mini-action-btn"
                    onClick={() => onArrangeNode(selectedNode.id, 'back')}
                    title="Enviar al fondo"
                  >
                    <ArrowDownToLine size={12} />
                    <span>Fondo</span>
                  </button>
                </div>
              </div>

              {/* Emphasis / Zoom */}
              <div className="format-section">
                <div className="format-section-head">
                  <span className="format-section-title">Énfasis / Zoom</span>
                </div>
                <div className="action-icon-bar">
                  <button
                    className="chip-btn primary-chip full-btn"
                    onClick={onFocusSelection}
                  >
                    <Focus size={13} />
                    <span>Enfocar selección</span>
                  </button>
                  {project.focusRegion && (
                    <button
                      className="chip-btn"
                      onClick={onClearFocus}
                      title="Volver a vista completa"
                    >
                      Quitar
                    </button>
                  )}
                </div>
                {project.focusRegion && (
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={Boolean(project.focusRegion.dimOutside)}
                      onChange={(e) =>
                        onChangeProject(
                          (prev) =>
                            prev.focusRegion
                              ? {
                                  ...prev,
                                  focusRegion: {
                                    ...prev.focusRegion,
                                    dimOutside: e.target.checked,
                                  },
                                }
                              : prev,
                          true
                        )
                      }
                    />
                    <span>Atenuar el resto de la ruta (foco)</span>
                  </label>
                )}
              </div>

              <div className="format-section">
                <div className="format-section-title">Tipografía</div>
                <div className="field-group">
                  <label>Fuente</label>
                  <select
                    value={selectedNode.fontFamily || ''}
                    onChange={(e) =>
                      updateNode(selectedNode.id, {
                        fontFamily: e.target.value || undefined,
                      })
                    }
                  >
                    <option value="">Heredar fuente global</option>
                    {ACADEMIC_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field-row-2">
                  <div className="field-group">
                    <label>Tamaño ({selectedNode.fontSize || 12}px)</label>
                    <input
                      type="range"
                      min={9}
                      max={24}
                      step={0.5}
                      value={selectedNode.fontSize || 12}
                      onChange={(e) =>
                        updateNode(
                          selectedNode.id,
                          { fontSize: Number(e.target.value) },
                          false
                        )
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Peso</label>
                    <select
                      value={selectedNode.fontWeight || 'bold'}
                      onChange={(e) =>
                        updateNode(selectedNode.id, {
                          fontWeight: e.target.value as
                            | 'normal'
                            | 'semibold'
                            | 'bold',
                        })
                      }
                    >
                      <option value="normal">Regular</option>
                      <option value="semibold">Semi</option>
                      <option value="bold">Negrita</option>
                    </select>
                  </div>
                </div>

                <div className="field-group">
                  <label>
                    Interlineado ({(selectedNode.lineHeight ?? 1.24).toFixed(2)}×)
                  </label>
                  <input
                    type="range"
                    min={1.0}
                    max={2.0}
                    step={0.05}
                    value={selectedNode.lineHeight ?? 1.24}
                    onChange={(e) =>
                      updateNode(
                        selectedNode.id,
                        { lineHeight: Number(e.target.value) },
                        false
                      )
                    }
                  />
                </div>

                <div className="field-row-2">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={selectedNode.fontStyle === 'italic'}
                      onChange={(e) =>
                        updateNode(selectedNode.id, {
                          fontStyle: e.target.checked ? 'italic' : 'normal',
                        })
                      }
                    />
                    <span>Cursiva (genes)</span>
                  </label>

                  <div className="inline-color-row">
                    <input
                      type="color"
                      className="color-input-mini"
                      value={selectedNode.textColor || '#1e293b'}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { textColor: e.target.value })
                      }
                    />
                    {selectedNode.textColor ? (
                      <button
                        className="link-mini-btn"
                        onClick={() =>
                          updateNode(selectedNode.id, { textColor: undefined })
                        }
                      >
                        Auto
                      </button>
                    ) : (
                      <span className="small-muted">Auto</span>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: RELLENO Y BORDE (POWERPOINT STYLE) */}
          {nodeTab === 'fill' && (
            <PowerPointFillEditor
              value={selectedNode}
              swatches={ACADEMIC_NODE_SWATCHES}
              onChange={(patch, rec) => updateNode(selectedNode.id, patch, rec)}
            />
          )}

          {/* TAB 3: ANIMACIÓN, ROLES Y EVENTOS MOLECULARES */}
          {nodeTab === 'anim' && (
            <>
              {/* 3-Role Transfer Card */}
              <div className="role-system-card">
                <div className="enzyme-sim-title">
                  <Send size={13} />
                  <span>Rol: Emisor · Vector · Receptor</span>
                </div>
                <div className="segmented-control role-seg">
                  {(
                    [
                      { id: 'none', label: 'Ninguno' },
                      { id: 'emitter', label: 'Emisor' },
                      { id: 'vector', label: 'Vector' },
                      { id: 'receptor', label: 'Receptor' },
                    ] as { id: ObjectRole; label: string }[]
                  ).map((r) => (
                    <button
                      key={r.id}
                      className={curRole === r.id ? 'active' : ''}
                      onClick={() =>
                        updateNode(selectedNode.id, {
                          role: r.id,
                          ...(r.id === 'vector'
                            ? {
                                vectorTrajectory:
                                  selectedNode.vectorTrajectory || 'arc',
                                vectorInteraction:
                                  selectedNode.vectorInteraction || 'dock',
                                vectorCount: selectedNode.vectorCount || 1,
                                eventDuration: selectedNode.eventDuration || 2.8,
                              }
                            : {}),
                        })
                      }
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                {curRole === 'emitter' && (
                  <div className="role-sub-box">
                    {outgoingVectors.map((v) => {
                      const rec = project.nodes.find((n) => n.id === v.receptorId);
                      return (
                        <div key={v.id} className="enzyme-quick-item">
                          <button
                            className="enzyme-name-btn"
                            onClick={() => onSelect({ type: 'node', id: v.id })}
                          >
                            {v.label} → {rec ? rec.label.replace('\n', ' ') : 'Sin receptor'}
                          </button>
                          <span className="pill-mini pill-blue">Vector</span>
                        </div>
                      );
                    })}
                    <button
                      className="chip-btn primary-chip full-btn"
                      onClick={() =>
                        createLinkedVector({ emitterId: selectedNode.id })
                      }
                    >
                      <Plus size={13} />
                      <span>Enviar Vector desde aquí</span>
                    </button>
                  </div>
                )}

                {curRole === 'receptor' && (
                  <div className="role-sub-box">
                    {incomingVectors.map((v) => {
                      const em = project.nodes.find((n) => n.id === v.emitterId);
                      return (
                        <div key={v.id} className="enzyme-quick-item">
                          <button
                            className="enzyme-name-btn"
                            onClick={() => onSelect({ type: 'node', id: v.id })}
                          >
                            {em ? em.label.replace('\n', ' ') : 'Sin emisor'} → {v.label}
                          </button>
                          <span className="pill-mini pill-blue">Vector</span>
                        </div>
                      );
                    })}
                    <button
                      className="chip-btn primary-chip full-btn"
                      onClick={() =>
                        createLinkedVector({ receptorId: selectedNode.id })
                      }
                    >
                      <Plus size={13} />
                      <span>Recibir Vector aquí</span>
                    </button>
                  </div>
                )}

                {isVectorRole && (
                  <div className="role-sub-box">
                    <div className="field-group">
                      <label>Emisor (A)</label>
                      <select
                        value={selectedNode.emitterId || ''}
                        onChange={(e) =>
                          assignVectorEndpoint('emitterId', e.target.value)
                        }
                      >
                        <option value="">— Elegir Emisor —</option>
                        {emittersFirst.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.role === 'emitter' ? '[E] ' : ''}
                            {n.label.replace('\n', ' ')}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field-group">
                      <label>Receptor (B)</label>
                      <select
                        value={selectedNode.receptorId || ''}
                        onChange={(e) =>
                          assignVectorEndpoint('receptorId', e.target.value)
                        }
                      >
                        <option value="">— Elegir Receptor —</option>
                        {receptorsFirst.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.role === 'receptor' ? '[R] ' : ''}
                            {n.label.replace('\n', ' ')}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cargo-preset-row">
                      {VECTOR_CARGO_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          className={`cargo-chip ${
                            selectedNode.label === p.label ? 'active' : ''
                          }`}
                          onClick={() =>
                            updateNode(selectedNode.id, {
                              label: p.label,
                              color: p.color,
                            })
                          }
                        >
                          <span
                            className="cargo-dot"
                            style={{ backgroundColor: p.color }}
                          />
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <div className="field-row-2">
                      <div className="field-group">
                        <label>Trayectoria</label>
                        <select
                          value={selectedNode.vectorTrajectory || 'arc'}
                          onChange={(e) =>
                            updateNode(selectedNode.id, {
                              vectorTrajectory: e.target.value as VectorTrajectory,
                            })
                          }
                        >
                          {VECTOR_TRAJECTORIES.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field-group">
                        <label>Interacción</label>
                        <select
                          value={selectedNode.vectorInteraction || 'dock'}
                          onChange={(e) =>
                            updateNode(selectedNode.id, {
                              vectorInteraction: e.target.value as VectorInteraction,
                            })
                          }
                        >
                          {VECTOR_INTERACTIONS.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="field-group">
                      <label>Cantidad</label>
                      <div className="segmented-control full-seg">
                        {([1, 2, 3] as PhosphateLevel[]).map((cnt) => (
                          <button
                            key={cnt}
                            className={
                              (selectedNode.vectorCount || 1) === cnt ? 'active' : ''
                            }
                            onClick={() =>
                              updateNode(selectedNode.id, { vectorCount: cnt })
                            }
                          >
                            {cnt === 1 ? '1× Mono' : cnt === 2 ? '2× Di' : '3× Tri'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="field-group">
                      <label>
                        Duración ({(selectedNode.eventDuration || 2.8).toFixed(1)}s)
                      </label>
                      <input
                        type="range"
                        min={1.0}
                        max={6.5}
                        step={0.2}
                        value={selectedNode.eventDuration || 2.8}
                        onChange={(e) =>
                          updateNode(selectedNode.id, {
                            eventDuration: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Molecular Events (when not a mobile vector) */}
              {!isVectorRole && (
                <div className="molecular-events-card">
                  <div className="enzyme-sim-title">
                    <Atom size={14} />
                    <span>Evento Molecular Animado</span>
                  </div>
                  <div className="mol-event-grid">
                    {MOLECULAR_EVENTS.map((ev) => (
                      <button
                        key={ev.id}
                        className={`mol-event-btn ${curEvent === ev.id ? 'active' : ''}`}
                        onClick={() => applyMolecularEvent(ev.id)}
                      >
                        {ev.label}
                      </button>
                    ))}
                  </div>

                  {isPhosphateEv && (
                    <div className="dimer-partner-box">
                      <div className="field-group">
                        <label>Grado de fosforilación</label>
                        <div className="segmented-control full-seg">
                          {([1, 2, 3] as PhosphateLevel[]).map((lvl) => (
                            <button
                              key={lvl}
                              className={curPhosphateCount === lvl ? 'active' : ''}
                              onClick={() =>
                                updateNode(selectedNode.id, { phosphateCount: lvl })
                              }
                            >
                              {lvl === 1 ? 'Mono (1P)' : lvl === 2 ? 'Di (2P)' : 'Tri (3P)'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {isDimer && (
                    <div className="dimer-partner-box">
                      <div className="field-group">
                        <label>Subunidad B</label>
                        <input
                          type="text"
                          value={selectedNode.partnerLabel || ''}
                          onChange={(e) =>
                            updateNode(selectedNode.id, {
                              partnerLabel: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="inline-color-row">
                        <span className="small-muted">Color B:</span>
                        <input
                          type="color"
                          className="color-input-mini"
                          value={selectedNode.partnerColor || selectedNode.color}
                          onChange={(e) =>
                            updateNode(selectedNode.id, {
                              partnerColor: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}

                  {curEvent !== 'none' && (
                    <div className="field-group">
                      <label>
                        Ciclo ({(selectedNode.eventDuration || 3.2).toFixed(1)}s)
                      </label>
                      <input
                        type="range"
                        min={1.2}
                        max={7.5}
                        step={0.2}
                        value={selectedNode.eventDuration || 3.2}
                        onChange={(e) =>
                          updateNode(selectedNode.id, {
                            eventDuration: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {!isVectorRole && (
                <div className="field-row-2">
                  <div className="field-group">
                    <label>PTM fija</label>
                    <select
                      value={selectedNode.ptm || 'none'}
                      onChange={(e) =>
                        updateNode(selectedNode.id, {
                          ptm: e.target.value as PtmBadge,
                        })
                      }
                    >
                      {PTM_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field-group">
                    <label>Movimiento</label>
                    <select
                      value={selectedNode.animation}
                      onChange={(e) =>
                        updateNode(selectedNode.id, {
                          animation: e.target.value as NodeAnimation,
                        })
                      }
                    >
                      <option value="none">Estático</option>
                      <option value="pulse">Pulso</option>
                      <option value="highlight">Resaltado</option>
                      <option value="float">Flotación</option>
                    </select>
                  </div>
                </div>
              )}

              {selectedNode.kind === 'enzyme' && (
                <div className="enzyme-sim-card">
                  <div className="enzyme-sim-title">
                    <Activity size={14} />
                    <span>Actividad ({selectedNode.inhibited ? 0 : selectedNode.activity ?? 100}%)</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    disabled={Boolean(selectedNode.inhibited)}
                    value={selectedNode.activity ?? 100}
                    onChange={(e) =>
                      updateNode(selectedNode.id, { activity: Number(e.target.value) })
                    }
                  />
                  <button
                    className={`btn-toggle-inhibit ${
                      selectedNode.inhibited ? 'inhibited' : ''
                    }`}
                    onClick={() =>
                      updateNode(selectedNode.id, {
                        inhibited: !selectedNode.inhibited,
                      })
                    }
                  >
                    <ShieldBan size={14} />
                    {selectedNode.inhibited ? 'Restaurar (100%)' : 'Inhibir (0%)'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    );
  }

  // ==================== 4. EDGE INSPECTOR ====================
  if (selectedEdge) {
    const isConnectedEdge = Boolean(selectedEdge.sourceId || selectedEdge.targetId);
    const detachEdgeEndpoints = () => {
      const nMap = new Map(project.nodes.map((n) => [n.id, n]));
      const eps = resolveEdgeEndpoints(selectedEdge, nMap);
      if (!eps) return;
      const g = computeEdgeGeometry(eps.source, eps.target, selectedEdge);
      updateEdge(selectedEdge.id, {
        sourceId: '',
        targetId: '',
        sourcePoint: { x: Math.round(g.startX), y: Math.round(g.startY) },
        targetPoint: { x: Math.round(g.endX), y: Math.round(g.endY) },
      });
    };

    return (
      <aside className="inspector-panel">
        <div className="inspector-header">
          <div className="inspector-title">
            <GitBranch size={15} className="accent-icon" />
            <span>{isConnectedEdge ? 'Flecha / Conector' : 'Línea / Flecha libre'}</span>
          </div>
          <div className="inspector-header-actions">
            <button
              className="icon-btn"
              onClick={() =>
                updateEdge(selectedEdge.id, {
                  sourceId: selectedEdge.targetId,
                  targetId: selectedEdge.sourceId,
                  sourcePoint: selectedEdge.targetPoint
                    ? { ...selectedEdge.targetPoint }
                    : undefined,
                  targetPoint: selectedEdge.sourcePoint
                    ? { ...selectedEdge.sourcePoint }
                    : undefined,
                  curveOffset: -selectedEdge.curveOffset,
                })
              }
              title="Invertir sentido"
            >
              <ArrowLeftRight size={14} />
            </button>
            <button
              className="icon-btn danger"
              onClick={() => deleteEdge(selectedEdge.id)}
              title="Eliminar"
            >
              <Trash2 size={14} />
            </button>
            {renderCollapseBtn()}
          </div>
        </div>

        <div className="inspector-body">
          <div className="edge-mode-row">
            {isConnectedEdge ? (
              <>
                <span className="small-muted">Anclada a objeto</span>
                <button
                  type="button"
                  className="mini-action-btn"
                  onClick={detachEdgeEndpoints}
                  title="Desanclar de los nodos para mover extremos libremente"
                >
                  Liberar extremos
                </button>
              </>
            ) : (
              <span className="small-muted">
                Línea libre · Arrastra los puntos verde/azul o el cuerpo (Shift: 45°)
              </span>
            )}
          </div>

          <div className="field-group">
            <label>Etiqueta</label>
            <input
              type="text"
              placeholder="Ej. PIP₂ → PIP₃"
              value={selectedEdge.label || ''}
              onChange={(e) => updateEdge(selectedEdge.id, { label: e.target.value })}
            />
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label>Notación</label>
              <select
                value={selectedEdge.kind}
                onChange={(e) =>
                  updateEdge(selectedEdge.id, { kind: e.target.value as EdgeKind })
                }
              >
                <option value="irreversible">Directa (→)</option>
                <option value="reversible">Reversible (⇌)</option>
                <option value="inhibition">Inhibición (⊣)</option>
                <option value="indirect">Indirecta (⋯→)</option>
                <option value="activation">Activación (+)</option>
                <option value="cofactor">Cofactor</option>
              </select>
            </div>
            <div className="field-group">
              <label>Paso (Slide)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={selectedEdge.step}
                onChange={(e) =>
                  updateEdge(selectedEdge.id, {
                    step: Math.max(1, Number(e.target.value) || 1),
                  })
                }
              />
            </div>
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label>Trazado de línea</label>
              <select
                value={selectedEdge.lineStyle || 'curved'}
                onChange={(e) =>
                  updateEdge(selectedEdge.id, {
                    lineStyle: e.target.value as EdgeLineStyle,
                  })
                }
              >
                <option value="curved">Curva suave</option>
                <option value="straight">Línea recta</option>
                <option value="elbow">Ortogonal 90° (recto)</option>
                <option value="elbow-rounded">Ortogonal 90° (suave)</option>
                <option value="wave">Onda sinusoidal</option>
              </select>
            </div>
            <div className="field-group">
              <label>Trazo</label>
              <select
                value={selectedEdge.strokeStyle || ''}
                onChange={(e) => {
                  const val = (e.target.value || undefined) as
                    | EdgeStrokeStyle
                    | undefined;
                  updateEdge(selectedEdge.id, {
                    strokeStyle: val,
                    ...(val === 'dashed'
                      ? {
                          dashLength: selectedEdge.dashLength ?? 6,
                          dashGap: selectedEdge.dashGap ?? 4,
                        }
                      : val === 'dotted'
                      ? {
                          dashLength: selectedEdge.dashLength ?? 2,
                          dashGap: selectedEdge.dashGap ?? 3.5,
                        }
                      : val === 'long-dash'
                      ? {
                          dashLength: selectedEdge.dashLength ?? 12,
                          dashGap: selectedEdge.dashGap ?? 5,
                        }
                      : {}),
                  });
                }}
              >
                <option value="">Automático</option>
                <option value="solid">Continua (───)</option>
                <option value="dashed">Discontinua (- - -)</option>
                <option value="dotted">Punteada (⋯⋯)</option>
                <option value="long-dash">Guion largo (— —)</option>
              </select>
            </div>
          </div>

          {(selectedEdge.strokeStyle === 'dashed' ||
            selectedEdge.strokeStyle === 'dotted' ||
            selectedEdge.strokeStyle === 'long-dash' ||
            (!selectedEdge.strokeStyle &&
              (selectedEdge.kind === 'indirect' ||
                selectedEdge.kind === 'activation' ||
                selectedEdge.kind === 'inhibition'))) && (
            <div className="dash-custom-box">
              <svg viewBox="0 0 220 14" className="dash-preview-svg">
                <line
                  x1="4"
                  y1="7"
                  x2="216"
                  y2="7"
                  stroke={selectedEdge.color}
                  strokeWidth={Math.min(4, selectedEdge.strokeWidth)}
                  strokeDasharray={`${selectedEdge.dashLength ?? 6} ${
                    selectedEdge.dashGap ?? 4
                  }`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="field-row-2">
                <div className="field-group">
                  <label>Largo guion ({selectedEdge.dashLength ?? 6}px)</label>
                  <input
                    type="range"
                    min={1}
                    max={24}
                    step={1}
                    value={selectedEdge.dashLength ?? 6}
                    onChange={(e) =>
                      updateEdge(
                        selectedEdge.id,
                        {
                          strokeStyle: selectedEdge.strokeStyle || 'dashed',
                          dashLength: Number(e.target.value),
                        },
                        false
                      )
                    }
                  />
                </div>
                <div className="field-group">
                  <label>Separación ({selectedEdge.dashGap ?? 4}px)</label>
                  <input
                    type="range"
                    min={1}
                    max={24}
                    step={1}
                    value={selectedEdge.dashGap ?? 4}
                    onChange={(e) =>
                      updateEdge(
                        selectedEdge.id,
                        {
                          strokeStyle: selectedEdge.strokeStyle || 'dashed',
                          dashGap: Number(e.target.value),
                        },
                        false
                      )
                    }
                  />
                </div>
              </div>
            </div>
          )}

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={Boolean(selectedEdge.fadedStart)}
              onChange={(e) =>
                updateEdge(selectedEdge.id, { fadedStart: e.target.checked })
              }
            />
            <span>Desvanecer inicio de línea (estilo BioRender)</span>
          </label>

          <div className="field-row-2">
            <div className="field-group">
              <label>Punta inicio</label>
              <select
                value={
                  selectedEdge.startMarker ??
                  (selectedEdge.kind === 'reversible' ? 'arrow' : 'none')
                }
                onChange={(e) =>
                  updateEdge(selectedEdge.id, {
                    startMarker: e.target.value as EdgeMarkerKind,
                  })
                }
              >
                <option value="none">Sin punta</option>
                <option value="arrow">Flecha (◂)</option>
                <option value="open-arrow">Flecha abierta (&lt;)</option>
                <option value="diamond">Rombo (◆)</option>
                <option value="circle">Círculo (●)</option>
                <option value="tbar">Inhibición (⊢)</option>
              </select>
            </div>
            <div className="field-group">
              <label>Punta final</label>
              <select
                value={
                  selectedEdge.endMarker ??
                  (selectedEdge.kind === 'inhibition' ? 'tbar' : 'arrow')
                }
                onChange={(e) =>
                  updateEdge(selectedEdge.id, {
                    endMarker: e.target.value as EdgeMarkerKind,
                  })
                }
              >
                <option value="none">Sin punta (línea)</option>
                <option value="arrow">Flecha (▸)</option>
                <option value="open-arrow">Flecha abierta (&gt;)</option>
                <option value="diamond">Rombo (◆)</option>
                <option value="circle">Círculo (●)</option>
                <option value="tbar">Inhibición (⊣)</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <label>Animación de flujo</label>
            <select
              value={selectedEdge.animation}
              onChange={(e) =>
                updateEdge(selectedEdge.id, {
                  animation: e.target.value as EdgeAnimation,
                })
              }
            >
              <option value="particles">Marcadores de señal</option>
              <option value="dash">Trazo animado</option>
              <option value="both">Marcadores + trazo</option>
              <option value="none">Estática</option>
            </select>
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label>Velocidad ({selectedEdge.speed.toFixed(1)}×)</label>
              <input
                type="range"
                min={0.25}
                max={2.5}
                step={0.05}
                value={selectedEdge.speed}
                onChange={(e) =>
                  updateEdge(selectedEdge.id, { speed: Number(e.target.value) })
                }
              />
            </div>
            <div className="field-group">
              <label>Grosor ({selectedEdge.strokeWidth}px)</label>
              <input
                type="range"
                min={1}
                max={4}
                step={0.2}
                value={selectedEdge.strokeWidth}
                onChange={(e) =>
                  updateEdge(selectedEdge.id, {
                    strokeWidth: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>

          <div className="field-group">
            <label>Curvatura ({selectedEdge.curveOffset}px)</label>
            <input
              type="range"
              min={-160}
              max={160}
              value={selectedEdge.curveOffset}
              onChange={(e) =>
                updateEdge(
                  selectedEdge.id,
                  { curveOffset: Number(e.target.value) },
                  false
                )
              }
            />
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label>Color línea</label>
              <input
                type="color"
                className="color-input-full"
                value={selectedEdge.color}
                onChange={(e) => updateEdge(selectedEdge.id, { color: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label>Color marcador</label>
              <input
                type="color"
                className="color-input-full"
                value={selectedEdge.particleColor || selectedEdge.color}
                onChange={(e) =>
                  updateEdge(selectedEdge.id, { particleColor: e.target.value })
                }
              />
            </div>
          </div>

          <div className="fluor-quick-strip">
            <span className="fluor-quick-label">Colores Flúor</span>
            <div className="swatch-row">
              {FLUOR_SWATCHES.map((f) => (
                <button
                  key={f.hex}
                  type="button"
                  className={`swatch fluor-swatch ${
                    selectedEdge.color.toLowerCase() === f.hex ? 'active' : ''
                  }`}
                  style={{ backgroundColor: f.hex }}
                  title={f.label}
                  onClick={() =>
                    updateEdge(selectedEdge.id, {
                      color: f.hex,
                      particleColor: f.hex,
                    })
                  }
                />
              ))}
            </div>
          </div>

          {enzymes.length > 0 && (
            <div className="field-group">
              <label>Controlada por enzima</label>
              <select
                value={selectedEdge.enzymeId || ''}
                onChange={(e) =>
                  updateEdge(selectedEdge.id, {
                    enzymeId: e.target.value || undefined,
                  })
                }
              >
                <option value="">Ninguna (libre)</option>
                {enzymes.map((enz) => (
                  <option key={enz.id} value={enz.id}>
                    {enz.label.replace('\n', ' ')}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </aside>
    );
  }

  // ==================== 5. COMPARTMENT INSPECTOR ====================
  if (selectedComp) {
    return (
      <aside className="inspector-panel">
        <div className="inspector-header">
          <div className="inspector-title">
            <Sliders size={15} className="accent-icon" />
            <span>Compartimento</span>
          </div>
          <div className="inspector-header-actions">
            <button
              className="icon-btn danger"
              onClick={() => deleteComp(selectedComp.id)}
              title="Eliminar"
            >
              <Trash2 size={14} />
            </button>
            {renderCollapseBtn()}
          </div>
        </div>

        <div className="inspector-body">
          <div className="field-group">
            <label>Etiqueta</label>
            <input
              type="text"
              value={selectedComp.label}
              onChange={(e) => updateComp(selectedComp.id, { label: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label>Estilo biológico</label>
            <select
              value={selectedComp.style || 'plain'}
              onChange={(e) =>
                updateComp(selectedComp.id, {
                  style: e.target.value as CompartmentStyle,
                })
              }
            >
              <option value="cytoplasm">Citoplasma (degradado)</option>
              <option value="membrane">Bicapa lipídica</option>
              <option value="mitochondria">Mitocondria (doble membrana)</option>
              <option value="plain">Región libre (relleno PowerPoint)</option>
            </select>
          </div>

          {selectedComp.style === 'membrane' && (
            <div className="format-section">
              <div className="format-section-head">
                <span className="format-section-title">
                  <Waves size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                  Fluidez de Bicapa Lipídica
                </span>
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(selectedComp.membraneFluid)}
                  onChange={(e) =>
                    updateComp(selectedComp.id, {
                      membraneFluid: e.target.checked,
                      membraneFluidSpeed: selectedComp.membraneFluidSpeed ?? 1,
                    })
                  }
                />
                <span>Movimiento fluido de fosfolípidos</span>
              </label>
              {selectedComp.membraneFluid && (
                <div className="field-group">
                  <label>
                    Velocidad ({(selectedComp.membraneFluidSpeed ?? 1).toFixed(1)}×)
                  </label>
                  <input
                    type="range"
                    min={0.3}
                    max={2.5}
                    step={0.1}
                    value={selectedComp.membraneFluidSpeed ?? 1}
                    onChange={(e) =>
                      updateComp(
                        selectedComp.id,
                        { membraneFluidSpeed: Number(e.target.value) },
                        false
                      )
                    }
                  />
                </div>
              )}
            </div>
          )}

          <PowerPointFillEditor
            value={selectedComp}
            swatches={COMPARTMENT_SWATCHES}
            onChange={(patch, rec) => updateComp(selectedComp.id, patch, rec)}
          />
        </div>
      </aside>
    );
  }

  // ==================== 6. OVERVIEW (CLEAN 2-TAB PANEL) ====================
  const activeMolNodes = project.nodes.filter(
    (n) => n.molecularEvent && n.molecularEvent !== 'none'
  );
  const activeVectorTransfers = project.nodes.filter(
    (n) => n.role === 'vector' && n.emitterId && n.receptorId
  );

  return (
    <aside className="inspector-panel">
      <div className="inspector-header">
        <div className="inspector-title">
          <BookOpen size={15} className="accent-icon" />
          <span>Figura y Lienzo</span>
        </div>
        <div className="inspector-header-actions">{renderCollapseBtn()}</div>
      </div>

      <div className="inspector-tabs two-tabs">
        <button
          className={overviewTab === 'canvas' ? 'active' : ''}
          onClick={() => setOverviewTab('canvas')}
        >
          <Palette size={13} />
          <span>Lienzo</span>
        </button>
        <button
          className={overviewTab === 'summary' ? 'active' : ''}
          onClick={() => setOverviewTab('summary')}
        >
          <Activity size={13} />
          <span>Simulación</span>
        </button>
      </div>

      <div className="inspector-body">
        {overviewTab === 'canvas' ? (
          <>
            <div className="field-group">
              <label>Título</label>
              <input
                type="text"
                value={project.name}
                onChange={(e) =>
                  onChangeProject((prev) => ({ ...prev, name: e.target.value }), false)
                }
              />
            </div>

            <div className="field-group">
              <label>Fuente global</label>
              <select
                value={project.fontFamily || ACADEMIC_FONTS[0].id}
                onChange={(e) =>
                  onChangeProject(
                    (prev) => ({ ...prev, fontFamily: e.target.value }),
                    true
                  )
                }
              >
                {ACADEMIC_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            {project.focusRegion && (
              <div className="format-section">
                <div className="format-section-head">
                  <span className="format-section-title">Zoom / Énfasis activo</span>
                  <button className="link-mini-btn" onClick={onClearFocus}>
                    Vista completa
                  </button>
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={Boolean(project.focusRegion.dimOutside)}
                    onChange={(e) =>
                      onChangeProject(
                        (prev) =>
                          prev.focusRegion
                            ? {
                                ...prev,
                                focusRegion: {
                                  ...prev.focusRegion,
                                  dimOutside: e.target.checked,
                                },
                              }
                            : prev,
                        true
                      )
                    }
                  />
                  <span>Atenuar el resto de la ruta</span>
                </label>
              </div>
            )}

            <div className="format-section">
              <div className="format-section-title">Colores del Lienzo</div>
              <div className="field-group">
                <label>Fondo</label>
                <div className="swatch-row">
                  {CANVAS_BG_SWATCHES.map((c) => (
                    <button
                      key={c}
                      className={`swatch ${
                        (project.canvasBg || '#ffffff') === c ? 'active' : ''
                      }`}
                      style={{ backgroundColor: c }}
                      onClick={() =>
                        onChangeProject((prev) => ({ ...prev, canvasBg: c }), true)
                      }
                    />
                  ))}
                  <input
                    type="color"
                    className="color-input-mini"
                    value={project.canvasBg || '#ffffff'}
                    onChange={(e) =>
                      onChangeProject(
                        (prev) => ({ ...prev, canvasBg: e.target.value }),
                        false
                      )
                    }
                  />
                </div>
              </div>

              <div className="inline-color-row">
                <span className="small-muted">Borde:</span>
                <input
                  type="color"
                  className="color-input-mini"
                  value={project.canvasBorder || '#cbd5e1'}
                  onChange={(e) =>
                    onChangeProject(
                      (prev) => ({ ...prev, canvasBorder: e.target.value }),
                      false
                    )
                  }
                />
                {(project.canvasBg || project.canvasBorder) && (
                  <button
                    className="link-mini-btn"
                    onClick={() =>
                      onChangeProject(
                        (prev) => ({
                          ...prev,
                          canvasBg: undefined,
                          canvasBorder: undefined,
                        }),
                        true
                      )
                    }
                  >
                    Restablecer
                  </button>
                )}
              </div>
            </div>

            {project.compartments.length > 0 && (
              <div className="format-section">
                <div className="format-section-title">Compartimentos</div>
                <div className="enzyme-quick-list">
                  {project.compartments.map((c) => (
                    <div key={c.id} className="enzyme-quick-item">
                      <button
                        className="enzyme-name-btn"
                        onClick={() => onSelect({ type: 'compartment', id: c.id })}
                      >
                        {c.label}
                      </button>
                      <input
                        type="color"
                        className="color-input-mini"
                        value={c.color}
                        onChange={(e) =>
                          updateComp(c.id, { color: e.target.value }, false)
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="stats-grid-3">
              <div className="stat-box">
                <strong>{project.nodes.length}</strong>
                <span>Nodos</span>
              </div>
              <div className="stat-box">
                <strong>{project.edges.length}</strong>
                <span>Flechas</span>
              </div>
              <div className="stat-box">
                <strong>{svgLayers.length}</strong>
                <span>SVGs</span>
              </div>
            </div>
          </>
        ) : (
          <>
            {activeVectorTransfers.length > 0 && (
              <div className="role-system-card">
                <div className="enzyme-sim-title">
                  <Send size={13} />
                  <span>Emisor → Vector → Receptor</span>
                </div>
                <div className="enzyme-quick-list">
                  {activeVectorTransfers.map((v) => {
                    const em = project.nodes.find((n) => n.id === v.emitterId);
                    const rec = project.nodes.find((n) => n.id === v.receptorId);
                    return (
                      <div key={v.id} className="enzyme-quick-item">
                        <button
                          className="enzyme-name-btn"
                          onClick={() => onSelect({ type: 'node', id: v.id })}
                        >
                          {em?.label.replace('\n', ' ')} → <b>{v.label}</b> →{' '}
                          {rec?.label.replace('\n', ' ')}
                        </button>
                        <span className="pill-mini pill-blue">
                          {v.vectorCount || 1}×
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeMolNodes.length > 0 && (
              <div className="molecular-events-card">
                <div className="enzyme-sim-title">
                  <Atom size={13} />
                  <span>Eventos Moleculares</span>
                </div>
                <div className="enzyme-quick-list">
                  {activeMolNodes.map((n) => {
                    const meta = MOLECULAR_EVENTS.find(
                      (m) => m.id === n.molecularEvent
                    );
                    const badge =
                      n.molecularEvent === 'phosphorylate'
                        ? `+${n.phosphateCount || 1}P`
                        : n.molecularEvent === 'dephosphorylate'
                        ? `−${n.phosphateCount || 1}P`
                        : meta?.shortLabel;
                    return (
                      <div key={n.id} className="enzyme-quick-item">
                        <button
                          className="enzyme-name-btn"
                          onClick={() => onSelect({ type: 'node', id: n.id })}
                        >
                          {n.partnerLabel && meta?.isDimer
                            ? `${n.label} + ${n.partnerLabel}`
                            : n.label.replace('\n', ' ')}
                        </button>
                        <span className="pill-mini pill-blue">{badge}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {enzymes.length > 0 && (
              <div className="enzyme-sim-card">
                <div className="enzyme-sim-title">
                  <Activity size={13} />
                  <span>Perturbación Enzimática</span>
                </div>
                <div className="enzyme-quick-list">
                  {enzymes.slice(0, 6).map((enz) => (
                    <div key={enz.id} className="enzyme-quick-item">
                      <button
                        className="enzyme-name-btn"
                        onClick={() => onSelect({ type: 'node', id: enz.id })}
                      >
                        {enz.label.replace('\n', ' ')}
                      </button>
                      <button
                        className={`pill-mini ${
                          enz.inhibited ? 'pill-red' : 'pill-green'
                        }`}
                        onClick={() =>
                          updateNode(enz.id, { inhibited: !enz.inhibited })
                        }
                      >
                        {enz.inhibited ? 'Inhibida' : 'Activa'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
