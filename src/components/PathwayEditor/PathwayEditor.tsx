import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from '@supabase/supabase-js';
import {
  Activity,
  AlignCenterHorizontal,
  Atom,
  ChevronDown,
  Code2,
  Dna,
  FileJson,
  FlaskConical,
  FolderOpen,
  Grid3X3,
  Magnet,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Presentation,
  Ruler,
  Shapes,
  Sun,
  Upload,
  UserCircle2,
  X,
} from 'lucide-react';
import { CIRCUIT_TEMPLATE } from '../../data/circuit';
import { GLYCOLYSIS_TEMPLATE } from '../../data/glycolysis';
import { KREBS_TEMPLATE } from '../../data/krebs';
import { buildRespirationUnifiedTemplate } from '../../data/respirationSvgTemplate';
import { SIGNALING_TEMPLATE } from '../../data/signaling';
import {
  CloudProjectRecord,
  getSupabaseClient,
  getUserDisplayName,
  saveCloudProject,
} from '../../lib/supabase';
import {
  Compartment,
  EditorTool,
  ExportTheme,
  ImportedSvgLayer,
  PathwayEdge,
  PathwayNode,
  PathwayProject,
  PlaybackMode,
} from '../../types/pathway';
import { decodeSvgDataUrl, parseImportedSvg } from '../../utils/exportImportedSvg';
import { buildStandalonePathwaySvg } from '../../utils/exportPathwaySvg';
import {
  CommunityTemplateEntry,
  fetchCommunityTemplates,
} from '../../utils/githubIcons';
import {
  importImageFileToCanvasAsset,
  isRasterImageFile,
  isSpectrumFile,
  isSvgFile,
} from '../../utils/imageImporter';
import { LinePresetAction } from './LinesFlyoutMenu';
import { PathwayCanvas, SelectionTarget } from './PathwayCanvas';
import {
  AlignDirection,
  ArrangeAction,
  PathwayInspector,
} from './PathwayInspector';
import { PathwayToolbar } from './PathwayToolbar';
import { SlideStrip } from './SlideStrip';
import { SvgLayersDrawer } from './SvgLayersDrawer';
import { TimelineBar } from './TimelineBar';
import { sanitizeSlidesSvg } from '../../utils/sanitizeSvg';
import { loadCommunityTemplate } from '../../utils/communityTemplates';

// Lazy-loaded heavy modals & exporters (cuts initial bundle size dramatically on GitHub Pages!)
const CloudSyncModal = lazy(() =>
  import('../CloudSyncModal').then((m) => ({ default: m.CloudSyncModal }))
);
const ExportModal = lazy(() =>
  import('../ExportModal').then((m) => ({ default: m.ExportModal }))
);
const VideoExportModal = lazy(() =>
  import('../VideoExportModal').then((m) => ({ default: m.VideoExportModal }))
);
const PdbImportModal = lazy(() =>
  import('./PdbImportModal').then((m) => ({ default: m.PdbImportModal }))
);
const ShapeGalleryModal = lazy(() =>
  import('./ShapeGalleryModal').then((m) => ({ default: m.ShapeGalleryModal }))
);
const SpectrumImportModal = lazy(() =>
  import('./SpectrumImportModal').then((m) => ({ default: m.SpectrumImportModal }))
);
const Molecule2dModal = lazy(() =>
  import('./Molecule2dModal').then((m) => ({ default: m.Molecule2dModal }))
);
const PlasmidModal = lazy(() =>
  import('./PlasmidModal').then((m) => ({ default: m.PlasmidModal }))
);
const PresentationOverlay = lazy(() =>
  import('./PresentationOverlay').then((m) => ({ default: m.PresentationOverlay }))
);
const TemplatesModal = lazy(() =>
  import('./TemplatesModal').then((m) => ({ default: m.TemplatesModal }))
);

const BLANK_PROJECT: PathwayProject = {
  id: 'blank-pathway',
  name: 'Nueva Figura de Vía Biológica',
  description:
    'Combina proteínas nativas, eventos moleculares (fosforilación, metilación, dimerización) y diagramas SVG importados en un solo lienzo.',
  canvasWidth: 1220,
  canvasHeight: 760,
  compartments: [
    {
      id: 'comp-cyto',
      label: 'CITOPLASMA',
      x: 30,
      y: 112,
      width: 1160,
      height: 618,
      color: '#dfeafa',
      style: 'cytoplasm',
    },
    {
      id: 'comp-mem',
      label: 'MEMBRANA PLASMÁTICA',
      x: 30,
      y: 92,
      width: 1160,
      height: 36,
      color: '#e8b365',
      style: 'membrane',
    },
  ],
  svgLayers: [],
  nodes: [
    {
      id: 'n-rec',
      kind: 'receptor',
      label: 'EGFR',
      partnerLabel: 'HER2',
      partnerColor: '#dfb882',
      x: 610,
      y: 102,
      width: 112,
      height: 76,
      color: '#9c7864',
      ptm: 'P',
      molecularEvent: 'dimerize',
      eventDuration: 3.2,
      step: 1,
      animation: 'none',
    },
    {
      id: 'n-kin',
      kind: 'enzyme',
      label: 'Quinasa A',
      x: 610,
      y: 300,
      width: 124,
      height: 42,
      color: '#c7e3f4',
      molecularEvent: 'phosphorylate',
      eventDuration: 2.8,
      step: 2,
      animation: 'none',
      activity: 100,
    },
    {
      id: 'n-out',
      kind: 'outcome',
      label: 'Proliferación,\nSupervivencia',
      x: 610,
      y: 530,
      width: 190,
      height: 76,
      color: '#f4f0cc',
      borderColor: '#8d7d3d',
      step: 3,
      animation: 'none',
    },
  ],
  edges: [
    {
      id: 'e-1',
      sourceId: 'n-rec',
      targetId: 'n-kin',
      kind: 'irreversible',
      curveOffset: 0,
      color: '#334155',
      particleColor: '#2563eb',
      strokeWidth: 1.8,
      animation: 'particles',
      particleCount: 2,
      particleSize: 3.2,
      speed: 0.95,
      step: 2,
    },
    {
      id: 'e-2',
      sourceId: 'n-kin',
      targetId: 'n-out',
      kind: 'irreversible',
      curveOffset: 0,
      color: '#334155',
      particleColor: '#8d7d3d',
      strokeWidth: 1.8,
      animation: 'particles',
      particleCount: 2,
      particleSize: 3.2,
      speed: 0.95,
      step: 3,
      enzymeId: 'n-kin',
    },
  ],
};

function cloneProject(p: PathwayProject): PathwayProject {
  return JSON.parse(JSON.stringify(p));
}

function cloneSlides(s: PathwayProject[]): PathwayProject[] {
  return JSON.parse(JSON.stringify(s));
}

const TEMPLATE_IDS = new Set([
  SIGNALING_TEMPLATE.id,
  GLYCOLYSIS_TEMPLATE.id,
  KREBS_TEMPLATE.id,
  CIRCUIT_TEMPLATE.id,
  'template-respiration-svg',
  BLANK_PROJECT.id,
]);

const AUTOSAVE_STORAGE_KEY = 'svglab_autosave_v1';

