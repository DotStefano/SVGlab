import { ParsedSvgElement, SvgElementAnimConfig } from './svgAnimator';

export type NodeKind =
  | 'metabolite'
  | 'receptor'
  | 'enzyme'
  | 'cofactor'
  | 'regulator'
  | 'outcome'
  | 'shape'
  | 'circuit';

export type ShapeKind =
  | 'auto'
  | 'textbox'
  | 'rect'
  | 'rounded'
  | 'pill'
  | 'circle'
  | 'ellipse'
  | 'pie-270'
  | 'pie-90'
  | 'ring'
  | 'ring-notch'
  | 'triangle'
  | 'right-triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'parallelogram'
  | 'trapezoid'
  | 'star'
  | 'star-4'
  | 'star-6'
  | 'starburst'
  | 'plus'
  | 'arch-top'
  | 'arch-bottom'
  | 'block-arrow'
  | 'double-arrow'
  | 'chevron'
  | 'double-chevron'
  | 'pentagon-arrow'
  | 'double-point'
  | 'callout'
  | 'callout-zoom-cone-circle'
  | 'callout-zoom-point-circle'
  | 'callout-zoom-point-circle-center'
  | 'callout-zoom-circle-circle'
  | 'callout-zoom-circle-circle-shaded'
  | 'callout-zoom-cone-square'
  | 'callout-zoom-point-square'
  | 'callout-zoom-square-square'
  | 'callout-zoom-point-rounded'
  | 'callout-pin-circle'
  | 'callout-pin-square'
  | 'callout-pin-bent-circle'
  | 'cloud'
  | 'cylinder'
  | 'bracket-square'
  | 'bracket-round'
  | 'bracket-curly'
  | 'bracket-fork-2'
  | 'bracket-fork-3'
  | 'cycle-270'
  | 'cycle-2'
  | 'cycle-3'
  | 'cycle-loop'
  | 'fork-arrow-2'
  | 'fork-arrow-3'
  | 'merge-arrow-2'
  | 'merge-arrow-3'
  | 'line-wave'
  | 'line-bell'
  | 'line-arch'
  | 'line-neuron'
  | 'bio-gpcr'
  | 'bio-ion-channel'
  | 'bio-tnfr'
  | 'bio-cytokine'
  | 'bio-antibody'
  | 'bio-cell-eukaryote'
  | 'bio-cell-bacteria'
  | 'bio-cell-neuron'
  | 'bio-cell-immune'
  | 'bio-nucleus'
  | 'bio-mitochondria'
  | 'bio-vesicle'
  | 'bio-dna'
  | 'bio-ribosome'
  | 'bio-virus'
  | 'bio-membrane-flat'
  | 'bio-membrane-curved'
  | 'bio-membrane-circle'
  | 'bio-membrane-invagination'
  | 'bio-membrane-raft'
  | 'bio-membrane-pore'
  | 'bio-phospholipid'
  | 'bio-cholesterol'
  | 'circuit-battery'
  | 'circuit-resistor'
  | 'circuit-capacitor'
  | 'circuit-inductor'
  | 'circuit-diode'
  | 'circuit-led'
  | 'circuit-switch'
  | 'circuit-ground'
  | 'pub-scale-bar'
  | 'pub-panel-badge'
  | 'custom-svg'
  | 'custom-image';

export type ShadowKind = 'none' | 'soft' | 'drop' | 'offset' | 'glow';

export type NodeAnimation = 'none' | 'pulse' | 'highlight' | 'float';

export type PtmBadge = 'none' | 'P' | '2P' | '3P' | 'Ub' | 'Ac' | 'Me' | 'GTP';

export type PhosphateLevel = 1 | 2 | 3;

export type ObjectRole = 'none' | 'emitter' | 'vector' | 'receptor';

export type VectorTrajectory = 'direct' | 'arc' | 'wave' | 'burst';

export type VectorInteraction =
  | 'dock'
  | 'activate'
  | 'inhibit'
  | 'absorb'
  | 'catalyze';

