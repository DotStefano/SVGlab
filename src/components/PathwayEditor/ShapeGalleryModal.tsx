import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Code2,
  Cpu,
  Dna,
  FlaskConical,
  FolderGit2,
  FolderPlus,
  Layers,
  Loader2,
  Microscope,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Shapes,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CustomShapeCategory,
  CustomShapeItem,
  PathwayNode,
  ShapeKind,
} from '../../types/pathway';
import {
  BIOICONS_REPO,
  fetchIconAsDataUrl,
  fetchIconAsSvgText,
  fetchRepoCatalog,
  getCachedRepoCatalog,
  getSavedGithubRepos,
  GithubIconItem,
  GithubIconsCatalog,
  parseGithubRepoUrl,
  SavedGithubRepo,
  saveGithubRepos,
} from '../../utils/githubIcons';
import {
  getComplexShapeSvgMarkup,
  getShapePolygonPoints,
  isComplexVectorShape,
  isZoomCalloutShape,
} from '../../utils/shapes';
import {
  importImageFileToCanvasAsset,
  isSvgFile,
} from '../../utils/imageImporter';
import { sanitizeSvgFragment } from '../../utils/sanitizeSvg';

interface ShapeGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedNode?: PathwayNode;
  onInsertNodePreset: (preset: Partial<PathwayNode>) => void;
  onInsertCompartmentStyle?: (style: 'membrane' | 'mitochondria' | 'cytoplasm') => void;
  onImportSvgCode?: (svgCode: string, name: string, preferredMaxSize?: number) => void;
}

const ITEMS_STORAGE_KEY = 'metaboflow_custom_shapes_v1';
const CATS_STORAGE_KEY = 'metaboflow_custom_categories_v1';

interface BuiltinShapeEntry {
  id: string;
  label: string;
  preset: Partial<PathwayNode>;
}

const BASIC_SHAPES: BuiltinShapeEntry[] = [
  { id: 'rect', label: 'Rectángulo', preset: { kind: 'shape', shape: 'rect', label: 'Cuadro', width: 124, height: 64, color: '#c7e3f4' } },
  { id: 'rounded', label: 'Redondeado', preset: { kind: 'shape', shape: 'rounded', label: 'Bloque', width: 128, height: 56, color: '#dfeafa', cornerRadius: 12 } },
  { id: 'circle', label: 'Círculo', preset: { kind: 'shape', shape: 'circle', label: 'Nodo', width: 80, height: 80, color: '#c7e3bc' } },
  { id: 'ellipse', label: 'Óvalo', preset: { kind: 'shape', shape: 'ellipse', label: 'Óvalo', width: 146, height: 68, color: '#f4f0cc' } },
  { id: 'triangle', label: 'Triángulo', preset: { kind: 'shape', shape: 'triangle', label: 'Δ', width: 92, height: 80, color: '#f5e1b8' } },
  { id: 'diamond', label: 'Rombo', preset: { kind: 'shape', shape: 'diamond', label: 'Decisión', width: 112, height: 76, color: '#dfd5ef' } },
  { id: 'pentagon', label: 'Pentágono', preset: { kind: 'shape', shape: 'pentagon', label: '5L', width: 92, height: 86, color: '#f2cfd3' } },
  { id: 'hexagon', label: 'Hexágono', preset: { kind: 'shape', shape: 'hexagon', label: 'Complejo', width: 126, height: 64, color: '#bde0ef' } },
  { id: 'octagon', label: 'Octágono', preset: { kind: 'shape', shape: 'octagon', label: 'Stop / 8L', width: 92, height: 92, color: '#fecaca' } },
  { id: 'parallelogram', label: 'Paralelogramo', preset: { kind: 'shape', shape: 'parallelogram', label: 'Entrada', width: 136, height: 58, color: '#e0e7ff' } },
  { id: 'trapezoid', label: 'Trapecio', preset: { kind: 'shape', shape: 'trapezoid', label: 'Filtro', width: 132, height: 62, color: '#ccfbf1' } },
  { id: 'star', label: 'Estrella', preset: { kind: 'shape', shape: 'star', label: '★', width: 88, height: 88, color: '#fde68a' } },
  { id: 'plus', label: 'Cruz (+)', preset: { kind: 'shape', shape: 'plus', label: '+', width: 76, height: 76, color: '#dcfce7' } },
  { id: 'block-arrow', label: 'Flecha bloque', preset: { kind: 'shape', shape: 'block-arrow', label: 'Flujo', width: 132, height: 52, color: '#c7e3f4' } },
  { id: 'double-arrow', label: 'Flecha doble', preset: { kind: 'shape', shape: 'double-arrow', label: 'Intercambio', width: 148, height: 52, color: '#dbeafe' } },
  { id: 'cloud', label: 'Nube', preset: { kind: 'shape', shape: 'cloud', label: 'Señal', width: 140, height: 88, color: '#f1f5f9' } },
  { id: 'callout', label: 'Nota / Bocadillo', preset: { kind: 'shape', shape: 'callout', label: 'Nota', width: 144, height: 74, color: '#fef9c3' } },
  { id: 'cylinder', label: 'Cilindro / Canal', preset: { kind: 'shape', shape: 'cylinder', label: 'Reservorio', width: 96, height: 100, color: '#dbeafe' } },
  { id: 'ring', label: 'Anillo / Plásmido', preset: { kind: 'shape', shape: 'ring', label: 'Plásmido', width: 96, height: 96, color: '#6366f1' } },
  { id: 'pub-scale', label: 'Barra de escala (10 µm)', preset: { kind: 'shape', shape: 'pub-scale-bar', label: '10 µm', width: 120, height: 34, color: '#0f172a', borderStyle: 'none', fontWeight: 'bold', fontSize: 11.5 } },
  { id: 'pub-panel', label: 'Panel de figura (A)', preset: { kind: 'shape', shape: 'pub-panel-badge', label: 'A', width: 34, height: 34, color: '#0f172a', textColor: '#ffffff', borderStyle: 'none', fontWeight: 'bold', fontSize: 16 } },
];