export const PathwayEditor: React.FC = () => {
  const [slides, setSlides] = useState<PathwayProject[]>(() => {
    try {
      const raw = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.nodes) {
          return sanitizeSlidesSvg(parsed);
        }
      }
    } catch {
      // Ignore invalid localStorage
    }
    return [cloneProject(SIGNALING_TEMPLATE)];
  });
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [history, setHistory] = useState<PathwayProject[][]>([]);
  const [future, setFuture] = useState<PathwayProject[][]>([]);

  // Cloud (Supabase) auth & active project state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [isCloudOpen, setIsCloudOpen] = useState(false);
  const [activeCloudProjectId, setActiveCloudProjectId] = useState<string | null>(
    null
  );
  const [activeCloudProjectTitle, setActiveCloudProjectTitle] = useState('');
  const [cloudSavingToast, setCloudSavingToast] = useState<string | null>(null);
  const [galleryRefreshKey, setGalleryRefreshKey] = useState(0);

  const project = slides[activeSlideIndex] || slides[0];

  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [pendingEdgePreset, setPendingEdgePreset] =
    useState<Partial<PathwayEdge> | null>(null);
  const [selection, setSelectionState] = useState<SelectionTarget>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isPdbOpen, setIsPdbOpen] = useState(false);
  const [pdbEditNodeId, setPdbEditNodeId] = useState<string | null>(null);
  const [isSpectrumOpen, setIsSpectrumOpen] = useState(false);
  const [isMoleculeOpen, setIsMoleculeOpen] = useState(false);
  const [isPlasmidOpen, setIsPlasmidOpen] = useState(false);
  const [isPresenting, setIsPresenting] = useState(false);
  const [isScienceMenuOpen, setIsScienceMenuOpen] = useState(false);
  const [pendingSpectrumFile, setPendingSpectrumFile] = useState<File | null>(null);
  const [copiedStyle, setCopiedStyle] = useState<Partial<PathwayNode> | null>(null);
  const [communityTemplates, setCommunityTemplates] = useState<CommunityTemplateEntry[]>(
    []
  );
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('continuous');
  const [currentStep, setCurrentStep] = useState(1);
  const [autoAdvanceSteps, setAutoAdvanceSteps] = useState(false);
  const [globalSpeed, setGlobalSpeed] = useState(1);
  const [canvasTheme, setCanvasTheme] = useState<'light' | 'dark'>('light');
  const [showGrid, setShowGrid] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [showRulers, setShowRulers] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isVideoExportOpen, setIsVideoExportOpen] = useState(false);

  // Unified SVG layer state
  const [isLayersOpen, setIsLayersOpen] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('svglab_inspector_open_v1') !== '0';
    } catch {
      return true;
    }
  });
  const toggleInspector = useCallback((next?: boolean) => {
    setIsInspectorOpen((prev) => {
      const val = typeof next === 'boolean' ? next : !prev;
      try {
        localStorage.setItem('svglab_inspector_open_v1', val ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return val;
    });
  }, []);
  const [svgPathLengths, setSvgPathLengths] = useState<
    Record<string, Record<string, number>>
  >({});
  const [svgError, setSvgError] = useState<string | null>(null);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [pasteBuffer, setPasteBuffer] = useState('');

  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const svgInputRef = useRef<HTMLInputElement | null>(null);
  const insertOffsetRef = useRef(0);

  const setSelection = useCallback((sel: SelectionTarget) => {
    setSelectionState(sel);
    if (sel?.type === 'node') {
      setSelectedNodeIds([sel.id]);
    } else {
      setSelectedNodeIds([]);
    }
  }, []);

  const handleSelectNodeIds = useCallback((ids: string[]) => {
    setSelectedNodeIds(ids);
    if (ids.length > 0) {
      setSelectionState({ type: 'node', id: ids[ids.length - 1] });
    } else {
      setSelectionState(null);
    }
  }, []);

  const handleToggleSelectNodeId = useCallback((id: string) => {
    setSelectedNodeIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      if (next.length > 0) {
        setSelectionState({ type: 'node', id: next[next.length - 1] });
      } else {
        setSelectionState(null);
      }
      return next;
    });
  }, []);

  const maxStep = useMemo(() => {
    return Math.max(
      1,
      ...project.nodes.map((n) => n.step || 1),
      ...project.edges.map((e) => e.step || 1)
    );
  }, [project.nodes, project.edges]);

  useEffect(() => {
    if (currentStep > maxStep) setCurrentStep(maxStep);
  }, [currentStep, maxStep]);

  // Automatic local persistence (debounced 700ms) so work is never lost on refresh
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(slides));
      } catch {
        // Ignore storage quota errors
      }
    }, 700);
    return () => window.clearTimeout(t);
  }, [slides]);

  // Subscribe to Supabase Auth session (if configured)
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    client.auth.getSession().then(({ data }) => {
      setCloudUser(data.session?.user ?? null);
    });
    const { data: listener } = client.auth.onAuthStateChange((_ev, session) => {
      setCloudUser(session?.user ?? null);
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, [isCloudOpen]);

  const handleQuickCloudSave = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client || !cloudUser) {
      setIsCloudOpen(true);
      return;
    }
    try {
      setCloudSavingToast('Guardando en la nube...');
      const saved = await saveCloudProject(client, {
        id: activeCloudProjectId,
        userId: cloudUser.id,
        title: activeCloudProjectTitle || slides[0]?.name || 'Proyecto SVGlab',
        slides,
      });
      setActiveCloudProjectId(saved.id);
      setActiveCloudProjectTitle(saved.title);
      setCloudSavingToast('Guardado en la nube ✓');
      window.setTimeout(() => setCloudSavingToast(null), 2200);
    } catch {
      setCloudSavingToast(null);
      setIsCloudOpen(true);
    }
  }, [cloudUser, activeCloudProjectId, activeCloudProjectTitle, slides]);

  useEffect(() => {
    if (!isPlaying || playbackMode !== 'steps' || !autoAdvanceSteps) return;
    const ms = Math.max(750, Math.round(2600 / globalSpeed));
    const timer = window.setInterval(() => {
      setCurrentStep((prev) => (prev >= maxStep ? 1 : prev + 1));
    }, ms);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackMode, autoAdvanceSteps, globalSpeed, maxStep]);

  const handleChangeProject = useCallback(
    (updater: (prev: PathwayProject) => PathwayProject, recordHistory = true) => {
      setSlides((prevSlides) => {
        const idx = Math.min(activeSlideIndex, prevSlides.length - 1);
        const cur = prevSlides[idx];
        const nextProj = updater(cur);
        if (recordHistory) {
          setHistory((h) => [...h.slice(-29), cloneSlides(prevSlides)]);
          setFuture([]);
        }
        return prevSlides.map((s, i) => (i === idx ? nextProj : s));
      });
    },
    [activeSlideIndex]
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setFuture((f) => [cloneSlides(slides), ...f.slice(0, 29)]);
      setSlides(previous);
      setActiveSlideIndex((idx) => Math.min(idx, previous.length - 1));
      setSelection(null);
      return h.slice(0, -1);
    });
  }, [slides, setSelection]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setHistory((h) => [...h.slice(-29), cloneSlides(slides)]);
      setSlides(next);
      setActiveSlideIndex((idx) => Math.min(idx, next.length - 1));
      setSelection(null);
      return f.slice(1);
    });
  }, [slides, setSelection]);

  const loadTemplate = (template: PathwayProject, openLayers = false) => {
    setHistory((h) => [...h.slice(-29), cloneSlides(slides)]);
    setFuture([]);
    const cloned = sanitizeSlidesSvg([cloneProject(template)])[0];
    setSlides((prev) =>
      prev.map((s, idx) => (idx === activeSlideIndex ? cloned : s))
    );
    setSelection(null);
    setCurrentStep(1);
    setActiveTool('select');
    setSvgError(null);
    setIsLayersOpen(openLayers || (template.svgLayers?.length ?? 0) > 0);
  };

  // Multi-Slide Management
  const handleSelectSlide = (idx: number) => {
    setActiveSlideIndex(idx);
    setSelection(null);
    setCurrentStep(1);
  };

  const handleAddSlide = () => {
    setHistory((h) => [...h.slice(-29), cloneSlides(slides)]);
    setFuture([]);
    const nextSlide: PathwayProject = {
      ...cloneProject(BLANK_PROJECT),
      id: `slide-${Date.now()}`,
      name: `Slide ${slides.length + 1}`,
    };
    const nextIdx = slides.length;
    setSlides((prev) => [...prev, nextSlide]);
    setActiveSlideIndex(nextIdx);
    setSelection(null);
    setCurrentStep(1);
  };

  const handleDuplicateSlide = (idx: number) => {
    setHistory((h) => [...h.slice(-29), cloneSlides(slides)]);
    setFuture([]);
    const base = slides[idx];
    const copy: PathwayProject = {
      ...cloneProject(base),
      id: `slide-${Date.now()}`,
      name: `${base.name} (${slides.length + 1})`,
    };
    const nextSlides = [
      ...slides.slice(0, idx + 1),
      copy,
      ...slides.slice(idx + 1),
    ];
    setSlides(nextSlides);
    setActiveSlideIndex(idx + 1);
    setSelection(null);
  };

  const handleDeleteSlide = (idx: number) => {
    if (slides.length <= 1) return;
    setHistory((h) => [...h.slice(-29), cloneSlides(slides)]);
    setFuture([]);
    const nextSlides = slides.filter((_, i) => i !== idx);
    setSlides(nextSlides);
    setActiveSlideIndex((cur) => Math.max(0, Math.min(cur, nextSlides.length - 1)));
    setSelection(null);
  };

  // Shape Gallery Insertions
  const handleInsertNodePreset = (preset: Partial<PathwayNode>) => {
    const offset = (insertOffsetRef.current % 5) * 26;
    insertOffsetRef.current += 1;
    const maxSt = Math.max(1, ...project.nodes.map((n) => n.step || 1));
    const newNode: PathwayNode = {
      ...preset,
      id: `node-${Date.now()}`,
      kind: preset.kind || 'shape',
      shape: preset.shape || 'rounded',
      label: preset.label ?? 'Figura',
      x: Math.round(project.canvasWidth / 2 + offset - 40),
      y: Math.round(project.canvasHeight / 2 + offset - 30),
      width: preset.width || 120,
      height: preset.height || 64,
      color: preset.color || '#c7e3f4',
      step: maxSt,
      animation: preset.animation || 'none',
    };
    handleChangeProject(
      (prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }),
      true
    );
    setSelection({ type: 'node', id: newNode.id });
    setActiveTool('select');
  };

  const handleSelectLineAction = (action: LinePresetAction) => {
    if (action.kind === 'insert-shape') {
      handleInsertNodePreset(action.nodePreset);
      setPendingEdgePreset(null);
      return;
    }
    setPendingEdgePreset(action.edgePatch);
    setActiveTool('connect-irreversible');
  };

  const handleInsertCompartmentStyle = (
    style: 'membrane' | 'mitochondria' | 'cytoplasm'
  ) => {
    const comp: Compartment =
      style === 'membrane'
        ? {
            id: `comp-${Date.now()}`,
            label: 'MEMBRANA PLASMÁTICA',
            x: 80,
            y: 120,
            width: Math.min(960, project.canvasWidth - 160),
            height: 38,
            color: '#e5a957',
            style: 'membrane',
            membraneFluid: true,
            membraneFluidSpeed: 1,
          }
        : style === 'mitochondria'
        ? {
            id: `comp-${Date.now()}`,
            label: 'MITOCONDRIA',
            x: 180,
            y: 180,
            width: 480,
            height: 280,
            color: '#f7efe5',
            style: 'mitochondria',
          }
        : {
            id: `comp-${Date.now()}`,
            label: 'CITOPLASMA',
            x: 80,
            y: 160,
            width: 680,
            height: 360,
            color: '#dfeafa',
            style: 'cytoplasm',
          };
    handleChangeProject(
      (prev) => ({ ...prev, compartments: [...prev.compartments, comp] }),
      true
    );
    setSelection({ type: 'compartment', id: comp.id });
  };

  // Align Selected Nodes (PowerPoint Align)
  const handleAlignNodes = (dir: AlignDirection) => {
    const ids =
      selectedNodeIds.length > 0
        ? selectedNodeIds
        : selection?.type === 'node'
        ? [selection.id]
        : [];
    if (ids.length === 0) return;

    handleChangeProject((prev) => {
      const targets = prev.nodes.filter((n) => ids.includes(n.id));
      if (targets.length === 0) return prev;

      if (targets.length === 1) {
        const n = targets[0];
        const pad = 36;
        let nx = n.x;
        let ny = n.y;
        if (dir === 'left') nx = Math.round(pad + n.width / 2);
        else if (dir === 'center-h') nx = Math.round(prev.canvasWidth / 2);
        else if (dir === 'right') nx = Math.round(prev.canvasWidth - pad - n.width / 2);
        else if (dir === 'top') ny = Math.round(pad + n.height / 2);
        else if (dir === 'center-v') ny = Math.round(prev.canvasHeight / 2);
        else if (dir === 'bottom') ny = Math.round(prev.canvasHeight - pad - n.height / 2);
        return {
          ...prev,
          nodes: prev.nodes.map((nd) =>
            nd.id === n.id ? { ...nd, x: nx, y: ny } : nd
          ),
        };
      }

      const minLeft = Math.min(...targets.map((n) => n.x - n.width / 2));
      const maxRight = Math.max(...targets.map((n) => n.x + n.width / 2));
      const midX = (minLeft + maxRight) / 2;
      const minTop = Math.min(...targets.map((n) => n.y - n.height / 2));
      const maxBottom = Math.max(...targets.map((n) => n.y + n.height / 2));
      const midY = (minTop + maxBottom) / 2;

      return {
        ...prev,
        nodes: prev.nodes.map((nd) => {
          if (!ids.includes(nd.id)) return nd;
          if (dir === 'left') return { ...nd, x: Math.round(minLeft + nd.width / 2) };
          if (dir === 'center-h') return { ...nd, x: Math.round(midX) };
          if (dir === 'right') return { ...nd, x: Math.round(maxRight - nd.width / 2) };
          if (dir === 'top') return { ...nd, y: Math.round(minTop + nd.height / 2) };
          if (dir === 'center-v') return { ...nd, y: Math.round(midY) };
          if (dir === 'bottom') return { ...nd, y: Math.round(maxBottom - nd.height / 2) };
          return nd;
        }),
      };
    }, true);
  };

  // Arrange Node Z-Order
  const handleArrangeNode = (id: string, action: ArrangeAction) => {
    handleChangeProject((prev) => {
      const idx = prev.nodes.findIndex((n) => n.id === id);
      if (idx < 0) return prev;
      const arr = [...prev.nodes];
      const [item] = arr.splice(idx, 1);
      if (action === 'front') arr.push(item);
      else if (action === 'back') arr.unshift(item);
      else if (action === 'forward') arr.splice(Math.min(arr.length, idx + 1), 0, item);
      else if (action === 'backward') arr.splice(Math.max(0, idx - 1), 0, item);
      return { ...prev, nodes: arr };
    }, true);
  };

  // Focus / Emphasis Zoom on Selection
  const handleFocusSelection = () => {
    const ids =
      selectedNodeIds.length > 0
        ? selectedNodeIds
        : selection?.type === 'node'
        ? [selection.id]
        : [];
    const targets = project.nodes.filter((n) => ids.includes(n.id));
    if (targets.length === 0) return;

    const pad = 95;
    const minX = Math.min(...targets.map((n) => n.x - n.width / 2)) - pad;
    const maxX = Math.max(...targets.map((n) => n.x + n.width / 2)) + pad;
    const minY = Math.min(...targets.map((n) => n.y - n.height / 2)) - pad;
    const maxY = Math.max(...targets.map((n) => n.y + n.height / 2)) + pad;

    const x = Math.max(0, Math.round(minX));
    const y = Math.max(0, Math.round(minY));
    const width = Math.min(project.canvasWidth - x, Math.max(260, Math.round(maxX - x)));
    const height = Math.min(project.canvasHeight - y, Math.max(180, Math.round(maxY - y)));

    handleChangeProject(
      (prev) => ({
        ...prev,
        focusRegion: {
          x,
          y,
          width,
          height,
          dimOutside: prev.focusRegion?.dimOutside ?? true,
        },
      }),
      true
    );
  };

  const handleClearFocus = () => {
    handleChangeProject((prev) => ({ ...prev, focusRegion: null }), true);
  };

  const handleToggleFocus = () => {
    if (project.focusRegion) handleClearFocus();
    else handleFocusSelection();
  };

  const importRawSvgIntoCanvas = useCallback(
    (rawSvg: string, layerName: string, preferredMaxSize?: number) => {
      try {
        const parsed = parseImportedSvg(rawSvg);
        const aspect = Math.max(0.15, Math.min(8, parsed.width / Math.max(1, parsed.height)));
        let width: number;
        let height: number;
        if (preferredMaxSize && preferredMaxSize > 0) {
          if (aspect >= 1) {
            width = Math.round(preferredMaxSize);
            height = Math.max(24, Math.round(preferredMaxSize / aspect));
          } else {
            height = Math.round(preferredMaxSize);
            width = Math.max(24, Math.round(preferredMaxSize * aspect));
          }
        } else {
          const maxW = Math.min(820, project.canvasWidth - 120);
          width = Math.round(Math.min(Math.max(parsed.width, 80), maxW));
          height = Math.max(24, Math.round(width / aspect));
        }

        const offset = preferredMaxSize ? (insertOffsetRef.current++ % 6) * 24 : 0;

        const newLayer: ImportedSvgLayer = {
          id: `svg-layer-${Date.now()}`,
          name: layerName,
          x: Math.round(Math.max(24, (project.canvasWidth - width) / 2 + offset - 30)),
          y: Math.round(Math.max(24, (project.canvasHeight - height) / 2 + offset - 30)),
          width,
          height,
          viewBox: parsed.viewBox,
          opacity: 1,
          sanitizedSvg: parsed.sanitizedSvg,
          elements: parsed.elements,
          configs: {},
        };

        handleChangeProject(
          (prev) => ({
            ...prev,
            svgLayers: [...(prev.svgLayers || []), newLayer],
          }),
          true
        );
        setSelection({ type: 'svg-layer', layerId: newLayer.id });
        setActiveTool('select');
        setIsLayersOpen(true);
        setSvgError(null);
      } catch (err) {
        setSvgError(
          err instanceof Error ? err.message : 'No se pudo importar el SVG.'
        );
      }
    },
    [handleChangeProject, project.canvasWidth, project.canvasHeight, setSelection]
  );

  const handleConvertSvgNodeToLayer = useCallback(
    (node: PathwayNode) => {
      if (!node.customGraphic) return;
      const rawSvg = decodeSvgDataUrl(node.customGraphic);
      if (!rawSvg) return;
      try {
        const parsed = parseImportedSvg(rawSvg);
        const newLayer: ImportedSvgLayer = {
          id: `svg-layer-${Date.now()}`,
          name: node.label || 'Icono SVG',
          x: Math.round(node.x - node.width / 2),
          y: Math.round(node.y - node.height / 2),
          width: Math.max(24, Math.round(node.width)),
          height: Math.max(24, Math.round(node.height)),
          viewBox: parsed.viewBox,
          opacity: node.fillOpacity ?? 1,
          rotation: node.rotation,
          flipX: node.flipX,
          flipY: node.flipY,
          sanitizedSvg: parsed.sanitizedSvg,
          elements: parsed.elements,
          configs: {},
        };
        handleChangeProject(
          (prev) => ({
            ...prev,
            nodes: prev.nodes.filter((n) => n.id !== node.id),
            edges: prev.edges.filter(
              (ed) => ed.sourceId !== node.id && ed.targetId !== node.id
            ),
            svgLayers: [...(prev.svgLayers || []), newLayer],
          }),
          true
        );
        setSelection({ type: 'svg-layer', layerId: newLayer.id });
        setIsLayersOpen(true);
      } catch (err) {
        setSvgError(
          err instanceof Error ? err.message : 'No se pudo convertir el SVG.'
        );
      }
    },
    [handleChangeProject, setSelection]
  );

  const handleImportSvgFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        importRawSvgIntoCanvas(String(reader.result || ''), file.name);
      };
      reader.readAsText(file);
    },
    [importRawSvgIntoCanvas]
  );

  const handleImportRasterImageFile = useCallback(
    async (file: File) => {
      try {
        setSvgError(null);
        const asset = await importImageFileToCanvasAsset(file, 340);
        const offset = (insertOffsetRef.current % 6) * 24;
        insertOffsetRef.current += 1;
        const maxSt = Math.max(1, ...project.nodes.map((n) => n.step || 1));
        const newNode: PathwayNode = {
          id: `node-${Date.now()}`,
          kind: 'shape',
          shape: 'custom-image',
          customGraphic: asset.dataUrl,
          label: '',
          x: Math.round(project.canvasWidth / 2 + offset - 30),
          y: Math.round(project.canvasHeight / 2 + offset - 20),
          width: asset.displayWidth,
          height: asset.displayHeight,
          color: '#ffffff',
          fillType: 'none',
          borderStyle: 'none',
          step: maxSt,
          animation: 'none',
        };
        handleChangeProject(
          (prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }),
          true
        );
        setSelection({ type: 'node', id: newNode.id });
        setActiveTool('select');
      } catch (err) {
        setSvgError(
          err instanceof Error
            ? err.message
            : 'No se pudo importar la imagen seleccionada.'
        );
      }
    },
    [
      handleChangeProject,
      project.canvasWidth,
      project.canvasHeight,
      project.nodes,
      setSelection,
    ]
  );

  const handleImportAnyFile = useCallback(
    (file: File) => {
      if (isSvgFile(file)) {
        handleImportSvgFile(file);
        return;
      }
      if (isRasterImageFile(file)) {
        void handleImportRasterImageFile(file);
        return;
      }
      if (isSpectrumFile(file)) {
        setPendingSpectrumFile(file);
        setIsSpectrumOpen(true);
        return;
      }
      setSvgError(
        `Formato no soportado (${file.name}). Usa SVG, PNG, JPG, GIF, WebP, TIFF o espectros (.jdx, .dx, .csv, .tsv).`
      );
    },
    [handleImportSvgFile, handleImportRasterImageFile]
  );

  // Allow pasting images directly from clipboard (Cmd/Ctrl+V) onto the canvas
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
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
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            e.preventDefault();
            handleImportAnyFile(f);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleImportAnyFile]);

  const handleMeasuredSvgLengths = useCallback(
    (layerId: string, lengths: Record<string, number>) => {
      setSvgPathLengths((prev) => ({ ...prev, [layerId]: lengths }));
    },
    []
  );

  const handleDeleteSvgLayer = useCallback(
    (layerId: string) => {
      handleChangeProject(
        (prev) => ({
          ...prev,
          svgLayers: (prev.svgLayers || []).filter((l) => l.id !== layerId),
        }),
        true
      );
      setSelectionState((sel) =>
        (sel?.type === 'svg-layer' || sel?.type === 'svg-element') &&
        sel.layerId === layerId
          ? null
          : sel
      );
    },
    [handleChangeProject]
  );

  // Discover community templates from DotStefano/SVGlab-icons/Templates/*.json
  useEffect(() => {
    void fetchCommunityTemplates().then(setCommunityTemplates);
  }, []);

  const handleGroupSelection = useCallback(() => {
    if (selectedNodeIds.length < 2) return;
    const grpId = `grp-${Date.now()}`;
    const idSet = new Set(selectedNodeIds);
    handleChangeProject(
      (prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (idSet.has(n.id) ? { ...n, groupId: grpId } : n)),
      }),
      true
    );
  }, [selectedNodeIds, handleChangeProject]);

  const handleUngroupSelection = useCallback(() => {
    const activeIds =
      selectedNodeIds.length > 0
        ? selectedNodeIds
        : selection?.type === 'node'
        ? [selection.id]
        : [];
    if (activeIds.length === 0) return;
    const grpIds = new Set(
      project.nodes
        .filter((n) => activeIds.includes(n.id) && n.groupId)
        .map((n) => n.groupId as string)
    );
    if (grpIds.size === 0) return;
    handleChangeProject(
      (prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.groupId && grpIds.has(n.groupId) ? { ...n, groupId: undefined } : n
        ),
      }),
      true
    );
  }, [selectedNodeIds, selection, project.nodes, handleChangeProject]);

  const handleDuplicateSelection = useCallback(() => {
    if (selectedNodeIds.length > 0) {
      const stamp = Date.now();
      const idSet = new Set(selectedNodeIds);
      const targets = project.nodes.filter((n) => idSet.has(n.id));
      if (targets.length === 0) return;
      const newGrp =
        targets.length > 1 && targets.every((t) => t.groupId && t.groupId === targets[0].groupId)
          ? `grp-${stamp}`
          : undefined;
      const clones: PathwayNode[] = targets.map((n, idx) => ({
        ...n,
        id: `node-${stamp}-${idx}`,
        x: n.x + 28,
        y: n.y + 28,
        groupId: newGrp,
      }));
      handleChangeProject(
        (prev) => ({ ...prev, nodes: [...prev.nodes, ...clones] }),
        true
      );
      handleSelectNodeIds(clones.map((c) => c.id));
    } else if (selection?.type === 'svg-layer') {
      const layer = (project.svgLayers || []).find((l) => l.id === selection.layerId);
      if (!layer) return;
      const copy: ImportedSvgLayer = {
        ...layer,
        id: `svg-layer-${Date.now()}`,
        name: `${layer.name} (copia)`,
        x: layer.x + 28,
        y: layer.y + 28,
        configs: { ...layer.configs },
        elements: layer.elements.map((e) => ({ ...e })),
      };
      handleChangeProject(
        (prev) => ({ ...prev, svgLayers: [...(prev.svgLayers || []), copy] }),
        true
      );
      setSelection({ type: 'svg-layer', layerId: copy.id });
    } else if (selection?.type === 'edge') {
      const edge = project.edges.find((e) => e.id === selection.id);
      if (!edge || edge.sourceId || edge.targetId || !edge.sourcePoint || !edge.targetPoint) {
        return;
      }
      const copy: PathwayEdge = {
        ...edge,
        id: `edge-${Date.now()}`,
        sourcePoint: { x: edge.sourcePoint.x + 24, y: edge.sourcePoint.y + 24 },
        targetPoint: { x: edge.targetPoint.x + 24, y: edge.targetPoint.y + 24 },
      };
      handleChangeProject(
        (prev) => ({ ...prev, edges: [...prev.edges, copy] }),
        true
      );
      setSelection({ type: 'edge', id: copy.id });
    }
  }, [selectedNodeIds, selection, project.nodes, project.edges, project.svgLayers, handleChangeProject, handleSelectNodeIds, setSelection]);

  const handleCopyStyle = useCallback((node: PathwayNode) => {
    setCopiedStyle({
      color: node.color,
      fillType: node.fillType,
      fillOpacity: node.fillOpacity,
      gradientStops: node.gradientStops,
      gradientColor2: node.gradientColor2,
      gradientAngle: node.gradientAngle,
      radialOrigin: node.radialOrigin,
      patternKind: node.patternKind,
      patternScale: node.patternScale,
      borderColor: node.borderColor,
      borderOpacity: node.borderOpacity,
      borderWidth: node.borderWidth,
      borderStyle: node.borderStyle,
      borderDashLength: node.borderDashLength,
      borderDashGap: node.borderDashGap,
      shadowKind: node.shadowKind,
      shadowColor: node.shadowColor,
      shadowBlur: node.shadowBlur,
      shadowOpacity: node.shadowOpacity,
      glowEnabled: node.glowEnabled,
      glowColor: node.glowColor,
      glowRadius: node.glowRadius,
      glowIntensity: node.glowIntensity,
      textColor: node.textColor,
      fontFamily: node.fontFamily,
      fontSize: node.fontSize,
      fontWeight: node.fontWeight,
      fontStyle: node.fontStyle,
    });
  }, []);

  const handlePasteStyle = useCallback(() => {
    if (!copiedStyle) return;
    const ids =
      selectedNodeIds.length > 0
        ? selectedNodeIds
        : selection?.type === 'node'
        ? [selection.id]
        : [];
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    handleChangeProject(
      (prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (idSet.has(n.id) ? { ...n, ...copiedStyle } : n)),
      }),
      true
    );
  }, [copiedStyle, selectedNodeIds, selection, handleChangeProject]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPresenting) return;
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isInput) return;

      if (e.key === 'F5') {
        e.preventDefault();
        setIsPresenting(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.altKey && e.key.toLowerCase() === 'c') {
        if (selection?.type === 'node') {
          const n = project.nodes.find((item) => item.id === selection.id);
          if (n) {
            e.preventDefault();
            handleCopyStyle(n);
          }
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.altKey && e.key.toLowerCase() === 'v') {
        if (copiedStyle) {
          e.preventDefault();
          handlePasteStyle();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) handleUngroupSelection();
        else handleGroupSelection();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelection();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (cloudUser) {
          handleQuickCloudSave();
        } else {
          setIsCloudOpen(true);
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === 'Escape') {
        setActiveTool('select');
        setSelection(null);
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
        return;
      }

      // Wireless presenter & arrow keys advance/rewind steps in Paso a paso mode
      if (playbackMode === 'steps' && (e.key === 'ArrowRight' || e.key === 'PageDown')) {
        e.preventDefault();
        setCurrentStep((prev) => (prev >= maxStep ? 1 : prev + 1));
        return;
      }
      if (playbackMode === 'steps' && (e.key === 'ArrowLeft' || e.key === 'PageUp')) {
        e.preventDefault();
        setCurrentStep((prev) => (prev <= 1 ? maxStep : prev - 1));
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && (selection || selectedNodeIds.length > 0)) {
        e.preventDefault();
        if (selectedNodeIds.length > 0) {
          const delSet = new Set(selectedNodeIds);
          handleChangeProject(
            (prev) => ({
              ...prev,
              nodes: prev.nodes.filter((n) => !delSet.has(n.id)),
              edges: prev.edges.filter(
                (ed) => !delSet.has(ed.sourceId) && !delSet.has(ed.targetId)
              ),
            }),
            true
          );
          setSelection(null);
        } else if (selection?.type === 'edge') {
          handleChangeProject(
            (prev) => ({
              ...prev,
              edges: prev.edges.filter((ed) => ed.id !== selection.id),
            }),
            true
          );
          setSelection(null);
        } else if (selection?.type === 'compartment') {
          handleChangeProject(
            (prev) => ({
              ...prev,
              compartments: prev.compartments.filter((c) => c.id !== selection.id),
            }),
            true
          );
          setSelection(null);
        } else if (selection?.type === 'svg-layer') {
          handleDeleteSvgLayer(selection.layerId);
        }
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'v') {
        setPendingEdgePreset(null);
        setActiveTool('select');
      } else if (key === 'h') {
        setPendingEdgePreset(null);
        setActiveTool('pan');
      } else if (key === 't') setActiveTool('add-text');
      else if (key === 'i') toggleInspector();
      else if (key === 'g') setIsGalleryOpen((o) => !o);
      else if (key === 'm') setActiveTool('add-metabolite');
      else if (key === 'r') setActiveTool('add-receptor');
      else if (key === 'e') setActiveTool('add-enzyme');
      else if (key === 'c') setActiveTool('add-cofactor');
      else if (key === 'w') setActiveTool('add-vector');
      else if (key === 'o') setActiveTool('add-outcome');
      else if (key === '1') setActiveTool('connect-irreversible');
      else if (key === '2') setActiveTool('connect-reversible');
      else if (key === '3') setActiveTool('connect-inhibition');
      else if (key === '4') setActiveTool('connect-indirect');
      else if (key === '5') setActiveTool('connect-cofactor');
      else if (key === '6') setActiveTool('connect-line');
      else if (key === '7') setActiveTool('connect-elbow');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selection,
    selectedNodeIds,
    handleChangeProject,
    handleUndo,
    handleRedo,
    handleDeleteSvgLayer,
    handleQuickCloudSave,
    cloudUser,
    setSelection,
    playbackMode,
    maxStep,
    copiedStyle,
    project.nodes,
    handleCopyStyle,
    handlePasteStyle,
    handleGroupSelection,
    handleUngroupSelection,
    handleDuplicateSelection,
    toggleInspector,
    isPresenting,
  ]);

  const handleSaveJson = () => {
    const payload = slides.length > 1 ? { version: 2, slides } : project;
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.id || 'via-biologica'}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleLoadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && Array.isArray(parsed.slides) && parsed.slides.length > 0) {
          setHistory((h) => [...h.slice(-29), cloneSlides(slides)]);
          setFuture([]);
          setSlides(sanitizeSlidesSvg(parsed.slides));
          setActiveSlideIndex(0);
          setSelection(null);
          setCurrentStep(1);
        } else if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          loadTemplate(sanitizeSlidesSvg([parsed as PathwayProject])[0]);
        } else {
          alert('El archivo JSON no tiene un formato válido.');
        }
      } catch {
        alert('No se pudo leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const mergedSvgLengths = useMemo(() => {
    const out: Record<string, number> = {};
    Object.values(svgPathLengths).forEach((map) => Object.assign(out, map));
    return out;
  }, [svgPathLengths]);

  const generateExportSvg = useCallback(
    (opts: { theme: ExportTheme; mode: PlaybackMode }) =>
      buildStandalonePathwaySvg(project, {
        theme: opts.theme,
        mode: opts.mode,
        globalSpeed,
        svgPathLengths: mergedSvgLengths,
      }),
    [project, globalSpeed, mergedSvgLengths]
  );

  const svgLayers = project.svgLayers || [];

  const handleTemplateSelect = async (val: string) => {
    if (val === SIGNALING_TEMPLATE.id) loadTemplate(SIGNALING_TEMPLATE);
    else if (val === GLYCOLYSIS_TEMPLATE.id) loadTemplate(GLYCOLYSIS_TEMPLATE);
    else if (val === KREBS_TEMPLATE.id) loadTemplate(KREBS_TEMPLATE);
    else if (val === CIRCUIT_TEMPLATE.id) loadTemplate(CIRCUIT_TEMPLATE);
    else if (val === 'template-respiration-svg')
      loadTemplate(buildRespirationUnifiedTemplate(), true);
    else if (val === BLANK_PROJECT.id) loadTemplate(BLANK_PROJECT);
    else {
      const comm = communityTemplates.find((c) => c.id === val);
      if (comm) {
        try {
          const loaded = await loadCommunityTemplate(comm);
          if (loaded.length > 1) {
            setHistory((h) => [...h.slice(-29), cloneSlides(slides)]);
            setFuture([]);
            setSlides(loaded);
            setActiveSlideIndex(0);
            setSelection(null);
            setCurrentStep(1);
          } else if (loaded[0]) {
            loadTemplate(loaded[0], (loaded[0].svgLayers?.length ?? 0) > 0);
          }
        } catch {
          setSvgError(`No se pudo cargar la plantilla comunitaria "${comm.name}".`);
        }
      }
    }
  };

  return (
    <div className="workspace-shell">
      {/* Unified Clean Single-Row Studio Header */}
      <header className="unified-header">
        <div className="header-left">
          <div className="brand-mini">
            <div className="brand-logo mini-logo">
              <Dna size={15} />
            </div>
            <span className="brand-name">SVGlab</span>
          </div>

          <div className="header-sep" />

          <select
            className="template-select"
            value={TEMPLATE_IDS.has(project.id) ? project.id : '__custom__'}
            onChange={(e) => handleTemplateSelect(e.target.value)}
            title="Cambiar plantilla (biología o circuitos eléctricos)"
          >
            {!TEMPLATE_IDS.has(project.id) && (
              <option value="__custom__">Slide: {project.name}</option>
            )}
            <option value={SIGNALING_TEMPLATE.id}>
              Plantilla: Señalización MAPK / PI3K-AKT
            </option>
            <option value={GLYCOLYSIS_TEMPLATE.id}>Plantilla: Glucólisis</option>
            <option value={KREBS_TEMPLATE.id}>Plantilla: Ciclo de Krebs</option>
            <option value={CIRCUIT_TEMPLATE.id}>
              Plantilla: Circuito Eléctrico RLC + LED
            </option>
            <option value="template-respiration-svg">
              Plantilla: Cadena Respiratoria (SVG)
            </option>
            <option value={BLANK_PROJECT.id}>+ Figura nueva en blanco</option>
            {communityTemplates.length > 0 && (
              <optgroup label="Plantillas de la comunidad (SVGlab-icons)">
                {communityTemplates.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    Comunidad: {ct.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        {/* Center: Clean Canvas View Aids */}
        <div className="header-center">
          <div className="view-pill-group">
            <button
              className={`view-pill-btn ${showGrid ? 'active' : ''}`}
              onClick={() => setShowGrid((v) => !v)}
              title="Mostrar u ocultar Grid (cuadrícula)"
            >
              <Grid3X3 size={13} />
              <span>Grid</span>
            </button>
            {showGrid && (
              <button
                className={`view-pill-btn ${snapToGrid ? 'active' : ''}`}
                onClick={() => setSnapToGrid((v) => !v)}
                title="Ajuste magnético al Grid (20px)"
              >
                <Magnet size={13} />
              </button>
            )}
            <button
              className={`view-pill-btn ${showRulers ? 'active' : ''}`}
              onClick={() => setShowRulers((v) => !v)}
              title="Mostrar u ocultar Reglas"
            >
              <Ruler size={13} />
              <span>Reglas</span>
            </button>
            <button
              className={`view-pill-btn ${showGuides ? 'active' : ''}`}
              onClick={() => setShowGuides((v) => !v)}
              title="Guías inteligentes de alineación"
            >
              <AlignCenterHorizontal size={13} />
              <span>Guías</span>
            </button>
          </div>

          <label
            className="chip-btn toolbar-color-chip"
            title="Color de fondo del lienzo"
          >
            <input
              type="color"
              className="color-input-dot"
              value={
                project.canvasBg || (canvasTheme === 'dark' ? '#0f172a' : '#ffffff')
              }
              onChange={(e) =>
                handleChangeProject(
                  (prev) => ({ ...prev, canvasBg: e.target.value }),
                  false
                )
              }
            />
            <span>Lienzo</span>
          </label>

          <button
            className="icon-btn"
            onClick={() =>
              setCanvasTheme((t) => {
                const next = t === 'light' ? 'dark' : 'light';
                handleChangeProject(
                  (prev) => ({
                    ...prev,
                    canvasBg: next === 'dark' ? '#0f172a' : '#ffffff',
                  }),
                  false
                );
                return next;
              })
            }
            title="Alternar tema claro / oscuro del lienzo"
          >
            {canvasTheme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
          </button>
        </div>

        {/* Right: Clean File Actions */}
        <div className="header-right">
          {cloudSavingToast && (
            <span className="cloud-saving-pill">{cloudSavingToast}</span>
          )}

          <button
            className={`chip-btn ${cloudUser ? 'cloud-chip-online' : ''}`}
            onClick={() => setIsCloudOpen(true)}
            title={
              cloudUser
                ? `Cuenta: ${getUserDisplayName(cloudUser)} (${cloudUser.email}) · Ctrl/Cmd+S para guardar`
                : 'Iniciar sesión o crear cuenta para guardar proyectos en la nube'
            }
          >
            {cloudUser ? (
              <span className="cloud-dot-online" />
            ) : (
              <UserCircle2 size={14} />
            )}
            <span>{cloudUser ? getUserDisplayName(cloudUser) : 'Cuenta'}</span>
          </button>

          <button
            className="chip-btn"
            onClick={() => setIsGalleryOpen(true)}
            title="Abrir galería de formas, receptores, células, Bioicons y repositorios (G)"
          >
            <Shapes size={13} />
            <span>Galería</span>
          </button>

          {/* Compact Scientific Generators Dropdown: PDB 3D, 2D Molecules, Spectra, Plasmids */}
          <div className="science-menu-wrap">
            <button
              className={`chip-btn ${isScienceMenuOpen ? 'active' : ''}`}
              onClick={() => setIsScienceMenuOpen((v) => !v)}
              title="Herramientas científicas: PDB 3D, Moléculas 2D (SMILES), Espectros IR/RMN/MS, Plásmidos"
            >
              <FlaskConical size={13} />
              <span>Ciencia</span>
              <ChevronDown size={12} />
            </button>

            {isScienceMenuOpen && (
              <div
                className="science-dropdown"
                onMouseLeave={() => setIsScienceMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsScienceMenuOpen(false);
                    setIsMoleculeOpen(true);
                  }}
                >
                  <FlaskConical size={14} />
                  <div>
                    <strong>Dibujador Químico 2D / SMILES</strong>
                    <span>Editor estilo ChemDraw, valencias, R/S, cLogP y PubChem</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsScienceMenuOpen(false);
                    setIsPdbOpen(true);
                  }}
                >
                  <Atom size={14} />
                  <div>
                    <strong>Proteína 3D (.pdb / RCSB)</strong>
                    <span>Ribbon, superficie y rotación 3D a SVG</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsScienceMenuOpen(false);
                    setPendingSpectrumFile(null);
                    setIsSpectrumOpen(true);
                  }}
                >
                  <Activity size={14} />
                  <div>
                    <strong>Espectro (IR / RMN / UV-Vis / MS)</strong>
                    <span>Importar .jdx, .dx, .csv o plantillas</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsScienceMenuOpen(false);
                    setIsPlasmidOpen(true);
                  }}
                >
                  <Dna size={14} />
                  <div>
                    <strong>Plásmido / Operón (Mapa genético)</strong>
                    <span>Vectores circulares, CRISPR y operones</span>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button
            className="chip-btn"
            onClick={() => setIsPresenting(true)}
            title="Modo Presentación en pantalla completa (F5)"
          >
            <Presentation size={13} />
            <span>Presentar</span>
          </button>

          <button
            className="chip-btn primary-chip"
            onClick={() => svgInputRef.current?.click()}
            title="Importar SVG, imagen (PNG, JPG, GIF animado, WebP, TIFF) o espectro (.jdx, .csv)"
          >
            <Upload size={13} />
            <span>Importar</span>
          </button>
          <input
            ref={svgInputRef}
            type="file"
            accept=".svg,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tif,.tiff,.jdx,.dx,.jcamp,.csv,.tsv,.txt,image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportAnyFile(file);
              e.target.value = '';
            }}
          />

          <button
            className="icon-btn"
            onClick={() => {
              setPasteBuffer('');
              setIsPasteModalOpen(true);
            }}
            title="Pegar código SVG"
          >
            <Code2 size={15} />
          </button>

          <div className="header-sep" />

          <button
            className="icon-btn"
            onClick={handleSaveJson}
            title="Guardar proyecto (.json)"
          >
            <FileJson size={15} />
          </button>

          <button
            className="icon-btn"
            onClick={() => jsonInputRef.current?.click()}
            title="Abrir proyecto (.json)"
          >
            <FolderOpen size={15} />
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleLoadJson}
          />

          <div className="header-sep" />

          <button
            className={`icon-btn ${isInspectorOpen ? 'active' : ''}`}
            onClick={() => toggleInspector()}
            title={
              isInspectorOpen
                ? 'Ocultar panel lateral derecho (I)'
                : 'Mostrar panel lateral derecho (I)'
            }
          >
            {isInspectorOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
          </button>
        </div>
      </header>

      {svgError && (
        <div className="error-banner">
          <span>{svgError}</span>
          <button className="icon-btn" onClick={() => setSvgError(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      <div
        className={`studio-body ${isLayersOpen ? 'with-layers-drawer' : ''} ${
          !isInspectorOpen ? 'inspector-collapsed' : ''
        }`}
      >
        <PathwayToolbar
          activeTool={activeTool}
          onSelectTool={(t) => {
            setPendingEdgePreset(null);
            setActiveTool(t);
          }}
          onSelectLineAction={handleSelectLineAction}
          onInsertShapePreset={handleInsertNodePreset}
          canUndo={history.length > 0}
          canRedo={future.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          isLayersOpen={isLayersOpen}
          svgLayerCount={svgLayers.length}
          onToggleLayers={() => setIsLayersOpen((v) => !v)}
          onOpenShapeGallery={() => setIsGalleryOpen(true)}
          onOpenChemModal={() => setIsMoleculeOpen(true)}
          onOpenTemplatesModal={() => setIsTemplatesOpen(true)}
          onOpenPdbModal={() => setIsPdbOpen(true)}
          hasFocusRegion={Boolean(project.focusRegion)}
          canFocusSelection={
            selectedNodeIds.length > 0 || selection?.type === 'node'
          }
          onToggleFocus={handleToggleFocus}
        />

        {isLayersOpen && (
          <SvgLayersDrawer
            project={project}
            selection={selection}
            selectedNodeIds={selectedNodeIds}
            onSelect={setSelection}
            onDeleteLayer={handleDeleteSvgLayer}
            onChangeProject={handleChangeProject}
            onUploadSvgClick={() => svgInputRef.current?.click()}
            onPasteSvgClick={() => {
              setPasteBuffer('');
              setIsPasteModalOpen(true);
            }}
            onClose={() => setIsLayersOpen(false)}
          />
        )}

        {!isPresenting && (
        <PathwayCanvas
          project={project}
          activeTool={activeTool}
          pendingEdgePreset={pendingEdgePreset}
          selection={selection}
          selectedNodeIds={selectedNodeIds}
          onSelect={setSelection}
          onSelectNodeIds={handleSelectNodeIds}
          onToggleSelectNodeId={handleToggleSelectNodeId}
          onClearFocusRegion={handleClearFocus}
          onChangeProject={handleChangeProject}
          onResetToolToSelect={() => {
            setPendingEdgePreset(null);
            setActiveTool('select');
          }}
          onDropSvgFile={handleImportAnyFile}
          svgPathLengths={svgPathLengths}
          onMeasuredSvgLengths={handleMeasuredSvgLengths}
          isPlaying={isPlaying}
          playbackMode={playbackMode}
          currentStep={currentStep}
          globalSpeed={globalSpeed}
          canvasTheme={canvasTheme}
          showGrid={showGrid}
          showRulers={showRulers}
          showGuides={showGuides}
          snapToGrid={snapToGrid}
          onToggleGrid={() => setShowGrid((v) => !v)}
          onToggleRulers={() => setShowRulers((v) => !v)}
          onToggleGuides={() => setShowGuides((v) => !v)}
        />
        )}

        {isInspectorOpen ? (
          <PathwayInspector
            project={project}
            selection={selection}
            selectedNodeIds={selectedNodeIds}
            onSelect={setSelection}
            onAlignNodes={handleAlignNodes}
            onArrangeNode={handleArrangeNode}
            onFocusSelection={handleFocusSelection}
            onClearFocus={handleClearFocus}
            onConvertSvgNodeToLayer={handleConvertSvgNodeToLayer}
            onEditPdb3d={(node) => {
              setPdbEditNodeId(node.id);
              setIsPdbOpen(true);
            }}
            hasCopiedStyle={Boolean(copiedStyle)}
            onCopyStyle={handleCopyStyle}
            onPasteStyle={handlePasteStyle}
            onGroupSelection={handleGroupSelection}
            onUngroupSelection={handleUngroupSelection}
            onCollapse={() => toggleInspector(false)}
            onChangeProject={handleChangeProject}
          />
        ) : (
          <button
            type="button"
            className="inspector-reopen-tab"
            onClick={() => toggleInspector(true)}
            title="Mostrar panel lateral derecho (I)"
          >
            <PanelRightOpen size={15} />
            <span>Panel</span>
          </button>
        )}
      </div>

      <SlideStrip
        slides={slides}
        activeIndex={activeSlideIndex}
        onSelectSlide={handleSelectSlide}
        onAddSlide={handleAddSlide}
        onDuplicateSlide={handleDuplicateSlide}
        onDeleteSlide={handleDeleteSlide}
      />

      <TimelineBar
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        playbackMode={playbackMode}
        onChangePlaybackMode={(m) => {
          setPlaybackMode(m);
          if (m === 'steps') setCurrentStep(1);
        }}
        currentStep={currentStep}
        maxStep={maxStep}
        onChangeStep={setCurrentStep}
        autoAdvanceSteps={autoAdvanceSteps}
        onToggleAutoAdvance={() => setAutoAdvanceSteps((v) => !v)}
        globalSpeed={globalSpeed}
        onChangeSpeed={setGlobalSpeed}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenVideoExport={() => setIsVideoExportOpen(true)}
      />

      <Suspense fallback={null}>
        {isGalleryOpen && (
          <ShapeGalleryModal
            key={galleryRefreshKey}
            isOpen={isGalleryOpen}
            onClose={() => setIsGalleryOpen(false)}
            selectedNode={
              selection?.type === 'node'
                ? project.nodes.find((n) => n.id === selection.id)
                : undefined
            }
            onInsertNodePreset={handleInsertNodePreset}
            onInsertCompartmentStyle={handleInsertCompartmentStyle}
            onImportSvgCode={importRawSvgIntoCanvas}
          />
        )}

        {isTemplatesOpen && (
          <TemplatesModal
            isOpen={isTemplatesOpen}
            onClose={() => setIsTemplatesOpen(false)}
            currentProject={project}
            communityTemplates={communityTemplates}
            onApplyTemplate={(tpl, mode) => {
              if (mode === 'new-slide') {
                setHistory((h) => [...h.slice(-29), cloneSlides(slides)]);
                setFuture([]);
                const cloned = sanitizeSlidesSvg([cloneProject(tpl)])[0];
                cloned.id = `slide-${Date.now()}`;
                const nextIdx = slides.length;
                setSlides((prev) => [...prev, cloned]);
                setActiveSlideIndex(nextIdx);
                setSelection(null);
                setCurrentStep(1);
                setActiveTool('select');
              } else {
                loadTemplate(tpl);
              }
            }}
            onApplyBlank={(mode) => {
              if (mode === 'new-slide') {
                handleAddSlide();
              } else {
                loadTemplate(BLANK_PROJECT);
              }
            }}
          />
        )}

        {isPdbOpen && (
          <PdbImportModal
            isOpen={isPdbOpen}
            onClose={() => {
              setIsPdbOpen(false);
              setPdbEditNodeId(null);
            }}
            editNode={
              pdbEditNodeId ? project.nodes.find((n) => n.id === pdbEditNodeId) || null : null
            }
            onInsertPdbNode={(preset) => {
              if (!pdbEditNodeId) {
                handleInsertNodePreset(preset);
                return;
              }
              // Replace the drawing in place: keep position, size, rotation and animation
              const editId = pdbEditNodeId;
              handleChangeProject(
                (prev) => ({
                  ...prev,
                  nodes: prev.nodes.map((n) =>
                    n.id === editId
                      ? {
                          ...n,
                          customGraphic: preset.customGraphic,
                          pdb3d: preset.pdb3d,
                          label: preset.label ?? n.label,
                          subtitle: preset.subtitle ?? n.subtitle,
                        }
                      : n
                  ),
                }),
                true
              );
              setSelection({ type: 'node', id: editId });
              setPdbEditNodeId(null);
            }}
          />
        )}

        {isSpectrumOpen && (
          <SpectrumImportModal
            isOpen={isSpectrumOpen}
            initialFile={pendingSpectrumFile}
            onClose={() => {
              setIsSpectrumOpen(false);
              setPendingSpectrumFile(null);
            }}
            onInsertSpectrumSvg={importRawSvgIntoCanvas}
          />
        )}

        {isMoleculeOpen && (
          <Molecule2dModal
            isOpen={isMoleculeOpen}
            onClose={() => setIsMoleculeOpen(false)}
            onInsertMoleculeSvg={importRawSvgIntoCanvas}
          />
        )}

        {isPlasmidOpen && (
          <PlasmidModal
            isOpen={isPlasmidOpen}
            onClose={() => setIsPlasmidOpen(false)}
            onInsertGeneticSvg={importRawSvgIntoCanvas}
          />
        )}

        {isCloudOpen && (
          <CloudSyncModal
            isOpen={isCloudOpen}
            onClose={() => setIsCloudOpen(false)}
            user={cloudUser}
            slides={slides}
            activeCloudProjectId={activeCloudProjectId}
            activeCloudProjectTitle={activeCloudProjectTitle}
            onLoadedCloudProject={(rec: CloudProjectRecord) => {
              if (Array.isArray(rec.slides) && rec.slides.length > 0) {
                setHistory((h) => [...h.slice(-29), cloneSlides(slides)]);
                setFuture([]);
                setSlides(sanitizeSlidesSvg(rec.slides));
                setActiveSlideIndex(0);
                setSelection(null);
                setCurrentStep(1);
                setActiveCloudProjectId(rec.id);
                setActiveCloudProjectTitle(rec.title);
              }
            }}
            onSavedCloudProject={(rec: CloudProjectRecord) => {
              setActiveCloudProjectId(rec.id);
              setActiveCloudProjectTitle(rec.title);
            }}
            onUserChanged={setCloudUser}
            onLibraryPulled={() => setGalleryRefreshKey((k) => k + 1)}
          />
        )}

        {isExportOpen && (
          <ExportModal
            isOpen={isExportOpen}
            onClose={() => setIsExportOpen(false)}
            title="Exportar Figura Vectorial y Publicación HD"
            fileName={`${project.id || 'via-biologica'}-animada.svg`}
            showPathwayOptions
            initialMode={playbackMode}
            generateSvg={generateExportSvg}
          />
        )}

        {isVideoExportOpen && (
          <VideoExportModal
            isOpen={isVideoExportOpen}
            onClose={() => setIsVideoExportOpen(false)}
            project={project}
            slides={slides}
            currentStep={currentStep}
            maxStep={maxStep}
            globalSpeed={globalSpeed}
          />
        )}

        {isPresenting && (
          <PresentationOverlay
            slides={slides}
            initialSlideIndex={activeSlideIndex}
            initialMode={playbackMode}
            canvasTheme={canvasTheme}
            globalSpeed={globalSpeed}
            svgPathLengths={svgPathLengths}
            onMeasuredSvgLengths={handleMeasuredSvgLengths}
            onClose={() => setIsPresenting(false)}
          />
        )}
      </Suspense>

      {/* Paste SVG Modal */}
      {isPasteModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setIsPasteModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrap">
                <Code2 size={18} className="accent-icon" />
                <div>
                  <h3>Insertar código SVG en el lienzo</h3>
                  <p className="modal-subtitle">
                    Pega un vector de BioRender, Inkscape, Illustrator o Figma para animar sus trazos junto a tus vías
                  </p>
                </div>
              </div>
              <button
                className="icon-btn"
                onClick={() => setIsPasteModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <textarea
              className="paste-svg-textarea"
              placeholder="<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 500'>...</svg>"
              value={pasteBuffer}
              onChange={(e) => setPasteBuffer(e.target.value)}
            />

            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setIsPasteModalOpen(false)}
              >
                Cancelar
              </button>
              <button
                className="btn-primary"
                disabled={!pasteBuffer.trim()}
                onClick={() => {
                  importRawSvgIntoCanvas(pasteBuffer, 'SVG_Importado.svg');
                  setIsPasteModalOpen(false);
                }}
              >
                Insertar en el lienzo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