export type MolecularEvent =
  | 'none'
  | 'phosphorylate'
  | 'dephosphorylate'
  | 'methylate'
  | 'demethylate'
  | 'ubiquitinate'
  | 'acetylate'
  | 'dimerize'
  | 'dissociate';

export type FillType =
  | 'none'
  | 'solid'
  | 'linear-gradient'
  | 'radial-gradient'
  | 'pattern'
  | 'image';

export interface GradientStop {
  /** Position along gradient (0 - 100) */
  offset: number;
  color: string;
  /** 0 (transparent) to 1 (opaque) */
  opacity: number;
}

export type RadialOrigin =
  | 'center'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export type PatternKind =
  | 'dots'
  | 'stripes'
  | 'horizontal'
  | 'vertical'
  | 'grid'
  | 'crosshatch'
  | 'diamonds';

export type BorderStyleKind = 'solid' | 'dashed' | 'dotted' | 'none';

export interface FillStyleProps {
  /** Primary fill color */
  color: string;
  /** Fill mode (PowerPoint style) */
  fillType?: FillType;
  /** Overall fill opacity (0 to 1, default 1) */
  fillOpacity?: number;
  /** Multi-stop gradient stops */
  gradientStops?: GradientStop[];
  /** Legacy/secondary color for gradients or pattern foreground */
  gradientColor2?: string;
  /** Linear gradient angle in degrees (0-360) */
  gradientAngle?: number;
  /** Radial gradient focal position */
  radialOrigin?: RadialOrigin;
  /** Pattern style when fillType === 'pattern' */
  patternKind?: PatternKind;
  /** Pattern tile size in px (6-24, default 12) */
  patternScale?: number;
  /** Data URL or image URL when fillType === 'image' */
  fillImage?: string;
  /** Image scaling mode */
  fillImageFit?: 'cover' | 'contain' | 'tile';
  /** Border color */
  borderColor?: string;
  /** Border opacity (0 to 1, default 1) */
  borderOpacity?: number;
  /** Border thickness in px */
  borderWidth?: number;
  /** Border dash style */
  borderStyle?: BorderStyleKind;
  /** Custom dash segment length in px when borderStyle is dashed/dotted */
  borderDashLength?: number;
  /** Custom dash gap length in px when borderStyle is dashed/dotted */
  borderDashGap?: number;
  /** Shadow effect preset */
  shadowKind?: ShadowKind;
  /** Shadow tint color */
  shadowColor?: string;
  /** Shadow blur radius in px */
  shadowBlur?: number;
  /** Shadow opacity (0 to 1) */
  shadowOpacity?: number;
  /** Dedicated luminous Glow / Fluor halo effect */
  glowEnabled?: boolean;
  /** Glow tint hex color */
  glowColor?: string;
  /** Glow spread / blur radius in px (4 to 40) */
  glowRadius?: number;
  /** Glow intensity (0.2 to 1.0) */
  glowIntensity?: number;
}

/** Editable 3D state of a protein inserted from the PDB importer (lets it be re-rotated later). */
export interface PdbNodeState {
  title: string;
  pdbId?: string;
  chains: string[];
  residueCount?: number;
  totalAtomCount: number;
  radius: number;
  /** Packed atoms, 6 numbers each: x, y, z (Å ×10, rounded), chain index, ss (0 coil, 1 helix, 2 sheet), segment */
  atoms: number[];
  rotX: number;
  rotY: number;
  rotZ: number;
  style: 'ribbon' | 'surface' | 'backbone';
  colorScheme: 'chain' | 'rainbow' | 'secondary' | 'mono';
  monoColor: string;
}

