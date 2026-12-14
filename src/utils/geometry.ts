import {
  EdgeMarkerKind,
  FillStyleProps,
  GradientStop,
  MolecularEvent,
  PathwayEdge,
  PathwayNode,
  PatternKind,
  PtmBadge,
  RadialOrigin,
  VectorInteraction,
  VectorTrajectory,
} from '../types/pathway';

export interface EdgeGeometry {
  d: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  controlX: number;
  controlY: number;
  midX: number;
  midY: number;
  nx: number;
  ny: number;
  /** Polyline vertices when lineStyle === 'elbow' or 'straight' */
  polylinePoints?: { x: number; y: number }[];
  startAngle: number;
  endAngle: number;
  samplePoint: (u: number) => { x: number; y: number; angle: number };
}

export function resolveEdgeMarkers(edge: PathwayEdge): {
  start: EdgeMarkerKind;
  end: EdgeMarkerKind;
} {
  const defaultStart: EdgeMarkerKind =
    edge.kind === 'reversible' ? 'arrow' : 'none';
  const defaultEnd: EdgeMarkerKind =
    edge.kind === 'inhibition' ? 'tbar' : 'arrow';
  return {
    start: edge.startMarker ?? defaultStart,
    end: edge.endMarker ?? defaultEnd,
  };
}

export function resolveEdgeDashArray(edge: PathwayEdge): string | undefined {
  if (edge.strokeStyle === 'solid') return undefined;
  const hasCustom =
    edge.dashLength !== undefined || edge.dashGap !== undefined;
  if (edge.strokeStyle === 'dashed') {
    return `${edge.dashLength ?? 6} ${edge.dashGap ?? 4}`;
  }
  if (edge.strokeStyle === 'dotted') {
    return `${edge.dashLength ?? 2} ${edge.dashGap ?? 3.5}`;
  }
  if (edge.strokeStyle === 'long-dash') {
    return `${edge.dashLength ?? 12} ${edge.dashGap ?? 5}`;
  }
  if (
    edge.kind === 'indirect' ||
    edge.kind === 'activation' ||
    edge.kind === 'inhibition'
  ) {
    return hasCustom
      ? `${edge.dashLength ?? 5} ${edge.dashGap ?? 4}`
      : '5 4';
  }
  return undefined;
}

export function resolveEdgeDashArrayNumbers(edge: PathwayEdge): number[] {
  const s = resolveEdgeDashArray(edge);
  if (!s) return [];
  return s.split(' ').map(Number);
}

export interface EdgeEndpointAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
  kind?: PathwayNode['kind'];
  isFree?: boolean;
}

/**
 * Resolves either node-anchored or free canvas coordinates for an edge's start and end.
 */
export function resolveEdgeEndpoints(
  edge: PathwayEdge,
  nodeMap: Map<string, PathwayNode>
): { source: EdgeEndpointAnchor; target: EdgeEndpointAnchor } | null {
  const srcNode = edge.sourceId ? nodeMap.get(edge.sourceId) : undefined;
  const tgtNode = edge.targetId ? nodeMap.get(edge.targetId) : undefined;
  const source: EdgeEndpointAnchor | undefined = srcNode
    ? srcNode
    : edge.sourcePoint
    ? {
        x: edge.sourcePoint.x,
        y: edge.sourcePoint.y,
        width: 0,
        height: 0,
        isFree: true,
      }
    : undefined;
  const target: EdgeEndpointAnchor | undefined = tgtNode
    ? tgtNode
    : edge.targetPoint
    ? {
        x: edge.targetPoint.x,
        y: edge.targetPoint.y,
        width: 0,
        height: 0,
        isFree: true,
      }
    : undefined;
  if (!source || !target) return null;
  return { source, target };
}

/**
 * Snaps point (x, y) to the nearest 45° angle relative to (originX, originY).
 */
export function snapAngle45(
  originX: number,
  originY: number,
  x: number,
  y: number
): { x: number; y: number } {
  const dx = x - originX;
  const dy = y - originY;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { x, y };
  const angle = Math.atan2(dy, dx);
  const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
  return {
    x: Math.round(originX + Math.cos(snapped) * dist),
    y: Math.round(originY + Math.sin(snapped) * dist),
  };
}

