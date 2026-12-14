import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  ChevronDown,
  Crosshair,
  Focus,
  Grid3X3,
  Map as MapIcon,
  Maximize,
  Maximize2,
  PaintBucket,
  Ruler,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Compartment,
  EdgeKind,
  EditorTool,
  ImportedSvgLayer,
  PathwayEdge,
  PathwayNode,
  PathwayProject,
  PlaybackMode,
} from '../../types/pathway';
import {
  angleToLinearGradientCoords,
  computeEdgeGeometry,
  computeVectorTransferPath,
  darkenHex,
  getBorderDashArray,
  getEdgeActivityMultiplier,
  getFontWeightNumber,
  getMolecularEventMeta,
  getRadialOriginCoords,
  getReadableTextColor,
  PTM_STYLE_MAP,
  resolveEdgeDashArray,
  resolveEdgeEndpoints,
  resolveEdgeMarkers,
  resolveGradientStops,
  snapAngle45,
  VECTOR_INTERACTIONS,
} from '../../utils/geometry';
import {
  getCircuitShapeSvgMarkup,
  getComplexShapeSvgMarkup,
  getShadowCssFilter,
  getShapePolygonPoints,
  getZoomCalloutLensCenterX,
  isBioVectorShape,
  isCircuitShape,
  isComplexVectorShape,
} from '../../utils/shapes';
import {
  getTextDecorationString,
  parseRichTextLine,
} from '../../utils/textFormat';
import { CanvasMinimap } from './CanvasMinimap';
import { CanvasRulers } from './CanvasRulers';
import { ImportedSvgLayerNode } from './ImportedSvgLayerNode';
import { sanitizeSvgFragment } from '../../utils/sanitizeSvg';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4.0;
const ZOOM_PRESETS = [10, 25, 50, 75, 100, 150, 200];

export type SelectionTarget =
  | { type: 'node'; id: string }
  | { type: 'edge'; id: string }
  | { type: 'compartment'; id: string }
  | { type: 'svg-layer'; layerId: string }
  | { type: 'svg-element'; layerId: string; uid: string }
  | null;

interface PathwayCanvasProps {
  project: PathwayProject;
  activeTool: EditorTool;
  pendingEdgePreset?: Partial<PathwayEdge> | null;
  selection: SelectionTarget;
  selectedNodeIds: string[];
  onSelect: (sel: SelectionTarget) => void;
  onSelectNodeIds?: (ids: string[]) => void;
  onToggleSelectNodeId: (id: string) => void;
  onClearFocusRegion: () => void;
  onChangeProject: (
    updater: (prev: PathwayProject) => PathwayProject,
    recordHistory?: boolean
  ) => void;
  onResetToolToSelect: () => void;
  onDropSvgFile: (file: File) => void;
  svgPathLengths: Record<string, Record<string, number>>;
  onMeasuredSvgLengths: (layerId: string, lengths: Record<string, number>) => void;
  isPlaying: boolean;
  playbackMode: PlaybackMode;
  currentStep: number;
  globalSpeed: number;
  canvasTheme: 'light' | 'dark';
  showGrid: boolean;
  showRulers: boolean;
  showGuides: boolean;
  snapToGrid: boolean;
  onToggleGrid?: () => void;
  onToggleRulers?: () => void;
  onToggleGuides?: () => void;
  presentationMode?: boolean;
  futureStepOpacity?: number;
}

const TOOL_TO_EDGE_KIND: Partial<Record<EditorTool, EdgeKind>> = {
  'connect-irreversible': 'irreversible',
  'connect-reversible': 'reversible',
  'connect-inhibition': 'inhibition',
  'connect-indirect': 'indirect',
  'connect-cofactor': 'cofactor',
};

const EDGE_KIND_DEFAULTS: Record<
  EdgeKind,
  {
    color: string;
    particleColor: string;
    strokeWidth: number;
    animation: PathwayEdge['animation'];
  }
> = {
  irreversible: { color: '#334155', particleColor: '#2563eb', strokeWidth: 1.8, animation: 'particles' },
  reversible: { color: '#334155', particleColor: '#0e7490', strokeWidth: 1.7, animation: 'particles' },
  activation: { color: '#15803d', particleColor: '#15803d', strokeWidth: 1.6, animation: 'dash' },
  inhibition: { color: '#b91c1c', particleColor: '#b91c1c', strokeWidth: 1.6, animation: 'particles' },
  indirect: { color: '#475569', particleColor: '#475569', strokeWidth: 1.4, animation: 'dash' },
  cofactor: { color: '#b45309', particleColor: '#d97706', strokeWidth: 1.5, animation: 'particles' },
};

