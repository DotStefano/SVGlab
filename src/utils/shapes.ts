import { PathwayNode, ShadowKind, ShapeKind } from '../types/pathway';

/**
 * Generates normalized polygon points centered at (0, 0) within width × height.
 */
export function getShapePolygonPoints(
  shape: ShapeKind,
  width: number,
  height: number
): string | null {
  const hw = width / 2;
  const hh = height / 2;

  if (shape === 'triangle') {
    return `0,${-hh} ${hw},${hh} ${-hw},${hh}`;
  }
  if (shape === 'right-triangle') {
    return `${-hw},${hh} ${hw},${-hh} ${hw},${hh}`;
  }
  if (shape === 'diamond') {
    return `0,${-hh} ${hw},0 0,${hh} ${-hw},0`;
  }
  if (shape === 'pentagon') {
    const pts: string[] = [];
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      pts.push(`${(Math.cos(a) * hw).toFixed(1)},${(Math.sin(a) * hh).toFixed(1)}`);
    }
    return pts.join(' ');
  }
  if (shape === 'hexagon') {
    const inset = Math.min(18, hw * 0.3);
    return [
      [-hw + inset, -hh],
      [hw - inset, -hh],
      [hw, 0],
      [hw - inset, hh],
      [-hw + inset, hh],
      [-hw, 0],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'octagon') {
    const ix = hw * 0.42;
    const iy = hh * 0.42;
    return [
      [-hw + ix, -hh],
      [hw - ix, -hh],
      [hw, -hh + iy],
      [hw, hh - iy],
      [hw - ix, hh],
      [-hw + ix, hh],
      [-hw, hh - iy],
      [-hw, -hh + iy],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'parallelogram') {
    const skew = Math.min(22, hw * 0.34);
    return [
      [-hw + skew, -hh],
      [hw, -hh],
      [hw - skew, hh],
      [-hw, hh],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'trapezoid') {
    const inset = Math.min(24, hw * 0.32);
    return [
      [-hw + inset, -hh],
      [hw - inset, -hh],
      [hw, hh],
      [-hw, hh],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'plus') {
    const armW = hw * 0.36;
    const armH = hh * 0.36;
    return [
      [-armW, -hh],
      [armW, -hh],
      [armW, -armH],
      [hw, -armH],
      [hw, armH],
      [armW, armH],
      [armW, hh],
      [-armW, hh],
      [-armW, armH],
      [-hw, armH],
      [-hw, -armH],
      [-armW, -armH],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'star') {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rScale = i % 2 === 0 ? 1 : 0.45;
      pts.push(
        `${(Math.cos(a) * hw * rScale).toFixed(1)},${(Math.sin(a) * hh * rScale).toFixed(1)}`
      );
    }
    return pts.join(' ');
  }
  if (shape === 'star-4') {
    const pts: string[] = [];
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4;
      const rScale = i % 2 === 0 ? 1 : 0.34;
      pts.push(
        `${(Math.cos(a) * hw * rScale).toFixed(1)},${(Math.sin(a) * hh * rScale).toFixed(1)}`
      );
    }
    return pts.join(' ');
  }
  if (shape === 'star-6') {
    const pts: string[] = [];
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 6;
      const rScale = i % 2 === 0 ? 1 : 0.56;
      pts.push(
        `${(Math.cos(a) * hw * rScale).toFixed(1)},${(Math.sin(a) * hh * rScale).toFixed(1)}`
      );
    }
    return pts.join(' ');
  }
  if (shape === 'starburst') {
    const pts: string[] = [];
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 12;
      const rScale = i % 2 === 0 ? 1 : 0.76;
      pts.push(
        `${(Math.cos(a) * hw * rScale).toFixed(1)},${(Math.sin(a) * hh * rScale).toFixed(1)}`
      );
    }
    return pts.join(' ');
  }
  if (shape === 'chevron') {
    const tip = Math.min(26, hw * 0.42);
    return [
      [-hw, -hh],
      [hw - tip, -hh],
      [hw, 0],
      [hw - tip, hh],
      [-hw, hh],
      [-hw + tip, 0],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'pentagon-arrow') {
    const tip = Math.min(26, hw * 0.42);
    return [
      [-hw, -hh],
      [hw - tip, -hh],
      [hw, 0],
      [hw - tip, hh],
      [-hw, hh],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'double-point') {
    const tip = Math.min(22, hw * 0.34);
    return [
      [-hw, 0],
      [-hw + tip, -hh],
      [hw - tip, -hh],
      [hw, 0],
      [hw - tip, hh],
      [-hw + tip, hh],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'block-arrow') {
    const headW = Math.min(width * 0.36, 36);
    const shaftH = hh * 0.52;
    return [
      [-hw, -shaftH],
      [hw - headW, -shaftH],
      [hw - headW, -hh],
      [hw, 0],
      [hw - headW, hh],
      [hw - headW, shaftH],
      [-hw, shaftH],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'double-arrow') {
    const headW = Math.min(width * 0.26, 28);
    const shaftH = hh * 0.48;
    return [
      [-hw, 0],
      [-hw + headW, -hh],
      [-hw + headW, -shaftH],
      [hw - headW, -shaftH],
      [hw - headW, -hh],
      [hw, 0],
      [hw - headW, hh],
      [hw - headW, shaftH],
      [-hw + headW, shaftH],
      [-hw + headW, hh],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  if (shape === 'callout') {
    const bodyBottom = hh * 0.58;
    return [
      [-hw, -hh],
      [hw, -hh],
      [hw, bodyBottom],
      [hw * 0.1, bodyBottom],
      [-hw * 0.25, hh],
      [-hw * 0.25, bodyBottom],
      [-hw, bodyBottom],
    ]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
  }
  return null;
}

export function isCircuitShape(shape?: ShapeKind): boolean {
  return Boolean(shape && shape.startsWith('circuit-'));
}

export function isBioVectorShape(shape?: ShapeKind): boolean {
  return Boolean(shape && shape.startsWith('bio-'));
}

export function isMembraneShape(shape?: ShapeKind): boolean {
  return Boolean(
    shape &&
      (shape.startsWith('bio-membrane-') || shape === 'bio-phospholipid')
  );
}

export function isZoomCalloutShape(shape?: ShapeKind): boolean {
  return Boolean(
    shape &&
      (shape.startsWith('callout-zoom-') || shape.startsWith('callout-pin-'))
  );
}

/**
 * Returns the horizontal center offset (in unflipped local node coordinates) of the main
 * magnified lens (circle/square) of a zoom callout so optional labels sit centered inside it.
 */
export function getZoomCalloutLensCenterX(
  shape: ShapeKind | undefined,
  width: number,
  height: number
): number {
  if (!isZoomCalloutShape(shape)) return 0;
  const hw = width / 2;
  const hh = height / 2;
  const pad = Math.min(6, Math.max(2, Math.min(hw, hh) * 0.08));
  if (
    shape === 'callout-zoom-circle-circle' ||
    shape === 'callout-zoom-circle-circle-shaded'
  ) {
    const r2 = Math.max(6, Math.min(hh - pad, width * 0.31));
    return hw - r2 - pad;
  }
  if (
    shape === 'callout-zoom-cone-circle' ||
    shape === 'callout-zoom-point-circle' ||
    shape === 'callout-zoom-point-circle-center' ||
    shape === 'callout-pin-circle' ||
    shape === 'callout-pin-bent-circle'
  ) {
    const r = Math.max(6, Math.min(hh - pad, width * 0.34));
    return hw - r - pad;
  }
  if (shape === 'callout-zoom-point-rounded') {
    const boxW = Math.max(16, width * 0.62 - pad);
    return hw - pad - boxW / 2;
  }
  // Square / box callouts
  const boxH = Math.max(12, height - pad * 2);
  const boxW = Math.min(boxH, Math.max(12, width * 0.56));
  return hw - pad - boxW / 2;
}

/**
 * Exact external tangent points from external point (px, py) to circle (cx, cy, r).
 */
function pointToCircleTangents(
  px: number,
  py: number,
  cx: number,
  cy: number,
  r: number
): [[number, number], [number, number]] {
  const dx = cx - px;
  const dy = cy - py;
  const d = Math.hypot(dx, dy);
  if (d <= r + 0.5) {
    return [
      [cx, cy - r],
      [cx, cy + r],
    ];
  }
  const base = Math.atan2(py - cy, px - cx);
  const theta = Math.acos(Math.max(-1, Math.min(1, r / d)));
  const a1 = base - theta;
  const a2 = base + theta;
  return [
    [cx + r * Math.cos(a1), cy + r * Math.sin(a1)],
    [cx + r * Math.cos(a2), cy + r * Math.sin(a2)],
  ];
}

/**
 * Exact external common tangent segments between circle 1 (x1, y1, r1) and circle 2 (x2, y2, r2).
 */
function circleToCircleTangents(
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number
): [[[number, number], [number, number]], [[number, number], [number, number]]] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const d = Math.hypot(dx, dy);
  if (d <= Math.abs(r2 - r1) + 0.5) {
    return [
      [
        [x1, y1 - r1],
        [x2, y2 - r2],
      ],
      [
        [x1, y1 + r1],
        [x2, y2 + r2],
      ],
    ];
  }
  const base = Math.atan2(y1 - y2, x1 - x2);
  const theta = Math.acos(Math.max(-1, Math.min(1, (r2 - r1) / d)));
  const a1 = base - theta;
  const a2 = base + theta;
  return [
    [
      [x1 + r1 * Math.cos(a1), y1 + r1 * Math.sin(a1)],
      [x2 + r2 * Math.cos(a1), y2 + r2 * Math.sin(a1)],
    ],
    [
      [x1 + r1 * Math.cos(a2), y1 + r1 * Math.sin(a2)],
      [x2 + r2 * Math.cos(a2), y2 + r2 * Math.sin(a2)],
    ],
  ];
}

export function isStrokeOnlyGraphicShape(shape?: ShapeKind): boolean {
  return Boolean(
    shape &&
      (shape.startsWith('bracket-') ||
        shape.startsWith('cycle-') ||
        shape.startsWith('fork-arrow-') ||
        shape.startsWith('merge-arrow-') ||
        shape.startsWith('line-'))
  );
}

export function isComplexVectorShape(shape?: ShapeKind): boolean {
  return Boolean(
    shape &&
      (shape.startsWith('bio-') ||
        isZoomCalloutShape(shape) ||
        isStrokeOnlyGraphicShape(shape) ||
        shape === 'cloud' ||
        shape === 'cylinder' ||
        shape === 'ring' ||
        shape === 'pie-270' ||
        shape === 'pie-90' ||
        shape === 'ring-notch' ||
        shape === 'arch-top' ||
        shape === 'arch-bottom' ||
        shape === 'double-chevron' ||
        shape === 'pub-scale-bar' ||
        shape === 'pub-panel-badge')
  );
}

/**
 * Generates publication-grade SVG vector markup centered at (0,0) for complex geometric shapes,
 * brackets, circular cycles, forked arrows, membrane receptors, and cells/organelles.
 * Built in a normalized [-50..50, -50..50] space scaled cleanly to node.width × node.height.
 */
export function getComplexShapeSvgMarkup(
  node: PathwayNode,
  fillPaint: string,
  stroke: string,
  strokeW: number,
  fillOpacity = 1,
  borderDash?: string
): string {
  const sx = node.width / 100;
  const sy = node.height / 100;
  const sw = Math.max(1.2, strokeW / Math.max(0.5, (sx + sy) / 2));
  const f = fillPaint === 'none' ? 'none' : fillPaint;
  const fo = fillPaint === 'none' ? 0 : fillOpacity;
  const st = stroke === 'none' ? 'none' : stroke;
  const dashAttr = borderDash ? ` stroke-dasharray="${borderDash}"` : '';
  const baseColor = node.color || '#64748b';
  const lineCol = st === 'none' ? baseColor : st;

  /* ==================== ZOOM CALLOUTS (PIXEL-EXACT, ZERO DISTORTION) ==================== */
  if (isZoomCalloutShape(node.shape)) {
    const hw = node.width / 2;
    const hh = node.height / 2;
    const pad = Math.min(6, Math.max(2, Math.min(hw, hh) * 0.08));
    const swPx = Math.max(1.1, strokeW);
    const defaultRayDash = node.width < 90 ? '2 1.8' : '3.4 2.8';
    const rayDash = borderDash || defaultRayDash;
    const coneCol = st === 'none' ? (baseColor === '#ffffff' ? '#6488b5' : baseColor) : st;
    const lensDashAttr = borderDash ? ` stroke-dasharray="${borderDash}"` : '';

    switch (node.shape) {
      case 'callout-zoom-cone-circle': {
        const r = Math.max(6, Math.min(hh - pad, node.width * 0.34));
        const cx2 = hw - r - pad;
        const cy2 = 0;
        const x1 = -hw + pad;
        const y1 = Math.min(hh - pad, r * 0.94);
        const [t1, t2] = pointToCircleTangents(x1, y1, cx2, cy2, r);
        return `<g>
          <path d="M ${x1.toFixed(1)},${y1.toFixed(1)} L ${t1[0].toFixed(1)},${t1[1].toFixed(1)} A ${r.toFixed(1)},${r.toFixed(1)} 0 0,1 ${t2[0].toFixed(1)},${t2[1].toFixed(1)} Z" fill="${coneCol}" fill-opacity="0.30" stroke="none" />
          <circle cx="${cx2.toFixed(1)}" cy="${cy2.toFixed(1)}" r="${r.toFixed(1)}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-zoom-point-circle': {
        const r = Math.max(6, Math.min(hh - pad, node.width * 0.34));
        const cx2 = hw - r - pad;
        const cy2 = 0;
        const x1 = -hw + pad;
        const y1 = Math.min(hh - pad, r * 0.88);
        const [t1, t2] = pointToCircleTangents(x1, y1, cx2, cy2, r);
        return `<g>
          <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${t1[0].toFixed(1)}" y2="${t1[1].toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${t2[0].toFixed(1)}" y2="${t2[1].toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <circle cx="${cx2.toFixed(1)}" cy="${cy2.toFixed(1)}" r="${r.toFixed(1)}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-zoom-point-circle-center': {
        const r = Math.max(6, Math.min(hh - pad, node.width * 0.34));
        const cx2 = hw - r - pad;
        const cy2 = 0;
        const x1 = -hw + pad;
        const y1 = 0;
        const [t1, t2] = pointToCircleTangents(x1, y1, cx2, cy2, r);
        return `<g>
          <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${t1[0].toFixed(1)}" y2="${t1[1].toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${t2[0].toFixed(1)}" y2="${t2[1].toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <circle cx="${cx2.toFixed(1)}" cy="${cy2.toFixed(1)}" r="${r.toFixed(1)}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-zoom-circle-circle':
      case 'callout-zoom-circle-circle-shaded': {
        const r2 = Math.max(6, Math.min(hh - pad, node.width * 0.31));
        const cx2 = hw - r2 - pad;
        const cy2 = 0;
        const r1 = Math.max(4, r2 * 0.36);
        const cx1 = -hw + r1 + pad;
        const cy1 = Math.min(hh - r1 - pad, r2 * 0.56);
        const [[a1, a2], [b1, b2]] = circleToCircleTangents(cx1, cy1, r1, cx2, cy2, r2);
        const isShaded = node.shape === 'callout-zoom-circle-circle-shaded';
        const connector = isShaded
          ? `<path d="M ${a1[0].toFixed(1)},${a1[1].toFixed(1)} L ${a2[0].toFixed(1)},${a2[1].toFixed(1)} A ${r2.toFixed(1)},${r2.toFixed(1)} 0 0,1 ${b2[0].toFixed(1)},${b2[1].toFixed(1)} L ${b1[0].toFixed(1)},${b1[1].toFixed(1)} A ${r1.toFixed(1)},${r1.toFixed(1)} 0 1,1 ${a1[0].toFixed(1)},${a1[1].toFixed(1)} Z" fill="${coneCol}" fill-opacity="0.28" stroke="none" />`
          : `<line x1="${a1[0].toFixed(1)}" y1="${a1[1].toFixed(1)}" x2="${a2[0].toFixed(1)}" y2="${a2[1].toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
             <line x1="${b1[0].toFixed(1)}" y1="${b1[1].toFixed(1)}" x2="${b2[0].toFixed(1)}" y2="${b2[1].toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />`;
        return `<g>
          ${connector}
          <circle cx="${cx1.toFixed(1)}" cy="${cy1.toFixed(1)}" r="${r1.toFixed(1)}" fill="none" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" pointer-events="all" />
          <circle cx="${cx2.toFixed(1)}" cy="${cy2.toFixed(1)}" r="${r2.toFixed(1)}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-zoom-cone-square': {
        const boxH = Math.max(12, node.height - pad * 2);
        const boxW = Math.min(boxH, Math.max(12, node.width * 0.56));
        const bx = hw - pad - boxW;
        const by = -boxH / 2;
        const x1 = -hw + pad;
        const rx = node.cornerRadius ?? 0;
        return `<g>
          <polygon points="${x1.toFixed(1)},0 ${bx.toFixed(1)},${by.toFixed(1)} ${bx.toFixed(1)},${(by + boxH).toFixed(1)}" fill="${coneCol}" fill-opacity="0.30" stroke="none" />
          <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="${rx}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-zoom-point-square': {
        const boxH = Math.max(12, node.height - pad * 2);
        const boxW = Math.min(boxH, Math.max(12, node.width * 0.56));
        const bx = hw - pad - boxW;
        const by = -boxH / 2;
        const x1 = -hw + pad;
        const rx = node.cornerRadius ?? 0;
        return `<g>
          <line x1="${x1.toFixed(1)}" y1="0" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <line x1="${x1.toFixed(1)}" y1="0" x2="${bx.toFixed(1)}" y2="${(by + boxH).toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="${rx}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-zoom-square-square': {
        const boxH = Math.max(12, node.height - pad * 2);
        const boxW = Math.min(boxH, Math.max(12, node.width * 0.56));
        const bx = hw - pad - boxW;
        const by = -boxH / 2;
        const availLeft = Math.max(10, bx - (-hw + pad));
        const s = Math.max(7, Math.min(boxH * 0.3, availLeft * 0.44));
        const sx1 = -hw + pad;
        const sy1 = Math.min(hh - pad - s, boxH * 0.12 - s / 2);
        const rx = node.cornerRadius ?? 0;
        return `<g>
          <line x1="${(sx1 + s).toFixed(1)}" y1="${sy1.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <line x1="${(sx1 + s).toFixed(1)}" y1="${(sy1 + s).toFixed(1)}" x2="${bx.toFixed(1)}" y2="${(by + boxH).toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <rect x="${sx1.toFixed(1)}" y="${sy1.toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="${Math.min(rx, 2)}" fill="none" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" pointer-events="all" />
          <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="${rx}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-zoom-point-rounded': {
        const boxH = Math.max(12, node.height - pad * 2);
        const boxW = Math.max(16, node.width * 0.62 - pad);
        const bx = hw - pad - boxW;
        const by = -boxH / 2;
        const x1 = -hw + pad;
        const rx = Math.min(node.cornerRadius ?? (node.width < 90 ? 4 : 12), boxH * 0.35);
        const shoulderInset = rx * 0.32;
        return `<g>
          <line x1="${x1.toFixed(1)}" y1="0" x2="${(bx + shoulderInset).toFixed(1)}" y2="${(by + shoulderInset).toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <line x1="${x1.toFixed(1)}" y1="0" x2="${(bx + shoulderInset).toFixed(1)}" y2="${(by + boxH - shoulderInset).toFixed(1)}" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}" stroke-dasharray="${rayDash}" stroke-linecap="round" />
          <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-pin-circle': {
        const r = Math.max(6, Math.min(hh - pad, node.width * 0.34));
        const cx2 = hw - r - pad;
        const dotR = node.width < 90 ? 2.1 : Math.max(3.2, swPx * 2.1);
        const x1 = -hw + pad + dotR;
        return `<g>
          <line x1="${x1.toFixed(1)}" y1="0" x2="${(cx2 - r).toFixed(1)}" y2="0" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} stroke-linecap="round" />
          <circle cx="${x1.toFixed(1)}" cy="0" r="${dotR.toFixed(1)}" fill="${lineCol}" stroke="none" />
          <circle cx="${cx2.toFixed(1)}" cy="0" r="${r.toFixed(1)}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-pin-square': {
        const boxH = Math.max(12, node.height - pad * 2);
        const boxW = Math.min(boxH, Math.max(12, node.width * 0.56));
        const bx = hw - pad - boxW;
        const by = -boxH / 2;
        const dotR = node.width < 90 ? 2.1 : Math.max(3.2, swPx * 2.1);
        const x1 = -hw + pad + dotR;
        const rx = node.cornerRadius ?? 0;
        return `<g>
          <line x1="${x1.toFixed(1)}" y1="0" x2="${bx.toFixed(1)}" y2="0" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} stroke-linecap="round" />
          <circle cx="${x1.toFixed(1)}" cy="0" r="${dotR.toFixed(1)}" fill="${lineCol}" stroke="none" />
          <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="${rx}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }

      case 'callout-pin-bent-circle': {
        const r = Math.max(6, Math.min(hh - pad, node.width * 0.34));
        const cx2 = hw - r - pad;
        const dotR = node.width < 90 ? 2.1 : Math.max(3.2, swPx * 2.1);
        const x1 = -hw + pad + dotR;
        const y1 = Math.min(hh - pad - dotR, r * 0.72);
        const elbowX = x1 + (cx2 - r - x1) * 0.48;
        return `<g>
          <polyline points="${x1.toFixed(1)},${y1.toFixed(1)} ${elbowX.toFixed(1)},0 ${(cx2 - r).toFixed(1)},0" fill="none" stroke="${lineCol}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="${dotR.toFixed(1)}" fill="${lineCol}" stroke="none" />
          <circle cx="${cx2.toFixed(1)}" cy="0" r="${r.toFixed(1)}" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${swPx.toFixed(2)}"${lensDashAttr} pointer-events="all" />
        </g>`;
      }
    }
  }

  let inner = '';
  switch (node.shape) {
    case 'cloud':
      inner = `<path d="M -28 24 C -42 24 -48 12 -44 0 C -49 -12 -38 -25 -24 -22 C -17 -36 4 -38 15 -26 C 28 -32 45 -20 43 -5 C 50 4 46 24 30 24 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}"${dashAttr} stroke-linejoin="round" />`;
      break;
    case 'cylinder':
      inner = `
        <path d="M -42 -28 L -42 26 A 42 14 0 0 0 42 26 L 42 -28 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}"${dashAttr} />
        <ellipse cx="0" cy="-28" rx="42" ry="14" fill="${f}" fill-opacity="${Math.min(1, fo + 0.1)}" stroke="${st}" stroke-width="${sw}"${dashAttr} />
        <ellipse cx="0" cy="-28" rx="34" ry="8" fill="#ffffff" fill-opacity="0.22" stroke="none" />`;
      break;
    case 'ring':
      inner = `
        <circle cx="0" cy="0" r="44" fill="none" stroke="${f === 'none' ? st : f}" stroke-opacity="${fo}" stroke-width="11" />
        <circle cx="0" cy="0" r="49.5" fill="none" stroke="${st}" stroke-width="${sw * 0.75}"${dashAttr} />
        <circle cx="0" cy="0" r="38.5" fill="none" stroke="${st}" stroke-width="${sw * 0.75}"${dashAttr} />`;
      break;
    case 'pie-270':
      inner = `<path d="M 0 0 L 44 0 A 44 44 0 1 1 0 -44 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}"${dashAttr} stroke-linejoin="round" />`;
      break;
    case 'pie-90':
      inner = `<path d="M -42 42 L -42 -42 A 84 84 0 0 1 42 42 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}"${dashAttr} stroke-linejoin="round" />`;
      break;
    case 'ring-notch':
      inner = `<path d="M 0 -45 A 45 45 0 1 0 45 0 L 22 0 A 22 22 0 1 1 0 -22 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}"${dashAttr} stroke-linejoin="round" />`;
      break;
    case 'arch-top':
      inner = `<path d="M -46 38 L -46 -4 A 46 42 0 0 1 46 -4 L 46 38 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}"${dashAttr} stroke-linejoin="round" />`;
      break;
    case 'arch-bottom':
      inner = `<path d="M -46 -38 L 46 -38 L 46 4 A 46 42 0 0 1 -46 4 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}"${dashAttr} stroke-linejoin="round" />`;
      break;
    case 'double-chevron':
      inner = `
        <polygon points="-44,-34 -12,-34 10,0 -12,34 -44,34 -22,0" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}"${dashAttr} stroke-linejoin="round" />
        <polygon points="-4,-34 22,-34 44,0 22,34 -4,34 18,0" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}"${dashAttr} stroke-linejoin="round" />`;
      break;

    /* ==================== BRACKETS (BioRender style) ==================== */
    case 'bracket-square':
      inner = `<path d="M 18 -46 L -12 -46 L -12 46 L 18 46" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" stroke-linejoin="round" />`;
      break;
    case 'bracket-round':
      inner = `<path d="M 16 -46 C -16 -34 -16 34 16 46" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" />`;
      break;
    case 'bracket-curly':
      inner = `<path d="M 16 -46 C 0 -46 0 -38 0 -24 L 0 -10 C 0 -2 -6 0 -16 0 C -6 0 0 2 0 10 L 0 24 C 0 38 0 46 16 46" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" stroke-linejoin="round" />`;
      break;
    case 'bracket-fork-2':
      inner = `
        <path d="M -44 0 L -6 0 M 28 -36 L -6 -36 L -6 36 L 28 36" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" stroke-linejoin="round" />`;
      break;
    case 'bracket-fork-3':
      inner = `
        <path d="M -44 0 L 28 0 M 28 -38 L -6 -38 L -6 38 L 28 38" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" stroke-linejoin="round" />`;
      break;

    /* ==================== CIRCULAR ARROWS (BioRender style) ==================== */
    case 'cycle-270':
      inner = `
        <path d="M 28 -32 A 40 40 0 1 1 -32 -24" fill="none" stroke="${lineCol}" stroke-width="${sw + 1}"${dashAttr} stroke-linecap="round" />
        <polygon points="-39,-24 -28,-36 -25,-19" fill="${lineCol}" />`;
      break;
    case 'cycle-2':
      inner = `
        <path d="M -34 -16 A 38 38 0 0 1 34 -16" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.9}"${dashAttr} stroke-linecap="round" />
        <polygon points="39,-12 24,-15 33,-26" fill="${lineCol}" />
        <path d="M 34 16 A 38 38 0 0 1 -34 16" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.9}"${dashAttr} stroke-linecap="round" />
        <polygon points="-39,12 -24,15 -33,26" fill="${lineCol}" />`;
      break;
    case 'cycle-3':
      inner = `
        <path d="M -26 -30 A 39 39 0 0 1 34 -18" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.9}"${dashAttr} stroke-linecap="round" />
        <polygon points="38,-11 24,-17 35,-26" fill="${lineCol}" />
        <path d="M 34 12 A 39 39 0 0 1 -6 39" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.9}"${dashAttr} stroke-linecap="round" />
        <polygon points="-13,38 -2,30 -1,44" fill="${lineCol}" />
        <path d="M -34 18 A 39 39 0 0 1 -34 -18" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.9}"${dashAttr} stroke-linecap="round" />
        <polygon points="-31,-25 -42,-15 -28,-13" fill="${lineCol}" />`;
      break;
    case 'cycle-loop':
      inner = `
        <path d="M -42 22 C -42 -36 42 -36 42 18" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.9}"${dashAttr} stroke-linecap="round" />
        <polygon points="42,27 33,12 50,12" fill="${lineCol}" />`;
      break;

    /* ==================== FORKED / MERGED ARROWS & WAVES ==================== */
    case 'fork-arrow-2':
      inner = `
        <path d="M -46 0 L -10 0 C 0 0 0 -30 14 -30 L 36 -30 M -10 0 C 0 0 0 30 14 30 L 36 30" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" />
        <polygon points="46,-30 32,-38 32,-22" fill="${lineCol}" />
        <polygon points="46,30 32,22 32,38" fill="${lineCol}" />`;
      break;
    case 'fork-arrow-3':
      inner = `
        <path d="M -46 0 L 36 0 M -12 0 C -2 0 -2 -34 14 -34 L 36 -34 M -12 0 C -2 0 -2 34 14 34 L 36 34" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" />
        <polygon points="46,-34 32,-41 32,-27" fill="${lineCol}" />
        <polygon points="46,0 32,-7 32,7" fill="${lineCol}" />
        <polygon points="46,34 32,27 32,41" fill="${lineCol}" />`;
      break;
    case 'merge-arrow-2':
      inner = `
        <path d="M -46 -30 L -14 -30 C 0 -30 0 0 12 0 L 36 0 M -46 30 L -14 30 C 0 30 0 0 12 0" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" />
        <polygon points="46,0 32,-8 32,8" fill="${lineCol}" />`;
      break;
    case 'merge-arrow-3':
      inner = `
        <path d="M -46 0 L 36 0 M -46 -34 L -14 -34 C 0 -34 0 0 12 0 M -46 34 L -14 34 C 0 34 0 0 12 0" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" />
        <polygon points="46,0 32,-8 32,8" fill="${lineCol}" />`;
      break;
    case 'line-wave':
      inner = `
        <path d="M -46 0 C -36 -34 -22 -34 -12 0 C -2 34 12 34 22 0 C 28 -22 36 -26 42 -12" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" />
        <polygon points="46,-4 33,-11 45,-20" fill="${lineCol}" />`;
      break;
    case 'line-bell':
      inner = `<path d="M -46 34 C -24 34 -18 -36 0 -36 C 18 -36 24 34 46 34" fill="${f === 'none' ? 'none' : f}" fill-opacity="${fo * 0.25}" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" />`;
      break;
    case 'line-arch':
      inner = `<path d="M -42 38 C -42 -42 42 -42 42 38" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.8}"${dashAttr} stroke-linecap="round" />`;
      break;
    case 'line-neuron':
      inner = `
        <path d="M -38 -12 L -28 0 L -38 12" fill="none" stroke="${lineCol}" stroke-width="${sw + 0.9}" stroke-linecap="round" stroke-linejoin="round" />
        <line x1="-28" y1="0" x2="34" y2="0" stroke="${lineCol}" stroke-width="${sw + 0.9}"${dashAttr} stroke-linecap="round" />
        <circle cx="38" cy="0" r="8" fill="${lineCol}" />`;
      break;

    /* ==================== MEMBRANE RECEPTORS ==================== */
    case 'bio-gpcr':
      // Classic 7-transmembrane serpentine receptor (like GPCR / Frizzled in BioRender!)
      inner = `
        <path d="M -42 -36 C -42 -46 -30 -46 -30 -32 L -30 24 C -30 34 -18 34 -18 24 L -18 -26 C -18 -36 -6 -36 -6 -26 L -6 24 C -6 34 6 34 6 24 L 6 -26 C 6 -36 18 -36 18 -26 L 18 24 C 18 34 30 34 30 24 L 30 -26 C 30 -36 42 -36 42 -26 L 42 36 C 42 46 28 46 20 44" fill="none" stroke="${st}" stroke-width="${sw + 0.6}" stroke-linecap="round" />
        ${[-36, -24, -12, 0, 12, 24, 36]
          .map(
            (cx) =>
              `<rect x="${cx - 4.2}" y="-22" width="8.4" height="44" rx="4.2" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw * 0.8}" />`
          )
          .join('')}
        <circle cx="-36" cy="-37" r="5" fill="#ffffff" stroke="${st}" stroke-width="${sw * 0.8}" />`;
      break;

    case 'bio-ion-channel':
      inner = `
        <path d="M -38 -32 C -26 -38 -12 -32 -10 -14 L -10 18 C -10 34 -24 38 -36 30 C -44 22 -44 -22 -38 -32 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}" />
        <path d="M 38 -32 C 26 -38 12 -32 10 -14 L 10 18 C 10 34 24 38 36 30 C 44 22 44 -22 38 -32 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}" />
        <line x1="0" y1="-44" x2="0" y2="42" stroke="${st}" stroke-width="${sw}" stroke-dasharray="4 3" />
        <path d="M -5 34 L 0 43 L 5 34" fill="none" stroke="${st}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="0" cy="-28" r="4.5" fill="#2563eb" />
        <circle cx="0" cy="0" r="4.5" fill="#2563eb" />`;
      break;

    case 'bio-tnfr':
      // Trimeric death/immune receptor (TNFR / TLR)
      inner = `
        ${[-20, 0, 20]
          .map(
            (cx) => `
          <rect x="${cx - 5.5}" y="-14" width="11" height="54" rx="5.5" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw * 0.85}" />
          <ellipse cx="${cx}" cy="-26" rx="9" ry="13" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw * 0.85}" />`
          )
          .join('')}
        <circle cx="0" cy="-34" r="8" fill="#0ea5e9" stroke="#0369a1" stroke-width="${sw * 0.8}" />`;
      break;

    case 'bio-cytokine':
      // Cytokine / JAK-STAT dimeric receptor with Y-like ligand pocket
      inner = `
        <path d="M -30 -40 C -34 -20 -16 -12 -14 0 L -14 40 C -14 46 -4 46 -4 40 L -4 -4 C -4 -18 -20 -24 -18 -40 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}" />
        <path d="M 30 -40 C 34 -20 16 -12 14 0 L 14 40 C 14 46 4 46 4 40 L 4 -4 C 4 -18 20 -24 18 -40 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}" />
        <ellipse cx="0" cy="-30" rx="12" ry="9" fill="#f59e0b" stroke="#b45309" stroke-width="${sw * 0.8}" />`;
      break;

    case 'bio-antibody':
      // IgG Antibody (Y shape with heavy & light chains)
      inner = `
        <path d="M -5 44 L -5 6 L -34 -34 L -24 -42 L 0 -8 L 24 -42 L 34 -34 L 5 6 L 5 44 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round" />
        <line x1="-44" y1="-22" x2="-22" y2="4" stroke="${st}" stroke-width="${sw + 2.5}" stroke-linecap="round" />
        <line x1="44" y1="-22" x2="22" y2="4" stroke="${st}" stroke-width="${sw + 2.5}" stroke-linecap="round" />
        <line x1="-6" y1="14" x2="6" y2="14" stroke="${st}" stroke-width="${sw * 0.9}" />
        <line x1="-6" y1="22" x2="6" y2="22" stroke="${st}" stroke-width="${sw * 0.9}" />`;
      break;

    /* ==================== CELLS & ORGANELLES ==================== */
    case 'bio-cell-eukaryote':
      inner = `
        <ellipse cx="0" cy="0" rx="47" ry="39" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw + 0.6}" />
        <ellipse cx="0" cy="0" rx="43" ry="35" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="${sw * 0.8}" />
        <circle cx="-6" cy="-2" r="18" fill="#8b5cf6" fill-opacity="0.32" stroke="${st}" stroke-width="${sw * 0.9}" />
        <circle cx="-9" cy="-4" r="6" fill="#6d28d9" fill-opacity="0.55" />
        <ellipse cx="22" cy="12" rx="10" ry="5" transform="rotate(-24 22 12)" fill="#f59e0b" fill-opacity="0.55" stroke="${st}" stroke-width="${sw * 0.7}" />
        <circle cx="18" cy="-16" r="4" fill="#38bdf8" fill-opacity="0.6" stroke="${st}" stroke-width="${sw * 0.6}" />`;
      break;

    case 'bio-cell-bacteria':
      inner = `
        <path d="M 32 0 C 42 -10 48 10 58 0" fill="none" stroke="${st}" stroke-width="${sw}" stroke-linecap="round" />
        <rect x="-44" y="-22" width="76" height="44" rx="22" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw + 0.6}" />
        <rect x="-39" y="-17" width="66" height="34" rx="17" fill="none" stroke="${st}" stroke-opacity="0.55" stroke-width="${sw * 0.7}" stroke-dasharray="4 2" />
        <path d="M -26 -2 C -20 -12 -8 10 0 -4 C 8 -14 18 10 22 -2" fill="none" stroke="#4f46e5" stroke-width="${sw * 1.1}" stroke-linecap="round" />
        <circle cx="-26" cy="8" r="2.2" fill="${st}" />
        <circle cx="14" cy="-9" r="2.2" fill="${st}" />`;
      break;

    case 'bio-cell-neuron':
      inner = `
        <path d="M -32 0 L -48 -18 M -32 0 L -49 4 M -32 0 L -42 22 M -22 -14 L -32 -32 M -22 14 L -28 32" fill="none" stroke="${st}" stroke-width="${sw}" stroke-linecap="round" />
        <line x1="-10" y1="0" x2="36" y2="0" stroke="${st}" stroke-width="${sw + 0.6}" />
        <path d="M 36 0 L 48 -12 M 36 0 L 49 0 M 36 0 L 48 12" fill="none" stroke="${st}" stroke-width="${sw}" stroke-linecap="round" />
        <rect x="-2" y="-6" width="12" height="12" rx="5" fill="#fde68a" stroke="${st}" stroke-width="${sw * 0.75}" />
        <rect x="14" y="-6" width="12" height="12" rx="5" fill="#fde68a" stroke="${st}" stroke-width="${sw * 0.75}" />
        <path d="M -34 -4 C -30 -18 -14 -20 -8 -6 C -14 14 -28 18 -34 -4 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}" />
        <circle cx="-22" cy="-2" r="6" fill="#7c3aed" fill-opacity="0.45" stroke="${st}" stroke-width="${sw * 0.7}" />`;
      break;

    case 'bio-cell-immune':
      inner = `
        <path d="M -36 -18 C -46 -30 -24 -46 -10 -36 C 2 -48 26 -42 28 -26 C 46 -22 48 4 34 14 C 42 32 18 46 4 36 C -10 48 -36 40 -34 22 C -48 14 -48 -6 -36 -18 Z" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round" />
        <path d="M -16 -6 C -20 -18 -2 -22 4 -10 C 16 -16 22 2 10 10 C 16 20 -4 22 -10 10 C -18 12 -22 2 -16 -6 Z" fill="#6366f1" fill-opacity="0.38" stroke="${st}" stroke-width="${sw * 0.85}" />`;
      break;

    case 'bio-nucleus':
      inner = `
        <circle cx="0" cy="0" r="44" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw + 0.6}" stroke-dasharray="10 4" />
        <circle cx="0" cy="0" r="38" fill="none" stroke="${st}" stroke-width="${sw * 0.8}" stroke-dasharray="10 4" />
        <circle cx="-10" cy="-6" r="13" fill="#4f46e5" fill-opacity="0.38" stroke="${st}" stroke-width="${sw * 0.75}" />
        <path d="M -24 14 C -10 6 4 24 22 10 M -18 -24 C 0 -16 14 -26 24 -12" fill="none" stroke="${st}" stroke-opacity="0.55" stroke-width="${sw * 0.8}" stroke-linecap="round" />`;
      break;

    case 'bio-mitochondria':
      inner = `
        <rect x="-46" y="-26" width="92" height="52" rx="26" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw + 0.6}" />
        <path d="M -35 0 C -35 -16 -22 -16 -22 -4 C -22 8 -12 8 -12 -6 C -12 -16 -2 -16 -2 -4 C -2 8 8 8 8 -6 C 8 -16 18 -16 18 -4 C 18 8 34 14 34 0 C 34 -14 26 -18 18 -18" fill="none" stroke="${st}" stroke-width="${sw * 0.95}" stroke-linecap="round" />
        <path d="M -34 2 C -32 16 -18 16 -14 8 C -8 18 4 18 10 8 C 16 18 32 16 34 2" fill="none" stroke="${st}" stroke-opacity="0.7" stroke-width="${sw * 0.85}" stroke-linecap="round" />`;
      break;

    case 'bio-vesicle':
      inner = `
        <circle cx="0" cy="0" r="42" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}" />
        <circle cx="0" cy="0" r="34" fill="#ffffff" fill-opacity="0.55" stroke="${st}" stroke-width="${sw * 0.8}" stroke-dasharray="4 3" />
        <circle cx="-10" cy="-8" r="5" fill="${baseColor}" stroke="${st}" stroke-width="${sw * 0.6}" />
        <circle cx="10" cy="6" r="6" fill="${baseColor}" stroke="${st}" stroke-width="${sw * 0.6}" />
        <circle cx="-4" cy="14" r="4" fill="${baseColor}" stroke="${st}" stroke-width="${sw * 0.6}" />`;
      break;

    case 'bio-dna':
      inner = `
        <path d="M -44 -16 C -26 -30 -12 30 0 0 C 12 -30 26 30 44 16" fill="none" stroke="${st}" stroke-width="${sw + 1.2}" stroke-linecap="round" />
        <path d="M -44 16 C -26 30 -12 -30 0 0 C 12 30 26 -30 44 -16" fill="none" stroke="${f === 'none' ? '#2563eb' : f}" stroke-width="${sw + 1.2}" stroke-linecap="round" />
        ${[-34, -22, -10, 10, 22, 34]
          .map(
            (x) =>
              `<line x1="${x}" y1="-12" x2="${x}" y2="12" stroke="${st}" stroke-opacity="0.65" stroke-width="${sw * 0.8}" />`
          )
          .join('')}`;
      break;

    case 'bio-ribosome':
      inner = `
        <line x1="-48" y1="8" x2="48" y2="8" stroke="#b91c1c" stroke-width="${sw + 0.6}" stroke-linecap="round" />
        <ellipse cx="0" cy="-14" rx="36" ry="22" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw}" />
        <ellipse cx="0" cy="18" rx="28" ry="14" fill="${f}" fill-opacity="${Math.max(0.25, fo * 0.82)}" stroke="${st}" stroke-width="${sw}" />`;
      break;

    case 'bio-virus': {
      const spikes = Array.from({ length: 10 })
        .map((_, i) => {
          const a = (i * 2 * Math.PI) / 10;
          const x1 = Math.cos(a) * 29;
          const y1 = Math.sin(a) * 29;
          const x2 = Math.cos(a) * 42;
          const y2 = Math.sin(a) * 42;
          return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${st}" stroke-width="${sw}" /><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="4.2" fill="${f}" stroke="${st}" stroke-width="${sw * 0.7}" />`;
        })
        .join('');
      inner = `
        ${spikes}
        <circle cx="0" cy="0" r="29" fill="${f}" fill-opacity="${fo}" stroke="${st}" stroke-width="${sw + 0.4}" />
        <polygon points="0,-19 16,-9 16,9 0,19 -16,9 -16,-9" fill="#ffffff" fill-opacity="0.28" stroke="${st}" stroke-width="${sw * 0.75}" />`;
      break;
    }

    /* ==================== CELL MEMBRANES & PHOSPHOLIPIDS ==================== */
    case 'bio-membrane-flat': {
      const fluid = Boolean(node.membraneFluid);
      const dur = (2.6 / Math.max(0.25, node.membraneFluidSpeed || 1)).toFixed(2);
      const headFill = f === 'none' ? '#e5a957' : f;
      const tailCol = st === 'none' ? '#b4782e' : st;
      const units = Array.from({ length: 11 })
        .map((_, i) => {
          const x = -45 + i * 9;
          const cls = fluid ? `class="lipid-unit-bob-${i % 3}" style="animation-duration:${dur}s"` : '';
          return `<g ${cls}>
            <path d="M ${(x - 1.5).toFixed(1)} -22 C ${(x - 2.6).toFixed(1)} -14 ${(x - 0.4).toFixed(1)} -9 ${(x - 1.4).toFixed(1)} -3" fill="none" stroke="${tailCol}" stroke-width="1.25" stroke-linecap="round" opacity="0.8" />
            <path d="M ${(x + 1.5).toFixed(1)} -22 C ${(x + 2.8).toFixed(1)} -15 ${(x + 0.3).toFixed(1)} -9 ${(x + 2.0).toFixed(1)} -3" fill="none" stroke="${tailCol}" stroke-width="1.25" stroke-linecap="round" opacity="0.8" />
            <path d="M ${(x - 1.5).toFixed(1)} 22 C ${(x - 2.6).toFixed(1)} 14 ${(x - 0.4).toFixed(1)} 9 ${(x - 1.4).toFixed(1)} 3" fill="none" stroke="${tailCol}" stroke-width="1.25" stroke-linecap="round" opacity="0.8" />
            <path d="M ${(x + 1.5).toFixed(1)} 22 C ${(x + 2.8).toFixed(1)} 15 ${(x + 0.3).toFixed(1)} 9 ${(x + 2.0).toFixed(1)} 3" fill="none" stroke="${tailCol}" stroke-width="1.25" stroke-linecap="round" opacity="0.8" />
            <circle cx="${x.toFixed(1)}" cy="-26" r="4.1" fill="${headFill}" fill-opacity="${fo}" stroke="${tailCol}" stroke-width="0.9" />
            <circle cx="${(x - 1.2).toFixed(1)}" cy="-27.3" r="1.2" fill="#ffffff" fill-opacity="0.55" />
            <circle cx="${x.toFixed(1)}" cy="26" r="4.1" fill="${headFill}" fill-opacity="${fo}" stroke="${tailCol}" stroke-width="0.9" />
            <circle cx="${(x - 1.2).toFixed(1)}" cy="24.7" r="1.2" fill="#ffffff" fill-opacity="0.55" />
          </g>`;
        })
        .join('');
      inner = `<rect x="-49" y="-23" width="98" height="46" rx="4" fill="${baseColor}" fill-opacity="0.16" />${units}`;
      break;
    }

    case 'bio-membrane-curved': {
      const fluid = Boolean(node.membraneFluid);
      const dur = (2.6 / Math.max(0.25, node.membraneFluidSpeed || 1)).toFixed(2);
      const headFill = f === 'none' ? '#e5a957' : f;
      const tailCol = st === 'none' ? '#b4782e' : st;
      const cx = 0;
      const cy = 62;
      const rOut = 88;
      const rIn = 64;
      const count = 13;
      const units = Array.from({ length: count })
        .map((_, i) => {
          const deg = -126 + (i / (count - 1)) * 72;
          const rad = (deg * Math.PI) / 180;
          const ox = cx + Math.cos(rad) * rOut;
          const oy = cy + Math.sin(rad) * rOut;
          const ix = cx + Math.cos(rad) * rIn;
          const iy = cy + Math.sin(rad) * rIn;
          const mx1 = cx + Math.cos(rad) * ((rOut + rIn) / 2 + 1.5);
          const my1 = cy + Math.sin(rad) * ((rOut + rIn) / 2 + 1.5);
          const mx2 = cx + Math.cos(rad) * ((rOut + rIn) / 2 - 1.5);
          const my2 = cy + Math.sin(rad) * ((rOut + rIn) / 2 - 1.5);
          const tx = -Math.sin(rad) * 1.5;
          const ty = Math.cos(rad) * 1.5;
          const cls = fluid ? `class="lipid-unit-bob-${i % 3}" style="animation-duration:${dur}s"` : '';
          return `<g ${cls}>
            <line x1="${(ox - tx).toFixed(1)}" y1="${(oy - ty).toFixed(1)}" x2="${(mx1 - tx).toFixed(1)}" y2="${(my1 - ty).toFixed(1)}" stroke="${tailCol}" stroke-width="1.15" opacity="0.8" />
            <line x1="${(ox + tx).toFixed(1)}" y1="${(oy + ty).toFixed(1)}" x2="${(mx1 + tx).toFixed(1)}" y2="${(my1 + ty).toFixed(1)}" stroke="${tailCol}" stroke-width="1.15" opacity="0.8" />
            <line x1="${(ix - tx).toFixed(1)}" y1="${(iy - ty).toFixed(1)}" x2="${(mx2 - tx).toFixed(1)}" y2="${(my2 - ty).toFixed(1)}" stroke="${tailCol}" stroke-width="1.15" opacity="0.8" />
            <line x1="${(ix + tx).toFixed(1)}" y1="${(iy + ty).toFixed(1)}" x2="${(mx2 + tx).toFixed(1)}" y2="${(my2 + ty).toFixed(1)}" stroke="${tailCol}" stroke-width="1.15" opacity="0.8" />
            <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="3.7" fill="${headFill}" fill-opacity="${fo}" stroke="${tailCol}" stroke-width="0.85" />
            <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="3.4" fill="${headFill}" fill-opacity="${fo}" stroke="${tailCol}" stroke-width="0.85" />
          </g>`;
        })
        .join('');
      inner = units;
      break;
    }

    case 'bio-membrane-circle': {
      const fluid = Boolean(node.membraneFluid);
      const dur = (2.8 / Math.max(0.25, node.membraneFluidSpeed || 1)).toFixed(2);
      const headFill = f === 'none' ? '#e5a957' : f;
      const tailCol = st === 'none' ? '#b4782e' : st;
      const rOut = 44;
      const rIn = 31;
      const count = 24;
      const units = Array.from({ length: count })
        .map((_, i) => {
          const rad = (i * 2 * Math.PI) / count;
          const ox = Math.cos(rad) * rOut;
          const oy = Math.sin(rad) * rOut;
          const ix = Math.cos(rad) * rIn;
          const iy = Math.sin(rad) * rIn;
          const mx = Math.cos(rad) * ((rOut + rIn) / 2);
          const my = Math.sin(rad) * ((rOut + rIn) / 2);
          const tx = -Math.sin(rad) * 1.2;
          const ty = Math.cos(rad) * 1.2;
          const cls = fluid ? `class="lipid-unit-bob-${i % 3}" style="animation-duration:${dur}s"` : '';
          return `<g ${cls}>
            <line x1="${(ox - tx).toFixed(1)}" y1="${(oy - ty).toFixed(1)}" x2="${(mx - tx).toFixed(1)}" y2="${(my - ty).toFixed(1)}" stroke="${tailCol}" stroke-width="1" opacity="0.75" />
            <line x1="${(ox + tx).toFixed(1)}" y1="${(oy + ty).toFixed(1)}" x2="${(mx + tx).toFixed(1)}" y2="${(my + ty).toFixed(1)}" stroke="${tailCol}" stroke-width="1" opacity="0.75" />
            <line x1="${(ix - tx).toFixed(1)}" y1="${(iy - ty).toFixed(1)}" x2="${(mx - tx).toFixed(1)}" y2="${(my - ty).toFixed(1)}" stroke="${tailCol}" stroke-width="1" opacity="0.75" />
            <line x1="${(ix + tx).toFixed(1)}" y1="${(iy + ty).toFixed(1)}" x2="${(mx + tx).toFixed(1)}" y2="${(my + ty).toFixed(1)}" stroke="${tailCol}" stroke-width="1" opacity="0.75" />
            <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="3.4" fill="${headFill}" fill-opacity="${fo}" stroke="${tailCol}" stroke-width="0.75" />
            <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="2.9" fill="${headFill}" fill-opacity="${fo}" stroke="${tailCol}" stroke-width="0.75" />
          </g>`;
        })
        .join('');
      inner = `<circle cx="0" cy="0" r="37.5" fill="none" stroke="${baseColor}" stroke-opacity="0.2" stroke-width="12" />${units}`;
      break;
    }

    case 'bio-membrane-invagination': {
      const fluid = Boolean(node.membraneFluid);
      const dur = (2.6 / Math.max(0.25, node.membraneFluidSpeed || 1)).toFixed(2);
      const headFill = f === 'none' ? '#e5a957' : f;
      const tailCol = st === 'none' ? '#b4782e' : st;
      // Curve dipping into a clathrin/endocytosis pit in center
      const pts: [number, number][] = [
        [-46, -18], [-37, -18], [-28, -17], [-20, -12], [-16, -2], [-17, 10],
        [-11, 22], [0, 27], [11, 22], [17, 10], [16, -2], [20, -12], [28, -17],
        [37, -18], [46, -18],
      ];
      const units = pts
        .map(([px, py], i) => {
          const prev = pts[Math.max(0, i - 1)];
          const next = pts[Math.min(pts.length - 1, i + 1)];
          const dx = next[0] - prev[0];
          const dy = next[1] - prev[1];
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const ox = px - nx * 7;
          const oy = py - ny * 7;
          const ix = px + nx * 7;
          const iy = py + ny * 7;
          const cls = fluid ? `class="lipid-unit-bob-${i % 3}" style="animation-duration:${dur}s"` : '';
          return `<g ${cls}>
            <line x1="${ox.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${ix.toFixed(1)}" y2="${iy.toFixed(1)}" stroke="${tailCol}" stroke-width="1.6" opacity="0.6" />
            <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="3.4" fill="${headFill}" fill-opacity="${fo}" stroke="${tailCol}" stroke-width="0.8" />
            <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="3.4" fill="${headFill}" fill-opacity="${fo}" stroke="${tailCol}" stroke-width="0.8" />
          </g>`;
        })
        .join('');
      inner = `${units}<circle cx="0" cy="4" r="4.5" fill="#3b82f6" fill-opacity="0.7" stroke="#1d4ed8" stroke-width="0.9" /><circle cx="-6" cy="-4" r="3" fill="#3b82f6" fill-opacity="0.65" />`;
      break;
    }

    case 'bio-membrane-raft': {
      const fluid = Boolean(node.membraneFluid);
      const dur = (2.8 / Math.max(0.25, node.membraneFluidSpeed || 1)).toFixed(2);
      const headFill = f === 'none' ? '#e5a957' : f;
      const tailCol = st === 'none' ? '#b4782e' : st;
      const units = Array.from({ length: 11 })
        .map((_, i) => {
          const x = -45 + i * 9;
          const isRaft = i >= 3 && i <= 7;
          const yHead = isRaft ? 31 : 24;
          const hCol = isRaft ? '#0e7490' : headFill;
          const tCol = isRaft ? '#155e75' : tailCol;
          const cls = fluid ? `class="lipid-unit-bob-${i % 3}" style="animation-duration:${dur}s"` : '';
          const chol =
            isRaft && i < 7
              ? `<rect x="${(x + 3.2).toFixed(1)}" y="-18" width="2.8" height="12" rx="1.2" fill="#facc15" stroke="#a16207" stroke-width="0.6" /><rect x="${(x + 3.2).toFixed(1)}" y="6" width="2.8" height="12" rx="1.2" fill="#facc15" stroke="#a16207" stroke-width="0.6" />`
              : '';
          return `<g ${cls}>
            <line x1="${(x - 1.4).toFixed(1)}" y1="${-yHead + 4}" x2="${(x - 1.4).toFixed(1)}" y2="-2" stroke="${tCol}" stroke-width="1.3" opacity="0.85" />
            <line x1="${(x + 1.4).toFixed(1)}" y1="${-yHead + 4}" x2="${(x + 1.4).toFixed(1)}" y2="-2" stroke="${tCol}" stroke-width="1.3" opacity="0.85" />
            <line x1="${(x - 1.4).toFixed(1)}" y1="${yHead - 4}" x2="${(x - 1.4).toFixed(1)}" y2="2" stroke="${tCol}" stroke-width="1.3" opacity="0.85" />
            <line x1="${(x + 1.4).toFixed(1)}" y1="${yHead - 4}" x2="${(x + 1.4).toFixed(1)}" y2="2" stroke="${tCol}" stroke-width="1.3" opacity="0.85" />
            ${chol}
            <circle cx="${x.toFixed(1)}" cy="${-yHead}" r="4" fill="${hCol}" stroke="${tCol}" stroke-width="0.85" />
            <circle cx="${x.toFixed(1)}" cy="${yHead}" r="4" fill="${hCol}" stroke="${tCol}" stroke-width="0.85" />
          </g>`;
        })
        .join('');
      inner = `<rect x="-22" y="-33" width="44" height="66" rx="6" fill="#06b6d4" fill-opacity="0.12" />${units}`;
      break;
    }

    case 'bio-membrane-pore': {
      const fluid = Boolean(node.membraneFluid);
      const dur = (2.6 / Math.max(0.25, node.membraneFluidSpeed || 1)).toFixed(2);
      const headFill = f === 'none' ? '#e5a957' : f;
      const tailCol = st === 'none' ? '#b4782e' : st;
      const xs = [-44, -35, -26, 26, 35, 44];
      const units = xs
        .map((x, i) => {
          const cls = fluid ? `class="lipid-unit-bob-${i % 3}" style="animation-duration:${dur}s"` : '';
          return `<g ${cls}>
            <line x1="${x - 1.5}" y1="-20" x2="${x - 1.5}" y2="-2" stroke="${tailCol}" stroke-width="1.2" opacity="0.8" />
            <line x1="${x + 1.5}" y1="-20" x2="${x + 1.5}" y2="-2" stroke="${tailCol}" stroke-width="1.2" opacity="0.8" />
            <line x1="${x - 1.5}" y1="20" x2="${x - 1.5}" y2="2" stroke="${tailCol}" stroke-width="1.2" opacity="0.8" />
            <line x1="${x + 1.5}" y1="20" x2="${x + 1.5}" y2="2" stroke="${tailCol}" stroke-width="1.2" opacity="0.8" />
            <circle cx="${x}" cy="-24" r="3.9" fill="${headFill}" stroke="${tailCol}" stroke-width="0.85" />
            <circle cx="${x}" cy="24" r="3.9" fill="${headFill}" stroke="${tailCol}" stroke-width="0.85" />
          </g>`;
        })
        .join('');
      inner = `
        ${units}
        <rect x="-20" y="-32" width="12" height="64" rx="6" fill="#38bdf8" stroke="#0369a1" stroke-width="1.5" />
        <rect x="8" y="-32" width="12" height="64" rx="6" fill="#38bdf8" stroke="#0369a1" stroke-width="1.5" />
        <line x1="0" y1="-44" x2="0" y2="40" stroke="#1d4ed8" stroke-width="1.6" stroke-dasharray="4 3" />
        <polygon points="0,46 -5,37 5,37" fill="#1d4ed8" />`;
      break;
    }

    case 'bio-phospholipid': {
      const fluid = Boolean(node.membraneFluid);
      const dur = (2.4 / Math.max(0.25, node.membraneFluidSpeed || 1)).toFixed(2);
      const headFill = f === 'none' ? '#e5a957' : f;
      const tailCol = st === 'none' ? '#92400e' : st;
      const cls = fluid ? `class="lipid-unit-bob-0" style="animation-duration:${dur}s"` : '';
      inner = `
        <g ${cls}>
          <path d="M -7 -12 C -11 4 -5 16 -9 30 C -12 38 -8 44 -7 46" fill="none" stroke="${tailCol}" stroke-width="3.2" stroke-linecap="round" />
          <path d="M 7 -12 C 10 2 6 10 11 18 C 19 26 24 34 22 44" fill="none" stroke="${tailCol}" stroke-width="3.2" stroke-linecap="round" />
          <circle cx="0" cy="-26" r="18" fill="${headFill}" fill-opacity="${fo}" stroke="${tailCol}" stroke-width="2" />
          <circle cx="-6" cy="-32" r="5" fill="#ffffff" fill-opacity="0.5" />
        </g>`;
      break;
    }

    case 'bio-cholesterol': {
      const col = f === 'none' ? '#facc15' : f;
      const edgeC = st === 'none' ? '#a16207' : st;
      inner = `
        <circle cx="-26" cy="-30" r="6" fill="#ef4444" stroke="#991b1b" stroke-width="1.2" />
        <polygon points="-24,-18 -10,-26 4,-18 4,-2 -10,6 -24,-2" fill="${col}" fill-opacity="${fo}" stroke="${edgeC}" stroke-width="1.8" />
        <polygon points="4,-18 18,-26 32,-18 32,-2 18,6 4,-2" fill="${col}" fill-opacity="${fo}" stroke="${edgeC}" stroke-width="1.8" />
        <polygon points="-10,6 4,-2 18,6 18,22 4,30 -10,22" fill="${col}" fill-opacity="${fo}" stroke="${edgeC}" stroke-width="1.8" />
        <polygon points="18,6 32,2 38,16 28,28 18,22" fill="${col}" fill-opacity="${fo}" stroke="${edgeC}" stroke-width="1.8" />
        <path d="M 32 22 L 42 32 L 34 42 L 44 48" fill="none" stroke="${edgeC}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />`;
      break;
    }

    case 'pub-scale-bar': {
      const barCol = f === 'none' ? '#0f172a' : f;
      const edgeC = st === 'none' ? 'none' : st;
      inner = `
        <rect x="-46" y="10" width="92" height="16" rx="2" fill="${barCol}" fill-opacity="${fo}" stroke="${edgeC}" stroke-width="1.2" />
        <line x1="-46" y1="2" x2="-46" y2="30" stroke="${barCol}" stroke-width="3" stroke-linecap="round" />
        <line x1="46" y1="2" x2="46" y2="30" stroke="${barCol}" stroke-width="3" stroke-linecap="round" />`;
      break;
    }

    case 'pub-panel-badge': {
      const bg = f === 'none' ? 'none' : f;
      const edgeC = st === 'none' ? '#0f172a' : st;
      inner = `<rect x="-44" y="-44" width="88" height="88" rx="14" fill="${bg}" fill-opacity="${fo}" stroke="${edgeC}" stroke-width="${sw}"${dashAttr} />`;
      break;
    }

    default:
      inner = '';
  }

  return `<g transform="scale(${sx.toFixed(3)}, ${sy.toFixed(3)})">${inner}</g>`;
}