/**
 * Intersects a ray from a node's center toward (targetX, targetY) with the node's boundary.
 * Uses ellipse intersection for 'outcome' ovals and rounded-box intersection for pills/boxes.
 * Free endpoints (width === 0 && height === 0) return their exact coordinates directly.
 */
function clipToNodeBoundary(
  node: EdgeEndpointAnchor,
  targetX: number,
  targetY: number,
  padding = 4
): { x: number; y: number } {
  if (node.isFree || (node.width === 0 && node.height === 0)) {
    return { x: node.x, y: node.y };
  }
  const dx = targetX - node.x;
  const dy = targetY - node.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) {
    return { x: node.x, y: node.y };
  }

  const hw = node.width / 2 + padding;
  const hh = node.height / 2 + padding;

  if (node.kind === 'outcome') {
    const denom = Math.hypot(dx / hw, dy / hh) || 1;
    const t = Math.min(1 / denom, 1);
    return { x: node.x + dx * t, y: node.y + dy * t };
  }

  const scaleX = Math.abs(dx) > 0.001 ? hw / Math.abs(dx) : Infinity;
  const scaleY = Math.abs(dy) > 0.001 ? hh / Math.abs(dy) : Infinity;
  const t = Math.min(scaleX, scaleY, 1);

  return {
    x: node.x + dx * t,
    y: node.y + dy * t,
  };
}

function samplePolyline(
  pts: { x: number; y: number }[],
  u: number
): { x: number; y: number; angle: number } {
  if (pts.length < 2) return { x: pts[0]?.x || 0, y: pts[0]?.y || 0, angle: 0 };
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLens.push(l);
    total += l;
  }
  if (total < 0.001) {
    return { x: pts[0].x, y: pts[0].y, angle: 0 };
  }
  let targetDist = Math.max(0, Math.min(1, u)) * total;
  for (let i = 0; i < segLens.length; i++) {
    const l = segLens[i];
    if (targetDist <= l || i === segLens.length - 1) {
      const frac = l > 0.001 ? targetDist / l : 0;
      const p0 = pts[i];
      const p1 = pts[i + 1];
      return {
        x: p0.x + (p1.x - p0.x) * frac,
        y: p0.y + (p1.y - p0.y) * frac,
        angle: Math.atan2(p1.y - p0.y, p1.x - p0.x),
      };
    }
    targetDist -= l;
  }
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  return {
    x: last.x,
    y: last.y,
    angle: Math.atan2(last.y - prev.y, last.x - prev.x),
  };
}