const CALLOUT_SHAPES: BuiltinShapeEntry[] = [
  { id: 'co-cone-c', label: 'Cono sombreado + Círculo', preset: { kind: 'shape', shape: 'callout-zoom-cone-circle', label: '', width: 210, height: 132, color: '#ffffff', borderColor: '#5b84b1', borderWidth: 1.8 } },
  { id: 'co-pt-c', label: 'Cono punteado + Círculo', preset: { kind: 'shape', shape: 'callout-zoom-point-circle', label: '', width: 210, height: 132, color: '#ffffff', borderColor: '#334155', borderWidth: 1.6 } },
  { id: 'co-pt-cc', label: 'Zoom simétrico + Círculo', preset: { kind: 'shape', shape: 'callout-zoom-point-circle-center', label: '', width: 210, height: 128, color: '#f0f9ff', borderColor: '#334155', borderWidth: 1.6 } },
  { id: 'co-c2c', label: 'Círculo a Círculo (punteado)', preset: { kind: 'shape', shape: 'callout-zoom-circle-circle', label: '', width: 230, height: 136, color: '#ffffff', borderColor: '#334155', borderWidth: 1.6 } },
  { id: 'co-c2c-sh', label: 'Círculo a Círculo (sombreado)', preset: { kind: 'shape', shape: 'callout-zoom-circle-circle-shaded', label: '', width: 230, height: 136, color: '#ffffff', borderColor: '#5b84b1', borderWidth: 1.7 } },
  { id: 'co-cone-sq', label: 'Cono sombreado + Cuadrado', preset: { kind: 'shape', shape: 'callout-zoom-cone-square', label: '', width: 210, height: 126, color: '#ffffff', borderColor: '#5b84b1', borderWidth: 1.8 } },
  { id: 'co-pt-sq', label: 'Cono punteado + Cuadrado', preset: { kind: 'shape', shape: 'callout-zoom-point-square', label: '', width: 210, height: 126, color: '#ffffff', borderColor: '#334155', borderWidth: 1.6 } },
  { id: 'co-sq2sq', label: 'Cuadrado a Cuadrado (punteado)', preset: { kind: 'shape', shape: 'callout-zoom-square-square', label: '', width: 224, height: 126, color: '#ffffff', borderColor: '#334155', borderWidth: 1.6 } },
  { id: 'co-pt-rnd', label: 'Zoom punteado + Panel', preset: { kind: 'shape', shape: 'callout-zoom-point-rounded', label: '', width: 230, height: 126, color: '#f8fafc', borderColor: '#334155', borderWidth: 1.6, cornerRadius: 12 } },
  { id: 'co-pin-c', label: 'Puntero + Círculo', preset: { kind: 'shape', shape: 'callout-pin-circle', label: '', width: 210, height: 128, color: '#ffffff', borderColor: '#334155', borderWidth: 1.6 } },
  { id: 'co-pin-sq', label: 'Puntero + Cuadrado', preset: { kind: 'shape', shape: 'callout-pin-square', label: '', width: 210, height: 124, color: '#ffffff', borderColor: '#334155', borderWidth: 1.6 } },
  { id: 'co-pin-bent', label: 'Puntero angular + Círculo', preset: { kind: 'shape', shape: 'callout-pin-bent-circle', label: '', width: 220, height: 128, color: '#ffffff', borderColor: '#334155', borderWidth: 1.6 } },
];

const RECEPTOR_SHAPES: BuiltinShapeEntry[] = [
  { id: 'rec-rtk', label: 'Receptor RTK (Dímero)', preset: { kind: 'receptor', shape: 'auto', label: 'EGFR / RTK', width: 108, height: 76, color: '#9c7864', ptm: 'P' } },
  { id: 'rec-gpcr', label: 'Receptor GPCR (7-TM)', preset: { kind: 'shape', shape: 'bio-gpcr', label: 'GPCR', width: 106, height: 86, color: '#8b5cf6', borderColor: '#4c1d95' } },
  { id: 'rec-ion', label: 'Canal Iónico', preset: { kind: 'shape', shape: 'bio-ion-channel', label: 'Canal Ca²⁺', width: 88, height: 84, color: '#38bdf8', borderColor: '#0369a1' } },
  { id: 'rec-tnfr', label: 'Receptor TNFR / TLR', preset: { kind: 'shape', shape: 'bio-tnfr', label: 'TNFR', width: 92, height: 88, color: '#d97706', borderColor: '#78350f' } },
  { id: 'rec-cyto', label: 'Receptor Citoquina', preset: { kind: 'shape', shape: 'bio-cytokine', label: 'JAK-R', width: 92, height: 88, color: '#10b981', borderColor: '#065f46' } },
  { id: 'rec-ab', label: 'Anticuerpo (IgG)', preset: { kind: 'shape', shape: 'bio-antibody', label: 'IgG', width: 84, height: 84, color: '#60a5fa', borderColor: '#1e3a8a' } },
];

const MEMBRANE_SHAPES: BuiltinShapeEntry[] = [
  { id: 'mem-flat', label: 'Bicapa Lipídica (Fluida)', preset: { kind: 'shape', shape: 'bio-membrane-flat', label: 'Bicapa Lipídica', width: 220, height: 68, color: '#e5a957', borderColor: '#9a5b13', membraneFluid: true, membraneFluidSpeed: 1 } },
  { id: 'mem-curved', label: 'Membrana Curva (Arco)', preset: { kind: 'shape', shape: 'bio-membrane-curved', label: 'Membrana Plasmática', width: 210, height: 82, color: '#e5a957', borderColor: '#9a5b13', membraneFluid: true, membraneFluidSpeed: 1 } },
  { id: 'mem-circle', label: 'Membrana Circular / Liposoma', preset: { kind: 'shape', shape: 'bio-membrane-circle', label: 'Liposoma', width: 132, height: 132, color: '#e5a957', borderColor: '#9a5b13', membraneFluid: true, membraneFluidSpeed: 1 } },
  { id: 'mem-invag', label: 'Endocitosis / Invaginación', preset: { kind: 'shape', shape: 'bio-membrane-invagination', label: 'Endocitosis', width: 210, height: 96, color: '#e5a957', borderColor: '#9a5b13', membraneFluid: true, membraneFluidSpeed: 1 } },
  { id: 'mem-raft', label: 'Balsa Lipídica (Lipid Raft)', preset: { kind: 'shape', shape: 'bio-membrane-raft', label: 'Lipid Raft', width: 220, height: 78, color: '#e5a957', borderColor: '#9a5b13', membraneFluid: true, membraneFluidSpeed: 0.9 } },
  { id: 'mem-pore', label: 'Bicapa con Canal / Poro', preset: { kind: 'shape', shape: 'bio-membrane-pore', label: 'Poro / Canal', width: 200, height: 86, color: '#e5a957', borderColor: '#9a5b13', membraneFluid: true, membraneFluidSpeed: 1 } },
  { id: 'mem-phospho', label: 'Fosfolípido (Detalle)', preset: { kind: 'shape', shape: 'bio-phospholipid', label: 'Fosfolípido', width: 64, height: 108, color: '#e5a957', borderColor: '#9a5b13', membraneFluid: true, membraneFluidSpeed: 1 } },
  { id: 'mem-chol', label: 'Colesterol', preset: { kind: 'shape', shape: 'bio-cholesterol', label: 'Colesterol', width: 88, height: 96, color: '#facc15', borderColor: '#a16207' } },
];