export interface PathwayNode extends FillStyleProps {
  id: string;
  kind: NodeKind;
  /** Explicit geometric or schematic shape override */
  shape?: ShapeKind;
  /** Custom imported SVG markup or image data URL when shape is custom-svg / custom-image */
  customGraphic?: string;
  /** Present on proteins inserted from the PDB importer: reopens them in the 3D viewer */
  pdb3d?: PdbNodeState;
  label: string;
  subtitle?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Rotation angle in degrees (0 - 360) */
  rotation?: number;
  /** Optional corner radius override for rounded/rect shapes (in px) */
  cornerRadius?: number;
  /** Horizontal mirror flip */
  flipX?: boolean;
  /** Vertical mirror flip */
  flipY?: boolean;
  /** Optional group id linking nodes that move and select together (Cmd/Ctrl+G) */
  groupId?: string;
  /** Layer visibility & lock state */
  hidden?: boolean;
  locked?: boolean;
  /** Optional explicit text tone ('dark' | 'light'); computed from fill luminance if omitted */
  textTone?: 'dark' | 'light';
  /** Optional explicit text hex color override */
  textColor?: string;
  /** Typography overrides */
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: 'normal' | 'semibold' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textAlign?: 'left' | 'center' | 'right';
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  lineHeight?: number;
  /** Fluid phospholipid animation for membrane shapes */
  membraneFluid?: boolean;
  membraneFluidSpeed?: number;
  /** Static post-translational modification badge docked to node corner */
  ptm?: PtmBadge;
  /** Dynamic animated molecular transformation (phosphorylation, methylation, dimerization, etc.) */
  molecularEvent?: MolecularEvent;
  /** Number of phosphate groups (1 = mono, 2 = di, 3 = tri) for phosphorylate/dephosphorylate */
  phosphateCount?: PhosphateLevel;
  /** Second subunit label when molecularEvent is 'dimerize' or 'dissociate' */
  partnerLabel?: string;
  /** Second subunit color when molecularEvent is 'dimerize' or 'dissociate' */
  partnerColor?: string;
  /** Cycle duration in seconds for molecularEvent or vector transfer (default ~3.2s) */
  eventDuration?: number;
  /** Functional role in directed molecular transfer (Emisor -> Vector -> Receptor) */
  role?: ObjectRole;
  /** When role === 'vector': origin Emitter node id (A) */
  emitterId?: string;
  /** When role === 'vector': target Receptor node id (B) */
  receptorId?: string;
  /** Motion path style from Emitter to Receptor */
  vectorTrajectory?: VectorTrajectory;
  /** Interaction triggered on the Receptor when the Vector arrives */
  vectorInteraction?: VectorInteraction;
  /** Number of vector units sent in sequence (1 = mono, 2 = di, 3 = tri) */
  vectorCount?: PhosphateLevel;
  step: number;
  animation: NodeAnimation;
  /** Applicable to enzymes/regulators: slows or halts flow along dependent reactions */
  inhibited?: boolean;
  /** 0 - 100 activity percentage for enzyme simulation */
  activity?: number;
}

export type EdgeKind =
  | 'irreversible'
  | 'reversible'
  | 'activation'
  | 'inhibition'
  | 'indirect'
  | 'cofactor';

export type EdgeLineStyle =
  | 'curved'
  | 'straight'
  | 'elbow'
  | 'elbow-rounded'
  | 'wave';
export type EdgeStrokeStyle = 'solid' | 'dashed' | 'dotted' | 'long-dash';
export type EdgeMarkerKind =
  | 'none'
  | 'arrow'
  | 'open-arrow'
  | 'diamond'
  | 'circle'
  | 'tbar';

export type EdgeAnimation = 'particles' | 'dash' | 'both' | 'none';