export function computeEdgeGeometry(
  source: EdgeEndpointAnchor,
  target: EdgeEndpointAnchor,
  edge: PathwayEdge
): EdgeGeometry {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const dist = Math.hypot(dx, dy) || 1;

  const nx = -dy / dist;
  const ny = dx / dist;

  const markers = resolveEdgeMarkers(edge);
  const startPad = markers.start !== 'none' ? 8 : 3;
  const endPad = markers.end === 'tbar' ? 8 : markers.end !== 'none' ? 7 : 3;
  const style = edge.lineStyle || 'curved';

  if (style === 'straight') {
    const start = clipToNodeBoundary(source, target.x, target.y, startPad);
    const end = clipToNodeBoundary(target, source.x, source.y, endPad);
    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;
    const pts = [start, end];
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    return {
      d: `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
      startX: start.x,
      startY: start.y,
      endX: end.x,
      endY: end.y,
      controlX: midX,
      controlY: midY,
      midX,
      midY,
      nx,
      ny,
      polylinePoints: pts,
      startAngle: angle,
      endAngle: angle,
      samplePoint: (u) => samplePolyline(pts, u),
    };
  }

  if (style === 'wave') {
    const start = clipToNodeBoundary(source, target.x, target.y, startPad);
    const end = clipToNodeBoundary(target, source.x, source.y, endPad);
    const segDx = end.x - start.x;
    const segDy = end.y - start.y;
    const segLen = Math.hypot(segDx, segDy) || 1;
    const wnx = -segDy / segLen;
    const wny = segDx / segLen;
    const amp = Math.max(8, Math.min(28, 12 + Math.abs(edge.curveOffset) * 0.25));
    const cycles = Math.max(2, Math.min(5, Math.round(segLen / 55)));
    const steps = 36;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const env = Math.sin(Math.PI * u); // smooth taper at endpoints
      const off = Math.sin(u * Math.PI * 2 * cycles) * amp * (0.25 + 0.75 * env);
      pts.push({
        x: start.x + segDx * u + wnx * off,
        y: start.y + segDy * u + wny * off,
      });
    }
    const d = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const mid = pts[Math.floor(pts.length / 2)];
    const startAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
    const endAngle = Math.atan2(
      pts[pts.length - 1].y - pts[pts.length - 2].y,
      pts[pts.length - 1].x - pts[pts.length - 2].x
    );
    return {
      d,
      startX: start.x,
      startY: start.y,
      endX: end.x,
      endY: end.y,
      controlX: mid.x,
      controlY: mid.y,
      midX: mid.x,
      midY: mid.y,
      nx: wnx,
      ny: wny,
      polylinePoints: pts,
      startAngle,
      endAngle,
      samplePoint: (u) => samplePolyline(pts, u),
    };
  }

  if (style === 'elbow' || style === 'elbow-rounded') {
    const horizontalPrimary = Math.abs(dx) >= Math.abs(dy);
    let pts: { x: number; y: number }[];
    let midX: number;
    let midY: number;

    if (horizontalPrimary) {
      const turnX = (source.x + target.x) / 2 + edge.curveOffset;
      const start = clipToNodeBoundary(source, turnX, source.y, startPad);
      const end = clipToNodeBoundary(target, turnX, target.y, endPad);
      const p1 = { x: turnX, y: start.y };
      const p2 = { x: turnX, y: end.y };
      pts = [start, p1, p2, end];
      midX = turnX;
      midY = (start.y + end.y) / 2;
    } else {
      const turnY = (source.y + target.y) / 2 + edge.curveOffset;
      const start = clipToNodeBoundary(source, source.x, turnY, startPad);
      const end = clipToNodeBoundary(target, target.x, turnY, endPad);
      const p1 = { x: start.x, y: turnY };
      const p2 = { x: end.x, y: turnY };
      pts = [start, p1, p2, end];
      midX = (start.x + end.x) / 2;
      midY = turnY;
    }

    let d: string;
    if (style === 'elbow-rounded') {
      const [p0, p1, p2, p3] = pts;
      const seg1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const seg2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const seg3 = Math.hypot(p3.x - p2.x, p3.y - p2.y);
      const r = Math.min(14, seg1 / 2.2, seg2 / 2.2, seg3 / 2.2);
      if (r > 2) {
        const moveAlong = (a: { x: number; y: number }, b: { x: number; y: number }, distPx: number) => {
          const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          return {
            x: a.x + ((b.x - a.x) / l) * distPx,
            y: a.y + ((b.y - a.y) / l) * distPx,
          };
        };
        const a1 = moveAlong(p1, p0, r);
        const b1 = moveAlong(p1, p2, r);
        const a2 = moveAlong(p2, p1, r);
        const b2 = moveAlong(p2, p3, r);
        d = `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${a1.x.toFixed(1)} ${a1.y.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${b1.x.toFixed(1)} ${b1.y.toFixed(1)} L ${a2.x.toFixed(1)} ${a2.y.toFixed(1)} Q ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} ${b2.x.toFixed(1)} ${b2.y.toFixed(1)} L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
      } else {
        d = pts
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ');
      }
    } else {
      d = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
    }
    const startAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
    const endAngle = Math.atan2(
      pts[pts.length - 1].y - pts[pts.length - 2].y,
      pts[pts.length - 1].x - pts[pts.length - 2].x
    );
    return {
      d,
      startX: pts[0].x,
      startY: pts[0].y,
      endX: pts[pts.length - 1].x,
      endY: pts[pts.length - 1].y,
      controlX: midX,
      controlY: midY,
      midX,
      midY,
      nx: horizontalPrimary ? 1 : 0,
      ny: horizontalPrimary ? 0 : 1,
      polylinePoints: pts,
      startAngle,
      endAngle,
      samplePoint: (u) => samplePolyline(pts, u),
    };
  }

  // Default: smooth quadratic Bézier curve
  const rawMidX = (source.x + target.x) / 2;
  const rawMidY = (source.y + target.y) / 2;

  const controlX = rawMidX + nx * edge.curveOffset * 2;
  const controlY = rawMidY + ny * edge.curveOffset * 2;

  const start = clipToNodeBoundary(source, controlX, controlY, startPad);
  const end = clipToNodeBoundary(target, controlX, controlY, endPad);

  const midX = 0.25 * start.x + 0.5 * controlX + 0.25 * end.x;
  const midY = 0.25 * start.y + 0.5 * controlY + 0.25 * end.y;

  const d = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${controlX.toFixed(1)} ${controlY.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  const startAngle = Math.atan2(controlY - start.y, controlX - start.x);
  const endAngle = Math.atan2(end.y - controlY, end.x - controlX);

  return {
    d,
    startX: start.x,
    startY: start.y,
    endX: end.x,
    endY: end.y,
    controlX,
    controlY,
    midX,
    midY,
    nx,
    ny,
    startAngle,
    endAngle,
    samplePoint: (u: number) => {
      const clamped = Math.max(0, Math.min(1, u));
      const inv = 1 - clamped;
      const x = inv * inv * start.x + 2 * inv * clamped * controlX + clamped * clamped * end.x;
      const y = inv * inv * start.y + 2 * inv * clamped * controlY + clamped * clamped * end.y;
      const tx = 2 * inv * (controlX - start.x) + 2 * clamped * (end.x - controlX);
      const ty = 2 * inv * (controlY - start.y) + 2 * clamped * (end.y - controlY);
      return { x, y, angle: Math.atan2(ty, tx) };
    },
  };
}