const CELL_SHAPES: BuiltinShapeEntry[] = [
  { id: 'cell-euk', label: 'Célula Eucariota', preset: { kind: 'shape', shape: 'bio-cell-eukaryote', label: 'Célula', width: 138, height: 112, color: '#dbeafe', borderColor: '#1e40af' } },
  { id: 'cell-bac', label: 'Bacteria (Bacilo)', preset: { kind: 'shape', shape: 'bio-cell-bacteria', label: 'Bacteria', width: 142, height: 76, color: '#bbf7d0', borderColor: '#166534' } },
  { id: 'cell-neu', label: 'Neurona', preset: { kind: 'shape', shape: 'bio-cell-neuron', label: 'Neurona', width: 164, height: 92, color: '#fde68a', borderColor: '#92400e' } },
  { id: 'cell-imm', label: 'Célula Inmune / Macrófago', preset: { kind: 'shape', shape: 'bio-cell-immune', label: 'Macrófago', width: 118, height: 112, color: '#e9d5ff', borderColor: '#6b21a8' } },
  { id: 'org-nuc', label: 'Núcleo Celular', preset: { kind: 'shape', shape: 'bio-nucleus', label: 'Núcleo', width: 104, height: 104, color: '#e0e7ff', borderColor: '#3730a3' } },
  { id: 'org-mito', label: 'Mitocondria', preset: { kind: 'shape', shape: 'bio-mitochondria', label: 'Mitocondria', width: 134, height: 76, color: '#fed7aa', borderColor: '#9a3412' } },
  { id: 'org-ves', label: 'Vesícula / Endosoma', preset: { kind: 'shape', shape: 'bio-vesicle', label: 'Vesícula', width: 92, height: 92, color: '#fef3c7', borderColor: '#b45309' } },
  { id: 'org-dna', label: 'Doble Hélice ADN', preset: { kind: 'shape', shape: 'bio-dna', label: 'ADN', width: 132, height: 64, color: '#2563eb', borderColor: '#0f766e' } },
  { id: 'org-rib', label: 'Ribosoma + ARNm', preset: { kind: 'shape', shape: 'bio-ribosome', label: 'Ribosoma', width: 112, height: 76, color: '#f5d0fe', borderColor: '#86198f' } },
  { id: 'org-vir', label: 'Partícula Viral', preset: { kind: 'shape', shape: 'bio-virus', label: 'Virus', width: 94, height: 94, color: '#fca5a5', borderColor: '#991b1b' } },
];

const BIO_MOLECULE_SHAPES: BuiltinShapeEntry[] = [
  { id: 'bio-prot', label: 'Proteína / Metabolito', preset: { kind: 'metabolite', shape: 'pill', label: 'Proteína', width: 132, height: 42, color: '#c7e3f4' } },
  { id: 'bio-enz', label: 'Quinasa / Enzima', preset: { kind: 'enzyme', shape: 'rounded', label: 'Quinasa', subtitle: 'Catalizador', width: 124, height: 42, color: '#dfd5ef', activity: 100 } },
  { id: 'bio-cof', label: 'Cofactor (ATP)', preset: { kind: 'cofactor', shape: 'pill', label: 'ATP → ADP', width: 106, height: 34, color: '#f5e1b8' } },
  { id: 'bio-out', label: 'Resultado celular', preset: { kind: 'outcome', shape: 'ellipse', label: 'Proliferación,\nSupervivencia', width: 186, height: 78, color: '#f4f0cc', borderColor: '#8d7d3d' } },
  { id: 'bio-vec', label: 'Vector móvil (A→B)', preset: { kind: 'cofactor', shape: 'circle', label: 'P', width: 34, height: 34, color: '#d4912a', role: 'vector', vectorTrajectory: 'arc', vectorInteraction: 'dock', vectorCount: 1 } },
];

const CIRCUIT_SHAPES: BuiltinShapeEntry[] = [
  { id: 'cir-bat', label: 'Fuente DC / Batería', preset: { kind: 'circuit', shape: 'circuit-battery', label: '9 V DC', width: 96, height: 64, color: '#f59e0b', borderColor: '#1e293b' } },
  { id: 'cir-res', label: 'Resistencia (R)', preset: { kind: 'circuit', shape: 'circuit-resistor', label: 'R (330 Ω)', width: 112, height: 50, color: '#b45309', borderColor: '#1e293b' } },
  { id: 'cir-cap', label: 'Capacitor (C)', preset: { kind: 'circuit', shape: 'circuit-capacitor', label: 'C (100 µF)', width: 96, height: 58, color: '#0e7490', borderColor: '#1e293b' } },
  { id: 'cir-ind', label: 'Inductor (L)', preset: { kind: 'circuit', shape: 'circuit-inductor', label: 'L (10 mH)', width: 116, height: 52, color: '#4f46e5', borderColor: '#1e293b' } },
  { id: 'cir-dio', label: 'Diodo', preset: { kind: 'circuit', shape: 'circuit-diode', label: 'Diodo', width: 96, height: 56, color: '#475569', borderColor: '#1e293b' } },
  { id: 'cir-led', label: 'Diodo LED', preset: { kind: 'circuit', shape: 'circuit-led', label: 'LED', width: 102, height: 64, color: '#ef4444', borderColor: '#1e293b', shadowKind: 'glow', shadowColor: '#ef4444', shadowBlur: 10 } },
  { id: 'cir-sw', label: 'Interruptor (ON/OFF)', preset: { kind: 'enzyme', shape: 'circuit-switch', label: 'Switch S₁', width: 106, height: 54, color: '#15803d', borderColor: '#1e293b', activity: 100 } },
  { id: 'cir-gnd', label: 'Tierra (GND)', preset: { kind: 'circuit', shape: 'circuit-ground', label: 'GND', width: 82, height: 52, color: '#475569', borderColor: '#1e293b' } },
];

const BUILTIN_TABS: {
  id: string;
  label: string;
  icon: React.ReactNode;
  entries: BuiltinShapeEntry[];
}[] = [
  { id: 'basic', label: 'Formas', icon: <Shapes size={13} />, entries: BASIC_SHAPES },
  { id: 'callouts', label: 'Callouts / Zoom', icon: <ZoomIn size={13} />, entries: CALLOUT_SHAPES },
  { id: 'membranes', label: 'Membranas', icon: <Layers size={13} />, entries: MEMBRANE_SHAPES },
  { id: 'receptors', label: 'Receptores', icon: <Radio size={13} />, entries: RECEPTOR_SHAPES },
  { id: 'cells', label: 'Células', icon: <Microscope size={13} />, entries: CELL_SHAPES },
  { id: 'bio', label: 'Moléculas', icon: <Dna size={13} />, entries: BIO_MOLECULE_SHAPES },
  { id: 'circuit', label: 'Circuitos', icon: <Cpu size={13} />, entries: CIRCUIT_SHAPES },
];