/**
 * Wraps a complex/bio shape into a standalone SVG string so Canvas 2D video/PPTX exporters
 * can render it with 100% vector fidelity.
 */
export function buildComplexShapeStandaloneSvg(
  node: PathwayNode,
  stroke: string,
  strokeW: number,
  borderDash?: string
): string {
  const pad = 16;
  const w = node.width + pad * 2;
  const h = node.height + pad * 2;
  const fillPaint = node.fillType === 'none' ? 'none' : node.color;
  const inner = getComplexShapeSvgMarkup(
    node,
    fillPaint,
    stroke,
    strokeW,
    node.fillOpacity ?? 1,
    borderDash
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(-w / 2).toFixed(1)} ${(-h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" width="${w}" height="${h}">${inner}</svg>`;
}

/**
 * Resolves CSS filter drop-shadow string for a ShadowKind (works cleanly in SVG & modern browsers!).
 */
export interface FluorSwatch {
  hex: string;
  label: string;
}

export const FLUOR_SWATCHES: FluorSwatch[] = [
  { hex: '#39ff14', label: 'Verde GFP / Flúor' },
  { hex: '#00ffaa', label: 'Turquesa Neón' },
  { hex: '#00f5ff', label: 'Cian CFP / Flúor' },
  { hex: '#00bfff', label: 'Azul DAPI / Alexa 405' },
  { hex: '#a855f7', label: 'Violeta Flúor / BFP' },
  { hex: '#ff00ff', label: 'Magenta Cy5 / Alexa 647' },
  { hex: '#ff2a85', label: 'Rosa Rodamina / TRITC' },
  { hex: '#ff3131', label: 'Rojo RFP / mCherry' },
  { hex: '#ff6b00', label: 'Naranja Flúor / Alexa 555' },
  { hex: '#ffea00', label: 'Ámbar Neón' },
  { hex: '#ffff00', label: 'Amarillo YFP / FITC' },
  { hex: '#ccff00', label: 'Lima Flúor' },
];

export const FLUOR_HEX_LIST: string[] = FLUOR_SWATCHES.map((s) => s.hex);

export function getGlowCssFilter(
  enabled?: boolean,
  color = '#39ff14',
  radius = 14,
  intensity = 0.85
): string | undefined {
  if (!enabled) return undefined;
  const r = Math.max(4, Math.min(44, radius));
  const inten = Math.max(0.15, Math.min(1, intensity));
  const inner = Math.max(2, Math.round(r * 0.38));
  const mid = Math.round(r);
  const outer = Math.round(r * 1.85);
  const layers = [
    `drop-shadow(0px 0px ${inner}px ${hexToRgba(color, Math.min(1, inten * 0.95))})`,
    `drop-shadow(0px 0px ${mid}px ${hexToRgba(color, Math.min(0.95, inten * 0.72))})`,
  ];
  if (inten >= 0.65) {
    layers.push(
      `drop-shadow(0px 0px ${outer}px ${hexToRgba(color, Math.min(0.7, inten * 0.45))})`
    );
  }
  return layers.join(' ');
}

export function getShadowCssFilter(
  kind?: ShadowKind,
  color = '#0f172a',
  blur = 8,
  opacity = 0.28,
  glow?: {
    enabled?: boolean;
    color?: string;
    radius?: number;
    intensity?: number;
  }
): string | undefined {
  const filters: string[] = [];

  if (kind && kind !== 'none') {
    const rgba = hexToRgba(color, opacity);
    if (kind === 'soft') {
      filters.push(`drop-shadow(0px 3px ${blur}px ${rgba})`);
    } else if (kind === 'drop') {
      filters.push(`drop-shadow(0px 6px ${Math.round(blur * 1.3)}px ${rgba})`);
    } else if (kind === 'offset') {
      filters.push(`drop-shadow(5px 5px ${Math.max(2, Math.round(blur * 0.45))}px ${rgba})`);
    } else if (kind === 'glow') {
      const legacyGlow = getGlowCssFilter(true, color, Math.max(8, blur), Math.min(1, opacity + 0.45));
      if (legacyGlow) filters.push(legacyGlow);
    }
  }

  if (glow?.enabled) {
    const gf = getGlowCssFilter(
      true,
      glow.color || color || '#39ff14',
      glow.radius ?? 14,
      glow.intensity ?? 0.85
    );
    if (gf) filters.push(gf);
  }

  return filters.length > 0 ? filters.join(' ') : undefined;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#0f172a').replace('#', '');
  if (clean.length !== 6) return `rgba(15, 23, 42, ${alpha.toFixed(2)})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

/**
 * Generates clean IEEE/IEC academic electric circuit schematic SVG inner markup centered at (0,0).
 */
export function getCircuitShapeSvgMarkup(
  node: PathwayNode,
  stroke: string,
  fillPaint: string,
  strokeW: number
): string {
  const hw = node.width / 2;
  const hh = node.height / 2;
  const s = Math.max(1.8, strokeW);
  const active = !node.inhibited;

  switch (node.shape) {
    case 'circuit-battery':
      return `
        <rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="8" fill="${fillPaint}" fill-opacity="0.16" stroke="none" />
        <line x1="${-hw}" y1="0" x2="-10" y2="0" stroke="${stroke}" stroke-width="${s}" stroke-linecap="round" />
        <line x1="10" y1="0" x2="${hw}" y2="0" stroke="${stroke}" stroke-width="${s}" stroke-linecap="round" />
        <line x1="-10" y1="${-hh * 0.72}" x2="-10" y2="${hh * 0.72}" stroke="${stroke}" stroke-width="${s + 0.8}" stroke-linecap="round" />
        <line x1="10" y1="${-hh * 0.4}" x2="10" y2="${hh * 0.4}" stroke="${stroke}" stroke-width="${s + 2}" stroke-linecap="round" />
        <text x="-22" y="-10" text-anchor="middle" fill="#b91c1c" font-size="11" font-weight="700">+</text>
        <text x="22" y="-10" text-anchor="middle" fill="#1d4ed8" font-size="12" font-weight="700">−</text>`;
    case 'circuit-resistor': {
      const z = Math.min(28, hw * 0.65);
      const zh = Math.min(13, hh * 0.58);
      return `
        <rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="6" fill="${fillPaint}" fill-opacity="0.14" stroke="none" />
        <path d="M ${-hw} 0 L ${-z} 0 L ${-z * 0.72} ${-zh} L ${-z * 0.36} ${zh} L 0 ${-zh} L ${z * 0.36} ${zh} L ${z * 0.72} ${-zh} L ${z} 0 L ${hw} 0" fill="none" stroke="${stroke}" stroke-width="${s}" stroke-linejoin="round" stroke-linecap="round" />`;
    }
    case 'circuit-capacitor':
      return `
        <rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="6" fill="${fillPaint}" fill-opacity="0.14" stroke="none" />
        <line x1="${-hw}" y1="0" x2="-7" y2="0" stroke="${stroke}" stroke-width="${s}" stroke-linecap="round" />
        <line x1="7" y1="0" x2="${hw}" y2="0" stroke="${stroke}" stroke-width="${s}" stroke-linecap="round" />
        <line x1="-7" y1="${-hh * 0.68}" x2="-7" y2="${hh * 0.68}" stroke="${stroke}" stroke-width="${s + 1}" stroke-linecap="round" />
        <line x1="7" y1="${-hh * 0.68}" x2="7" y2="${hh * 0.68}" stroke="${stroke}" stroke-width="${s + 1}" stroke-linecap="round" />`;
    case 'circuit-inductor': {
      const r = Math.min(10, hw * 0.2);
      const sx = -r * 3;
      return `
        <rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="6" fill="${fillPaint}" fill-opacity="0.14" stroke="none" />
        <path d="M ${-hw} 0 L ${sx} 0 A ${r} ${r} 0 0 1 ${sx + r * 2} 0 A ${r} ${r} 0 0 1 ${sx + r * 4} 0 A ${r} ${r} 0 0 1 ${sx + r * 6} 0 L ${hw} 0" fill="none" stroke="${stroke}" stroke-width="${s}" stroke-linecap="round" />`;
    }
    case 'circuit-diode':
    case 'circuit-led': {
      const isLed = node.shape === 'circuit-led';
      const ledGlow = isLed && active ? `<circle cx="0" cy="0" r="${Math.min(hw, hh) * 0.85}" fill="${node.color}" fill-opacity="0.22" />` : '';
      const rays = isLed
        ? `<path d="M 6 -16 L 14 -24 M 12 -10 L 20 -18" stroke="${active ? node.color : '#94a3b8'}" stroke-width="1.8" stroke-linecap="round" />`
        : '';
      return `
        ${ledGlow}
        <line x1="${-hw}" y1="0" x2="-12" y2="0" stroke="${stroke}" stroke-width="${s}" />
        <polygon points="-12,-12 12,0 -12,12" fill="${active ? fillPaint : '#e2e8f0'}" stroke="${stroke}" stroke-width="${s}" stroke-linejoin="round" />
        <line x1="12" y1="-12" x2="12" y2="12" stroke="${stroke}" stroke-width="${s + 0.6}" stroke-linecap="round" />
        <line x1="12" y1="0" x2="${hw}" y2="0" stroke="${stroke}" stroke-width="${s}" />
        ${rays}`;
    }
    case 'circuit-switch': {
      const bladeY = active ? 0 : -15;
      return `
        <rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="6" fill="${fillPaint}" fill-opacity="0.12" stroke="none" />
        <line x1="${-hw}" y1="0" x2="-16" y2="0" stroke="${stroke}" stroke-width="${s}" />
        <line x1="16" y1="0" x2="${hw}" y2="0" stroke="${stroke}" stroke-width="${s}" />
        <line x1="-16" y1="0" x2="15" y2="${bladeY}" stroke="${active ? '#15803d' : '#b91c1c'}" stroke-width="${s + 0.6}" stroke-linecap="round" />
        <circle cx="-16" cy="0" r="3.5" fill="#ffffff" stroke="${stroke}" stroke-width="1.6" />
        <circle cx="16" cy="0" r="3.5" fill="#ffffff" stroke="${stroke}" stroke-width="1.6" />`;
    }
    case 'circuit-ground':
      return `
        <line x1="0" y1="${-hh}" x2="0" y2="0" stroke="${stroke}" stroke-width="${s}" stroke-linecap="round" />
        <line x1="-18" y1="0" x2="18" y2="0" stroke="${stroke}" stroke-width="${s + 0.4}" stroke-linecap="round" />
        <line x1="-12" y1="7" x2="12" y2="7" stroke="${stroke}" stroke-width="${s}" stroke-linecap="round" />
        <line x1="-6" y1="14" x2="6" y2="14" stroke="${stroke}" stroke-width="${s}" stroke-linecap="round" />`;
    default:
      return '';
  }
}

export function drawCircuitShapeCanvas(
  ctx: CanvasRenderingContext2D,
  node: PathwayNode,
  stroke: string,
  strokeW: number
) {
  const hw = node.width / 2;
  const hh = node.height / 2;
  const s = Math.max(1.8, strokeW);
  const active = !node.inhibited;

  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (node.shape === 'circuit-battery') {
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-10, 0);
    ctx.moveTo(10, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();

    ctx.lineWidth = s + 0.8;
    ctx.beginPath();
    ctx.moveTo(-10, -hh * 0.72);
    ctx.lineTo(-10, hh * 0.72);
    ctx.stroke();

    ctx.lineWidth = s + 2;
    ctx.beginPath();
    ctx.moveTo(10, -hh * 0.4);
    ctx.lineTo(10, hh * 0.4);
    ctx.stroke();

    ctx.font = '700 11px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b91c1c';
    ctx.fillText('+', -22, -10);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillText('−', 22, -10);
  } else if (node.shape === 'circuit-resistor') {
    const z = Math.min(28, hw * 0.65);
    const zh = Math.min(13, hh * 0.58);
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-z, 0);
    ctx.lineTo(-z * 0.72, -zh);
    ctx.lineTo(-z * 0.36, zh);
    ctx.lineTo(0, -zh);
    ctx.lineTo(z * 0.36, zh);
    ctx.lineTo(z * 0.72, -zh);
    ctx.lineTo(z, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();
  } else if (node.shape === 'circuit-capacitor') {
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-7, 0);
    ctx.moveTo(7, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();
    ctx.lineWidth = s + 1;
    ctx.beginPath();
    ctx.moveTo(-7, -hh * 0.68);
    ctx.lineTo(-7, hh * 0.68);
    ctx.moveTo(7, -hh * 0.68);
    ctx.lineTo(7, hh * 0.68);
    ctx.stroke();
  } else if (node.shape === 'circuit-inductor') {
    const r = Math.min(10, hw * 0.2);
    const sx = -r * 3;
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(sx, 0);
    for (let i = 0; i < 3; i++) {
      ctx.arc(sx + r * (i * 2 + 1), 0, r, Math.PI, 0, false);
    }
    ctx.lineTo(hw, 0);
    ctx.stroke();
  } else if (node.shape === 'circuit-diode' || node.shape === 'circuit-led') {
    if (node.shape === 'circuit-led' && active) {
      ctx.save();
      ctx.fillStyle = hexToRgba(node.color, 0.24);
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(hw, hh) * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-12, 0);
    ctx.moveTo(12, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-12, -12);
    ctx.lineTo(12, 0);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fillStyle = active ? node.color : '#e2e8f0';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(12, -12);
    ctx.lineTo(12, 12);
    ctx.stroke();
  } else if (node.shape === 'circuit-switch') {
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-16, 0);
    ctx.moveTo(16, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();

    ctx.strokeStyle = active ? '#15803d' : '#b91c1c';
    ctx.lineWidth = s + 0.6;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(15, active ? 0 : -15);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-16, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(16, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (node.shape === 'circuit-ground') {
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(0, 0);
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.moveTo(-12, 7);
    ctx.lineTo(12, 7);
    ctx.moveTo(-6, 14);
    ctx.lineTo(6, 14);
    ctx.stroke();
  }

  ctx.restore();
}