export function getEdgeActivityMultiplier(
  edge: PathwayEdge,
  nodes: PathwayNode[]
): number {
  if (!edge.enzymeId) return 1;
  const enzyme = nodes.find((n) => n.id === edge.enzymeId);
  if (!enzyme) return 1;
  if (enzyme.inhibited) return 0;
  const act = enzyme.activity ?? 100;
  return Math.max(0, Math.min(1, act / 100));
}

/**
 * Determines readable ink color ('#1e293b' or '#ffffff') from a hex background color.
 */
export function getReadableTextColor(hex: string, explicitTone?: 'dark' | 'light'): string {
  if (explicitTone === 'dark') return '#1e293b';
  if (explicitTone === 'light') return '#ffffff';
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#1e293b';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.56 ? '#1e293b' : '#ffffff';
}

/**
 * Darkens a hex color slightly to produce a crisp publication-grade stroke border.
 */
export function darkenHex(hex: string, factor = 0.72): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#475569';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export const PTM_STYLE_MAP: Record<
  Exclude<PtmBadge, 'none'>,
  { bg: string; stroke: string; text: string; count?: 1 | 2 | 3; glyph: string }
> = {
  P: { bg: '#d4912a', stroke: '#8c5a12', text: '#ffffff', count: 1, glyph: 'P' },
  '2P': { bg: '#d4912a', stroke: '#8c5a12', text: '#ffffff', count: 2, glyph: 'P' },
  '3P': { bg: '#d4912a', stroke: '#8c5a12', text: '#ffffff', count: 3, glyph: 'P' },
  Ub: { bg: '#64748b', stroke: '#334155', text: '#ffffff', count: 1, glyph: 'Ub' },
  Ac: { bg: '#0f766e', stroke: '#115e59', text: '#ffffff', count: 1, glyph: 'Ac' },
  Me: { bg: '#4f46e5', stroke: '#3730a3', text: '#ffffff', count: 1, glyph: 'Me' },
  GTP: { bg: '#15803d', stroke: '#14532d', text: '#ffffff', count: 1, glyph: 'GTP' },
};

export interface MolecularEventMeta {
  id: MolecularEvent;
  label: string;
  shortLabel: string;
  badge?: Exclude<PtmBadge, 'none'>;
  direction?: 'attach' | 'detach';
  isDimer?: boolean;
}