function renderThumbSvg(preset: Partial<PathwayNode>) {
  const s = (preset.shape || 'rounded') as ShapeKind;
  const color = preset.color || '#c7e3f4';
  const border = preset.borderColor || '#334155';

  if (preset.kind === 'receptor' && s === 'auto') {
    return (
      <svg viewBox="-34 -38 68 74" className="gallery-thumb-svg">
        <path d="M -20 -28 C -20 -13, -5 -13, -5 -2 L -5 25 C -5 30, -15 30, -15 25 L -15 -5 C -23 -9, -25 -20, -20 -28 Z" fill={color} stroke={border} strokeWidth="1.5" />
        <path d="M 20 -28 C 20 -13, 5 -13, 5 -2 L 5 25 C 5 30, 15 30, 15 25 L 15 -5 C 23 -9, 25 -20, 20 -28 Z" fill={color} stroke={border} strokeWidth="1.5" />
        <circle cx="0" cy="-19" r="5" fill="#d94f4f" />
      </svg>
    );
  }

  if (isComplexVectorShape(s)) {
    const isCallout = isZoomCalloutShape(s);
    const fakeNode = {
      id: 'thumb',
      kind: preset.kind || 'shape',
      shape: s,
      label: '',
      x: 0,
      y: 0,
      width: isCallout ? 58 : 48,
      height: isCallout ? 36 : 40,
      color,
      cornerRadius: preset.cornerRadius,
      step: 1,
      animation: 'none',
    } as PathwayNode;
    const markup = getComplexShapeSvgMarkup(fakeNode, color, border, isCallout ? 1.35 : 1.5, 1);
    return (
      <svg
        viewBox={isCallout ? '-31 -20 62 40' : '-30 -25 60 50'}
        className="gallery-thumb-svg"
        dangerouslySetInnerHTML={{ __html: sanitizeSvgFragment(markup) }}
      />
    );
  }

  const poly = getShapePolygonPoints(s, 46, 36);
  if (poly) {
    return (
      <svg viewBox="-28 -24 56 48" className="gallery-thumb-svg">
        <polygon points={poly} fill={color} stroke="#334155" strokeWidth="1.6" />
      </svg>
    );
  }
  if (s === 'circle') {
    return (
      <svg viewBox="-28 -24 56 48" className="gallery-thumb-svg">
        <circle r="18" fill={color} stroke="#334155" strokeWidth="1.6" />
      </svg>
    );
  }
  if (s === 'ellipse') {
    return (
      <svg viewBox="-28 -24 56 48" className="gallery-thumb-svg">
        <ellipse rx="23" ry="15" fill={color} stroke="#334155" strokeWidth="1.6" />
      </svg>
    );
  }
  if (s === 'rect') {
    return (
      <svg viewBox="-28 -24 56 48" className="gallery-thumb-svg">
        <rect x="-22" y="-14" width="44" height="28" fill={color} stroke="#334155" strokeWidth="1.6" />
      </svg>
    );
  }
  if (s.startsWith('circuit-')) {
    return (
      <svg viewBox="-32 -22 64 44" className="gallery-thumb-svg">
        {s === 'circuit-battery' && (
          <>
            <line x1="-26" y1="0" x2="-6" y2="0" stroke="#1e293b" strokeWidth="2" />
            <line x1="6" y1="0" x2="26" y2="0" stroke="#1e293b" strokeWidth="2" />
            <line x1="-6" y1="-14" x2="-6" y2="14" stroke="#1e293b" strokeWidth="2.5" />
            <line x1="6" y1="-8" x2="6" y2="8" stroke="#1e293b" strokeWidth="3.5" />
          </>
        )}
        {s === 'circuit-resistor' && (
          <path d="M -26 0 L -16 0 L -12 -9 L -6 9 L 0 -9 L 6 9 L 12 -9 L 16 0 L 26 0" fill="none" stroke="#1e293b" strokeWidth="2" strokeLinejoin="round" />
        )}
        {s === 'circuit-capacitor' && (
          <>
            <line x1="-26" y1="0" x2="-5" y2="0" stroke="#1e293b" strokeWidth="2" />
            <line x1="5" y1="0" x2="26" y2="0" stroke="#1e293b" strokeWidth="2" />
            <line x1="-5" y1="-13" x2="-5" y2="13" stroke="#1e293b" strokeWidth="2.8" />
            <line x1="5" y1="-13" x2="5" y2="13" stroke="#1e293b" strokeWidth="2.8" />
          </>
        )}
        {s === 'circuit-inductor' && (
          <path d="M -26 0 L -18 0 A 6 6 0 0 1 -6 0 A 6 6 0 0 1 6 0 A 6 6 0 0 1 18 0 L 26 0" fill="none" stroke="#1e293b" strokeWidth="2" />
        )}
        {(s === 'circuit-diode' || s === 'circuit-led') && (
          <>
            <line x1="-26" y1="0" x2="-9" y2="0" stroke="#1e293b" strokeWidth="2" />
            <polygon points="-9,-10 9,0 -9,10" fill={color} stroke="#1e293b" strokeWidth="1.8" />
            <line x1="9" y1="-10" x2="9" y2="10" stroke="#1e293b" strokeWidth="2.2" />
            <line x1="9" y1="0" x2="26" y2="0" stroke="#1e293b" strokeWidth="2" />
          </>
        )}
        {s === 'circuit-switch' && (
          <>
            <line x1="-26" y1="0" x2="-10" y2="0" stroke="#1e293b" strokeWidth="2" />
            <line x1="10" y1="0" x2="26" y2="0" stroke="#1e293b" strokeWidth="2" />
            <line x1="-10" y1="0" x2="10" y2="-10" stroke="#15803d" strokeWidth="2.4" />
            <circle cx="-10" cy="0" r="2.8" fill="#fff" stroke="#1e293b" strokeWidth="1.5" />
            <circle cx="10" cy="0" r="2.8" fill="#fff" stroke="#1e293b" strokeWidth="1.5" />
          </>
        )}
        {s === 'circuit-ground' && (
          <>
            <line x1="0" y1="-14" x2="0" y2="0" stroke="#1e293b" strokeWidth="2" />
            <line x1="-14" y1="0" x2="14" y2="0" stroke="#1e293b" strokeWidth="2.2" />
            <line x1="-9" y1="6" x2="9" y2="6" stroke="#1e293b" strokeWidth="2" />
            <line x1="-4" y1="12" x2="4" y2="12" stroke="#1e293b" strokeWidth="2" />
          </>
        )}
      </svg>
    );
  }
  return (
    <svg viewBox="-28 -24 56 48" className="gallery-thumb-svg">
      <rect x="-22" y="-14" width="44" height="28" rx={s === 'pill' ? 14 : 7} fill={color} stroke="#334155" strokeWidth="1.6" />
    </svg>
  );
}