export interface PathwayEdge {
  id: string;
  /** Origin node id, or empty string '' when anchored to free canvas coordinates (sourcePoint) */
  sourceId: string;
  /** Destination node id, or empty string '' when anchored to free canvas coordinates (targetPoint) */
  targetId: string;
  /** Free canvas start point when sourceId is empty */
  sourcePoint?: { x: number; y: number };
  /** Free canvas end point when targetId is empty */
  targetPoint?: { x: number; y: number };
  kind: EdgeKind;
  /** Line routing geometry: smooth curve, straight line, 90° elbow, rounded elbow, or sine wave */
  lineStyle?: EdgeLineStyle;
  /** Explicit stroke dash style override */
  strokeStyle?: EdgeStrokeStyle;
  /** Custom dash segment length in px when dashed/dotted */
  dashLength?: number;
  /** Custom dash gap in px when dashed/dotted */
  dashGap?: number;
  /** Soft fade-in tail at start of line (BioRender style) */
  fadedStart?: boolean;
  /** Explicit marker at start of line */
  startMarker?: EdgeMarkerKind;
  /** Explicit marker at end of line */
  endMarker?: EdgeMarkerKind;
  label?: string;
  /** Perpendicular Bézier / elbow offset from midpoint in px */
  curveOffset: number;
  color: string;
  /** Optional particle bead color */
  particleColor?: string;
  strokeWidth: number;
  animation: EdgeAnimation;
  particleCount: number;
  particleSize: number;
  /** Speed multiplier (0.25x to 3x) */
  speed: number;
  step: number;
  /** Optional enzyme/protein node id whose activity controls this edge's effective flux */
  enzymeId?: string;
}

export type CompartmentStyle =
  | 'cytoplasm'
  | 'membrane'
  | 'mitochondria'
  | 'nucleus'
  | 'plain';

export interface Compartment extends FillStyleProps {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  style?: CompartmentStyle;
  dashed?: boolean;
  /** Enables gentle fluid mosaic phospholipid oscillation when style === 'membrane' */
  membraneFluid?: boolean;
  /** Fluid oscillation speed multiplier (0.3 to 2.5, default 1) */
  membraneFluidSpeed?: number;
  hidden?: boolean;
  locked?: boolean;
}

export interface ImportedSvgLayer {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  viewBox: string;
  opacity: number;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  glowEnabled?: boolean;
  glowColor?: string;
  glowRadius?: number;
  glowIntensity?: number;
  hidden?: boolean;
  locked?: boolean;
  sanitizedSvg: string;
  elements: ParsedSvgElement[];
  configs: Record<string, SvgElementAnimConfig>;
}

export interface FocusRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Dim everything outside the focused region to emphasize this part of the pathway */
  dimOutside?: boolean;
}

export interface CustomShapeCategory {
  id: string;
  name: string;
}

export interface CustomShapeItem {
  id: string;
  name: string;
  /** Category id this shape belongs to (can be any built-in tab id or a user-created category id) */
  categoryId?: string;
  format: 'svg' | 'image' | 'preset';
  data?: string;
  /** Optional native node preset when saved from canvas */
  preset?: Partial<PathwayNode>;
  width: number;
  height: number;
}

export interface CustomPalette {
  id: string;
  name: string;
  colors: string[];
}

export interface PathwayProject {
  id: string;
  name: string;
  description: string;
  canvasWidth: number;
  canvasHeight: number;
  /** Editable figure canvas background color (defaults to #ffffff) */
  canvasBg?: string;
  /** Editable figure canvas border color (defaults to #cbd5e1) */
  canvasBorder?: string;
  /** Default global font family for the entire figure */
  fontFamily?: string;
  /** Optional camera emphasis / zoom region for this slide */
  focusRegion?: FocusRegion | null;
  compartments: Compartment[];
  svgLayers?: ImportedSvgLayer[];
  nodes: PathwayNode[];
  edges: PathwayEdge[];
}

export type EditorTool =
  | 'select'
  | 'pan'
  | 'add-text'
  | 'add-metabolite'
  | 'add-receptor'
  | 'add-enzyme'
  | 'add-cofactor'
  | 'add-vector'
  | 'add-outcome'
  | 'add-compartment'
  | 'connect-irreversible'
  | 'connect-reversible'
  | 'connect-inhibition'
  | 'connect-indirect'
  | 'connect-cofactor'
  | 'connect-line'
  | 'connect-elbow';

export type PlaybackMode = 'continuous' | 'steps';

export type ExportTheme = 'light' | 'transparent' | 'dark';