export const MOLECULAR_EVENTS: MolecularEventMeta[] = [
  { id: 'none', label: 'Sin evento dinámico', shortLabel: 'Estático' },
  {
    id: 'phosphorylate',
    label: 'Fosforilar (+P)',
    shortLabel: '+P',
    badge: 'P',
    direction: 'attach',
  },
  {
    id: 'dephosphorylate',
    label: 'Desfosforilar (−P)',
    shortLabel: '−P',
    badge: 'P',
    direction: 'detach',
  },
  {
    id: 'methylate',
    label: 'Metilar (+Me)',
    shortLabel: '+Me',
    badge: 'Me',
    direction: 'attach',
  },
  {
    id: 'demethylate',
    label: 'Desmetilar (−Me)',
    shortLabel: '−Me',
    badge: 'Me',
    direction: 'detach',
  },
  {
    id: 'ubiquitinate',
    label: 'Ubiquitinar (+Ub)',
    shortLabel: '+Ub',
    badge: 'Ub',
    direction: 'attach',
  },
  {
    id: 'acetylate',
    label: 'Acetilar (+Ac)',
    shortLabel: '+Ac',
    badge: 'Ac',
    direction: 'attach',
  },
  {
    id: 'dimerize',
    label: 'Formar dímero (A + B)',
    shortLabel: 'Dímero',
    isDimer: true,
    direction: 'attach',
  },
  {
    id: 'dissociate',
    label: 'Disociar dímero (A | B)',
    shortLabel: 'Disociar',
    isDimer: true,
    direction: 'detach',
  },
];

export function getMolecularEventMeta(event?: MolecularEvent): MolecularEventMeta {
  return (
    MOLECULAR_EVENTS.find((m) => m.id === (event || 'none')) ||
    MOLECULAR_EVENTS[0]
  );
}

export const VECTOR_TRAJECTORIES: {
  id: VectorTrajectory;
  label: string;
  desc: string;
}[] = [
  { id: 'direct', label: 'Directo', desc: 'Desplazamiento recto hacia el receptor' },
  { id: 'arc', label: 'Arco parabólico', desc: 'Salto elevado (ideal para fosfatos/kinasas)' },
  { id: 'wave', label: 'Difusión ondulatoria', desc: 'Trayectoria sinusoidal citosólica' },
  { id: 'burst', label: 'Ráfaga dirigida', desc: 'Envío rápido y secuencial' },
];

export const VECTOR_INTERACTIONS: {
  id: VectorInteraction;
  label: string;
  desc: string;
  color: string;
}[] = [
  { id: 'dock', label: 'Acoplar / Unir', desc: 'Se fija en el sitio receptor', color: '#d4912a' },
  { id: 'activate', label: 'Activar (onda)', desc: 'Dispara pulso de activación en el receptor', color: '#15803d' },
  { id: 'inhibit', label: 'Inhibir (bloqueo)', desc: 'Bloquea con señal inhibidora ⊣', color: '#b91c1c' },
  { id: 'absorb', label: 'Absorber / Entrar', desc: 'Ingresa al interior del receptor', color: '#1d4ed8' },
  { id: 'catalyze', label: 'Rebote catalítico', desc: 'Toca el receptor y se libera', color: '#7c3aed' },
];

export const VECTOR_CARGO_PRESETS: { label: string; color: string }[] = [
  { label: 'P', color: '#d4912a' },
  { label: 'Me', color: '#4f46e5' },
  { label: 'Ub', color: '#64748b' },
  { label: 'Ac', color: '#0f766e' },
  { label: 'GTP', color: '#15803d' },
  { label: 'ATP', color: '#d97706' },
  { label: 'e⁻', color: '#1d4ed8' },
  { label: 'H⁺', color: '#b45309' },
  { label: 'Ca²⁺', color: '#0e7490' },
];

export interface VectorTransferGeometry {
  d: string;
  /** Reverse path from receptor back toward emitter (for catalytic rebound) */
  roundTripD: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  midX: number;
  midY: number;
  samplePoint: (u: number) => { x: number; y: number };
}

/**
 * Computes the SVG path and analytical sampler for a directed Vector moving
 * from an Emitter node (A) to a Receptor node (B).
 */