export const ShapeGalleryModal: React.FC<ShapeGalleryModalProps> = ({
  isOpen,
  onClose,
  selectedNode,
  onInsertNodePreset,
  onInsertCompartmentStyle,
  onImportSvgCode,
}) => {
  const [activeTab, setActiveTab] = useState<string>('receptors');
  const [customCategories, setCustomCategories] = useState<CustomShapeCategory[]>(() => {
    try {
      const raw = localStorage.getItem(CATS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [customShapes, setCustomShapes] = useState<CustomShapeItem[]>(() => {
    try {
      const raw = localStorage.getItem(ITEMS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Inline create-category & paste-svg state
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [isPastingSvg, setIsPastingSvg] = useState(false);
  const [pasteName, setPasteName] = useState('');
  const [pasteSvgCode, setPasteSvgCode] = useState('');

  // Multi-Repository GitHub Icons (SVGlab-icons, Bioicons, + any custom GitHub repo added by user)
  const [savedRepos, setSavedRepos] = useState<SavedGithubRepo[]>(() =>
    getSavedGithubRepos()
  );
  const [repoCatalogs, setRepoCatalogs] = useState<Record<string, GithubIconsCatalog>>(() => {
    const initial: Record<string, GithubIconsCatalog> = {};
    for (const r of getSavedGithubRepos()) {
      const cached = getCachedRepoCatalog(r);
      if (cached) initial[r.id] = cached;
    }
    return initial;
  });
  const [repoLoadingId, setRepoLoadingId] = useState<string | null>(null);
  const [repoError, setRepoError] = useState<string | null>(null);
  const [repoSubCat, setRepoSubCat] = useState<string>('ALL');
  const [repoLicenseFilter, setRepoLicenseFilter] = useState<string>('ALL');
  const [repoSearch, setRepoSearch] = useState('');
  const [repoVisibleCount, setRepoVisibleCount] = useState(60);
  const [ghInsertingId, setGhInsertingId] = useState<string | null>(null);
  const [ghInsertMode, setGhInsertMode] = useState<'editable-svg' | 'node'>('editable-svg');

  // "+ Añadir repositorio" inline form state
  const [isAddingRepo, setIsAddingRepo] = useState(false);
  const [newRepoInput, setNewRepoInput] = useState('');
  const [newRepoLabel, setNewRepoLabel] = useState('');
  const [newRepoSubfolder, setNewRepoSubfolder] = useState('');
  const [addRepoFormError, setAddRepoFormError] = useState<string | null>(null);

  const activeRepo = useMemo(
    () => savedRepos.find((r) => r.id === activeTab) || null,
    [savedRepos, activeTab]
  );

  const activeCatalog = activeRepo ? repoCatalogs[activeRepo.id] || null : null;

  const loadRepoIcons = useCallback(
    async (entry: SavedGithubRepo, force = false) => {
      setRepoLoadingId(entry.id);
      setRepoError(null);
      try {
        const cat = await fetchRepoCatalog(entry, force);
        setRepoCatalogs((prev) => ({ ...prev, [entry.id]: cat }));
      } catch (err) {
        setRepoError(
          err instanceof Error
            ? err.message
            : `No se pudo sincronizar el repositorio "${entry.repo}".`
        );
      } finally {
        setRepoLoadingId((cur) => (cur === entry.id ? null : cur));
      }
    },
    []
  );

  useEffect(() => {
    if (isOpen && activeRepo) {
      setRepoSubCat('ALL');
      setRepoLicenseFilter('ALL');
      setRepoSearch('');
      setRepoVisibleCount(60);
      setRepoError(null);
      loadRepoIcons(activeRepo, false);
    }
  }, [isOpen, activeRepo, loadRepoIcons]);

  useEffect(() => {
    setRepoVisibleCount(60);
  }, [repoSubCat, repoLicenseFilter, repoSearch]);

  const handleAddGithubRepo = () => {
    setAddRepoFormError(null);
    const parsed = parseGithubRepoUrl(newRepoInput);
    if (!parsed) {
      setAddRepoFormError(
        'Ingresa un repositorio válido como usuario/repositorio o la URL completa de GitHub.'
      );
      return;
    }
    const cleanSub =
      newRepoSubfolder.trim().replace(/^\/+|\/+$/g, '') || parsed.subfolder;
    const duplicate = savedRepos.find(
      (r) =>
        r.repo.toLowerCase() === parsed.repo.toLowerCase() &&
        (r.subfolder || '').toLowerCase() === (cleanSub || '').toLowerCase()
    );
    if (duplicate) {
      setActiveTab(duplicate.id);
      setIsAddingRepo(false);
      setNewRepoInput('');
      setNewRepoLabel('');
      setNewRepoSubfolder('');
      return;
    }

    const defaultLabel = parsed.repo.split('/')[1] || parsed.repo;
    const newEntry: SavedGithubRepo = {
      id: `repo-${Date.now()}`,
      repo: parsed.repo,
      label: newRepoLabel.trim() || defaultLabel,
      subfolder: cleanSub || undefined,
      builtin: false,
      accent: 'purple',
    };
    const nextList = [...savedRepos, newEntry];
    setSavedRepos(nextList);
    saveGithubRepos(nextList);
    setActiveTab(newEntry.id);
    setIsAddingRepo(false);
    setNewRepoInput('');
    setNewRepoLabel('');
    setNewRepoSubfolder('');
  };

  const handleRemoveGithubRepo = (repoId: string) => {
    const nextList = savedRepos.filter((r) => r.id !== repoId);
    setSavedRepos(nextList);
    saveGithubRepos(nextList);
    if (activeTab === repoId) {
      setActiveTab(nextList[0]?.id || 'receptors');
    }
  };

  const filteredRepoItems = useMemo(() => {
    if (!activeCatalog) return [];
    const q = repoSearch.trim().toLowerCase();
    return activeCatalog.items.filter((item) => {
      if (repoSubCat !== 'ALL' && item.category !== repoSubCat) return false;
      if (repoLicenseFilter !== 'ALL') {
        const lic = (item.license || '').toUpperCase();
        if (repoLicenseFilter === 'CC0' && lic !== 'CC0') return false;
        if (repoLicenseFilter === 'CCBY' && !lic.startsWith('CC BY')) return false;
        if (repoLicenseFilter === 'MIT' && lic !== 'MIT' && lic !== 'BSD') return false;
      }
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q) &&
        !(item.author || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeCatalog, repoSubCat, repoLicenseFilter, repoSearch]);

  const handleInsertGithubIcon = async (item: GithubIconItem) => {
    setGhInsertingId(item.id);
    setRepoError(null);
    try {
      if (item.ext === 'svg' && ghInsertMode === 'editable-svg' && onImportSvgCode) {
        const rawSvg = await fetchIconAsSvgText(item.url);
        if (rawSvg) {
          onImportSvgCode(rawSvg, item.name, 180);
          onClose();
          return;
        }
      }
      const dataUrl = await fetchIconAsDataUrl(item.url);
      onInsertNodePreset({
        kind: 'shape',
        shape: 'custom-image',
        customGraphic: dataUrl,
        label: item.name,
        width: 112,
        height: 96,
        color: '#ffffff',
        fillType: 'none',
        borderStyle: 'none',
      });
      onClose();
    } finally {
      setGhInsertingId(null);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(customShapes));
    } catch {
      // Ignore storage quota
    }
  }, [customShapes]);

  useEffect(() => {
    try {
      localStorage.setItem(CATS_STORAGE_KEY, JSON.stringify(customCategories));
    } catch {
      // Ignore storage quota
    }
  }, [customCategories]);

  if (!isOpen) return null;

  const activeBuiltin = BUILTIN_TABS.find((t) => t.id === activeTab);
  const activeCustomCat = customCategories.find((c) => c.id === activeTab);
  const activeTabName = activeBuiltin?.label || activeCustomCat?.name || 'Categoría';

  const customItemsInTab = customShapes.filter(
    (item) => (item.categoryId || 'basic') === activeTab
  );

  const handleCreateCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const cat: CustomShapeCategory = {
      id: `cat-${Date.now()}`,
      name: trimmed,
    };
    setCustomCategories((prev) => [...prev, cat]);
    setActiveTab(cat.id);
    setNewCatName('');
    setIsAddingCat(false);
  };

  const handleDeleteCategory = (catId: string) => {
    setCustomCategories((prev) => prev.filter((c) => c.id !== catId));
    setCustomShapes((prev) => prev.filter((s) => s.categoryId !== catId));
    if (activeTab === catId) setActiveTab('basic');
  };

  const handleUploadCustomShape = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (isSvgFile(file)) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const item: CustomShapeItem = {
          id: `cshape-${Date.now()}`,
          name: file.name.replace(/\.[^.]+$/, ''),
          categoryId: activeTab,
          format: 'svg',
          data: dataUrl,
          width: 112,
          height: 92,
        };
        setCustomShapes((prev) => [item, ...prev]);
      };
      reader.readAsDataURL(file);
      return;
    }
    try {
      const asset = await importImageFileToCanvasAsset(file, 160);
      const item: CustomShapeItem = {
        id: `cshape-${Date.now()}`,
        name: asset.name,
        categoryId: activeTab,
        format: 'image',
        data: asset.dataUrl,
        width: asset.displayWidth,
        height: asset.displayHeight,
      };
      setCustomShapes((prev) => [item, ...prev]);
    } catch {
      // Ignore unreadable image
    }
  };

  const handleSavePastedSvg = () => {
    const raw = pasteSvgCode.trim();
    if (!raw.includes('<svg')) return;
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
    const item: CustomShapeItem = {
      id: `cshape-${Date.now()}`,
      name: pasteName.trim() || 'Forma SVG',
      categoryId: activeTab,
      format: 'svg',
      data: dataUrl,
      width: 112,
      height: 92,
    };
    setCustomShapes((prev) => [item, ...prev]);
    setPasteName('');
    setPasteSvgCode('');
    setIsPastingSvg(false);
  };

  const handleSaveSelectedCanvasNode = () => {
    if (!selectedNode) return;
    const { id: _id, x: _x, y: _y, ...rest } = selectedNode;
    const item: CustomShapeItem = {
      id: `cshape-${Date.now()}`,
      name: selectedNode.label.replace('\n', ' ') || 'Mi forma',
      categoryId: activeTab,
      format: 'preset',
      preset: rest,
      width: selectedNode.width,
      height: selectedNode.height,
    };
    setCustomShapes((prev) => [item, ...prev]);
  };

  const insertAndClose = (preset: Partial<PathwayNode>) => {
    onInsertNodePreset(preset);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card gallery-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Shapes size={18} className="accent-icon" />
            <div>
              <h3>Galería de Formas, Receptores, Células y Categorías</h3>
              <p className="modal-subtitle">
                Inserta figuras, receptores, células o circuitos · Agrega tus propias formas en cualquier categoría o crea categorías nuevas
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Category Tabs + Linked GitHub Repos + Add Repo / Add Category */}
        <div className="gallery-tab-bar">
          {savedRepos.map((repoEntry) => {
            const cat = repoCatalogs[repoEntry.id];
            const isBio = repoEntry.repo.toLowerCase() === BIOICONS_REPO.toLowerCase();
            const isAct = activeTab === repoEntry.id;
            const accentCls =
              repoEntry.accent === 'green' || isBio
                ? 'bio-tab-btn'
                : repoEntry.accent === 'purple'
                ? 'custom-repo-tab-btn'
                : 'gh-tab-btn';

            if (!repoEntry.builtin) {
              return (
                <div
                  key={repoEntry.id}
                  className={`custom-cat-pill custom-repo-pill ${isAct ? 'active' : ''}`}
                >
                  <button
                    onClick={() => setActiveTab(repoEntry.id)}
                    title={`Repositorio GitHub: github.com/${repoEntry.repo}${
                      repoEntry.subfolder ? `/${repoEntry.subfolder}` : ''
                    }`}
                  >
                    <FolderGit2 size={12} />
                    <span>
                      {repoEntry.label}
                      {cat && cat.items.length > 0 ? ` (${cat.items.length})` : ''}
                    </span>
                  </button>
                  <button
                    className="cat-del-x"
                    title="Quitar este repositorio"
                    onClick={() => handleRemoveGithubRepo(repoEntry.id)}
                  >
                    <X size={11} />
                  </button>
                </div>
              );
            }

            return (
              <button
                key={repoEntry.id}
                className={`${accentCls} ${isAct ? 'active' : ''}`}
                onClick={() => setActiveTab(repoEntry.id)}
                title={`Repositorio GitHub en vivo: github.com/${repoEntry.repo}`}
              >
                {isBio ? <FlaskConical size={13} /> : <FolderGit2 size={13} />}
                <span>
                  {repoEntry.label}
                  {cat && cat.items.length > 0 ? ` (${cat.items.length})` : ''}
                </span>
              </button>
            );
          })}

          <button
            className={`chip-btn add-repo-tab-btn ${isAddingRepo ? 'active' : ''}`}
            onClick={() => {
              setIsAddingRepo((v) => !v);
              setIsAddingCat(false);
              setAddRepoFormError(null);
            }}
            title="Enlazar un nuevo repositorio público de GitHub con iconos SVG/PNG"
          >
            <Plus size={13} />
            <span>Añadir repositorio</span>
          </button>

          {BUILTIN_TABS.map((t) => {
            const extraCount = customShapes.filter(
              (s) => (s.categoryId || 'basic') === t.id
            ).length;
            return (
              <button
                key={t.id}
                className={activeTab === t.id ? 'active' : ''}
                onClick={() => setActiveTab(t.id)}
              >
                {t.icon}
                <span>
                  {t.label}
                  {extraCount > 0 ? ` (+${extraCount})` : ''}
                </span>
              </button>
            );
          })}

          {customCategories.map((cat) => {
            const cnt = customShapes.filter((s) => s.categoryId === cat.id).length;
            return (
              <div
                key={cat.id}
                className={`custom-cat-pill ${activeTab === cat.id ? 'active' : ''}`}
              >
                <button onClick={() => setActiveTab(cat.id)}>
                  <span>
                    {cat.name} ({cnt})
                  </span>
                </button>
                <button
                  className="cat-del-x"
                  title="Eliminar categoría"
                  onClick={() => handleDeleteCategory(cat.id)}
                >
                  <X size={11} />
                </button>
              </div>
            );
          })}

          {isAddingCat ? (
            <div className="new-cat-inline">
              <input
                type="text"
                autoFocus
                placeholder="Ej. Inmunología..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateCategory();
                  if (e.key === 'Escape') setIsAddingCat(false);
                }}
              />
              <button className="chip-btn primary-chip" onClick={handleCreateCategory}>
                Crear
              </button>
              <button className="icon-btn" onClick={() => setIsAddingCat(false)}>
                <X size={13} />
              </button>
            </div>
          ) : (
            <button
              className="chip-btn new-cat-btn"
              onClick={() => setIsAddingCat(true)}
              title="Crear una categoría personalizada nueva"
            >
              <FolderPlus size={13} />
              <span>Nueva categoría</span>
            </button>
          )}
        </div>

        {/* Inline "+ Añadir repositorio" Panel */}
        {isAddingRepo && (
          <div className="add-repo-panel">
            <div className="add-repo-head">
              <div className="gh-repo-badge">
                <FolderGit2 size={14} className="accent-icon" />
                <strong>Añadir repositorio público de GitHub</strong>
              </div>
              <button
                className="icon-btn"
                onClick={() => setIsAddingRepo(false)}
                title="Cerrar"
              >
                <X size={14} />
              </button>
            </div>

            <div className="add-repo-grid">
              <label className="add-repo-field add-repo-wide">
                <span>URL o usuario/repositorio de GitHub</span>
                <input
                  type="text"
                  autoFocus
                  placeholder="Ej. https://github.com/usuario/mis-iconos  o  usuario/mis-iconos"
                  value={newRepoInput}
                  onChange={(e) => setNewRepoInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddGithubRepo();
                    if (e.key === 'Escape') setIsAddingRepo(false);
                  }}
                />
              </label>

              <label className="add-repo-field">
                <span>Nombre en pestaña (opcional)</span>
                <input
                  type="text"
                  placeholder="Ej. Mi Lab Icons"
                  value={newRepoLabel}
                  onChange={(e) => setNewRepoLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddGithubRepo();
                  }}
                />
              </label>

              <label className="add-repo-field">
                <span>Subcarpeta (opcional)</span>
                <input
                  type="text"
                  placeholder="Ej. icons o static/svg"
                  value={newRepoSubfolder}
                  onChange={(e) => setNewRepoSubfolder(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddGithubRepo();
                  }}
                />
              </label>
            </div>

            {addRepoFormError && <div className="video-error-box">{addRepoFormError}</div>}

            <div className="add-repo-actions">
              <span className="small-muted">
                Se sincronizarán automáticamente todos los <code>.svg</code> y{' '}
                <code>.png</code> organizados por carpetas.
              </span>
              <div className="add-repo-btns">
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => setIsAddingRepo(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="chip-btn primary-chip"
                  disabled={!newRepoInput.trim()}
                  onClick={handleAddGithubRepo}
                >
                  <Plus size={12} />
                  <span>Añadir y sincronizar</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Per-Category Manual Add Strip (hidden when browsing a live GitHub repo) */}
        {!activeRepo && (
          <div className="gallery-add-strip">
            <span className="gallery-add-label">
              Agregar a <b>{activeTabName}</b>:
            </span>

            <label className="chip-btn primary-chip gallery-mini-chip">
              <Upload size={12} />
              <span>Subir SVG / Imagen</span>
              <input
                type="file"
                accept=".svg,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tif,.tiff,image/*"
                style={{ display: 'none' }}
                onChange={handleUploadCustomShape}
              />
            </label>

            <button
              className={`chip-btn gallery-mini-chip ${isPastingSvg ? 'active' : ''}`}
              onClick={() => setIsPastingSvg((v) => !v)}
            >
              <Code2 size={12} />
              <span>Pegar código SVG</span>
            </button>

            {selectedNode && (
              <button
                className="chip-btn gallery-mini-chip"
                onClick={handleSaveSelectedCanvasNode}
                title={`Guardar "${selectedNode.label.replace('\n', ' ')}" en ${activeTabName}`}
              >
                <BookmarkPlus size={12} />
                <span>Guardar nodo actual</span>
              </button>
            )}
          </div>
        )}

        {/* Unified Live GitHub Repository Toolbar (SVGlab-icons, Bioicons, or any added repo) */}
        {activeRepo && (
          <div className="gh-icons-toolbar">
            <div className="gh-repo-row">
              <div className="gh-repo-badge">
                {activeRepo.repo.toLowerCase() === BIOICONS_REPO.toLowerCase() ? (
                  <FlaskConical size={13} className="bio-accent-icon" />
                ) : (
                  <FolderGit2 size={13} />
                )}
                <span>
                  Repo en vivo:{' '}
                  <a
                    href={`https://github.com/${activeRepo.repo}`}
                    target="_blank"
                    rel="noreferrer"
                    className="gh-repo-link"
                  >
                    <b>{activeRepo.repo}</b>
                  </a>
                  {activeRepo.subfolder ? (
                    <code className="gh-subpath-badge">/{activeRepo.subfolder}</code>
                  ) : null}
                </span>
              </div>

              <div className="gh-search-wrap">
                <Search size={12} />
                <input
                  type="text"
                  placeholder="Buscar icono o categoría..."
                  value={repoSearch}
                  onChange={(e) => setRepoSearch(e.target.value)}
                />
              </div>

              {activeCatalog?.hasLicenses && (
                <select
                  className="bio-license-select"
                  value={repoLicenseFilter}
                  onChange={(e) => setRepoLicenseFilter(e.target.value)}
                  title="Filtrar por licencia"
                >
                  <option value="ALL">Todas las licencias</option>
                  <option value="CC0">Solo CC0 (Dominio público)</option>
                  <option value="CCBY">CC BY (Con atribución)</option>
                  <option value="MIT">MIT / BSD</option>
                </select>
              )}

              <button
                className="chip-btn gallery-mini-chip"
                disabled={repoLoadingId === activeRepo.id}
                onClick={() => loadRepoIcons(activeRepo, true)}
                title="Sincronizar nuevos iconos desde GitHub ahora"
              >
                <RefreshCw
                  size={12}
                  className={repoLoadingId === activeRepo.id ? 'spin-icon' : ''}
                />
                <span>Actualizar</span>
              </button>
            </div>

            <div className="gh-mode-row">
              <span className="gh-mode-label">Insertar .svg como:</span>
              <div className="segmented-control mini-toggle-seg">
                <button
                  type="button"
                  className={ghInsertMode === 'editable-svg' ? 'active' : ''}
                  onClick={() => setGhInsertMode('editable-svg')}
                  title="Permite cambiar colores, bordes, trazos, rotar y animar partes individuales del SVG"
                >
                  SVG Editable (colores y trazos)
                </button>
                <button
                  type="button"
                  className={ghInsertMode === 'node' ? 'active' : ''}
                  onClick={() => setGhInsertMode('node')}
                  title="Inserta como un solo bloque conectable con flechas y PTM"
                >
                  Nodo conectable
                </button>
              </div>
              {activeRepo.repo.toLowerCase() === BIOICONS_REPO.toLowerCase() && (
                <span className="bio-credit-note">
                  Fuente: <b>bioicons.com</b> · Verifica la licencia (CC0 / CC BY / MIT) al publicar.
                </span>
              )}
            </div>

            {activeCatalog && activeCatalog.categories.length > 0 && (
              <div className="gh-subcats-row bio-subcats-scroll">
                <button
                  className={`gh-subcat-pill ${repoSubCat === 'ALL' ? 'active' : ''}`}
                  onClick={() => setRepoSubCat('ALL')}
                >
                  Todos ({activeCatalog.items.length})
                </button>
                {activeCatalog.categories.map((cat) => {
                  const cnt = activeCatalog.items.filter((i) => i.category === cat).length;
                  return (
                    <button
                      key={cat}
                      className={`gh-subcat-pill ${repoSubCat === cat ? 'active' : ''}`}
                      onClick={() => setRepoSubCat(cat)}
                    >
                      {cat} ({cnt})
                    </button>
                  );
                })}
              </div>
            )}

            {repoError && <div className="video-error-box">{repoError}</div>}
          </div>
        )}

        {/* Optional Inline Paste SVG Form */}
        {isPastingSvg && (
          <div className="gallery-paste-box">
            <input
              type="text"
              placeholder="Nombre de la forma (ej. Receptor Notch)"
              value={pasteName}
              onChange={(e) => setPasteName(e.target.value)}
            />
            <textarea
              rows={3}
              placeholder="<svg viewBox='0 0 100 100'>...</svg>"
              value={pasteSvgCode}
              onChange={(e) => setPasteSvgCode(e.target.value)}
            />
            <div className="gallery-paste-actions">
              <button className="chip-btn" onClick={() => setIsPastingSvg(false)}>
                Cancelar
              </button>
              <button
                className="chip-btn primary-chip"
                disabled={!pasteSvgCode.includes('<svg')}
                onClick={handleSavePastedSvg}
              >
                <Plus size={12} />
                Guardar en {activeTabName}
              </button>
            </div>
          </div>
        )}

        {/* Shapes Grid (Live GitHub Repo OR Built-in + User-Added in this Category) */}
        <div className="gallery-grid">
          {activeRepo ? (
            repoLoadingId === activeRepo.id && !activeCatalog ? (
              <div className="gallery-empty">
                <Loader2 size={20} className="spin-icon" style={{ marginBottom: 6 }} />
                <p>
                  Sincronizando iconos desde <b>{activeRepo.repo}</b>…
                </p>
              </div>
            ) : filteredRepoItems.length === 0 ? (
              <div className="gallery-empty">
                <p>
                  {activeCatalog && activeCatalog.items.length > 0 ? (
                    'No hay iconos que coincidan con tu búsqueda o filtro.'
                  ) : (
                    <>
                      Aún no se encontraron archivos <code>.svg</code> o <code>.png</code>{' '}
                      en <b>{activeRepo.repo}</b>
                      {activeRepo.subfolder ? `/${activeRepo.subfolder}` : ''}.<br />
                      Sube tus iconos organizados en carpetas (ej.{' '}
                      <code>Receptores/EGFR.svg</code>,{' '}
                      <code>Celulas/Neurona.svg</code>) y pulsa <b>Actualizar</b>:
                      cada carpeta aparecerá automáticamente aquí como categoría.
                    </>
                  )}
                </p>
              </div>
            ) : (
              <>
                {filteredRepoItems.slice(0, repoVisibleCount).map((item) => (
                  <button
                    key={item.id}
                    className="gallery-item-card"
                    disabled={ghInsertingId === item.id}
                    onClick={() => handleInsertGithubIcon(item)}
                    title={`${item.name} · ${item.category}${
                      item.author ? ` · Autor: ${item.author}` : ''
                    }${item.license ? ` · Licencia: ${item.license}` : ''}`}
                  >
                    {ghInsertingId === item.id ? (
                      <Loader2 size={22} className="spin-icon" />
                    ) : (
                      <img
                        src={item.url}
                        alt={item.name}
                        loading="lazy"
                        className="gallery-custom-img"
                      />
                    )}
                    <span>{item.name}</span>
                    <div className="bio-card-tags">
                      <small className="gh-item-cat-tag">{item.category}</small>
                      {item.license && (
                        <small className="bio-lic-tag">{item.license}</small>
                      )}
                    </div>
                  </button>
                ))}
                {filteredRepoItems.length > repoVisibleCount && (
                  <div className="bio-load-more-wrap">
                    <button
                      type="button"
                      className="chip-btn primary-chip"
                      onClick={() => setRepoVisibleCount((c) => c + 60)}
                    >
                      Cargar 60 más ({filteredRepoItems.length - repoVisibleCount}{' '}
                      restantes)
                    </button>
                  </div>
                )}
              </>
            )
          ) : (
            <>
              {customItemsInTab.map((item) => (
            <div key={item.id} className="gallery-item-card custom-card">
              <button
                className="custom-shape-click"
                onClick={() => {
                  if (item.format === 'preset' && item.preset) {
                    insertAndClose(item.preset);
                  } else if (item.data) {
                    insertAndClose({
                      kind: 'shape',
                      shape: 'custom-image',
                      customGraphic: item.data,
                      label: item.name,
                      width: item.width,
                      height: item.height,
                      color: '#ffffff',
                      fillType: 'none',
                      borderStyle: 'none',
                    });
                  }
                }}
              >
                {item.format === 'preset' && item.preset ? (
                  renderThumbSvg(item.preset)
                ) : (
                  <img src={item.data} alt={item.name} className="gallery-custom-img" />
                )}
                <span>{item.name}</span>
              </button>
              <button
                className="icon-btn danger mini-del-shape"
                title="Eliminar de esta categoría"
                onClick={() =>
                  setCustomShapes((prev) => prev.filter((c) => c.id !== item.id))
                }
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}

          {activeBuiltin?.entries.map((item) => (
            <button
              key={item.id}
              className="gallery-item-card"
              onClick={() => insertAndClose(item.preset)}
            >
              {renderThumbSvg(item.preset)}
              <span>{item.label}</span>
            </button>
          ))}

          {(activeTab === 'cells' || activeTab === 'membranes') && onInsertCompartmentStyle && (
            <>
              <button
                className="gallery-item-card"
                onClick={() => {
                  onInsertCompartmentStyle('membrane');
                  onClose();
                }}
              >
                <svg viewBox="0 0 64 38" className="gallery-thumb-svg">
                  <rect x="2" y="10" width="60" height="18" rx="3" fill="#faeedc" stroke="none" />
                  {[8, 17, 26, 35, 44, 53].map((cx) => (
                    <React.Fragment key={cx}>
                      <path d={`M ${cx - 1.5} 12 C ${cx - 2.5} 15 ${cx - 0.5} 17 ${cx - 1.2} 18.5`} fill="none" stroke="#b4782e" strokeWidth="1" />
                      <path d={`M ${cx + 1.5} 12 C ${cx + 2.5} 15 ${cx + 0.5} 17 ${cx + 1.5} 18.5`} fill="none" stroke="#b4782e" strokeWidth="1" />
                      <path d={`M ${cx - 1.5} 26 C ${cx - 2.5} 23 ${cx - 0.5} 21 ${cx - 1.2} 19.5`} fill="none" stroke="#b4782e" strokeWidth="1" />
                      <path d={`M ${cx + 1.5} 26 C ${cx + 2.5} 23 ${cx + 0.5} 21 ${cx + 1.5} 19.5`} fill="none" stroke="#b4782e" strokeWidth="1" />
                      <circle cx={cx} cy="9.5" r="3.2" fill="#e5a957" stroke="#9a5b13" strokeWidth="0.7" />
                      <circle cx={cx - 1} cy="8.5" r="0.9" fill="#ffffff" fillOpacity="0.6" />
                      <circle cx={cx} cy="28.5" r="3.2" fill="#e5a957" stroke="#9a5b13" strokeWidth="0.7" />
                      <circle cx={cx - 1} cy="27.5" r="0.9" fill="#ffffff" fillOpacity="0.6" />
                    </React.Fragment>
                  ))}
                </svg>
                <span>Bicapa Lipídica (zona fluida)</span>
              </button>
              <button
                className="gallery-item-card"
                onClick={() => {
                  onInsertCompartmentStyle('mitochondria');
                  onClose();
                }}
              >
                <svg viewBox="0 0 60 36" className="gallery-thumb-svg">
                  <rect x="4" y="4" width="52" height="28" rx="12" fill="#f7efe5" stroke="#c79a63" strokeWidth="2" />
                  <rect x="8" y="8" width="44" height="20" rx="8" fill="none" stroke="#c79a63" strokeDasharray="3 2" />
                </svg>
                <span>Mitocondria (zona)</span>
              </button>
            </>
          )}

          {!activeBuiltin && customItemsInTab.length === 0 && (
            <div className="gallery-empty">
              <p>
                Esta categoría personalizada está vacía. Usa <b>Subir SVG / Imagen</b>,{' '}
                <b>Pegar código SVG</b> o <b>Guardar nodo actual</b> arriba para agregar tus elementos aquí.
              </p>
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