export const PathwayCanvas: React.FC<PathwayCanvasProps> = ({
  project,
  activeTool,
  pendingEdgePreset,
  selection,
  selectedNodeIds,
  onSelect,
  onSelectNodeIds,
  onToggleSelectNodeId,
  onClearFocusRegion,
  onChangeProject,
  onResetToolToSelect,
  onDropSvgFile,
  svgPathLengths,
  onMeasuredSvgLengths,
  isPlaying,
  playbackMode,
  currentStep,
  globalSpeed,
  canvasTheme,
  showGrid,
  showRulers,
  showGuides,
  snapToGrid,
  onToggleGrid,
  onToggleRulers,
  onToggleGuides,
  presentationMode = false,
  futureStepOpacity = 0.2,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [zoom, setZoom] = useState(0.84);
  const [pan, setPan] = useState({ x: 24, y: 18 });
  const [stageSize, setStageSize] = useState({ w: 900, h: 650 });
  const [isDragOverFile, setIsDragOverFile] = useState(false);
  const [isSizePopoverOpen, setIsSizePopoverOpen] = useState(false);
  const [isZoomPopoverOpen, setIsZoomPopoverOpen] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [zoomInputValue, setZoomInputValue] = useState('84');
  const [isEditingZoomInput, setIsEditingZoomInput] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [marquee, setMarquee] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  const viewRef = useRef({ zoom, pan, stageSize });
  viewRef.current = { zoom, pan, stageSize };

  useEffect(() => {
    if (!isEditingZoomInput) {
      setZoomInputValue(String(Math.round(zoom * 100)));
    }
  }, [zoom, isEditingZoomInput]);

  const [connectStart, setConnectStart] = useState<
    | { type: 'node'; id: string }
    | { type: 'point'; x: number; y: number }
    | null
  >(null);
  const [cursorWorld, setCursorWorld] = useState<{ x: number; y: number } | null>(null);
  const [alignGuides, setAlignGuides] = useState<{
    x: number | null;
    y: number | null;
  }>({ x: null, y: null });

  const dragRef = useRef<
    | { kind: 'pan'; startClientX: number; startClientY: number; startPanX: number; startPanY: number }
    | { kind: 'marquee'; startWorldX: number; startWorldY: number; moved: boolean }
    | {
        kind: 'draw-edge';
        start: { type: 'node'; id: string } | { type: 'point'; x: number; y: number };
        startWorldX: number;
        startWorldY: number;
        endWorldX: number;
        endWorldY: number;
        moved: boolean;
      }
    | {
        kind: 'edge-endpoint';
        id: string;
        which: 'source' | 'target';
        otherX: number;
        otherY: number;
        moved: boolean;
      }
    | {
        kind: 'edge-move';
        id: string;
        startWorldX: number;
        startWorldY: number;
        origSrc: { x: number; y: number };
        origTgt: { x: number; y: number };
        moved: boolean;
      }
    | {
        kind: 'node';
        id: string;
        startWorldX: number;
        startWorldY: number;
        origX: number;
        origY: number;
        origPositions: Record<string, { x: number; y: number }>;
        moved: boolean;
      }
    | {
        kind: 'node-resize';
        id: string;
        handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
        startWorldX: number;
        startWorldY: number;
        origX: number;
        origY: number;
        origW: number;
        origH: number;
        moved: boolean;
      }
    | {
        kind: 'node-rotate';
        id: string;
        centerX: number;
        centerY: number;
        moved: boolean;
      }
    | {
        kind: 'node-radius';
        id: string;
        startWorldX: number;
        origRadius: number;
        maxRadius: number;
        moved: boolean;
      }
    | { kind: 'compartment'; id: string; startWorldX: number; startWorldY: number; origX: number; origY: number; moved: boolean }
    | { kind: 'comp-resize'; id: string; startWorldX: number; startWorldY: number; origW: number; origH: number; moved: boolean }
    | { kind: 'svg-layer'; id: string; startWorldX: number; startWorldY: number; origX: number; origY: number; moved: boolean }
    | { kind: 'svg-resize'; id: string; startWorldX: number; startWorldY: number; origW: number; origH: number; aspect: number; moved: boolean }
    | { kind: 'edge-curve'; id: string; startWorldX: number; startWorldY: number; origOffset: number; nx: number; ny: number; moved: boolean }
    | null
  >(null);

  const isDark = canvasTheme === 'dark';
  const effectiveBg = project.canvasBg || (isDark ? '#0f172a' : '#ffffff');
  const effectiveBorder = project.canvasBorder || (isDark ? '#334155' : '#cbd5e1');
  const effectiveBgIsDark = getReadableTextColor(effectiveBg) === '#ffffff';
  const compKey = (id: string) => id.replace(/[^a-zA-Z0-9]/g, '');
  const defaultFont =
    project.fontFamily || 'Inter, -apple-system, Arial, sans-serif';

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setStageSize({ w: Math.round(r.width), h: Math.round(r.height) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const isConnectTool = activeTool.startsWith('connect-');
  const isAddTool = activeTool.startsWith('add-');
  const playState = isPlaying ? 'running' : 'paused';

  useEffect(() => {
    setConnectStart(null);
  }, [activeTool]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    try {
      if (isPlaying) svg.unpauseAnimations();
      else svg.pauseAnimations();
    } catch {
      // Ignore
    }
  }, [isPlaying]);

  const zoomAroundPoint = useCallback(
    (targetZoom: number, screenX: number, screenY: number) => {
      const { zoom: curZoom, pan: curPan } = viewRef.current;
      const nextZoom = Math.max(
        MIN_ZOOM,
        Math.min(MAX_ZOOM, Number(targetZoom.toFixed(4)))
      );
      const worldX = (screenX - curPan.x) / curZoom;
      const worldY = (screenY - curPan.y) / curZoom;
      const nextPan = {
        x: screenX - worldX * nextZoom,
        y: screenY - worldY * nextZoom,
      };
      viewRef.current.zoom = nextZoom;
      viewRef.current.pan = nextPan;
      setZoom(nextZoom);
      setPan(nextPan);
    },
    []
  );

  const zoomAroundCenter = useCallback(
    (targetZoom: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const centerX = rect ? rect.width / 2 : viewRef.current.stageSize.w / 2;
      const centerY = rect ? rect.height / 2 : viewRef.current.stageSize.h / 2;
      zoomAroundPoint(targetZoom, centerX, centerY);
    },
    [zoomAroundPoint]
  );

  const stepZoom = useCallback(
    (direction: 1 | -1) => {
      const pct = Math.round(viewRef.current.zoom * 100);
      let nextPct: number;
      if (direction > 0) {
        const step = pct < 25 ? 5 : pct < 200 ? 10 : 25;
        nextPct = Math.min(400, Math.floor(pct / step) * step + step);
      } else {
        const step = pct <= 25 ? 5 : pct <= 200 ? 10 : 25;
        nextPct = Math.max(10, Math.ceil(pct / step) * step - step);
      }
      zoomAroundCenter(nextPct / 100);
    },
    [zoomAroundCenter]
  );

  const panToWorldCenter = useCallback((worldX: number, worldY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const curZoom = viewRef.current.zoom;
    const w = rect ? rect.width : viewRef.current.stageSize.w;
    const h = rect ? rect.height : viewRef.current.stageSize.h;
    const nextPan = {
      x: w / 2 - worldX * curZoom,
      y: h / 2 - worldY * curZoom,
    };
    viewRef.current.pan = nextPan;
    setPan(nextPan);
  }, []);

  const fitToView = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 100) return;
    const padX = presentationMode ? 28 : 28;
    const padTop = presentationMode ? 22 : 28;
    const padBot = presentationMode ? 68 : 28;
    const maxScale = presentationMode ? 3.2 : 1.12;
    const scaleX = (rect.width - padX * 2) / project.canvasWidth;
    const scaleY = (rect.height - padTop - padBot) / project.canvasHeight;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(maxScale, Math.min(scaleX, scaleY)));
    const offsetX = (rect.width - project.canvasWidth * nextZoom) / 2;
    const offsetY =
      padTop + (rect.height - padTop - padBot - project.canvasHeight * nextZoom) / 2;
    viewRef.current.zoom = nextZoom;
    viewRef.current.pan = { x: offsetX, y: offsetY };
    setZoom(nextZoom);
    setPan({ x: offsetX, y: offsetY });
  }, [project.canvasWidth, project.canvasHeight, presentationMode]);

  // In presentation mode, automatically re-fit whenever the window enters/exits fullscreen or resizes
  useEffect(() => {
    if (!presentationMode) return;
    fitToView();
  }, [presentationMode, stageSize.w, stageSize.h, fitToView]);

  useEffect(() => {
    const fr = project.focusRegion;
    if (!fr) {
      fitToView();
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 100) return;
    const pad = 42;
    const scaleX = (rect.width - pad * 2) / Math.max(80, fr.width);
    const scaleY = (rect.height - pad * 2) / Math.max(80, fr.height);
    const nextZoom = Math.max(0.25, Math.min(2.5, Math.min(scaleX, scaleY)));
    const centerX = fr.x + fr.width / 2;
    const centerY = fr.y + fr.height / 2;
    const nextPan = {
      x: rect.width / 2 - centerX * nextZoom,
      y: rect.height / 2 - centerY * nextZoom,
    };
    viewRef.current.zoom = nextZoom;
    viewRef.current.pan = nextPan;
    setZoom(nextZoom);
    setPan(nextPan);
  }, [
    project.id,
    project.focusRegion?.x,
    project.focusRegion?.y,
    project.focusRegion?.width,
    project.focusRegion?.height,
    fitToView,
  ]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  const nodeMap = useMemo(
    () => new Map(project.nodes.map((n) => [n.id, n])),
    [project.nodes]
  );

  const hasSelection = useMemo(
    () => selectedNodeIds.length > 0 || selection !== null,
    [selectedNodeIds.length, selection]
  );

  const centerOnSelection = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    const stageW = rect ? rect.width : viewRef.current.stageSize.w;
    const stageH = rect ? rect.height : viewRef.current.stageSize.h;
    if (stageW < 80 || stageH < 80) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    const expandBox = (x: number, y: number, w: number, h: number) => {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + w);
      maxY = Math.max(maxY, y + h);
    };

    if (selectedNodeIds.length > 0) {
      for (const nid of selectedNodeIds) {
        const n = nodeMap.get(nid);
        if (n) expandBox(n.x - n.width / 2, n.y - n.height / 2, n.width, n.height);
      }
    } else if (selection?.type === 'node') {
      const n = nodeMap.get(selection.id);
      if (n) expandBox(n.x - n.width / 2, n.y - n.height / 2, n.width, n.height);
    } else if (selection?.type === 'edge') {
      const edge = project.edges.find((e) => e.id === selection.id);
      if (edge) {
        const eps = resolveEdgeEndpoints(edge, nodeMap);
        if (eps) {
          const { source: src, target: dst } = eps;
          expandBox(src.x - src.width / 2, src.y - src.height / 2, Math.max(20, src.width), Math.max(20, src.height));
          expandBox(dst.x - dst.width / 2, dst.y - dst.height / 2, Math.max(20, dst.width), Math.max(20, dst.height));
        }
      }
    } else if (selection?.type === 'compartment') {
      const c = project.compartments.find((item) => item.id === selection.id);
      if (c) expandBox(c.x, c.y, c.width, c.height);
    } else if (selection?.type === 'svg-layer' || selection?.type === 'svg-element') {
      const layer = (project.svgLayers || []).find((l) => l.id === selection.layerId);
      if (layer) expandBox(layer.x, layer.y, layer.width, layer.height);
    }

    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

    const boxW = Math.max(40, maxX - minX);
    const boxH = Math.max(40, maxY - minY);
    const cx = minX + boxW / 2;
    const cy = minY + boxH / 2;

    const curZoom = viewRef.current.zoom;
    const pad = 90;
    const fitScale = Math.min(
      (stageW - pad * 2) / boxW,
      (stageH - pad * 2) / boxH
    );

    // Preserve comfortable current zoom unless element overflows screen or zoom is very far out
    let nextZoom = curZoom;
    if (boxW * curZoom > stageW * 0.82 || boxH * curZoom > stageH * 0.82) {
      nextZoom = Math.max(MIN_ZOOM, Math.min(2.0, fitScale));
    } else if (curZoom < 0.55) {
      nextZoom = Math.max(0.75, Math.min(1.5, fitScale));
    }
    nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoom.toFixed(4))));

    const nextPan = {
      x: stageW / 2 - cx * nextZoom,
      y: stageH / 2 - cy * nextZoom,
    };
    viewRef.current.zoom = nextZoom;
    viewRef.current.pan = nextPan;
    setZoom(nextZoom);
    setPan(nextPan);
  }, [
    selectedNodeIds,
    selection,
    nodeMap,
    project.edges,
    project.compartments,
    project.svgLayers,
  ]);

  const commitManualZoom = useCallback(
    (rawValue: string) => {
      const cleaned = rawValue.replace(/[^\d.]/g, '');
      const parsed = Number.parseFloat(cleaned);
      if (Number.isFinite(parsed) && parsed > 0) {
        const clampedPct = Math.max(10, Math.min(400, Math.round(parsed)));
        zoomAroundCenter(clampedPct / 100);
        setZoomInputValue(String(clampedPct));
      } else {
        setZoomInputValue(String(Math.round(viewRef.current.zoom * 100)));
      }
      setIsEditingZoomInput(false);
    },
    [zoomAroundCenter]
  );

  // Native non-passive wheel listener for smooth, drift-free zoom (mouse wheel & trackpad pinch)
  useEffect(() => {
    if (presentationMode) return;
    const el = containerRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Normalize deltaY across line-based mice, pixel wheels, and trackpad pinch
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 24;
      else if (e.deltaMode === 2) delta *= 240;

      const clampedDelta = Math.max(-120, Math.min(120, delta));
      const sensitivity = e.ctrlKey || e.metaKey ? 0.0085 : 0.0022;
      const factor = Math.exp(-clampedDelta * sensitivity);
      const nextZoom = viewRef.current.zoom * factor;
      zoomAroundPoint(nextZoom, mouseX, mouseY);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [zoomAroundPoint]);

  // Viewport navigation shortcuts: Shift+1 (Fit All), Shift+2 (Center Selection), Cmd/Ctrl+0/+/-
  useEffect(() => {
    if (presentationMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.code === 'Digit1') {
          e.preventDefault();
          fitToView();
          return;
        }
        if (e.code === 'Digit2') {
          e.preventDefault();
          centerOnSelection();
          return;
        }
      }

      if (e.metaKey || e.ctrlKey) {
        if (e.key === '0') {
          e.preventDefault();
          zoomAroundCenter(1);
        } else if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          stepZoom(1);
        } else if (e.key === '-') {
          e.preventDefault();
          stepZoom(-1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const onSpaceDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      setSpacePressed(true);
    };
    const onSpaceUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    const onBlur = () => setSpacePressed(false);
    window.addEventListener('keydown', onSpaceDown);
    window.addEventListener('keyup', onSpaceUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keydown', onSpaceDown);
      window.removeEventListener('keyup', onSpaceUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [fitToView, centerOnSelection, zoomAroundCenter, stepZoom]);

  const uniqueColors = useMemo(
    () =>
      Array.from(
        new Set([
          ...project.edges.map((e) =>
            isDark && e.color === '#1e293b' ? '#cbd5e1' : e.color
          ),
          '#334155',
          '#1e293b',
          '#cbd5e1',
          '#b91c1c',
          '#15803d',
          '#4f46e5',
        ])
      ),
    [project.edges, isDark]
  );

  const colorKey = (hex: string) => hex.replace(/[^a-zA-Z0-9]/g, '');

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (presentationMode) return;
    setIsSizePopoverOpen(false);
    setIsZoomPopoverOpen(false);
    if (e.button === 1 || (e.button === 0 && (activeTool === 'pan' || spacePressed))) {
      e.preventDefault();
      dragRef.current = {
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      };
      return;
    }
    if (e.button !== 0) return;
    const world = clientToWorld(e.clientX, e.clientY);

    if (isAddTool) {
      const maxStep = Math.max(1, ...project.nodes.map((n) => n.step || 1));
      if (activeTool === 'add-compartment') {
        const newComp: Compartment = {
          id: `comp-${Date.now()}`,
          label: 'COMPARTIMENTO',
          x: Math.round(world.x - 190),
          y: Math.round(world.y - 110),
          width: 380,
          height: 220,
          color: '#dfeafa',
          style: 'cytoplasm',
          dashed: false,
        };
        onChangeProject(
          (prev) => ({ ...prev, compartments: [...prev.compartments, newComp] }),
          true
        );
        onSelect({ type: 'compartment', id: newComp.id });
        onResetToolToSelect();
        return;
      }

      if (activeTool === 'add-text') {
        const newText: PathwayNode = {
          id: `txt-${Date.now()}`,
          kind: 'shape',
          shape: 'textbox',
          label: 'Texto académico',
          x: Math.round(world.x),
          y: Math.round(world.y),
          width: 156,
          height: 36,
          color: '#ffffff',
          fillType: 'none',
          borderStyle: 'none',
          fontSize: 13.5,
          fontWeight: 'semibold',
          step: maxStep,
          animation: 'none',
        };
        onChangeProject((prev) => ({ ...prev, nodes: [...prev.nodes, newText] }), true);
        onSelect({ type: 'node', id: newText.id });
        onResetToolToSelect();
        return;
      }

      if (activeTool === 'add-vector') {
        const newVec: PathwayNode = {
          id: `vec-${Date.now()}`,
          kind: 'cofactor',
          label: 'P',
          x: Math.round(world.x),
          y: Math.round(world.y),
          width: 36,
          height: 36,
          color: '#d4912a',
          role: 'vector',
          vectorTrajectory: 'arc',
          vectorInteraction: 'dock',
          vectorCount: 1,
          eventDuration: 2.8,
          step: maxStep,
          animation: 'none',
        };
        onChangeProject((prev) => ({ ...prev, nodes: [...prev.nodes, newVec] }), true);
        onSelect({ type: 'node', id: newVec.id });
        onResetToolToSelect();
        return;
      }

      const kindMap: Record<string, PathwayNode['kind']> = {
        'add-metabolite': 'metabolite',
        'add-receptor': 'receptor',
        'add-enzyme': 'enzyme',
        'add-cofactor': 'cofactor',
        'add-outcome': 'outcome',
      };
      const kind = kindMap[activeTool] || 'metabolite';
      const defaults: Record<PathwayNode['kind'], Partial<PathwayNode>> = {
        metabolite: { label: 'Proteína / Metabolito', width: 136, height: 42, color: '#c7e3f4' },
        receptor: { label: 'Receptor RTK', width: 108, height: 76, color: '#9c7864', ptm: 'P' },
        enzyme: { label: 'Quinasa / Enzima', subtitle: 'Catalizador', width: 126, height: 42, color: '#dfd5ef', activity: 100 },
        cofactor: { label: 'ATP → ADP', width: 104, height: 34, color: '#f5e1b8' },
        regulator: { label: 'Regulador', width: 112, height: 36, color: '#f2cfd3' },
        outcome: { label: 'Respuesta Celular,\nProliferación', width: 186, height: 76, color: '#f4f0cc', borderColor: '#8d7d3d' },
        shape: { label: 'Figura', width: 124, height: 64, color: '#c7e3f4', shape: 'rounded' },
        circuit: { label: 'Componente', width: 110, height: 54, color: '#475569', shape: 'circuit-resistor', borderColor: '#1e293b' },
      };

      const newNode: PathwayNode = {
        id: `node-${Date.now()}`,
        kind,
        label: defaults[kind].label || 'Nodo',
        subtitle: defaults[kind].subtitle,
        x: Math.round(world.x),
        y: Math.round(world.y),
        width: defaults[kind].width || 130,
        height: defaults[kind].height || 42,
        color: defaults[kind].color || '#c7e3f4',
        borderColor: defaults[kind].borderColor,
        ptm: defaults[kind].ptm,
        step: maxStep,
        animation: 'none',
        activity: defaults[kind].activity,
      };

      onChangeProject((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }), true);
      onSelect({ type: 'node', id: newNode.id });
      onResetToolToSelect();
      return;
    }

    if (isConnectTool) {
      let ptX = Math.round(world.x);
      let ptY = Math.round(world.y);
      if (snapToGrid) {
        ptX = Math.round(ptX / 20) * 20;
        ptY = Math.round(ptY / 20) * 20;
      }

      if (connectStart) {
        const origPt =
          connectStart.type === 'node'
            ? nodeMap.get(connectStart.id)
            : connectStart;
        if (origPt && e.shiftKey) {
          const snapped = snapAngle45(origPt.x, origPt.y, ptX, ptY);
          ptX = snapped.x;
          ptY = snapped.y;
        }
        commitDrawnEdge(connectStart, { type: 'point', x: ptX, y: ptY });
        return;
      }

      const startAnchor = { type: 'point' as const, x: ptX, y: ptY };
      setConnectStart(startAnchor);
      setCursorWorld({ x: ptX, y: ptY });
      dragRef.current = {
        kind: 'draw-edge',
        start: startAnchor,
        startWorldX: ptX,
        startWorldY: ptY,
        endWorldX: ptX,
        endWorldY: ptY,
        moved: false,
      };
      return;
    }

    onSelect(null);
    dragRef.current = {
      kind: 'marquee',
      startWorldX: world.x,
      startWorldY: world.y,
      moved: false,
    };
    setMarquee({ x1: world.x, y1: world.y, x2: world.x, y2: world.y });
  };

  const commitDrawnEdge = (
    start: { type: 'node'; id: string } | { type: 'point'; x: number; y: number },
    end: { type: 'node'; id: string } | { type: 'point'; x: number; y: number }
  ) => {
    const isPlainLine = activeTool === 'connect-line';
    const isElbowLine = activeTool === 'connect-elbow';
    const edgeKind = TOOL_TO_EDGE_KIND[activeTool] || 'irreversible';
    const def = EDGE_KIND_DEFAULTS[edgeKind];

    if (
      start.type === 'node' &&
      end.type === 'node' &&
      start.id === end.id
    ) {
      setConnectStart(null);
      return;
    }

    const startNode = start.type === 'node' ? nodeMap.get(start.id) : undefined;
    const endNode = end.type === 'node' ? nodeMap.get(end.id) : undefined;
    const isFreeLine = start.type === 'point' || end.type === 'point';

    const newEdge: PathwayEdge = {
      id: `edge-${Date.now()}`,
      sourceId: start.type === 'node' ? start.id : '',
      targetId: end.type === 'node' ? end.id : '',
      sourcePoint:
        start.type === 'point'
          ? { x: Math.round(start.x), y: Math.round(start.y) }
          : undefined,
      targetPoint:
        end.type === 'point'
          ? { x: Math.round(end.x), y: Math.round(end.y) }
          : undefined,
      kind: pendingEdgePreset?.kind || edgeKind,
      lineStyle:
        pendingEdgePreset?.lineStyle ||
        (isPlainLine
          ? 'straight'
          : isElbowLine
          ? 'elbow'
          : isFreeLine
          ? 'straight'
          : 'curved'),
      strokeStyle: pendingEdgePreset?.strokeStyle,
      dashLength: pendingEdgePreset?.dashLength,
      dashGap: pendingEdgePreset?.dashGap,
      fadedStart: pendingEdgePreset?.fadedStart,
      startMarker:
        pendingEdgePreset?.startMarker ??
        (edgeKind === 'reversible' ? 'arrow' : 'none'),
      endMarker:
        pendingEdgePreset?.endMarker ??
        (isPlainLine
          ? 'none'
          : edgeKind === 'inhibition'
          ? 'tbar'
          : 'arrow'),
      label: '',
      curveOffset: pendingEdgePreset?.curveOffset ?? 0,
      color: pendingEdgePreset?.color || def.color,
      particleColor: pendingEdgePreset?.particleColor || def.particleColor,
      strokeWidth: pendingEdgePreset?.strokeWidth || def.strokeWidth,
      animation:
        pendingEdgePreset?.animation ?? (isPlainLine ? 'none' : def.animation),
      particleCount: 2,
      particleSize: 3.2,
      speed: 0.95,
      step: Math.max(startNode?.step || 1, endNode?.step || 1),
    };
    onChangeProject((prev) => ({ ...prev, edges: [...prev.edges, newEdge] }), true);
    setConnectStart(null);
    onSelect({ type: 'edge', id: newEdge.id });
    onResetToolToSelect();
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: PathwayNode) => {
    if (presentationMode) return;
    e.stopPropagation();
    if (e.button !== 0) return;

    if (isConnectTool) {
      if (!connectStart) {
        const startAnchor = { type: 'node' as const, id: node.id };
        setConnectStart(startAnchor);
        setCursorWorld({ x: node.x, y: node.y });
        dragRef.current = {
          kind: 'draw-edge',
          start: startAnchor,
          startWorldX: node.x,
          startWorldY: node.y,
          endWorldX: node.x,
          endWorldY: node.y,
          moved: false,
        };
        return;
      }
      if (connectStart.type === 'node' && connectStart.id === node.id) {
        setConnectStart(null);
        return;
      }
      commitDrawnEdge(connectStart, { type: 'node', id: node.id });
      return;
    }

    if (activeTool === 'pan' || spacePressed) {
      dragRef.current = {
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      };
      return;
    }

    if (e.shiftKey) {
      onToggleSelectNodeId(node.id);
      return;
    }

    // Group selection: clicking any member of a group selects the entire group (unless Alt+click duplicates)
    let idsToMove: string[];
    const isAlreadyInMulti =
      selectedNodeIds.length > 1 && selectedNodeIds.includes(node.id);

    if (isAlreadyInMulti) {
      idsToMove = selectedNodeIds;
    } else if (node.groupId && onSelectNodeIds) {
      const groupMembers = project.nodes
        .filter((n) => n.groupId === node.groupId && !n.hidden)
        .map((n) => n.id);
      idsToMove = groupMembers.length > 0 ? groupMembers : [node.id];
      onSelectNodeIds(idsToMove);
    } else {
      idsToMove = [node.id];
      onSelect({ type: 'node', id: node.id });
    }

    if (node.locked) return;

    const world = clientToWorld(e.clientX, e.clientY);

    // Alt + Drag: duplicate selected node(s) in place and drag the clones!
    if (e.altKey) {
      const stamp = Date.now();
      const newGroupId =
        idsToMove.length > 1 && node.groupId ? `grp-${stamp}` : undefined;
      const clones: PathwayNode[] = [];
      const cloneOrigPositions: Record<string, { x: number; y: number }> = {};
      let primaryCloneId = '';

      idsToMove.forEach((nid, idx) => {
        const orig = nodeMap.get(nid);
        if (!orig || orig.locked) return;
        const cid = `node-${stamp}-${idx}`;
        if (nid === node.id || !primaryCloneId) primaryCloneId = cid;
        const copy: PathwayNode = {
          ...orig,
          id: cid,
          groupId: newGroupId ?? (orig.groupId ? undefined : undefined),
        };
        clones.push(copy);
        cloneOrigPositions[cid] = { x: orig.x, y: orig.y };
      });

      if (clones.length > 0) {
        onChangeProject(
          (prev) => ({ ...prev, nodes: [...prev.nodes, ...clones] }),
          true
        );
        const cloneIds = clones.map((c) => c.id);
        if (cloneIds.length > 1 && onSelectNodeIds) {
          onSelectNodeIds(cloneIds);
        } else {
          onSelect({ type: 'node', id: primaryCloneId });
        }
        dragRef.current = {
          kind: 'node',
          id: primaryCloneId,
          startWorldX: world.x,
          startWorldY: world.y,
          origX: node.x,
          origY: node.y,
          origPositions: cloneOrigPositions,
          moved: true,
        };
        return;
      }
    }

    const origPositions: Record<string, { x: number; y: number }> = {};
    idsToMove.forEach((nid) => {
      const target = nodeMap.get(nid);
      if (target && !target.locked) {
        origPositions[nid] = { x: target.x, y: target.y };
      }
    });

    dragRef.current = {
      kind: 'node',
      id: node.id,
      startWorldX: world.x,
      startWorldY: world.y,
      origX: node.x,
      origY: node.y,
      origPositions,
      moved: false,
    };
  };

  const handleStartDragSvgLayer = useCallback(
    (e: React.PointerEvent, layer: ImportedSvgLayer) => {
      const world = clientToWorld(e.clientX, e.clientY);
      dragRef.current = {
        kind: 'svg-layer',
        id: layer.id,
        startWorldX: world.x,
        startWorldY: world.y,
        origX: layer.x,
        origY: layer.y,
        moved: false,
      };
    },
    [clientToWorld]
  );

  const handleStartResizeSvgLayer = useCallback(
    (e: React.PointerEvent, layer: ImportedSvgLayer) => {
      const world = clientToWorld(e.clientX, e.clientY);
      dragRef.current = {
        kind: 'svg-resize',
        id: layer.id,
        startWorldX: world.x,
        startWorldY: world.y,
        origW: layer.width,
        origH: layer.height,
        aspect: layer.width / Math.max(1, layer.height),
        moved: false,
      };
    },
    [clientToWorld]
  );

  const handlePointerMove = (e: React.PointerEvent) => {
    const world = clientToWorld(e.clientX, e.clientY);
    if (showRulers || (isConnectTool && connectStart)) {
      let cw = world;
      if (isConnectTool && connectStart && e.shiftKey) {
        const orig =
          connectStart.type === 'node'
            ? nodeMap.get(connectStart.id)
            : connectStart;
        if (orig) {
          cw = snapAngle45(orig.x, orig.y, world.x, world.y);
        }
      }
      setCursorWorld(cw);
    }

    const drag = dragRef.current;
    if (!drag) return;

    if (drag.kind === 'draw-edge') {
      let ex = Math.round(world.x);
      let ey = Math.round(world.y);
      if (snapToGrid) {
        ex = Math.round(ex / 20) * 20;
        ey = Math.round(ey / 20) * 20;
      }
      if (e.shiftKey) {
        const snapped = snapAngle45(drag.startWorldX, drag.startWorldY, ex, ey);
        ex = snapped.x;
        ey = snapped.y;
      }
      if (Math.hypot(ex - drag.startWorldX, ey - drag.startWorldY) > 10) {
        drag.moved = true;
      }
      drag.endWorldX = ex;
      drag.endWorldY = ey;
      setCursorWorld({ x: ex, y: ey });
      return;
    }

    if (drag.kind === 'edge-endpoint') {
      let nx = Math.round(world.x);
      let ny = Math.round(world.y);
      if (snapToGrid) {
        nx = Math.round(nx / 20) * 20;
        ny = Math.round(ny / 20) * 20;
      }
      if (e.shiftKey) {
        const snapped = snapAngle45(drag.otherX, drag.otherY, nx, ny);
        nx = snapped.x;
        ny = snapped.y;
      }
      drag.moved = true;
      onChangeProject(
        (prev) => ({
          ...prev,
          edges: prev.edges.map((ed) =>
            ed.id === drag.id
              ? drag.which === 'source'
                ? { ...ed, sourceId: '', sourcePoint: { x: nx, y: ny } }
                : { ...ed, targetId: '', targetPoint: { x: nx, y: ny } }
              : ed
          ),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'edge-move') {
      const dx = Math.round(world.x - drag.startWorldX);
      const dy = Math.round(world.y - drag.startWorldY);
      if (Math.hypot(dx, dy) > 2) drag.moved = true;
      onChangeProject(
        (prev) => ({
          ...prev,
          edges: prev.edges.map((ed) =>
            ed.id === drag.id
              ? {
                  ...ed,
                  sourcePoint: { x: drag.origSrc.x + dx, y: drag.origSrc.y + dy },
                  targetPoint: { x: drag.origTgt.x + dx, y: drag.origTgt.y + dy },
                }
              : ed
          ),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'pan') {
      setPan({
        x: drag.startPanX + (e.clientX - drag.startClientX),
        y: drag.startPanY + (e.clientY - drag.startClientY),
      });
      return;
    }

    if (drag.kind === 'marquee') {
      if (Math.hypot(world.x - drag.startWorldX, world.y - drag.startWorldY) > 3) {
        drag.moved = true;
      }
      setMarquee({
        x1: drag.startWorldX,
        y1: drag.startWorldY,
        x2: world.x,
        y2: world.y,
      });
      return;
    }

    if (drag.kind === 'node') {
      const dx = world.x - drag.startWorldX;
      const dy = world.y - drag.startWorldY;
      if (Math.hypot(dx, dy) > 2) drag.moved = true;

      let nextX = Math.round(drag.origX + dx);
      let nextY = Math.round(drag.origY + dy);

      if (snapToGrid) {
        nextX = Math.round(nextX / 20) * 20;
        nextY = Math.round(nextY / 20) * 20;
      }

      let guideX: number | null = null;
      let guideY: number | null = null;

      if (showGuides) {
        const dragged = nodeMap.get(drag.id);
        const hw = (dragged?.width || 120) / 2;
        const hh = (dragged?.height || 44) / 2;
        const threshold = 6;
        let bestDx = threshold + 1;
        let bestDy = threshold + 1;

        for (const other of project.nodes) {
          if (other.id === drag.id || other.role === 'vector') continue;
          const ohw = other.width / 2;
          const ohh = other.height / 2;

          // Center X, Left edge, Right edge
          const xPairs: [number, number][] = [
            [nextX, other.x],
            [nextX - hw, other.x - ohw],
            [nextX + hw, other.x + ohw],
          ];
          for (const [mine, theirs] of xPairs) {
            const diff = theirs - mine;
            if (Math.abs(diff) < bestDx) {
              bestDx = Math.abs(diff);
              nextX = Math.round(nextX + diff);
              guideX = theirs;
            }
          }

          // Center Y, Top edge, Bottom edge
          const yPairs: [number, number][] = [
            [nextY, other.y],
            [nextY - hh, other.y - ohh],
            [nextY + hh, other.y + ohh],
          ];
          for (const [mine, theirs] of yPairs) {
            const diff = theirs - mine;
            if (Math.abs(diff) < bestDy) {
              bestDy = Math.abs(diff);
              nextY = Math.round(nextY + diff);
              guideY = theirs;
            }
          }
        }
      }

      setAlignGuides({ x: guideX, y: guideY });

      const deltaX = nextX - drag.origX;
      const deltaY = nextY - drag.origY;

      onChangeProject(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => {
            const orig = drag.origPositions[n.id];
            if (!orig) return n;
            return { ...n, x: Math.round(orig.x + deltaX), y: Math.round(orig.y + deltaY) };
          }),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'node-resize') {
      const dx = world.x - drag.startWorldX;
      const dy = world.y - drag.startWorldY;
      if (Math.hypot(dx, dy) > 1.5) drag.moved = true;

      let left = drag.origX - drag.origW / 2;
      let right = drag.origX + drag.origW / 2;
      let top = drag.origY - drag.origH / 2;
      let bottom = drag.origY + drag.origH / 2;
      const minW = 28;
      const minH = 24;

      if (drag.handle.includes('e')) right = Math.max(left + minW, right + dx);
      if (drag.handle.includes('w')) left = Math.min(right - minW, left + dx);
      if (drag.handle.includes('s')) bottom = Math.max(top + minH, bottom + dy);
      if (drag.handle.includes('n')) top = Math.min(bottom - minH, top + dy);

      let nextW = Math.round(right - left);
      let nextH = Math.round(bottom - top);

      // Hold Shift on corner handles to preserve aspect ratio
      if (e.shiftKey && drag.handle.length === 2) {
        const aspect = drag.origW / Math.max(1, drag.origH);
        nextH = Math.max(minH, Math.round(nextW / aspect));
        if (drag.handle.includes('n')) top = bottom - nextH;
        else bottom = top + nextH;
      }

      const nextX = Math.round((left + right) / 2);
      const nextY = Math.round((top + bottom) / 2);

      onChangeProject(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === drag.id
              ? { ...n, x: nextX, y: nextY, width: nextW, height: nextH }
              : n
          ),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'node-rotate') {
      drag.moved = true;
      const rad = Math.atan2(world.y - drag.centerY, world.x - drag.centerX);
      let deg = Math.round((rad * 180) / Math.PI + 90);
      deg = ((deg % 360) + 360) % 360;
      if (e.shiftKey) {
        deg = Math.round(deg / 15) * 15;
      }
      onChangeProject(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === drag.id ? { ...n, rotation: deg } : n
          ),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'node-radius') {
      const dx = world.x - drag.startWorldX;
      if (Math.abs(dx) > 1) drag.moved = true;
      const nextR = Math.max(
        0,
        Math.min(drag.maxRadius, Math.round(drag.origRadius + dx))
      );
      onChangeProject(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === drag.id ? { ...n, cornerRadius: nextR } : n
          ),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'compartment') {
      const dx = world.x - drag.startWorldX;
      const dy = world.y - drag.startWorldY;
      if (Math.hypot(dx, dy) > 2) drag.moved = true;
      onChangeProject(
        (prev) => ({
          ...prev,
          compartments: prev.compartments.map((c) =>
            c.id === drag.id
              ? { ...c, x: Math.round(drag.origX + dx), y: Math.round(drag.origY + dy) }
              : c
          ),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'comp-resize') {
      const dx = world.x - drag.startWorldX;
      const dy = world.y - drag.startWorldY;
      if (Math.hypot(dx, dy) > 2) drag.moved = true;
      onChangeProject(
        (prev) => ({
          ...prev,
          compartments: prev.compartments.map((c) =>
            c.id === drag.id
              ? {
                  ...c,
                  width: Math.max(160, Math.round(drag.origW + dx)),
                  height: Math.max(28, Math.round(drag.origH + dy)),
                }
              : c
          ),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'svg-layer') {
      const dx = world.x - drag.startWorldX;
      const dy = world.y - drag.startWorldY;
      if (Math.hypot(dx, dy) > 2) drag.moved = true;
      onChangeProject(
        (prev) => ({
          ...prev,
          svgLayers: (prev.svgLayers || []).map((l) =>
            l.id === drag.id
              ? { ...l, x: Math.round(drag.origX + dx), y: Math.round(drag.origY + dy) }
              : l
          ),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'svg-resize') {
      const dx = world.x - drag.startWorldX;
      if (Math.abs(dx) > 2) drag.moved = true;
      const nextW = Math.max(24, Math.round(drag.origW + dx));
      const nextH = Math.max(24, Math.round(nextW / drag.aspect));
      onChangeProject(
        (prev) => ({
          ...prev,
          svgLayers: (prev.svgLayers || []).map((l) =>
            l.id === drag.id ? { ...l, width: nextW, height: nextH } : l
          ),
        }),
        false
      );
      return;
    }

    if (drag.kind === 'edge-curve') {
      const dx = world.x - drag.startWorldX;
      const dy = world.y - drag.startWorldY;
      const proj = dx * drag.nx + dy * drag.ny;
      if (Math.abs(proj) > 1) drag.moved = true;
      const nextOffset = Math.max(-220, Math.min(220, Math.round(drag.origOffset + proj)));
      onChangeProject(
        (prev) => ({
          ...prev,
          edges: prev.edges.map((ed) =>
            ed.id === drag.id ? { ...ed, curveOffset: nextOffset } : ed
          ),
        }),
        false
      );
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (drag?.kind === 'draw-edge') {
      dragRef.current = null;
      if (drag.moved) {
        // Check if released over a visible node to snap to it; otherwise finish at free coordinates
        const hitNode = [...project.nodes]
          .reverse()
          .find(
            (n) =>
              !n.hidden &&
              Math.abs(drag.endWorldX - n.x) <= n.width / 2 + 6 &&
              Math.abs(drag.endWorldY - n.y) <= n.height / 2 + 6
          );
        const endAnchor:
          | { type: 'node'; id: string }
          | { type: 'point'; x: number; y: number } =
          hitNode && !(drag.start.type === 'node' && drag.start.id === hitNode.id)
            ? { type: 'node', id: hitNode.id }
            : { type: 'point', x: drag.endWorldX, y: drag.endWorldY };
        commitDrawnEdge(drag.start, endAnchor);
      }
      return;
    }
    if (drag?.kind === 'marquee') {
      if (drag.moved && marquee && onSelectNodeIds) {
        const minX = Math.min(marquee.x1, marquee.x2);
        const maxX = Math.max(marquee.x1, marquee.x2);
        const minY = Math.min(marquee.y1, marquee.y2);
        const maxY = Math.max(marquee.y1, marquee.y2);
        const hits = project.nodes
          .filter((n) => {
            if (n.hidden) return false;
            const l = n.x - n.width / 2;
            const r = n.x + n.width / 2;
            const t = n.y - n.height / 2;
            const b = n.y + n.height / 2;
            return r >= minX && l <= maxX && b >= minY && t <= maxY;
          })
          .map((n) => n.id);
        if (hits.length > 0) {
          onSelectNodeIds(hits);
        }
      }
      setMarquee(null);
      dragRef.current = null;
      return;
    }
    if (drag && drag.kind !== 'pan' && drag.moved) {
      onChangeProject((prev) => ({ ...prev }), true);
    }
    dragRef.current = null;
    if (alignGuides.x !== null || alignGuides.y !== null) {
      setAlignGuides({ x: null, y: null });
    }
  };

  const handleDragOverFile = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      setIsDragOverFile(true);
    }
  };

  const handleDropFile = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onDropSvgFile(file);
    }
  };

  const getStepOpacity = (step: number) => {
    if (playbackMode === 'continuous') return 1;
    return step <= currentStep ? 1 : futureStepOpacity;
  };

  const isStepHighlighted = (step: number) =>
    playbackMode === 'steps' && step === currentStep;

  const connectStartOrigin = connectStart
    ? connectStart.type === 'node'
      ? nodeMap.get(connectStart.id) || null
      : { x: connectStart.x, y: connectStart.y }
    : null;

  return (
    <div
      ref={containerRef}
      className={`canvas-stage ${isDark ? 'stage-dark' : 'stage-light'} ${
        activeTool === 'pan' || spacePressed
          ? 'cursor-grab'
          : isAddTool
          ? 'cursor-crosshair'
          : isConnectTool
          ? 'cursor-cell'
          : ''
      }`}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onDragOver={handleDragOverFile}
      onDragLeave={() => setIsDragOverFile(false)}
      onDrop={handleDropFile}
    >
      {(isAddTool || isConnectTool) && (
        <div className="canvas-hint-pill">
          {isAddTool && 'Haz clic en el lienzo para insertar el elemento (Esc para cancelar)'}
          {isConnectTool &&
            (!connectStart
              ? 'Arrastra o haz clic en el lienzo para tirar una línea libre, o conecta dos elementos · Shift: 45° · Esc: cancelar'
              : 'Haz clic en el punto final (libre o sobre un objeto) · Shift: 45° · Esc: cancelar')}
        </div>
      )}

      {!presentationMode && project.focusRegion && !isAddTool && !isConnectTool && (
        <div className="canvas-hint-pill focus-active-pill">
          <Focus size={13} />
          <span>Modo Énfasis / Zoom activo</span>
          <button
            className="focus-clear-mini"
            onClick={(e) => {
              e.stopPropagation();
              onClearFocusRegion();
            }}
          >
            <X size={12} />
            Vista completa
          </button>
        </div>
      )}

      {isDragOverFile && (
        <div className="drop-overlay">
          <Upload size={32} />
          <span>
            Suelta un archivo .svg, imagen (PNG / GIF / JPG / TIFF) o espectro (.jdx / .csv)
          </span>
        </div>
      )}

      <svg ref={svgRef} className="pathway-svg-root">
        <defs>
          {/* Optional Canvas Grid Patterns (20px minor + 100px major) */}
          <pattern id="liveGridMinor" width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke={effectiveBgIsDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)'}
              strokeWidth="0.8"
            />
          </pattern>
          <pattern id="liveGridMajor" width="100" height="100" patternUnits="userSpaceOnUse">
            <rect width="100" height="100" fill="url(#liveGridMinor)" />
            <path
              d="M 100 0 L 0 0 0 100"
              fill="none"
              stroke={effectiveBgIsDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.16)'}
              strokeWidth="1"
            />
          </pattern>

          {/* Custom Fill Definitions for Nodes & Compartments (PowerPoint Multi-stop Gradients, Patterns, Images) */}
          {[
            ...project.nodes.map((n) => ({
              key: `n-${compKey(n.id)}`,
              item: n,
              fallback2: darkenHex(n.color, 0.78),
            })),
            ...project.compartments.map((c) => ({
              key: `c-${compKey(c.id)}`,
              item: c,
              fallback2: effectiveBg,
            })),
          ].map(({ key, item, fallback2 }) => {
            const ft = item.fillType;
            if (!ft || ft === 'solid' || ft === 'none') return null;

            if (ft === 'linear-gradient') {
              const g = angleToLinearGradientCoords(item.gradientAngle ?? 135);
              const stops = resolveGradientStops(item, fallback2);
              return (
                <linearGradient key={key} id={`fill-${key}`} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>
                  {stops.map((st, idx) => (
                    <stop
                      key={idx}
                      offset={`${st.offset}%`}
                      stopColor={st.color}
                      stopOpacity={st.opacity ?? 1}
                    />
                  ))}
                </linearGradient>
              );
            }

            if (ft === 'radial-gradient') {
              const ro = getRadialOriginCoords(item.radialOrigin);
              const stops = resolveGradientStops(item, fallback2);
              return (
                <radialGradient key={key} id={`fill-${key}`} cx={ro.cx} cy={ro.cy} r="72%">
                  {stops.map((st, idx) => (
                    <stop
                      key={idx}
                      offset={`${st.offset}%`}
                      stopColor={st.color}
                      stopOpacity={st.opacity ?? 1}
                    />
                  ))}
                </radialGradient>
              );
            }

            if (ft === 'pattern') {
              const sz = item.patternScale || 12;
              const half = sz / 2;
              const fg = item.gradientColor2 || '#475569';
              const pk = item.patternKind || 'dots';
              return (
                <pattern
                  key={key}
                  id={`fill-${key}`}
                  width={sz}
                  height={sz}
                  patternUnits="userSpaceOnUse"
                >
                  <rect width={sz} height={sz} fill={item.color} />
                  {pk === 'dots' && (
                    <circle cx={half} cy={half} r={Math.max(1.3, sz * 0.16)} fill={fg} opacity="0.7" />
                  )}
                  {pk === 'stripes' && (
                    <path
                      d={`M -2 ${sz} L ${sz} -2 M ${half} ${sz + 2} L ${sz + 2} ${half}`}
                      stroke={fg}
                      strokeWidth={Math.max(1.5, sz * 0.18)}
                      opacity="0.55"
                    />
                  )}
                  {pk === 'horizontal' && (
                    <line x1={0} y1={half} x2={sz} y2={half} stroke={fg} strokeWidth={Math.max(1.4, sz * 0.15)} opacity="0.55" />
                  )}
                  {pk === 'vertical' && (
                    <line x1={half} y1={0} x2={half} y2={sz} stroke={fg} strokeWidth={Math.max(1.4, sz * 0.15)} opacity="0.55" />
                  )}
                  {pk === 'grid' && (
                    <path
                      d={`M ${sz} 0 L 0 0 0 ${sz}`}
                      fill="none"
                      stroke={fg}
                      strokeWidth={Math.max(1, sz * 0.1)}
                      opacity="0.55"
                    />
                  )}
                  {pk === 'crosshatch' && (
                    <path
                      d={`M 0 0 L ${sz} ${sz} M ${sz} 0 L 0 ${sz}`}
                      stroke={fg}
                      strokeWidth={Math.max(1, sz * 0.09)}
                      opacity="0.5"
                    />
                  )}
                  {pk === 'diamonds' && (
                    <path
                      d={`M ${half} 1 L ${sz - 1} ${half} L ${half} ${sz - 1} L 1 ${half} Z`}
                      fill="none"
                      stroke={fg}
                      strokeWidth={Math.max(1, sz * 0.1)}
                      opacity="0.55"
                    />
                  )}
                </pattern>
              );
            }

            if (ft === 'image' && item.fillImage) {
              if (item.fillImageFit === 'tile') {
                return (
                  <pattern
                    key={key}
                    id={`fill-${key}`}
                    width="48"
                    height="48"
                    patternUnits="userSpaceOnUse"
                  >
                    <image
                      href={item.fillImage}
                      x="0"
                      y="0"
                      width="48"
                      height="48"
                      preserveAspectRatio="xMidYMid slice"
                    />
                  </pattern>
                );
              }
              return (
                <pattern
                  key={key}
                  id={`fill-${key}`}
                  width="1"
                  height="1"
                  patternContentUnits="objectBoundingBox"
                >
                  <image
                    href={item.fillImage}
                    x="0"
                    y="0"
                    width="1"
                    height="1"
                    preserveAspectRatio={
                      item.fillImageFit === 'contain'
                        ? 'xMidYMid meet'
                        : 'xMidYMid slice'
                    }
                  />
                </pattern>
              );
            }
            return null;
          })}

          {project.compartments.map((comp) => {
            const ck = compKey(comp.id);
            const headColor = comp.color || '#e5a957';
            const headStroke = darkenHex(headColor, 0.72);
            return (
              <React.Fragment key={`defs-${ck}`}>
                <linearGradient id={`liveCyto-${ck}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={comp.color || '#dfeafa'} stopOpacity={0.95} />
                  <stop offset="60%" stopColor={comp.color || '#dfeafa'} stopOpacity={0.42} />
                  <stop offset="100%" stopColor={effectiveBg} stopOpacity={0.15} />
                </linearGradient>
                <linearGradient id={`liveMito-${ck}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={comp.color || '#f7efe5'} stopOpacity={0.85} />
                  <stop offset="100%" stopColor={effectiveBg} stopOpacity={0.35} />
                </linearGradient>
                <pattern
                  id={`liveLipid-${ck}`}
                  x="0"
                  y="0"
                  width="36"
                  height="38"
                  patternUnits="userSpaceOnUse"
                >
                  <rect x="0" y="5" width="36" height="28" fill={headColor} fillOpacity={0.18} />
                  {[6, 18, 30].map((cx, i) => {
                    const fluidDur = (
                      2.6 /
                      Math.max(0.25, (comp.membraneFluidSpeed ?? 1) * globalSpeed)
                    ).toFixed(2);
                    const cls =
                      comp.membraneFluid && isPlaying
                        ? `lipid-unit-bob-${i}`
                        : '';
                    return (
                      <g
                        key={i}
                        className={cls}
                        style={
                          comp.membraneFluid
                            ? {
                                animationDuration: `${fluidDur}s`,
                                animationPlayState: playState,
                              }
                            : undefined
                        }
                      >
                        <path
                          d={`M ${cx - 1.6} 8 C ${cx - 3.2} 12 ${cx - 0.4} 15 ${cx - 1.5} 18.2`}
                          fill="none"
                          stroke={headStroke}
                          strokeWidth="1.05"
                          strokeLinecap="round"
                          opacity="0.72"
                        />
                        <path
                          d={`M ${cx + 1.6} 8 C ${cx + 3.4} 12.5 ${cx + 0.3} 15 ${cx + 2.1} 18.2`}
                          fill="none"
                          stroke={headStroke}
                          strokeWidth="1.05"
                          strokeLinecap="round"
                          opacity="0.72"
                        />
                        <path
                          d={`M ${cx - 1.6} 30 C ${cx - 3.2} 26 ${cx - 0.4} 23 ${cx - 1.5} 19.8`}
                          fill="none"
                          stroke={headStroke}
                          strokeWidth="1.05"
                          strokeLinecap="round"
                          opacity="0.72"
                        />
                        <path
                          d={`M ${cx + 1.6} 30 C ${cx + 3.4} 25.5 ${cx + 0.3} 23 ${cx + 2.1} 19.8`}
                          fill="none"
                          stroke={headStroke}
                          strokeWidth="1.05"
                          strokeLinecap="round"
                          opacity="0.72"
                        />
                        <circle
                          cx={cx}
                          cy="5.2"
                          r="4.1"
                          fill={headColor}
                          stroke={headStroke}
                          strokeWidth="0.75"
                        />
                        <circle
                          cx={cx - 1.2}
                          cy="4"
                          r="1.15"
                          fill="#ffffff"
                          fillOpacity="0.58"
                        />
                        <circle
                          cx={cx}
                          cy="32.8"
                          r="4.1"
                          fill={headColor}
                          stroke={headStroke}
                          strokeWidth="0.75"
                        />
                        <circle
                          cx={cx - 1.2}
                          cy="31.6"
                          r="1.15"
                          fill="#ffffff"
                          fillOpacity="0.58"
                        />
                      </g>
                    );
                  })}
                </pattern>
              </React.Fragment>
            );
          })}
          <filter id="academicStepHalo" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#1d4ed8" floodOpacity="0.45" />
          </filter>
          {project.focusRegion && (
            <mask id="focusSpotlightMask">
              <rect
                x={0}
                y={0}
                width={project.canvasWidth}
                height={project.canvasHeight}
                fill="#ffffff"
              />
              <rect
                x={project.focusRegion.x}
                y={project.focusRegion.y}
                width={project.focusRegion.width}
                height={project.focusRegion.height}
                rx={18}
                fill="#000000"
              />
            </mask>
          )}
          {uniqueColors.map((color) => {
            const k = colorKey(color);
            return (
              <React.Fragment key={k}>
                <marker
                  id={`live-arrow-${k}`}
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill={color} />
                </marker>
                <marker
                  id={`live-open-arrow-${k}`}
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path
                    d="M 1.5 1.8 L 8.5 5 L 1.5 8.2"
                    fill="none"
                    stroke={color}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </marker>
                <marker
                  id={`live-diamond-${k}`}
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <polygon points="1,5 5,1.5 9,5 5,8.5" fill={color} />
                </marker>
                <marker
                  id={`live-circle-${k}`}
                  viewBox="0 0 10 10"
                  refX="5"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <circle cx="5" cy="5" r="3.4" fill={color} />
                </marker>
                <marker
                  id={`live-tbar-${k}`}
                  viewBox="0 0 10 10"
                  refX="5"
                  refY="5"
                  markerWidth="8"
                  markerHeight="8"
                  orient="auto"
                >
                  <line
                    x1="5"
                    y1="0.8"
                    x2="5"
                    y2="9.2"
                    stroke={color}
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </marker>
              </React.Fragment>
            );
          })}
        </defs>

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Academic Figure Page */}
          <rect
            x={0}
            y={0}
            width={project.canvasWidth}
            height={project.canvasHeight}
            rx={12}
            fill={effectiveBg}
            stroke={effectiveBorder}
            strokeWidth={1.2}
          />

          {/* Optional Vector Grid */}
          {showGrid && (
            <rect
              x={0}
              y={0}
              width={project.canvasWidth}
              height={project.canvasHeight}
              rx={12}
              fill="url(#liveGridMajor)"
              style={{ pointerEvents: 'none' }}
            />
          )}

          {/* COMPARTMENTS */}
          {project.compartments.map((comp) => {
            if (comp.hidden) return null;
            const isSelected =
              selection?.type === 'compartment' && selection.id === comp.id;
            const style = comp.style || 'plain';
            const ck = compKey(comp.id);
            const compStroke =
              comp.borderColor ||
              (style === 'membrane'
                ? darkenHex(comp.color || '#e5a957', 0.82)
                : style === 'mitochondria'
                ? '#c79a63'
                : effectiveBgIsDark
                ? '#334155'
                : '#cbd5e1');

            const startDragComp = (e: React.PointerEvent) => {
              if (isAddTool || isConnectTool) return;
              e.stopPropagation();
              onSelect({ type: 'compartment', id: comp.id });
              if (comp.locked) return;
              const world = clientToWorld(e.clientX, e.clientY);
              dragRef.current = {
                kind: 'compartment',
                id: comp.id,
                startWorldX: world.x,
                startWorldY: world.y,
                origX: comp.x,
                origY: comp.y,
                moved: false,
              };
            };

            const compFilter = getShadowCssFilter(
              comp.shadowKind,
              comp.shadowColor,
              comp.shadowBlur,
              comp.shadowOpacity,
              {
                enabled: comp.glowEnabled,
                color: comp.glowColor || comp.color,
                radius: comp.glowRadius,
                intensity: comp.glowIntensity,
              }
            );

            return (
              <g
                key={comp.id}
                style={compFilter ? { filter: compFilter } : undefined}
              >
                {style === 'membrane' ? (
                  <rect
                    x={comp.x}
                    y={comp.y}
                    width={comp.width}
                    height={comp.height}
                    rx={4}
                    fill={`url(#liveLipid-${ck})`}
                    stroke={isSelected ? '#1d4ed8' : compStroke}
                    strokeWidth={isSelected ? 2 : 1}
                    style={{ cursor: 'move' }}
                    onPointerDown={startDragComp}
                  />
                ) : style === 'mitochondria' ? (
                  <>
                    <rect
                      x={comp.x}
                      y={comp.y}
                      width={comp.width}
                      height={comp.height}
                      rx={28}
                      fill={`url(#liveMito-${ck})`}
                      stroke={isSelected ? '#1d4ed8' : compStroke}
                      strokeWidth={isSelected ? 2.5 : 2.1}
                      style={{ cursor: 'move' }}
                      onPointerDown={startDragComp}
                    />
                    <rect
                      x={comp.x + 7}
                      y={comp.y + 7}
                      width={comp.width - 14}
                      height={comp.height - 14}
                      rx={22}
                      fill="none"
                      stroke={compStroke}
                      strokeWidth={1}
                      strokeDasharray="6 4"
                      opacity={0.7}
                      style={{ pointerEvents: 'none' }}
                    />
                    <text
                      x={comp.x + 24}
                      y={comp.y + 30}
                      fill={effectiveBgIsDark ? '#cbd5e1' : '#475569'}
                      fontSize={11.5}
                      fontWeight={700}
                      letterSpacing="0.06em"
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      {comp.label}
                    </text>
                  </>
                ) : style === 'cytoplasm' ? (
                  <>
                    <rect
                      x={comp.x}
                      y={comp.y}
                      width={comp.width}
                      height={comp.height}
                      rx={12}
                      fill={`url(#liveCyto-${ck})`}
                      stroke={isSelected ? '#1d4ed8' : compStroke}
                      strokeWidth={isSelected ? 2 : 1.2}
                      style={{ cursor: 'move' }}
                      onPointerDown={startDragComp}
                    />
                    <text
                      x={comp.x + 16}
                      y={comp.y + comp.height - 14}
                      fill={effectiveBgIsDark ? '#94a3b8' : '#64748b'}
                      fontSize={11}
                      fontWeight={700}
                      letterSpacing="0.06em"
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      {comp.label}
                    </text>
                  </>
                ) : (
                  <>
                    <rect
                      x={comp.x}
                      y={comp.y}
                      width={comp.width}
                      height={comp.height}
                      rx={16}
                      fill={
                        comp.fillType === 'none'
                          ? 'none'
                          : comp.fillType &&
                            comp.fillType !== 'solid' &&
                            (comp.fillType !== 'image' || comp.fillImage)
                          ? `url(#fill-c-${ck})`
                          : `${comp.color}55`
                      }
                      fillOpacity={comp.fillType === 'none' ? 0 : comp.fillOpacity ?? 1}
                      stroke={
                        isSelected
                          ? '#1d4ed8'
                          : comp.borderStyle === 'none'
                          ? 'none'
                          : compStroke
                      }
                      strokeOpacity={
                        isSelected ? 1 : comp.borderStyle === 'none' ? 0 : comp.borderOpacity ?? 1
                      }
                      strokeWidth={
                        isSelected ? 2 : comp.borderWidth ?? 1.3
                      }
                      strokeDasharray={
                        comp.borderStyle
                          ? getBorderDashArray(
                              comp.borderStyle,
                              comp.borderDashLength,
                              comp.borderDashGap
                            )
                          : comp.dashed
                          ? '7 5'
                          : undefined
                      }
                      style={{ cursor: 'move' }}
                      onPointerDown={startDragComp}
                    />
                    <text
                      x={comp.x + 18}
                      y={comp.y + 24}
                      fill={effectiveBgIsDark ? '#94a3b8' : '#475569'}
                      fontSize={11}
                      fontWeight={700}
                      letterSpacing="0.06em"
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      {comp.label}
                    </text>
                  </>
                )}

                {isSelected && (
                  <rect
                    x={comp.x + comp.width - 10}
                    y={comp.y + comp.height - 10}
                    width={12}
                    height={12}
                    rx={3}
                    fill="#1d4ed8"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                    style={{ cursor: 'nwse-resize' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const world = clientToWorld(e.clientX, e.clientY);
                      dragRef.current = {
                        kind: 'comp-resize',
                        id: comp.id,
                        startWorldX: world.x,
                        startWorldY: world.y,
                        origW: comp.width,
                        origH: comp.height,
                        moved: false,
                      };
                    }}
                  />
                )}
              </g>
            );
          })}

          {/* IMPORTED ANIMATED SVG LAYERS (Unified right inside the canvas!) */}
          {(project.svgLayers || []).map((layer) => {
            if (layer.hidden) return null;
            const isLayerSelected =
              selection?.type === 'svg-layer' && selection.layerId === layer.id;
            const selectedElementUid =
              selection?.type === 'svg-element' && selection.layerId === layer.id
                ? selection.uid
                : null;
            return (
              <ImportedSvgLayerNode
                key={layer.id}
                layer={layer}
                isLayerSelected={isLayerSelected}
                selectedElementUid={selectedElementUid}
                isPlaying={isPlaying}
                globalSpeed={globalSpeed}
                interactive={!presentationMode && !isAddTool && !isConnectTool}
                pathLengths={svgPathLengths[layer.id] || {}}
                onMeasuredLengths={onMeasuredSvgLengths}
                onSelectLayer={(layerId) => onSelect({ type: 'svg-layer', layerId })}
                onSelectElement={(layerId, uid) =>
                  onSelect({ type: 'svg-element', layerId, uid })
                }
                onStartDragLayer={handleStartDragSvgLayer}
                onStartResizeLayer={handleStartResizeSvgLayer}
              />
            );
          })}

          {/* EDGES */}
          {project.edges.map((edge) => {
            const eps = resolveEdgeEndpoints(edge, nodeMap);
            if (!eps) return null;
            const { source, target } = eps;

            const geom = computeEdgeGeometry(source, target, edge);
            const isSelected = selection?.type === 'edge' && selection.id === edge.id;
            const isBothFree =
              !edge.sourceId &&
              !edge.targetId &&
              Boolean(edge.sourcePoint) &&
              Boolean(edge.targetPoint);
            const activity = getEdgeActivityMultiplier(edge, project.nodes);
            const stepOpacity = getStepOpacity(edge.step || 1);
            const highlighted = isStepHighlighted(edge.step || 1);

            const effSpeed = Math.max(0.05, edge.speed * globalSpeed * activity);
            const durSec = 2.8 / effSpeed;
            const dashDur = 1.5 / effSpeed;
            const strokeColor =
              isDark && edge.color === '#1e293b' ? '#cbd5e1' : edge.color;
            const beadColor = edge.particleColor || strokeColor;
            const k = colorKey(strokeColor);

            const resolvedMarkers = resolveEdgeMarkers(edge);
            const markerUrl = (mk: string) =>
              mk === 'none' ? undefined : `url(#live-${mk}-${k})`;
            const markerEnd = markerUrl(resolvedMarkers.end);
            const markerStart = markerUrl(resolvedMarkers.start);
            const baseDashArray = resolveEdgeDashArray(edge);
            const showDashAnim =
              activity > 0 &&
              stepOpacity > 0.5 &&
              (edge.animation === 'dash' || edge.animation === 'both');
            const showParticles =
              activity > 0 &&
              stepOpacity > 0.5 &&
              (edge.animation === 'particles' || edge.animation === 'both');

            return (
              <g
                key={edge.id}
                opacity={activity === 0 ? Math.min(stepOpacity, 0.28) : stepOpacity}
                style={{ transition: 'opacity 0.26s ease' }}
              >
                <path
                  d={geom.d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  style={{ cursor: isBothFree && !isConnectTool ? 'move' : 'pointer' }}
                  onPointerDown={(e) => {
                    if (presentationMode) return;
                    if (isConnectTool) return;
                    e.stopPropagation();
                    onSelect({ type: 'edge', id: edge.id });
                    if (isBothFree && edge.sourcePoint && edge.targetPoint && e.button === 0) {
                      const world = clientToWorld(e.clientX, e.clientY);
                      dragRef.current = {
                        kind: 'edge-move',
                        id: edge.id,
                        startWorldX: world.x,
                        startWorldY: world.y,
                        origSrc: { ...edge.sourcePoint },
                        origTgt: { ...edge.targetPoint },
                        moved: false,
                      };
                    }
                  }}
                />

                {(isSelected || highlighted) && (
                  <path
                    d={geom.d}
                    fill="none"
                    stroke={isSelected ? '#1d4ed8' : beadColor}
                    strokeWidth={edge.strokeWidth + 4.5}
                    strokeLinecap="round"
                    opacity={0.24}
                    style={{ pointerEvents: 'none' }}
                  />
                )}

                {edge.fadedStart && (
                  <defs>
                    <linearGradient
                      id={`live-fade-${compKey(edge.id)}`}
                      gradientUnits="userSpaceOnUse"
                      x1={geom.startX}
                      y1={geom.startY}
                      x2={geom.endX}
                      y2={geom.endY}
                    >
                      <stop offset="0%" stopColor={strokeColor} stopOpacity="0.06" />
                      <stop offset="45%" stopColor={strokeColor} stopOpacity="0.95" />
                      <stop offset="100%" stopColor={strokeColor} stopOpacity="1" />
                    </linearGradient>
                  </defs>
                )}

                <path
                  d={geom.d}
                  fill="none"
                  stroke={
                    edge.fadedStart
                      ? `url(#live-fade-${compKey(edge.id)})`
                      : strokeColor
                  }
                  strokeWidth={edge.strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={baseDashArray}
                  markerStart={markerStart}
                  markerEnd={markerEnd}
                  style={{ pointerEvents: 'none' }}
                />

                {showDashAnim && (
                  <path
                    d={geom.d}
                    fill="none"
                    stroke={beadColor}
                    strokeWidth={edge.strokeWidth + 0.3}
                    strokeLinecap="round"
                    strokeDasharray="7 7"
                    className="svg-dash-flow"
                    style={{
                      pointerEvents: 'none',
                      animationDuration: `${dashDur.toFixed(2)}s`,
                      animationPlayState: playState,
                    }}
                  />
                )}

                {showParticles &&
                  Array.from({ length: edge.particleCount }).map((_, idx) => {
                    const begin = ((durSec / edge.particleCount) * idx).toFixed(2);
                    return (
                      <circle
                        key={`${edge.id}-p-${idx}-${durSec.toFixed(2)}-${edge.particleCount}`}
                        r={edge.particleSize}
                        fill={beadColor}
                        stroke="#ffffff"
                        strokeWidth={0.9}
                        style={{ pointerEvents: 'none' }}
                      >
                        <animateMotion
                          dur={`${durSec.toFixed(2)}s`}
                          begin={`${begin}s`}
                          repeatCount="indefinite"
                          path={geom.d}
                        />
                      </circle>
                    );
                  })}

                {edge.label && (
                  <g
                    transform={`translate(${geom.midX}, ${geom.midY - 10})`}
                    style={{ cursor: 'pointer' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelect({ type: 'edge', id: edge.id });
                    }}
                  >
                    <rect
                      x={-(edge.label.length * 3.3 + 7)}
                      y={-9}
                      width={edge.label.length * 6.6 + 14}
                      height={18}
                      rx={4}
                      fill={isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)'}
                      stroke={isSelected ? '#1d4ed8' : isDark ? '#334155' : '#cbd5e1'}
                      strokeWidth={0.9}
                    />
                    <text
                      x={0}
                      y={3.2}
                      textAnchor="middle"
                      fill={isDark ? '#f1f5f9' : '#1e293b'}
                      fontSize={10.5}
                      fontWeight={600}
                      style={{ userSelect: 'none' }}
                    >
                      {edge.label}
                    </text>
                  </g>
                )}

                {isSelected && !presentationMode && (
                  <>
                    <g transform={`translate(${geom.midX}, ${geom.midY})`}>
                      <circle
                        r={5.8}
                        fill="#ffffff"
                        stroke="#1d4ed8"
                        strokeWidth={2}
                        style={{ cursor: 'move' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const world = clientToWorld(e.clientX, e.clientY);
                          dragRef.current = {
                            kind: 'edge-curve',
                            id: edge.id,
                            startWorldX: world.x,
                            startWorldY: world.y,
                            origOffset: edge.curveOffset,
                            nx: geom.nx,
                            ny: geom.ny,
                            moved: false,
                          };
                        }}
                      >
                        <title>Arrastra para curvar o ajustar codo</title>
                      </circle>
                    </g>

                    {source.isFree && (
                      <g transform={`translate(${geom.startX}, ${geom.startY})`}>
                        <circle
                          r={6.5}
                          fill="#ffffff"
                          stroke="#10b981"
                          strokeWidth={2.4}
                          style={{ cursor: 'crosshair' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            dragRef.current = {
                              kind: 'edge-endpoint',
                              id: edge.id,
                              which: 'source',
                              otherX: target.x,
                              otherY: target.y,
                              moved: false,
                            };
                          }}
                        >
                          <title>Mover punto inicial (Shift: 45°)</title>
                        </circle>
                      </g>
                    )}

                    {target.isFree && (
                      <g transform={`translate(${geom.endX}, ${geom.endY})`}>
                        <circle
                          r={6.5}
                          fill="#ffffff"
                          stroke="#1d4ed8"
                          strokeWidth={2.4}
                          style={{ cursor: 'crosshair' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            dragRef.current = {
                              kind: 'edge-endpoint',
                              id: edge.id,
                              which: 'target',
                              otherX: source.x,
                              otherY: source.y,
                              moved: false,
                            };
                          }}
                        >
                          <title>Mover punto final (Shift: 45°)</title>
                        </circle>
                      </g>
                    )}
                  </>
                )}
              </g>
            );
          })}

          {/* RUBBER-BAND CONNECTION / FREE-LINE PREVIEW */}
          {connectStartOrigin && cursorWorld && (
            <g style={{ pointerEvents: 'none' }}>
              <line
                x1={connectStartOrigin.x}
                y1={connectStartOrigin.y}
                x2={cursorWorld.x}
                y2={cursorWorld.y}
                stroke="#1d4ed8"
                strokeWidth={2}
                strokeDasharray="6 4"
              />
              <circle
                cx={connectStartOrigin.x}
                cy={connectStartOrigin.y}
                r={4.5}
                fill="#10b981"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
              <circle
                cx={cursorWorld.x}
                cy={cursorWorld.y}
                r={4.5}
                fill="#1d4ed8"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            </g>
          )}

          {/* NODES (with dynamic PTM, Dimerization & Role Badges!) */}
          {project.nodes.map((node) => {
            if (node.hidden) return null;
            // Bound Vectors (with valid Emitter & Receptor) are rendered as live transfer animations below
            if (
              node.role === 'vector' &&
              node.emitterId &&
              node.receptorId &&
              nodeMap.has(node.emitterId) &&
              nodeMap.has(node.receptorId)
            ) {
              return null;
            }

            const isSelected =
              (selection?.type === 'node' && selection.id === node.id) ||
              selectedNodeIds.includes(node.id);
            const isConnectOrigin =
              connectStart?.type === 'node' && connectStart.id === node.id;
            const stepOpacity = getStepOpacity(node.step || 1);
            const highlighted = isStepHighlighted(node.step || 1);
            const hw = node.width / 2;
            const hh = node.height / 2;

            const borderColor = node.inhibited
              ? '#b91c1c'
              : node.borderStyle === 'none'
              ? 'none'
              : node.borderColor || darkenHex(node.color, 0.72);
            const nodeBorderWidth =
              node.borderStyle === 'none'
                ? 0
                : node.borderWidth ?? (node.kind === 'outcome' ? 1.8 : 1.5);
            const nodeBorderDash = getBorderDashArray(
              node.borderStyle,
              node.borderDashLength,
              node.borderDashGap
            );
            const hasCustomFill =
              node.fillType &&
              node.fillType !== 'solid' &&
              node.fillType !== 'none' &&
              (node.fillType !== 'image' || Boolean(node.fillImage));
            const nodeFillPaint =
              node.fillType === 'none'
                ? 'none'
                : hasCustomFill
                ? `url(#fill-n-${compKey(node.id)})`
                : node.color;
            const nodeFillOpacity =
              node.fillType === 'none' ? 0 : node.fillOpacity ?? 1;
            const nodeStrokeOpacity =
              node.borderStyle === 'none' ? 0 : node.borderOpacity ?? 1;

            const shadowFilter = getShadowCssFilter(
              node.shadowKind,
              node.shadowColor,
              node.shadowBlur,
              node.shadowOpacity,
              {
                enabled: node.glowEnabled,
                color: node.glowColor || node.color,
                radius: node.glowRadius,
                intensity: node.glowIntensity,
              }
            );
            const rot = node.rotation || 0;
            const sx = node.flipX ? -1 : 1;
            const sy = node.flipY ? -1 : 1;
            const shapeTransform =
              rot !== 0 || sx !== 1 || sy !== 1
                ? `rotate(${rot}) scale(${sx}, ${sy})`
                : undefined;
            const nodeShape = node.shape || 'auto';
            const isCircuit = isCircuitShape(nodeShape);
            const isBioShape = isBioVectorShape(nodeShape);
            const isComplexShape = isComplexVectorShape(nodeShape);
            const isCustomGraphic =
              (nodeShape === 'custom-image' || nodeShape === 'custom-svg') &&
              Boolean(node.customGraphic);
            const polyPoints = getShapePolygonPoints(
              nodeShape,
              node.width,
              node.height
            );
            const labelOutsideBottom = isCircuit || isCustomGraphic || isBioShape;

            const textColor =
              node.textColor ||
              (node.kind === 'receptor' || labelOutsideBottom || node.fillType === 'none'
                ? effectiveBgIsDark
                  ? '#f1f5f9'
                  : '#1e293b'
                : getReadableTextColor(node.color, node.textTone));
            const subTextColor =
              textColor === '#ffffff' ? 'rgba(255,255,255,0.86)' : '#475569';
            const nodeFontFamily = node.fontFamily || defaultFont;
            const nodeFontWeight = getFontWeightNumber(node.fontWeight);
            const nodeFontStyle = node.fontStyle || 'normal';

            const animClass =
              isPlaying &&
              node.animation !== 'none' &&
              !node.inhibited &&
              stepOpacity > 0.5
                ? `node-anim-${node.animation}`
                : '';

            const evMeta = getMolecularEventMeta(node.molecularEvent);
            const evDurSec = Math.max(
              0.8,
              (node.eventDuration || 3.2) / Math.max(0.15, globalSpeed)
            );
            const evActive = stepOpacity > 0.5 && !node.inhibited;

            const subtitleText = node.inhibited
              ? 'INHIBIDA (0%)'
              : node.kind === 'enzyme' && (node.activity ?? 100) < 100
              ? `Actividad ${node.activity}%`
              : node.subtitle;

            const labelLines = node.label.split('\n');
            const fontSize =
              node.fontSize || (node.kind === 'outcome' ? 11.5 : 12);
            const lineHeight = fontSize * (node.lineHeight ?? 1.24);
            const labelStartY =
              (subtitleText ? -3 : 3.5) - ((labelLines.length - 1) * lineHeight) / 2;
            const textAlign = node.textAlign || 'center';
            const textAnchor =
              textAlign === 'left'
                ? 'start'
                : textAlign === 'right'
                ? 'end'
                : 'middle';
            const zoomLensCx =
              getZoomCalloutLensCenterX(nodeShape, node.width, node.height) *
              (node.flipX ? -1 : 1);
            const textX =
              labelOutsideBottom
                ? 0
                : textAlign === 'left'
                ? -hw + 8
                : textAlign === 'right'
                ? hw - 8
                : zoomLensCx;
            const textDecoration = getTextDecorationString(
              node.textUnderline,
              node.textStrikethrough
            );

            const rightFill = node.partnerColor || node.color;
            const rightBorder = darkenHex(rightFill, 0.72);
            const rightText = getReadableTextColor(rightFill);
            const subW = Math.max(46, node.width / 2 - 2);

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                opacity={stepOpacity}
                style={{
                  cursor: isConnectTool ? 'pointer' : 'grab',
                  transition: 'opacity 0.26s ease',
                }}
                onPointerDown={(e) => handleNodePointerDown(e, node)}
                onDoubleClick={(e) => {
                  if (presentationMode) return;
                  e.stopPropagation();
                  if (!isAddTool && !isConnectTool) {
                    setEditingNodeId(node.id);
                  }
                }}
              >
                <g
                  className={animClass}
                  filter={highlighted ? 'url(#academicStepHalo)' : undefined}
                >
                  {(isSelected || isConnectOrigin) && (
                    <rect
                      x={-hw - 5}
                      y={-hh - 5}
                      width={node.width + 10}
                      height={node.height + 10}
                      rx={node.kind === 'outcome' ? hh + 5 : 14}
                      fill="none"
                      stroke={isConnectOrigin ? '#15803d' : '#1d4ed8'}
                      strokeWidth={1.8}
                      strokeDasharray={isConnectOrigin ? '5 3' : '4 3'}
                    />
                  )}

                  {/* RECEPTOR (supports monomer/dimer assembly!) */}
                  {node.kind === 'receptor' ? (
                    <g style={shadowFilter ? { filter: shadowFilter } : undefined}>
                      <rect
                        x={-hw}
                        y={-hh}
                        width={node.width}
                        height={node.height}
                        fill="transparent"
                      />
                      <g
                        className={
                          evActive && evMeta.isDimer
                            ? evMeta.direction === 'detach'
                              ? 'mol-dissociate-left'
                              : 'mol-dimer-left'
                            : ''
                        }
                        style={{
                          animationDuration: `${evDurSec.toFixed(2)}s`,
                          animationPlayState: playState,
                        }}
                      >
                        <path
                          d="M -22 -30 C -22 -14, -6 -14, -6 -2 L -6 28 C -6 34, -17 34, -17 28 L -17 -6 C -25 -10, -27 -22, -22 -30 Z"
                          fill={nodeFillPaint}
                          stroke={borderColor}
                          strokeWidth={nodeBorderWidth}
                          strokeDasharray={nodeBorderDash}
                        />
                      </g>
                      <g
                        className={
                          evActive && evMeta.isDimer
                            ? evMeta.direction === 'detach'
                              ? 'mol-dissociate-right'
                              : 'mol-dimer-right'
                            : ''
                        }
                        style={{
                          animationDuration: `${evDurSec.toFixed(2)}s`,
                          animationPlayState: playState,
                        }}
                      >
                        <path
                          d="M 22 -30 C 22 -14, 6 -14, 6 -2 L 6 28 C 6 34, 17 34, 17 28 L 17 -6 C 25 -10, 27 -22, 22 -30 Z"
                          fill={rightFill}
                          stroke={rightBorder}
                          strokeWidth={nodeBorderWidth}
                          strokeDasharray={nodeBorderDash}
                        />
                      </g>
                      <circle
                        cx={0}
                        cy={-21}
                        r={5.5}
                        fill="#d94f4f"
                        stroke="#7f1d1d"
                        strokeWidth={1}
                      />
                      <text
                        x={0}
                        y={-42}
                        textAnchor="middle"
                        fill={textColor}
                        fontSize={fontSize}
                        fontWeight={nodeFontWeight}
                        fontStyle={nodeFontStyle}
                        fontFamily={nodeFontFamily}
                        style={{ userSelect: 'none', pointerEvents: 'none' }}
                      >
                        {evMeta.isDimer && node.partnerLabel
                          ? `${node.label} / ${node.partnerLabel}`
                          : node.label}
                      </text>
                    </g>
                  ) : evMeta.isDimer ? (
                    /* DYNAMIC PROTEIN DIMER / DISSOCIATION */
                    <g>
                      <rect
                        x={-hw - 16}
                        y={-hh}
                        width={node.width + 32}
                        height={node.height}
                        fill="transparent"
                      />
                      <g
                        className={
                          evActive
                            ? evMeta.direction === 'detach'
                              ? 'mol-dissociate-left'
                              : 'mol-dimer-left'
                            : ''
                        }
                        style={{
                          animationDuration: `${evDurSec.toFixed(2)}s`,
                          animationPlayState: playState,
                        }}
                      >
                        <rect
                          x={-subW - 1}
                          y={-hh}
                          width={subW}
                          height={node.height}
                          rx={Math.min(hh, 16)}
                          fill={nodeFillPaint}
                          stroke={borderColor}
                          strokeWidth={nodeBorderWidth}
                          strokeDasharray={nodeBorderDash}
                        />
                        <text
                          x={-subW / 2 - 1}
                          y={3.5}
                          textAnchor="middle"
                          fill={textColor}
                          fontSize={fontSize}
                          fontWeight={nodeFontWeight}
                          fontStyle={nodeFontStyle}
                          fontFamily={nodeFontFamily}
                          style={{ userSelect: 'none', pointerEvents: 'none' }}
                        >
                          {node.label}
                        </text>
                      </g>
                      <g
                        className={
                          evActive
                            ? evMeta.direction === 'detach'
                              ? 'mol-dissociate-right'
                              : 'mol-dimer-right'
                            : ''
                        }
                        style={{
                          animationDuration: `${evDurSec.toFixed(2)}s`,
                          animationPlayState: playState,
                        }}
                      >
                        <rect
                          x={1}
                          y={-hh}
                          width={subW}
                          height={node.height}
                          rx={Math.min(hh, 16)}
                          fill={rightFill}
                          stroke={rightBorder}
                          strokeWidth={nodeBorderWidth}
                          strokeDasharray={nodeBorderDash}
                        />
                        <text
                          x={subW / 2 + 1}
                          y={3.5}
                          textAnchor="middle"
                          fill={rightText}
                          fontSize={fontSize}
                          fontWeight={nodeFontWeight}
                          fontStyle={nodeFontStyle}
                          fontFamily={nodeFontFamily}
                          style={{ userSelect: 'none', pointerEvents: 'none' }}
                        >
                          {node.partnerLabel || node.label}
                        </text>
                      </g>
                    </g>
                  ) : (
                    /* STANDARD MONOMER / ENZYME / COFACTOR / OUTCOME / CUSTOM SHAPE / CIRCUIT */
                    <>
                      <rect
                        x={-hw}
                        y={-hh}
                        width={node.width}
                        height={node.height}
                        fill="transparent"
                      />
                      <g
                        transform={shapeTransform}
                        style={shadowFilter ? { filter: shadowFilter } : undefined}
                      >
                        {nodeShape === 'textbox' ? (
                          node.fillType && node.fillType !== 'none' ? (
                            <rect
                              x={-hw}
                              y={-hh}
                              width={node.width}
                              height={node.height}
                              rx={node.cornerRadius ?? 4}
                              fill={nodeFillPaint}
                              fillOpacity={nodeFillOpacity}
                              stroke={borderColor}
                              strokeOpacity={nodeStrokeOpacity}
                              strokeWidth={nodeBorderWidth}
                              strokeDasharray={nodeBorderDash}
                            />
                          ) : null
                        ) : isCustomGraphic && node.customGraphic ? (
                          <>
                            <image
                              href={node.customGraphic}
                              x={-hw}
                              y={-hh}
                              width={node.width}
                              height={node.height}
                              preserveAspectRatio="xMidYMid meet"
                            />
                            {node.borderStyle && node.borderStyle !== 'none' && (
                              <rect
                                x={-hw}
                                y={-hh}
                                width={node.width}
                                height={node.height}
                                rx={8}
                                fill="none"
                                stroke={borderColor}
                                strokeOpacity={nodeStrokeOpacity}
                                strokeWidth={nodeBorderWidth}
                                strokeDasharray={nodeBorderDash}
                              />
                            )}
                          </>
                        ) : isCircuit ? (
                          <g
                            dangerouslySetInnerHTML={{
                              __html: sanitizeSvgFragment(getCircuitShapeSvgMarkup(
                                node,
                                borderColor === 'none'
                                  ? effectiveBgIsDark
                                    ? '#e2e8f0'
                                    : '#1e293b'
                                  : borderColor,
                                nodeFillPaint === 'none' ? node.color : nodeFillPaint,
                                nodeBorderWidth || 2
                              )),
                            }}
                          />
                        ) : isComplexShape ? (
                          <g
                            dangerouslySetInnerHTML={{
                              __html: sanitizeSvgFragment(getComplexShapeSvgMarkup(
                                node,
                                nodeFillPaint,
                                borderColor === 'none'
                                  ? 'none'
                                  : borderColor,
                                nodeBorderWidth || 1.6,
                                nodeFillOpacity,
                                nodeBorderDash
                              )),
                            }}
                          />
                        ) : polyPoints ? (
                          <polygon
                            points={polyPoints}
                            fill={nodeFillPaint}
                            fillOpacity={nodeFillOpacity}
                            stroke={borderColor}
                            strokeOpacity={nodeStrokeOpacity}
                            strokeWidth={nodeBorderWidth}
                            strokeDasharray={nodeBorderDash}
                            strokeLinejoin="round"
                          />
                        ) : nodeShape === 'circle' ? (
                          <circle
                            cx={0}
                            cy={0}
                            r={Math.min(hw, hh)}
                            fill={nodeFillPaint}
                            fillOpacity={nodeFillOpacity}
                            stroke={borderColor}
                            strokeOpacity={nodeStrokeOpacity}
                            strokeWidth={nodeBorderWidth}
                            strokeDasharray={nodeBorderDash}
                          />
                        ) : nodeShape === 'ellipse' ||
                          (nodeShape === 'auto' && node.kind === 'outcome') ? (
                          <ellipse
                            cx={0}
                            cy={0}
                            rx={hw}
                            ry={hh}
                            fill={nodeFillPaint}
                            fillOpacity={nodeFillOpacity}
                            stroke={borderColor}
                            strokeOpacity={nodeStrokeOpacity}
                            strokeWidth={nodeBorderWidth}
                            strokeDasharray={nodeBorderDash}
                          />
                        ) : nodeShape === 'rect' ? (
                          <rect
                            x={-hw}
                            y={-hh}
                            width={node.width}
                            height={node.height}
                            rx={node.cornerRadius ?? 2}
                            fill={nodeFillPaint}
                            fillOpacity={nodeFillOpacity}
                            stroke={borderColor}
                            strokeOpacity={nodeStrokeOpacity}
                            strokeWidth={nodeBorderWidth}
                            strokeDasharray={nodeBorderDash}
                          />
                        ) : nodeShape === 'rounded' ||
                          (nodeShape === 'auto' && node.kind === 'enzyme') ? (
                          <rect
                            x={-hw}
                            y={-hh}
                            width={node.width}
                            height={node.height}
                            rx={node.cornerRadius ?? 9}
                            fill={nodeFillPaint}
                            fillOpacity={nodeFillOpacity}
                            stroke={borderColor}
                            strokeOpacity={nodeStrokeOpacity}
                            strokeWidth={nodeBorderWidth}
                            strokeDasharray={nodeBorderDash}
                          />
                        ) : nodeShape === 'pill' ||
                          (nodeShape === 'auto' &&
                            (node.kind === 'cofactor' ||
                              node.kind === 'regulator')) ? (
                          <rect
                            x={-hw}
                            y={-hh}
                            width={node.width}
                            height={node.height}
                            rx={hh}
                            fill={nodeFillPaint}
                            fillOpacity={nodeFillOpacity}
                            stroke={borderColor}
                            strokeOpacity={nodeStrokeOpacity}
                            strokeWidth={nodeBorderWidth}
                            strokeDasharray={nodeBorderDash}
                          />
                        ) : (
                          <rect
                            x={-hw}
                            y={-hh}
                            width={node.width}
                            height={node.height}
                            rx={node.cornerRadius ?? Math.min(hh, 18)}
                            fill={nodeFillPaint}
                            fillOpacity={nodeFillOpacity}
                            stroke={borderColor}
                            strokeOpacity={nodeStrokeOpacity}
                            strokeWidth={nodeBorderWidth}
                            strokeDasharray={nodeBorderDash}
                          />
                        )}
                      </g>

                      {editingNodeId !== node.id &&
                        labelLines.map((line, i) => {
                          const runs = parseRichTextLine(line);
                          return (
                            <text
                              key={i}
                              x={textX}
                              y={
                                labelOutsideBottom
                                  ? hh + 14 + i * lineHeight
                                  : labelStartY + i * lineHeight
                              }
                              textAnchor={labelOutsideBottom ? 'middle' : textAnchor}
                              fill={textColor}
                              fontSize={fontSize}
                              fontWeight={nodeFontWeight}
                              fontStyle={nodeFontStyle}
                              fontFamily={nodeFontFamily}
                              textDecoration={textDecoration}
                              style={{ userSelect: 'none', pointerEvents: 'none' }}
                            >
                              {runs.map((run, rIdx) =>
                                run.script === 'normal' ? (
                                  <React.Fragment key={rIdx}>{run.text}</React.Fragment>
                                ) : (
                                  <React.Fragment key={rIdx}>
                                    <tspan
                                      fontSize={fontSize * 0.72}
                                      dy={
                                        run.script === 'sub'
                                          ? fontSize * 0.25
                                          : -fontSize * 0.34
                                      }
                                    >
                                      {run.text}
                                    </tspan>
                                    <tspan
                                      fontSize={fontSize}
                                      dy={
                                        run.script === 'sub'
                                          ? -fontSize * 0.25
                                          : fontSize * 0.34
                                      }
                                    >
                                      {'\u200B'}
                                    </tspan>
                                  </React.Fragment>
                                )
                              )}
                            </text>
                          );
                        })}
                      {subtitleText && (
                        <text
                          x={labelOutsideBottom ? 0 : zoomLensCx}
                          y={
                            labelOutsideBottom
                              ? hh + 14 + labelLines.length * lineHeight
                              : labelLines.length > 1
                              ? 16
                              : 13
                          }
                          textAnchor="middle"
                          fill={node.inhibited ? '#b91c1c' : subTextColor}
                          fontSize={Math.max(8.5, fontSize - 2.5)}
                          fontWeight={500}
                          fontFamily={nodeFontFamily}
                          style={{ userSelect: 'none', pointerEvents: 'none' }}
                        >
                          {subtitleText}
                        </text>
                      )}
                    </>
                  )}

                  {/* DYNAMIC PTM BADGE (Mono/Di/Tri-Phosphorylation, Dephosphorylation, Methylation, Demethylation, Ub, Ac) */}
                  {evMeta.badge && evActive ? (
                    (() => {
                      const isPhosphateEv =
                        node.molecularEvent === 'phosphorylate' ||
                        node.molecularEvent === 'dephosphorylate';
                      const count = isPhosphateEv
                        ? node.phosphateCount || 1
                        : 1;
                      const st = PTM_STYLE_MAP[evMeta.badge];
                      const baseBx = node.kind === 'receptor' ? 22 : hw - 6;
                      const baseBy = node.kind === 'receptor' ? 22 : -hh + 2;
                      const spacing = 17;

                      return (
                        <g
                          transform={`translate(${baseBx}, ${baseBy})`}
                          style={{ pointerEvents: 'none' }}
                        >
                          {Array.from({ length: count }).map((_, idx) => {
                            // Position phosphates horizontally in a clean chain (innermost idx=0 on left -> outermost on right)
                            const offsetX =
                              count === 1
                                ? 0
                                : (idx - (count - 1)) * spacing;
                            // For attach: idx=0 arrives first (phase 0), idx=1 second (phase 1), idx=2 third (phase 2)
                            // For detach: outermost (idx = count-1) detaches first (phase 0), down to idx=0 last
                            const phase =
                              evMeta.direction === 'detach'
                                ? count - 1 - idx
                                : idx;
                            const animCls =
                              evMeta.direction === 'detach'
                                ? `mol-ptm-detach-${phase}`
                                : `mol-ptm-attach-${phase}`;

                            return (
                              <g
                                key={idx}
                                transform={`translate(${offsetX}, 0)`}
                              >
                                <g
                                  className={animCls}
                                  style={{
                                    animationDuration: `${evDurSec.toFixed(2)}s`,
                                    animationPlayState: playState,
                                  }}
                                >
                                  {idx > 0 && (
                                    <line
                                      x1={-spacing + 8}
                                      y1={0}
                                      x2={-8}
                                      y2={0}
                                      stroke={st.stroke}
                                      strokeWidth={2}
                                      strokeLinecap="round"
                                    />
                                  )}
                                  <circle
                                    r={9.2}
                                    fill={st.bg}
                                    stroke={st.stroke}
                                    strokeWidth={1.2}
                                  />
                                  <text
                                    x={0}
                                    y={3.2}
                                    textAnchor="middle"
                                    fill={st.text}
                                    fontSize={st.glyph.length > 1 ? 7.8 : 9.2}
                                    fontWeight={700}
                                    style={{ userSelect: 'none' }}
                                  >
                                    {st.glyph}
                                  </text>
                                </g>
                              </g>
                            );
                          })}
                        </g>
                      );
                    })()
                  ) : (
                    /* STATIC PTM BADGE (including P, 2P, 3P chains) */
                    node.ptm &&
                    node.ptm !== 'none' &&
                    (() => {
                      const st = PTM_STYLE_MAP[node.ptm];
                      const count = st.count || 1;
                      const baseBx = node.kind === 'receptor' ? 22 : hw - 6;
                      const baseBy = node.kind === 'receptor' ? 22 : -hh + 2;
                      const spacing = 17;

                      return (
                        <g
                          transform={`translate(${baseBx}, ${baseBy})`}
                          style={{ pointerEvents: 'none' }}
                        >
                          {Array.from({ length: count }).map((_, idx) => {
                            const offsetX =
                              count === 1
                                ? 0
                                : (idx - (count - 1)) * spacing;
                            return (
                              <g
                                key={idx}
                                transform={`translate(${offsetX}, 0)`}
                              >
                                {idx > 0 && (
                                  <line
                                    x1={-spacing + 8}
                                    y1={0}
                                    x2={-8}
                                    y2={0}
                                    stroke={st.stroke}
                                    strokeWidth={2}
                                    strokeLinecap="round"
                                  />
                                )}
                                <circle
                                  r={9}
                                  fill={st.bg}
                                  stroke={st.stroke}
                                  strokeWidth={1.2}
                                />
                                <text
                                  x={0}
                                  y={3.1}
                                  textAnchor="middle"
                                  fill={st.text}
                                  fontSize={st.glyph.length > 1 ? 7.8 : 9}
                                  fontWeight={700}
                                  style={{ userSelect: 'none' }}
                                >
                                  {st.glyph}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      );
                    })()
                  )}

                  {/* ROLE BADGE (Emisor E / Receptor R / Unbound Vector V) */}
                  {node.role && node.role !== 'none' && (
                    <g
                      transform={`translate(${-hw + 2}, ${hh - 2})`}
                      style={{ pointerEvents: 'none' }}
                    >
                      <rect
                        x={-8}
                        y={-8}
                        width={node.role === 'vector' ? 54 : 16}
                        height={16}
                        rx={8}
                        fill={
                          node.role === 'emitter'
                            ? '#1d4ed8'
                            : node.role === 'receptor'
                            ? '#0f766e'
                            : '#b45309'
                        }
                        stroke="#ffffff"
                        strokeWidth={1.2}
                      />
                      <text
                        x={node.role === 'vector' ? 19 : 0}
                        y={3.2}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize={8.5}
                        fontWeight={700}
                        style={{ userSelect: 'none' }}
                      >
                        {node.role === 'emitter'
                          ? 'E'
                          : node.role === 'receptor'
                          ? 'R'
                          : 'Vector'}
                      </text>
                    </g>
                  )}

                  {/* STEP BADGE */}
                  {playbackMode === 'steps' && (
                    <g transform={`translate(${-hw + 4}, ${-hh + 2})`}>
                      <circle
                        r={9.5}
                        fill={highlighted ? '#1d4ed8' : '#f1f5f9'}
                        stroke={highlighted ? '#ffffff' : '#64748b'}
                        strokeWidth={1.2}
                      />
                      <text
                        x={0}
                        y={3.2}
                        textAnchor="middle"
                        fill={highlighted ? '#ffffff' : '#1e293b'}
                        fontSize={9}
                        fontWeight={700}
                        style={{ userSelect: 'none', pointerEvents: 'none' }}
                      >
                        {node.step}
                      </text>
                    </g>
                  )}
                  {/* DIRECT SHAPE MANIPULATION HANDLES (8 Resize + Top Rotate + Corner Radius) */}
                  {selection?.type === 'node' &&
                    selection.id === node.id &&
                    !isConnectTool &&
                    !isAddTool && (
                      <g>
                        {/* Rotation stem & circular handle */}
                        <line
                          x1={0}
                          y1={-hh - 5}
                          x2={0}
                          y2={-hh - 23}
                          stroke="#1d4ed8"
                          strokeWidth={1.3}
                          style={{ pointerEvents: 'none' }}
                        />
                        <circle
                          cx={0}
                          cy={-hh - 26}
                          r={5.5}
                          fill="#ffffff"
                          stroke="#1d4ed8"
                          strokeWidth={1.8}
                          style={{ cursor: 'grab' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            dragRef.current = {
                              kind: 'node-rotate',
                              id: node.id,
                              centerX: node.x,
                              centerY: node.y,
                              moved: false,
                            };
                          }}
                        />

                        {/* PowerPoint-style Yellow Corner-Radius Handle for Rect / Rounded */}
                        {(nodeShape === 'rect' ||
                          nodeShape === 'rounded' ||
                          (nodeShape === 'auto' &&
                            node.kind !== 'outcome' &&
                            node.kind !== 'receptor')) && (
                          <polygon
                            points="0,-5 5,0 0,5 -5,0"
                            transform={`translate(${(-hw + Math.min(hh, node.cornerRadius ?? (nodeShape === 'rect' ? 2 : 10))).toFixed(1)}, ${(-hh + 6).toFixed(1)})`}
                            fill="#f59e0b"
                            stroke="#78350f"
                            strokeWidth={1.2}
                            style={{ cursor: 'ew-resize' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              const world = clientToWorld(e.clientX, e.clientY);
                              dragRef.current = {
                                kind: 'node-radius',
                                id: node.id,
                                startWorldX: world.x,
                                origRadius:
                                  node.cornerRadius ??
                                  (nodeShape === 'rect' ? 2 : 10),
                                maxRadius: Math.round(Math.min(hw, hh)),
                                moved: false,
                              };
                            }}
                          />
                        )}

                        {/* 8 Resize Handles */}
                        {(
                          [
                            { h: 'nw', x: -hw - 5, y: -hh - 5, c: 'nwse-resize' },
                            { h: 'n', x: 0, y: -hh - 5, c: 'ns-resize' },
                            { h: 'ne', x: hw + 5, y: -hh - 5, c: 'nesw-resize' },
                            { h: 'e', x: hw + 5, y: 0, c: 'ew-resize' },
                            { h: 'se', x: hw + 5, y: hh + 5, c: 'nwse-resize' },
                            { h: 's', x: 0, y: hh + 5, c: 'ns-resize' },
                            { h: 'sw', x: -hw - 5, y: hh + 5, c: 'nesw-resize' },
                            { h: 'w', x: -hw - 5, y: 0, c: 'ew-resize' },
                          ] as const
                        ).map((pt) => (
                          <rect
                            key={pt.h}
                            x={pt.x - 4.2}
                            y={pt.y - 4.2}
                            width={8.4}
                            height={8.4}
                            rx={2}
                            fill="#ffffff"
                            stroke="#1d4ed8"
                            strokeWidth={1.6}
                            style={{ cursor: pt.c }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              const world = clientToWorld(e.clientX, e.clientY);
                              dragRef.current = {
                                kind: 'node-resize',
                                id: node.id,
                                handle: pt.h,
                                startWorldX: world.x,
                                startWorldY: world.y,
                                origX: node.x,
                                origY: node.y,
                                origW: node.width,
                                origH: node.height,
                                moved: false,
                              };
                            }}
                          />
                        ))}
                      </g>
                    )}
                </g>
              </g>
            );
          })}

          {/* ACTIVE EMISOR -> VECTOR -> RECEPTOR TRANSFER ANIMATIONS */}
          {project.nodes.map((vec) => {
            if (vec.role !== 'vector' || !vec.emitterId || !vec.receptorId) {
              return null;
            }
            const emitter = nodeMap.get(vec.emitterId);
            const receptor = nodeMap.get(vec.receptorId);
            if (!emitter || !receptor) return null;

            const isSelected = selection?.type === 'node' && selection.id === vec.id;
            const stepOpacity = getStepOpacity(vec.step || 1);
            const isActive = stepOpacity > 0.5 && !emitter.inhibited;
            const traj = vec.vectorTrajectory || 'arc';
            const inter = vec.vectorInteraction || 'dock';
            const count = vec.vectorCount || 1;
            const geom = computeVectorTransferPath(emitter, receptor, traj, inter);
            const baseDur = Math.max(
              0.7,
              (vec.eventDuration || 2.8) /
                Math.max(0.15, globalSpeed * (traj === 'burst' ? 1.35 : 1))
            );
            const interMeta = VECTOR_INTERACTIONS.find((v) => v.id === inter);
            const interColor = interMeta?.color || vec.color;
            const strokeC = darkenHex(vec.color, 0.72);
            const textC = getReadableTextColor(vec.color);
            const pillW = Math.max(22, vec.label.length * 7.2 + 10);
            const pillH = 20;
            const motionPath = inter === 'catalyze' ? geom.roundTripD : geom.d;
            const durStr = `${baseDur.toFixed(2)}s`;

            return (
              <g
                key={`vtransfer-${vec.id}`}
                opacity={emitter.inhibited ? Math.min(stepOpacity, 0.28) : stepOpacity}
                style={{ transition: 'opacity 0.25s ease' }}
              >
                {/* Wide clickable hit trajectory to select this Vector anytime */}
                <path
                  d={geom.d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={18}
                  style={{ cursor: 'pointer' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelect({ type: 'node', id: vec.id });
                  }}
                />

                {/* Subtle dashed trajectory guide */}
                <path
                  d={geom.d}
                  fill="none"
                  stroke={isSelected ? '#1d4ed8' : vec.color}
                  strokeWidth={isSelected ? 2.2 : 1.3}
                  strokeDasharray="4 4"
                  opacity={isSelected ? 0.9 : 0.45}
                  style={{ pointerEvents: 'none' }}
                />

                {/* Receptor interaction effect upon arrival */}
                {isActive && inter === 'activate' && (
                  <ellipse
                    cx={receptor.x}
                    cy={receptor.y}
                    rx={receptor.width / 2 + 5}
                    ry={receptor.height / 2 + 5}
                    fill="none"
                    stroke={interColor}
                    strokeWidth={2.2}
                    className="vec-interact-pulse"
                    style={{
                      animationDuration: durStr,
                      animationPlayState: playState,
                      pointerEvents: 'none',
                    }}
                  />
                )}

                {isActive && inter === 'inhibit' && (
                  <g style={{ pointerEvents: 'none' }}>
                    <ellipse
                      cx={receptor.x}
                      cy={receptor.y}
                      rx={receptor.width / 2 + 4}
                      ry={receptor.height / 2 + 4}
                      fill="none"
                      stroke="#b91c1c"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      className="vec-interact-pulse"
                      style={{
                        animationDuration: durStr,
                        animationPlayState: playState,
                      }}
                    />
                    <g transform={`translate(${geom.endX}, ${geom.endY})`}>
                      <circle r={8} fill="#fee2e2" stroke="#b91c1c" strokeWidth={1.3} />
                      <text
                        x={0}
                        y={3.2}
                        textAnchor="middle"
                        fill="#b91c1c"
                        fontSize={10}
                        fontWeight={700}
                      >
                        ⊣
                      </text>
                    </g>
                  </g>
                )}

                {isActive && inter === 'dock' && (
                  <circle
                    cx={geom.endX}
                    cy={geom.endY}
                    r={12}
                    fill="none"
                    stroke={vec.color}
                    strokeWidth={1.8}
                    className="vec-interact-pulse"
                    style={{
                      animationDuration: durStr,
                      animationPlayState: playState,
                      pointerEvents: 'none',
                    }}
                  />
                )}

                {/* Traveling Vector units (1 = mono, 2 = di, 3 = tri) */}
                {isActive &&
                  Array.from({ length: count }).map((_, idx) => {
                    const begin = ((baseDur / Math.max(count, 1)) * idx).toFixed(2);
                    return (
                      <g
                        key={`${vec.id}-unit-${idx}-${durStr}-${count}-${traj}-${inter}`}
                        style={{ pointerEvents: 'none' }}
                      >
                        <g
                          className={
                            inter === 'absorb' ? 'vec-absorb-unit' : ''
                          }
                          style={{
                            animationDuration: durStr,
                            animationDelay: `${begin}s`,
                            animationPlayState: playState,
                          }}
                        >
                          {pillW <= 24 ? (
                            <circle
                              r={10.5}
                              fill={vec.color}
                              stroke={strokeC}
                              strokeWidth={1.4}
                            />
                          ) : (
                            <rect
                              x={-pillW / 2}
                              y={-pillH / 2}
                              width={pillW}
                              height={pillH}
                              rx={10}
                              fill={vec.color}
                              stroke={strokeC}
                              strokeWidth={1.4}
                            />
                          )}
                          <text
                            x={0}
                            y={3.4}
                            textAnchor="middle"
                            fill={textC}
                            fontSize={vec.label.length > 2 ? 9 : 10}
                            fontWeight={700}
                            style={{ userSelect: 'none' }}
                          >
                            {vec.label}
                          </text>
                        </g>
                        <animateMotion
                          dur={durStr}
                          begin={`${begin}s`}
                          repeatCount="indefinite"
                          path={motionPath}
                        />
                      </g>
                    );
                  })}

                {/* Clickable anchor badge at trajectory midpoint when selected */}
                {isSelected && (
                  <g
                    transform={`translate(${geom.midX}, ${geom.midY})`}
                    style={{ cursor: 'pointer' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelect({ type: 'node', id: vec.id });
                    }}
                  >
                    <rect
                      x={-36}
                      y={-11}
                      width={72}
                      height={22}
                      rx={11}
                      fill="#1e3a8a"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize={9.5}
                      fontWeight={700}
                      style={{ userSelect: 'none' }}
                    >
                      Vector: {vec.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {/* FOCUS / EMPHASIS SPOTLIGHT OVERLAY */}
          {project.focusRegion && (
            <g style={{ pointerEvents: 'none' }}>
              {project.focusRegion.dimOutside && (
                <rect
                  x={0}
                  y={0}
                  width={project.canvasWidth}
                  height={project.canvasHeight}
                  rx={12}
                  fill="rgba(15, 23, 42, 0.56)"
                  mask="url(#focusSpotlightMask)"
                />
              )}
              <rect
                x={project.focusRegion.x}
                y={project.focusRegion.y}
                width={project.focusRegion.width}
                height={project.focusRegion.height}
                rx={18}
                fill="none"
                stroke="#2563eb"
                strokeWidth={2}
                strokeDasharray="6 4"
                opacity={0.75}
              />
            </g>
          )}

          {/* MARQUEE BOX SELECTION OVERLAY */}
          {marquee &&
            Math.hypot(marquee.x2 - marquee.x1, marquee.y2 - marquee.y1) > 4 && (
              <rect
                x={Math.min(marquee.x1, marquee.x2)}
                y={Math.min(marquee.y1, marquee.y2)}
                width={Math.abs(marquee.x2 - marquee.x1)}
                height={Math.abs(marquee.y2 - marquee.y1)}
                rx={3}
                fill="rgba(37, 99, 235, 0.1)"
                stroke="#2563eb"
                strokeWidth={1.4 / Math.max(0.25, zoom)}
                strokeDasharray={`${5 / Math.max(0.25, zoom)} ${3 / Math.max(0.25, zoom)}`}
                style={{ pointerEvents: 'none' }}
              />
            )}

          {/* SMART ALIGNMENT GUIDES */}
          {showGuides && alignGuides.x !== null && (
            <line
              x1={alignGuides.x}
              y1={0}
              x2={alignGuides.x}
              y2={project.canvasHeight}
              stroke="#db2777"
              strokeWidth={1.1}
              strokeDasharray="4 3"
              style={{ pointerEvents: 'none' }}
            />
          )}
          {showGuides && alignGuides.y !== null && (
            <line
              x1={0}
              y1={alignGuides.y}
              x2={project.canvasWidth}
              y2={alignGuides.y}
              stroke="#db2777"
              strokeWidth={1.1}
              strokeDasharray="4 3"
              style={{ pointerEvents: 'none' }}
            />
          )}
        </g>
      </svg>

      {/* INLINE DOUBLE-CLICK TEXT EDITOR OVERLAY */}
      {editingNodeId &&
        (() => {
          const edNode = nodeMap.get(editingNodeId);
          if (!edNode) return null;
          const leftPx = pan.x + (edNode.x - edNode.width / 2) * zoom;
          const topPx = pan.y + (edNode.y - edNode.height / 2) * zoom;
          const wPx = Math.max(120, edNode.width * zoom);
          const hPx = Math.max(36, edNode.height * zoom);
          return (
            <textarea
              className="inline-canvas-editor"
              autoFocus
              value={edNode.label}
              style={{
                left: `${leftPx}px`,
                top: `${topPx}px`,
                width: `${wPx}px`,
                minHeight: `${hPx}px`,
                fontSize: `${Math.max(11, (edNode.fontSize || 12) * zoom)}px`,
                textAlign: edNode.textAlign || 'center',
                fontFamily: edNode.fontFamily || defaultFont,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) =>
                onChangeProject(
                  (prev) => ({
                    ...prev,
                    nodes: prev.nodes.map((n) =>
                      n.id === edNode.id ? { ...n, label: e.target.value } : n
                    ),
                  }),
                  false
                )
              }
              onBlur={() => {
                onChangeProject((prev) => ({ ...prev }), true);
                setEditingNodeId(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
                  e.preventDefault();
                  onChangeProject((prev) => ({ ...prev }), true);
                  setEditingNodeId(null);
                }
              }}
            />
          );
        })()}

      {/* OPTIONAL RULERS OVERLAY */}
      {showRulers && (
        <CanvasRulers
          width={stageSize.w}
          height={stageSize.h}
          pan={pan}
          zoom={zoom}
          cursorWorld={cursorWorld}
        />
      )}

      {/* Interactive Minimap */}
      {!presentationMode && showMinimap && (
        <CanvasMinimap
          project={project}
          stageSize={stageSize}
          pan={pan}
          zoom={zoom}
          effectiveBg={effectiveBg}
          selection={selection}
          selectedNodeIds={selectedNodeIds}
          hasSelection={hasSelection}
          onPanToWorldCenter={panToWorldCenter}
          onFitToView={fitToView}
          onCenterSelection={centerOnSelection}
          onClose={() => setShowMinimap(false)}
        />
      )}

      {/* BioRender-style Floating Bottom Canvas Bar */}
      {!presentationMode && (
      <div
        className="biorender-bottom-bar"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="bottom-size-wrap">
          <button
            className={`bottom-bar-btn ${isSizePopoverOpen ? 'active' : ''}`}
            onClick={() => {
              setIsSizePopoverOpen((v) => !v);
              setIsZoomPopoverOpen(false);
            }}
            title="Cambiar tamaño del lienzo"
          >
            <Maximize size={13} />
            <span>
              Tamaño ({project.canvasWidth}×{project.canvasHeight})
            </span>
          </button>

          {isSizePopoverOpen && (
            <div className="canvas-size-popover">
              <div className="size-pop-title">Tamaño del lienzo (px)</div>
              <div className="size-pop-inputs">
                <label>
                  <span>Ancho</span>
                  <input
                    type="number"
                    min={400}
                    max={3000}
                    step={20}
                    value={project.canvasWidth}
                    onChange={(e) =>
                      onChangeProject(
                        (prev) => ({
                          ...prev,
                          canvasWidth: Math.max(
                            400,
                            Math.min(3000, Number(e.target.value) || 1220)
                          ),
                        }),
                        true
                      )
                    }
                  />
                </label>
                <label>
                  <span>Alto</span>
                  <input
                    type="number"
                    min={300}
                    max={2400}
                    step={20}
                    value={project.canvasHeight}
                    onChange={(e) =>
                      onChangeProject(
                        (prev) => ({
                          ...prev,
                          canvasHeight: Math.max(
                            300,
                            Math.min(2400, Number(e.target.value) || 760)
                          ),
                        }),
                        true
                      )
                    }
                  />
                </label>
              </div>
              <div className="size-presets-list">
                {[
                  { label: 'Académico (1220×760)', w: 1220, h: 760 },
                  { label: 'PowerPoint 16:9 (1280×720)', w: 1280, h: 720 },
                  { label: 'Full HD 16:9 (1920×1080)', w: 1920, h: 1080 },
                  { label: 'Nature · 1 col (89 mm · 700×520)', w: 700, h: 520 },
                  { label: 'Nature · 2 col (183 mm · 1440×860)', w: 1440, h: 860 },
                  { label: 'Cell / Science · 2 col (178 mm · 1400×920)', w: 1400, h: 920 },
                  { label: 'Cuadrado figura (1000×1000)', w: 1000, h: 1000 },
                  { label: 'A4 Vertical (860×1120)', w: 860, h: 1120 },
                ].map((pr) => (
                  <button
                    key={pr.label}
                    className="size-preset-btn"
                    onClick={() => {
                      onChangeProject(
                        (prev) => ({
                          ...prev,
                          canvasWidth: pr.w,
                          canvasHeight: pr.h,
                        }),
                        true
                      );
                      setIsSizePopoverOpen(false);
                    }}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <label className="bottom-bar-btn" title="Color de fondo del lienzo">
          <PaintBucket size={13} />
          <span>Color</span>
          <input
            type="color"
            className="color-input-dot"
            value={effectiveBg}
            onChange={(e) =>
              onChangeProject(
                (prev) => ({ ...prev, canvasBg: e.target.value }),
                false
              )
            }
          />
        </label>

        <div className="bottom-bar-sep" />

        <div className="bottom-zoom-group">
          <button
            className="bottom-icon-btn"
            onClick={() => stepZoom(-1)}
            title="Alejar (Ctrl/Cmd -)"
          >
            <ZoomOut size={14} />
          </button>
          <input
            type="range"
            className="bottom-zoom-slider"
            min={10}
            max={400}
            step={5}
            value={Math.round(zoom * 100)}
            onChange={(e) => zoomAroundCenter(Number(e.target.value) / 100)}
            title="Zoom del lienzo (10% - 400%)"
          />
          <button
            className="bottom-icon-btn"
            onClick={() => stepZoom(1)}
            title="Acercar (Ctrl/Cmd +)"
          >
            <ZoomIn size={14} />
          </button>

          <div className="zoom-picker-wrap">
            <div className={`zoom-input-group ${isZoomPopoverOpen ? 'open' : ''}`}>
              <input
                type="text"
                inputMode="numeric"
                className="zoom-manual-input"
                value={zoomInputValue}
                aria-label="Porcentaje de zoom"
                title="Escribe un porcentaje (10 - 400) y pulsa Enter"
                onFocus={(e) => {
                  setIsEditingZoomInput(true);
                  e.currentTarget.select();
                }}
                onChange={(e) =>
                  setZoomInputValue(e.target.value.replace(/[^\d]/g, '').slice(0, 3))
                }
                onBlur={() => commitManualZoom(zoomInputValue)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitManualZoom(zoomInputValue);
                    e.currentTarget.blur();
                  } else if (e.key === 'Escape') {
                    setZoomInputValue(String(Math.round(zoom * 100)));
                    setIsEditingZoomInput(false);
                    e.currentTarget.blur();
                  }
                }}
              />
              <span className="zoom-pct-sign">%</span>
              <button
                type="button"
                className="zoom-preset-trigger"
                onClick={() => {
                  setIsZoomPopoverOpen((v) => !v);
                  setIsSizePopoverOpen(false);
                }}
                title="Niveles de zoom preestablecidos"
              >
                <ChevronDown size={12} />
              </button>
            </div>

            {isZoomPopoverOpen && (
              <div className="zoom-presets-popover">
                <div className="zoom-pop-head">Zoom rápido</div>
                <div className="zoom-presets-grid">
                  {ZOOM_PRESETS.map((pct) => {
                    const isCurrent = Math.round(zoom * 100) === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        className={`zoom-preset-item ${isCurrent ? 'active' : ''}`}
                        onClick={() => {
                          zoomAroundCenter(pct / 100);
                          setIsZoomPopoverOpen(false);
                        }}
                      >
                        {pct}%
                      </button>
                    );
                  })}
                </div>
                <div className="zoom-pop-divider" />
                <button
                  type="button"
                  className="zoom-pop-action"
                  onClick={() => {
                    fitToView();
                    setIsZoomPopoverOpen(false);
                  }}
                >
                  <Maximize2 size={12} />
                  <span>Ajustar todo</span>
                  <kbd>⇧1</kbd>
                </button>
                <button
                  type="button"
                  className="zoom-pop-action"
                  disabled={!hasSelection}
                  onClick={() => {
                    centerOnSelection();
                    setIsZoomPopoverOpen(false);
                  }}
                >
                  <Crosshair size={12} />
                  <span>Centrar selección</span>
                  <kbd>⇧2</kbd>
                </button>
              </div>
            )}
          </div>

          <button
            className="bottom-icon-btn"
            onClick={centerOnSelection}
            disabled={!hasSelection}
            title={
              hasSelection
                ? 'Centrar en el elemento seleccionado (Shift+2)'
                : 'Selecciona un elemento para centrar la vista'
            }
          >
            <Crosshair size={14} />
          </button>
          <button
            className="bottom-icon-btn"
            onClick={fitToView}
            title="Ajustar figura a la pantalla (Shift+1)"
          >
            <Maximize2 size={13} />
          </button>
        </div>

        <div className="bottom-bar-sep" />

        <div className="bottom-toggles-group">
          <button
            className={`bottom-icon-btn ${showMinimap ? 'active' : ''}`}
            onClick={() => setShowMinimap((v) => !v)}
            title={showMinimap ? 'Ocultar Minimapa' : 'Mostrar Minimapa'}
          >
            <MapIcon size={14} />
          </button>
          {onToggleGuides && (
            <button
              className={`bottom-icon-btn ${showGuides ? 'active' : ''}`}
              onClick={onToggleGuides}
              title="Guías inteligentes de alineación"
            >
              <AlignCenterHorizontal size={14} />
            </button>
          )}
          {onToggleGrid && (
            <button
              className={`bottom-icon-btn ${showGrid ? 'active' : ''}`}
              onClick={onToggleGrid}
              title="Mostrar / ocultar Grid"
            >
              <Grid3X3 size={14} />
            </button>
          )}
          {onToggleRulers && (
            <button
              className={`bottom-icon-btn ${showRulers ? 'active' : ''}`}
              onClick={onToggleRulers}
              title="Mostrar / ocultar Reglas"
            >
              <Ruler size={14} />
            </button>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