export function computeVectorTransferPath(
  emitter: PathwayNode,
  receptor: PathwayNode,
  trajectory: VectorTrajectory = 'arc',
  interaction: VectorInteraction = 'dock'
): VectorTransferGeometry {
  const dx = receptor.x - emitter.x;
  const dy = receptor.y - emitter.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  // Normal pointing "upward" when moving left->right or right->left
  let nx = -uy;
  let ny = ux;
  if (ny > 0.25) {
    nx = -nx;
    ny = -ny;
  }

  const start = clipToNodeBoundary(emitter, receptor.x, receptor.y, 4);
  const endPad = interaction === 'absorb' ? -4 : 5;
  const end = clipToNodeBoundary(receptor, emitter.x, emitter.y, endPad);

  const sx = start.x;
  const sy = start.y;
  const ex = end.x;
  const ey = end.y;
  const rawMidX = (sx + ex) / 2;
  const rawMidY = (sy + ey) / 2;

  if (trajectory === 'wave') {
    const amp = Math.min(28, Math.max(14, dist * 0.14));
    const c1x = sx + (ex - sx) * 0.28 + nx * amp;
    const c1y = sy + (ey - sy) * 0.28 + ny * amp;
    const c2x = sx + (ex - sx) * 0.72 - nx * amp;
    const c2y = sy + (ey - sy) * 0.72 - ny * amp;
    const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    const roundTripD = `${d} C ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    const samplePoint = (u: number) => {
      const t = Math.max(0, Math.min(1, u));
      const inv = 1 - t;
      return {
        x:
          inv * inv * inv * sx +
          3 * inv * inv * t * c1x +
          3 * inv * t * t * c2x +
          t * t * t * ex,
        y:
          inv * inv * inv * sy +
          3 * inv * inv * t * c1y +
          3 * inv * t * t * c2y +
          t * t * t * ey,
      };
    };
    const mid = samplePoint(0.5);
    return {
      d,
      roundTripD,
      startX: sx,
      startY: sy,
      endX: ex,
      endY: ey,
      midX: mid.x,
      midY: mid.y,
      samplePoint,
    };
  }

  const lift =
    trajectory === 'arc'
      ? Math.min(68, Math.max(30, dist * 0.34))
      : trajectory === 'burst'
      ? Math.min(22, dist * 0.1)
      : 0;

  const cx = rawMidX + nx * lift;
  const cy = rawMidY + ny * lift;
  const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  const roundTripD = `${d} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${sx.toFixed(1)} ${sy.toFixed(1)}`;

  const samplePoint = (u: number) => {
    const t = Math.max(0, Math.min(1, u));
    const inv = 1 - t;
    return {
      x: inv * inv * sx + 2 * inv * t * cx + t * t * ex,
      y: inv * inv * sy + 2 * inv * t * cy + t * t * ey,
    };
  };
  const mid = samplePoint(0.5);

  return {
    d,
    roundTripD,
    startX: sx,
    startY: sy,
    endX: ex,
    endY: ey,
    midX: mid.x,
    midY: mid.y,
    samplePoint,
  };
}

export const ACADEMIC_FONTS: { id: string; label: string }[] = [
  { id: 'Inter, -apple-system, Arial, sans-serif', label: 'Inter (Moderna / BioRender)' },
  { id: 'Arial, Helvetica, sans-serif', label: 'Arial / Helvetica (Nature / Cell)' },
  { id: '"IBM Plex Sans", Arial, sans-serif', label: 'IBM Plex Sans (Técnica)' },
  { id: 'Merriweather, Georgia, serif', label: 'Merriweather (Editorial Serif)' },
  { id: '"Times New Roman", Times, serif', label: 'Times New Roman (Académica)' },
  { id: '"JetBrains Mono", ui-monospace, monospace', label: 'JetBrains Mono (Fórmulas / ADN)' },
];

export const PATTERN_KINDS: { id: PatternKind; label: string }[] = [
  { id: 'dots', label: 'Puntos' },
  { id: 'stripes', label: 'Diagonal' },
  { id: 'horizontal', label: 'Horizontal' },
  { id: 'vertical', label: 'Vertical' },
  { id: 'grid', label: 'Cuadrícula' },
  { id: 'crosshatch', label: 'Trama cruzada' },
  { id: 'diamonds', label: 'Rombos' },
];

export const RADIAL_ORIGINS: {
  id: RadialOrigin;
  label: string;
  cx: string;
  cy: string;
  cxNum: number;
  cyNum: number;
}[] = [
  { id: 'center', label: 'Centro', cx: '50%', cy: '50%', cxNum: 0.5, cyNum: 0.5 },
  { id: 'top-left', label: 'Sup. Izquierda', cx: '25%', cy: '25%', cxNum: 0.25, cyNum: 0.25 },
  { id: 'top-right', label: 'Sup. Derecha', cx: '75%', cy: '25%', cxNum: 0.75, cyNum: 0.25 },
  { id: 'bottom-left', label: 'Inf. Izquierda', cx: '25%', cy: '75%', cxNum: 0.25, cyNum: 0.75 },
  { id: 'bottom-right', label: 'Inf. Derecha', cx: '75%', cy: '75%', cxNum: 0.75, cyNum: 0.75 },
];

export const GRADIENT_PRESETS: {
  label: string;
  stops: GradientStop[];
  angle: number;
}[] = [
  {
    label: 'Azul Celular',
    angle: 135,
    stops: [
      { offset: 0, color: '#e0f2fe', opacity: 1 },
      { offset: 55, color: '#93c5fd', opacity: 1 },
      { offset: 100, color: '#3b82f6', opacity: 1 },
    ],
  },
  {
    label: 'Quinasa Magenta',
    angle: 135,
    stops: [
      { offset: 0, color: '#f5d0fe', opacity: 1 },
      { offset: 50, color: '#d946ef', opacity: 1 },
      { offset: 100, color: '#9d174d', opacity: 1 },
    ],
  },
  {
    label: 'Verde Metabólico',
    angle: 135,
    stops: [
      { offset: 0, color: '#dcfce7', opacity: 1 },
      { offset: 100, color: '#4f8a4b', opacity: 1 },
    ],
  },
  {
    label: 'Crema Editorial',
    angle: 180,
    stops: [
      { offset: 0, color: '#fefce8', opacity: 1 },
      { offset: 100, color: '#eae2b0', opacity: 1 },
    ],
  },
  {
    label: 'Ámbar Membrana',
    angle: 135,
    stops: [
      { offset: 0, color: '#fef3c7', opacity: 1 },
      { offset: 100, color: '#d98555', opacity: 1 },
    ],
  },
];

export function resolveGradientStops(
  item: Pick<FillStyleProps, 'color' | 'gradientColor2' | 'gradientStops'>,
  fallbackSecond?: string
): GradientStop[] {
  if (item.gradientStops && item.gradientStops.length >= 2) {
    return [...item.gradientStops].sort((a, b) => a.offset - b.offset);
  }
  return [
    { offset: 0, color: item.color, opacity: 1 },
    {
      offset: 100,
      color: item.gradientColor2 || fallbackSecond || darkenHex(item.color, 0.78),
      opacity: 1,
    },
  ];
}

export function getRadialOriginCoords(origin?: RadialOrigin) {
  return (
    RADIAL_ORIGINS.find((r) => r.id === (origin || 'top-left')) ||
    RADIAL_ORIGINS[1]
  );
}

export function getBorderDashArray(
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none',
  dashLength?: number,
  dashGap?: number
): string | undefined {
  if (borderStyle === 'dashed') {
    return `${dashLength ?? 6} ${dashGap ?? 4}`;
  }
  if (borderStyle === 'dotted') {
    return `${dashLength ?? 2} ${dashGap ?? 3}`;
  }
  return undefined;
}

export function getBorderDashArrayNumbers(
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none',
  dashLength?: number,
  dashGap?: number
): number[] {
  const s = getBorderDashArray(borderStyle, dashLength, dashGap);
  if (!s) return [];
  return s.split(' ').map(Number);
}

export function getFontWeightNumber(
  weight?: 'normal' | 'semibold' | 'bold'
): number {
  if (weight === 'normal') return 400;
  if (weight === 'semibold') return 600;
  return 700;
}

export function angleToLinearGradientCoords(angleDeg = 135): {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
} {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const x1 = 50 - Math.cos(rad) * 50;
  const y1 = 50 - Math.sin(rad) * 50;
  const x2 = 50 + Math.cos(rad) * 50;
  const y2 = 50 + Math.sin(rad) * 50;
  return {
    x1: `${x1.toFixed(1)}%`,
    y1: `${y1.toFixed(1)}%`,
    x2: `${x2.toFixed(1)}%`,
    y2: `${y2.toFixed(1)}%`,
  };
}
