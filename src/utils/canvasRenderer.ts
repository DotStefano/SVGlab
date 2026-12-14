import {
  Compartment,
  EdgeMarkerKind,
  PathwayNode,
  PathwayProject,
} from '../types/pathway';
import {
  computeEdgeGeometry,
  computeVectorTransferPath,
  darkenHex,
  EdgeGeometry,
  getBorderDashArrayNumbers,
  getEdgeActivityMultiplier,
  getFontWeightNumber,
  getMolecularEventMeta,
  getRadialOriginCoords,
  getReadableTextColor,
  PTM_STYLE_MAP,
  resolveEdgeDashArrayNumbers,
  resolveEdgeEndpoints,
  resolveEdgeMarkers,
  resolveGradientStops,
  VECTOR_INTERACTIONS,
} from './geometry';
import {
  drawCircuitShapeCanvas,
  getShapePolygonPoints,
  getZoomCalloutLensCenterX,
  hexToRgba,
  isBioVectorShape,
  isCircuitShape,
  isComplexVectorShape,
} from './shapes';
import { drawRichCanvasLine } from './textFormat';

export interface RenderFrameOptions {
  theme: 'light' | 'dark';
  /** 'continuous' renders all steps at 100%; 'step' highlights up to activeStep */
  mode: 'continuous' | 'step';
  activeStep: number;
  /** How steps > activeStep appear when mode === 'step' */
  futureVisibility: 'dimmed' | 'hidden';
  /** Elapsed time in seconds within current clip */
  timeSec: number;
  globalSpeed: number;
  /** Preloaded rasterized images for ImportedSvgLayer ids */
  svgLayerImages?: Record<string, HTMLImageElement>;
}

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  size = 9
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.lineTo(-size, -size * 0.45);
  ctx.lineTo(-size, size * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEdgeMarkerCanvas(
  ctx: CanvasRenderingContext2D,
  kind: EdgeMarkerKind,
  x: number,
  y: number,
  angle: number,
  color: string
) {
  if (kind === 'none') return;
  if (kind === 'arrow') {
    drawArrowHead(ctx, x, y, angle, color, 9);
    return;
  }
  if (kind === 'tbar') {
    drawTBar(ctx, x, y, angle, color, 6.5);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (kind === 'open-arrow') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -4.2);
    ctx.lineTo(0, 0);
    ctx.lineTo(-8, 4.2);
    ctx.stroke();
  } else if (kind === 'diamond') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.lineTo(-4.5, -4);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'circle') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(-2, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function traceEdgePathCanvas(
  ctx: CanvasRenderingContext2D,
  geom: EdgeGeometry
) {
  ctx.beginPath();
  if (geom.polylinePoints && geom.polylinePoints.length >= 2) {
    geom.polylinePoints.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
  } else {
    ctx.moveTo(geom.startX, geom.startY);
    ctx.quadraticCurveTo(geom.controlX, geom.controlY, geom.endX, geom.endY);
  }
}

function drawTBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  halfLen = 6.5
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -halfLen);
  ctx.lineTo(0, halfLen);
  ctx.stroke();
  ctx.restore();
}

/**
 * Evaluates synchronized mono/di/tri-phosphate attach/detach transforms at cycle progress p in [0, 1].
 */
function evalPtmPhaseTransform(
  direction: 'attach' | 'detach',
  phase: number,
  p: number
): { dx: number; dy: number; scale: number; opacity: number } {
  if (direction === 'attach') {
    const startP = phase === 0 ? 0 : phase === 1 ? 0.18 : 0.38;
    const dockP = startP + 0.24;
    const settleP = dockP + 0.08;
    if (p < startP) {
      return { dx: 22, dy: -20, scale: 0.72, opacity: 0 };
    }
    if (p < dockP) {
      const u = easeInOut((p - startP) / (dockP - startP));
      return {
        dx: lerp(22, 0, u),
        dy: lerp(-20, 0, u),
        scale: lerp(0.72, 1.12, u),
        opacity: Math.min(1, u * 2.4),
      };
    }
    if (p < settleP) {
      const u = (p - dockP) / (settleP - dockP);
      return { dx: 0, dy: 0, scale: lerp(1.12, 1, u), opacity: 1 };
    }
    if (p < 0.86) {
      return { dx: 0, dy: 0, scale: 1, opacity: 1 };
    }
    const u = Math.min(1, (p - 0.86) / 0.11);
    return { dx: 0, dy: 0, scale: lerp(1, 0.9, u), opacity: lerp(1, 0, u) };
  }

  // Detach (sequential from outermost phase 0 -> 1 -> 2)
  const startP = phase === 0 ? 0.14 : phase === 1 ? 0.34 : 0.54;
  const leaveP = startP + 0.22;
  const goneP = leaveP + 0.1;
  if (p < startP) {
    return { dx: 0, dy: 0, scale: 1, opacity: 1 };
  }
  if (p < leaveP) {
    const u = easeInOut((p - startP) / (leaveP - startP));
    return {
      dx: lerp(0, 24, u),
      dy: lerp(0, -22, u),
      scale: lerp(1, 0.78, u),
      opacity: lerp(1, 0.7, u),
    };
  }
  if (p < goneP) {
    const u = (p - leaveP) / (goneP - leaveP);
    return {
      dx: lerp(24, 30, u),
      dy: lerp(-22, -26, u),
      scale: lerp(0.78, 0.65, u),
      opacity: lerp(0.7, 0, u),
    };
  }
  if (p < 0.9) {
    return { dx: 30, dy: -26, scale: 0.65, opacity: 0 };
  }
  const u = (p - 0.9) / 0.1;
  return { dx: 0, dy: 0, scale: 1, opacity: u };
}

/**
 * Evaluates dimerize / dissociate horizontal offset (in px, positive magnitude) at p in [0, 1].
 */
function evalDimerSeparation(direction: 'attach' | 'detach', p: number): number {
  if (direction === 'attach') {
    if (p < 0.16) return 16;
    if (p < 0.48) return lerp(16, 0, easeInOut((p - 0.16) / 0.32));
    if (p < 0.82) return 0;
    return lerp(0, 16, easeInOut((p - 0.82) / 0.18));
  }
  if (p < 0.24) return 0;
  if (p < 0.62) return lerp(0, 16, easeInOut((p - 0.24) / 0.38));
  if (p < 0.86) return 16;
  return lerp(16, 0, easeInOut((p - 0.86) / 0.14));
}

function drawCompartmentCanvas(
  ctx: CanvasRenderingContext2D,
  comp: Compartment,
  isDark: boolean,
  canvasBg: string,
  timeSec = 0,
  globalSpeed = 1
) {
  const style = comp.style || 'plain';
  const baseColor = comp.color || '#dfeafa';
  const strokeColor =
    comp.borderColor ||
    (style === 'membrane'
      ? darkenHex(baseColor, 0.82)
      : style === 'mitochondria'
      ? '#c79a63'
      : isDark
      ? '#334155'
      : '#cbd5e1');
  ctx.save();

  if (style === 'membrane') {
    const headStroke = darkenHex(baseColor, 0.72);
    drawRoundedRect(ctx, comp.x, comp.y, comp.width, comp.height, 4);
    ctx.fillStyle = `${baseColor}2e`;
    ctx.fill();
    ctx.save();
    ctx.clip();
    const step = 12;
    const fluidOn = Boolean(comp.membraneFluid);
    const omega = (2 * Math.PI * (comp.membraneFluidSpeed ?? 1) * globalSpeed) / 2.6;
    let idx = 0;
    for (let x = comp.x; x < comp.x + comp.width + step; x += step, idx++) {
      const phase = idx * 1.15;
      const dx = fluidOn ? Math.sin(timeSec * omega + phase) * 1.4 : 0;
      const dy = fluidOn ? Math.cos(timeSec * omega * 0.9 + phase) * 1.4 : 0;
      const cx = x + 6 + dx;
      const topY = comp.y + 5.2 + dy;
      const botY = comp.y + comp.height - 5.2 - dy;
      const midY = comp.y + comp.height / 2;

      ctx.strokeStyle = headStroke;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 1.6, topY + 3);
      ctx.bezierCurveTo(cx - 3.1, topY + 7, cx - 0.5, midY - 4, cx - 1.5, midY - 1.2);
      ctx.moveTo(cx + 1.6, topY + 3);
      ctx.bezierCurveTo(cx + 3.2, topY + 7.5, cx + 0.4, midY - 4, cx + 2.0, midY - 1.2);
      ctx.moveTo(cx - 1.6, botY - 3);
      ctx.bezierCurveTo(cx - 3.1, botY - 7, cx - 0.5, midY + 4, cx - 1.5, midY + 1.2);
      ctx.moveTo(cx + 1.6, botY - 3);
      ctx.bezierCurveTo(cx + 3.2, botY - 7.5, cx + 0.4, midY + 4, cx + 2.0, midY + 1.2);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = baseColor;
      ctx.strokeStyle = headStroke;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(cx, topY, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, botY, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Subtle 3D specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.58)';
      ctx.beginPath();
      ctx.arc(cx - 1.2, topY - 1.2, 1.15, 0, Math.PI * 2);
      ctx.arc(cx - 1.2, botY - 1.2, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    drawRoundedRect(ctx, comp.x, comp.y, comp.width, comp.height, 4);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (style === 'cytoplasm') {
    drawRoundedRect(ctx, comp.x, comp.y, comp.width, comp.height, 12);
    const grad = ctx.createLinearGradient(0, comp.y, 0, comp.y + comp.height);
    grad.addColorStop(0, `${baseColor}f2`);
    grad.addColorStop(0.6, `${baseColor}66`);
    grad.addColorStop(1, canvasBg);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.font = '700 11px Inter, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(comp.label, comp.x + 16, comp.y + comp.height - 14);
    ctx.restore();
    return;
  }

  if (style === 'mitochondria') {
    drawRoundedRect(ctx, comp.x, comp.y, comp.width, comp.height, 28);
    const grad = ctx.createLinearGradient(0, comp.y, 0, comp.y + comp.height);
    grad.addColorStop(0, `${baseColor}d8`);
    grad.addColorStop(1, canvasBg);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.1;
    ctx.stroke();

    drawRoundedRect(
      ctx,
      comp.x + 7,
      comp.y + 7,
      comp.width - 14,
      comp.height - 14,
      22
    );
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
    ctx.font = '700 11.5px Inter, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(comp.label, comp.x + 24, comp.y + 30);
    ctx.restore();
    return;
  }

  drawRoundedRect(ctx, comp.x, comp.y, comp.width, comp.height, 16);
  ctx.fillStyle = `${baseColor}55`;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.3;
  if (comp.dashed) ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
  ctx.font = '700 11px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(comp.label, comp.x + 18, comp.y + 24);
  ctx.restore();
}

function drawReceptorMonomer(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  fill: string,
  stroke: string
) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.beginPath();
  ctx.moveTo(22, -30);
  ctx.bezierCurveTo(22, -14, 6, -14, 6, -2);
  ctx.lineTo(6, 28);
  ctx.bezierCurveTo(6, 34, 17, 34, 17, 28);
  ctx.lineTo(17, -6);
  ctx.bezierCurveTo(25, -10, 27, -22, 22, -30);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function hexWithAlpha(hex: string, alpha: number): string {
  if (alpha >= 0.99) return hex;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

function fillCurrentPathWithStyle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: {
    color: string;
    fillType?: PathwayNode['fillType'];
    fillOpacity?: number;
    gradientStops?: PathwayNode['gradientStops'];
    gradientColor2?: string;
    gradientAngle?: number;
    radialOrigin?: PathwayNode['radialOrigin'];
    patternKind?: PathwayNode['patternKind'];
    patternScale?: number;
    fillImageFit?: PathwayNode['fillImageFit'];
    imageKey?: string;
  },
  images: Record<string, HTMLImageElement>
) {
  const ft = style.fillType || 'solid';
  if (ft === 'none') return;

  ctx.save();
  if (style.fillOpacity !== undefined && style.fillOpacity < 1) {
    ctx.globalAlpha *= style.fillOpacity;
  }

  const c1 = style.color;
  const c2 = style.gradientColor2 || darkenHex(c1, 0.78);

  if (ft === 'linear-gradient') {
    const rad = (((style.gradientAngle ?? 135) - 90) * Math.PI) / 180;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const dx = Math.cos(rad) * (w / 2);
    const dy = Math.sin(rad) * (h / 2);
    const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    resolveGradientStops(style, c2).forEach((st) => {
      grad.addColorStop(
        Math.max(0, Math.min(1, st.offset / 100)),
        hexWithAlpha(st.color, st.opacity ?? 1)
      );
    });
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
    return;
  }

  if (ft === 'radial-gradient') {
    const ro = getRadialOriginCoords(style.radialOrigin);
    const grad = ctx.createRadialGradient(
      x + w * ro.cxNum,
      y + h * ro.cyNum,
      Math.min(w, h) * 0.06,
      x + w * 0.5,
      y + h * 0.5,
      Math.max(w, h) * 0.72
    );
    resolveGradientStops(style, c2).forEach((st) => {
      grad.addColorStop(
        Math.max(0, Math.min(1, st.offset / 100)),
        hexWithAlpha(st.color, st.opacity ?? 1)
      );
    });
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
    return;
  }

  if (ft === 'pattern') {
    const sz = style.patternScale || 12;
    const half = sz / 2;
    const tile = document.createElement('canvas');
    tile.width = sz;
    tile.height = sz;
    const tctx = tile.getContext('2d');
    if (tctx) {
      tctx.fillStyle = c1;
      tctx.fillRect(0, 0, sz, sz);
      tctx.fillStyle = c2;
      tctx.strokeStyle = c2;
      const pk = style.patternKind || 'dots';
      if (pk === 'dots') {
        tctx.globalAlpha = 0.7;
        tctx.beginPath();
        tctx.arc(half, half, Math.max(1.3, sz * 0.16), 0, Math.PI * 2);
        tctx.fill();
      } else if (pk === 'stripes') {
        tctx.globalAlpha = 0.55;
        tctx.lineWidth = Math.max(1.5, sz * 0.18);
        tctx.beginPath();
        tctx.moveTo(-2, sz);
        tctx.lineTo(sz, -2);
        tctx.moveTo(half, sz + 2);
        tctx.lineTo(sz + 2, half);
        tctx.stroke();
      } else if (pk === 'horizontal') {
        tctx.globalAlpha = 0.55;
        tctx.lineWidth = Math.max(1.4, sz * 0.15);
        tctx.beginPath();
        tctx.moveTo(0, half);
        tctx.lineTo(sz, half);
        tctx.stroke();
      } else if (pk === 'vertical') {
        tctx.globalAlpha = 0.55;
        tctx.lineWidth = Math.max(1.4, sz * 0.15);
        tctx.beginPath();
        tctx.moveTo(half, 0);
        tctx.lineTo(half, sz);
        tctx.stroke();
      } else if (pk === 'grid') {
        tctx.globalAlpha = 0.55;
        tctx.lineWidth = Math.max(1, sz * 0.1);
        tctx.beginPath();
        tctx.moveTo(sz, 0);
        tctx.lineTo(0, 0);
        tctx.lineTo(0, sz);
        tctx.stroke();
      } else if (pk === 'diamonds') {
        tctx.globalAlpha = 0.55;
        tctx.lineWidth = Math.max(1, sz * 0.1);
        tctx.beginPath();
        tctx.moveTo(half, 1);
        tctx.lineTo(sz - 1, half);
        tctx.lineTo(half, sz - 1);
        tctx.lineTo(1, half);
        tctx.closePath();
        tctx.stroke();
      } else {
        tctx.globalAlpha = 0.5;
        tctx.lineWidth = Math.max(1, sz * 0.09);
        tctx.beginPath();
        tctx.moveTo(0, 0);
        tctx.lineTo(sz, sz);
        tctx.moveTo(sz, 0);
        tctx.lineTo(0, sz);
        tctx.stroke();
      }
      const pat = ctx.createPattern(tile, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fill();
        ctx.restore();
        return;
      }
    }
  }

  if (ft === 'image' && style.imageKey && images[style.imageKey]) {
    const img = images[style.imageKey];
    ctx.clip();
    if (style.fillImageFit === 'tile') {
      const pat = ctx.createPattern(img, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
        return;
      }
    }
    const imgAspect = img.width / Math.max(1, img.height);
    const boxAspect = w / Math.max(1, h);
    let dw = w;
    let dh = h;
    let dx = x;
    let dy = y;
    const isContain = style.fillImageFit === 'contain';
    if ((imgAspect > boxAspect && !isContain) || (imgAspect < boxAspect && isContain)) {
      dw = h * imgAspect;
      dx = x - (dw - w) / 2;
    } else {
      dh = w / imgAspect;
      dy = y - (dh - h) / 2;
    }
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    return;
  }

  ctx.fillStyle = c1;
  ctx.fill();
  ctx.restore();
}

function drawMultilineCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  yCenter: number,
  fontSize: number,
  fill: string,
  weight = 700,
  fontFamily = 'Inter, -apple-system, Arial, sans-serif',
  fontStyle = 'normal',
  align: 'left' | 'center' | 'right' = 'center',
  lineHeightMult = 1.24,
  underline = false,
  strikethrough = false
) {
  const lines = text.split('\n');
  const lineH = fontSize * lineHeightMult;
  const startY = yCenter - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, i) => {
    drawRichCanvasLine(ctx, line, x, startY + i * lineH, {
      fontSize,
      fontWeight: weight,
      fontStyle,
      fontFamily,
      fill,
      align,
      underline,
      strikethrough,
    });
  });
}

function drawPtmChainCanvas(
  ctx: CanvasRenderingContext2D,
  node: PathwayNode,
  evActive: boolean,
  timeSec: number,
  globalSpeed: number
) {
  const hw = node.width / 2;
  const hh = node.height / 2;
  const baseBx = node.kind === 'receptor' ? 22 : hw - 6;
  const baseBy = node.kind === 'receptor' ? 22 : -hh + 2;
  const spacing = 17;

  const evMeta = getMolecularEventMeta(node.molecularEvent);
  const evDurSec = Math.max(
    0.8,
    (node.eventDuration || 3.2) / Math.max(0.15, globalSpeed)
  );
  const p = (timeSec % evDurSec) / evDurSec;

  if (evMeta.badge && evActive) {
    const isPhosphateEv =
      node.molecularEvent === 'phosphorylate' ||
      node.molecularEvent === 'dephosphorylate';
    const count = isPhosphateEv ? node.phosphateCount || 1 : 1;
    const st = PTM_STYLE_MAP[evMeta.badge];

    ctx.save();
    ctx.translate(baseBx, baseBy);
    for (let idx = 0; idx < count; idx++) {
      const offsetX = count === 1 ? 0 : (idx - (count - 1)) * spacing;
      const phase = evMeta.direction === 'detach' ? count - 1 - idx : idx;
      const tf = evalPtmPhaseTransform(evMeta.direction || 'attach', phase, p);
      if (tf.opacity <= 0.01) continue;

      ctx.save();
      ctx.translate(offsetX + tf.dx, tf.dy);
      ctx.scale(tf.scale, tf.scale);
      ctx.globalAlpha *= tf.opacity;

      if (idx > 0) {
        ctx.strokeStyle = st.stroke;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-spacing + 8, 0);
        ctx.lineTo(-8, 0);
        ctx.stroke();
      }

      ctx.fillStyle = st.bg;
      ctx.strokeStyle = st.stroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.text;
      ctx.font = `700 ${st.glyph.length > 1 ? 7.8 : 9.2}px Inter, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.glyph, 0, 0.5);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (node.ptm && node.ptm !== 'none') {
    const st = PTM_STYLE_MAP[node.ptm];
    const count = st.count || 1;
    ctx.save();
    ctx.translate(baseBx, baseBy);
    for (let idx = 0; idx < count; idx++) {
      const offsetX = count === 1 ? 0 : (idx - (count - 1)) * spacing;
      ctx.save();
      ctx.translate(offsetX, 0);
      if (idx > 0) {
        ctx.strokeStyle = st.stroke;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-spacing + 8, 0);
        ctx.lineTo(-8, 0);
        ctx.stroke();
      }
      ctx.fillStyle = st.bg;
      ctx.strokeStyle = st.stroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.text;
      ctx.font = `700 ${st.glyph.length > 1 ? 7.8 : 9}px Inter, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.glyph, 0, 0.5);
      ctx.restore();
    }
    ctx.restore();
  }
}

/**
 * Renders an exact deterministic frame of the entire unified pathway at `opts.timeSec`
 * onto a Canvas 2D context (for crisp, reliable HD video export for PowerPoint).
 */
export function renderPathwayFrame(
  ctx: CanvasRenderingContext2D,
  project: PathwayProject,
  opts: RenderFrameOptions
) {
  const {
    theme,
    mode,
    activeStep,
    futureVisibility,
    timeSec,
    globalSpeed,
    svgLayerImages = {},
  } = opts;
  const canvasBg =
    theme === 'dark' ? '#0f172a' : project.canvasBg || '#ffffff';
  const isDark =
    theme === 'dark' || getReadableTextColor(canvasBg) === '#ffffff';

  ctx.save();
  // Background
  ctx.fillStyle = canvasBg;
  ctx.fillRect(0, 0, project.canvasWidth, project.canvasHeight);

  // Apply Focus / Emphasis Zoom camera transform when active
  const fr = project.focusRegion;
  if (fr && fr.width > 40 && fr.height > 40) {
    const pad = 28;
    const scX = (project.canvasWidth - pad * 2) / fr.width;
    const scY = (project.canvasHeight - pad * 2) / fr.height;
    const camScale = Math.max(1, Math.min(2.6, Math.min(scX, scY)));
    const cx = fr.x + fr.width / 2;
    const cy = fr.y + fr.height / 2;
    ctx.translate(project.canvasWidth / 2, project.canvasHeight / 2);
    ctx.scale(camScale, camScale);
    ctx.translate(-cx, -cy);
  }

  // 1. Compartments
  project.compartments.forEach((comp) =>
    drawCompartmentCanvas(ctx, comp, isDark, canvasBg, timeSec, globalSpeed)
  );

  // 2. Imported SVG Layers (rasterized cleanly with rotation, flip & glow support)
  (project.svgLayers || []).forEach((layer) => {
    const img = svgLayerImages[layer.id];
    if (!img) return;
    ctx.save();
    ctx.globalAlpha = layer.opacity;
    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    ctx.translate(cx, cy);
    if (layer.rotation) ctx.rotate((layer.rotation * Math.PI) / 180);
    if (layer.flipX || layer.flipY) {
      ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);
    }
    if (layer.glowEnabled) {
      const gColor = layer.glowColor || '#39ff14';
      const gRad = layer.glowRadius ?? 14;
      const gInt = layer.glowIntensity ?? 0.85;
      ctx.shadowColor = hexToRgba(gColor, Math.min(1, gInt));
      ctx.shadowBlur = Math.max(6, gRad * 1.35);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
    }
    ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
    ctx.restore();
  });

  // Helper for step opacity & subtle entrance fade for activeStep
  const getStepAlpha = (step: number): number => {
    if (mode === 'continuous') return 1;
    if (step < activeStep) return 1;
    if (step === activeStep) {
      // Smooth 0.38s fade-in entrance on newly triggered step!
      const base = futureVisibility === 'hidden' ? 0 : 0.2;
      const t = Math.min(1, timeSec / 0.38);
      return lerp(base, 1, easeInOut(t));
    }
    return futureVisibility === 'hidden' ? 0 : 0.2;
  };

  // 3. Edges
  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  project.edges.forEach((edge) => {
    const eps = resolveEdgeEndpoints(edge, nodeMap);
    if (!eps) return;
    const { source, target } = eps;

    const stepAlpha = getStepAlpha(edge.step || 1);
    if (stepAlpha <= 0.01) return;

    const geom = computeEdgeGeometry(source, target, edge);
    const activity = getEdgeActivityMultiplier(edge, project.nodes);
    const effSpeed = Math.max(0.05, edge.speed * globalSpeed * activity);
    const durSec = 2.8 / effSpeed;
    const strokeColor =
      isDark && edge.color === '#1e293b' ? '#cbd5e1' : edge.color;
    const beadColor = edge.particleColor || strokeColor;
    const isHighlighted = mode === 'step' && (edge.step || 1) === activeStep;

    ctx.save();
    ctx.globalAlpha = activity === 0 ? Math.min(stepAlpha, 0.28) : stepAlpha;

    // Subtle focus halo on active step edge
    if (isHighlighted) {
      ctx.save();
      ctx.strokeStyle = beadColor;
      ctx.globalAlpha *= 0.2;
      ctx.lineWidth = edge.strokeWidth + 4.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      traceEdgePathCanvas(ctx, geom);
      ctx.stroke();
      ctx.restore();
    }

    // Base curve / straight / elbow / wave line
    const dashArr = resolveEdgeDashArrayNumbers(edge);
    if (edge.fadedStart) {
      const grad = ctx.createLinearGradient(
        geom.startX,
        geom.startY,
        geom.endX,
        geom.endY
      );
      grad.addColorStop(0, hexToRgba(strokeColor, 0.06));
      grad.addColorStop(0.45, hexToRgba(strokeColor, 0.95));
      grad.addColorStop(1, strokeColor);
      ctx.strokeStyle = grad;
    } else {
      ctx.strokeStyle = strokeColor;
    }
    ctx.lineWidth = edge.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dashArr.length > 0) ctx.setLineDash(dashArr);
    traceEdgePathCanvas(ctx, geom);
    ctx.stroke();
    ctx.setLineDash([]);

    // Animated dash overlay
    const showDash =
      activity > 0 &&
      stepAlpha > 0.5 &&
      (edge.animation === 'dash' || edge.animation === 'both');
    if (showDash) {
      ctx.save();
      ctx.strokeStyle = beadColor;
      ctx.lineWidth = edge.strokeWidth + 0.3;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -(timeSec * effSpeed * 18.6);
      traceEdgePathCanvas(ctx, geom);
      ctx.stroke();
      ctx.restore();
    }

    // End & Start markers
    const markers = resolveEdgeMarkers(edge);
    drawEdgeMarkerCanvas(ctx, markers.end, geom.endX, geom.endY, geom.endAngle, strokeColor);
    drawEdgeMarkerCanvas(
      ctx,
      markers.start,
      geom.startX,
      geom.startY,
      geom.startAngle + Math.PI,
      strokeColor
    );

    // Flowing signal beads (analytical curve / straight / elbow motion!)
    const showParticles =
      activity > 0 &&
      stepAlpha > 0.5 &&
      (edge.animation === 'particles' || edge.animation === 'both');
    if (showParticles) {
      for (let idx = 0; idx < edge.particleCount; idx++) {
        const u = ((timeSec / durSec) + idx / edge.particleCount) % 1;
        const pt = geom.samplePoint(u);
        ctx.fillStyle = beadColor;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, edge.particleSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Label badge
    if (edge.label) {
      const pillW = edge.label.length * 6.6 + 14;
      const pillH = 18;
      drawRoundedRect(
        ctx,
        geom.midX - pillW / 2,
        geom.midY - 10 - pillH / 2,
        pillW,
        pillH,
        4
      );
      ctx.fillStyle = isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)';
      ctx.fill();
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = isDark ? '#f1f5f9' : '#1e293b';
      ctx.font = '600 10.5px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(edge.label, geom.midX, geom.midY - 9.5);
    }

    ctx.restore();
  });

  // 4. Nodes
  project.nodes.forEach((node) => {
    if (
      node.role === 'vector' &&
      node.emitterId &&
      node.receptorId &&
      nodeMap.has(node.emitterId) &&
      nodeMap.has(node.receptorId)
    ) {
      return;
    }
    const stepAlpha = getStepAlpha(node.step || 1);
    if (stepAlpha <= 0.01) return;

    const hw = node.width / 2;
    const hh = node.height / 2;
    const borderColor = node.inhibited
      ? '#b91c1c'
      : node.borderColor || darkenHex(node.color, 0.72);
    const textColor =
      node.kind === 'receptor'
        ? isDark
          ? '#f1f5f9'
          : '#1e293b'
        : getReadableTextColor(node.color, node.textTone);
    const subTextColor =
      textColor === '#ffffff' ? 'rgba(255,255,255,0.86)' : '#475569';
    const isHighlighted = mode === 'step' && (node.step || 1) === activeStep;

    const evMeta = getMolecularEventMeta(node.molecularEvent);
    const evDurSec = Math.max(
      0.8,
      (node.eventDuration || 3.2) / Math.max(0.15, globalSpeed)
    );
    const evP = (timeSec % evDurSec) / evDurSec;
    const evActive = stepAlpha > 0.5 && !node.inhibited;

    ctx.save();
    ctx.globalAlpha = stepAlpha;
    ctx.translate(node.x, node.y);

    // Subtle node animations (pulse / float)
    if (evActive && node.animation === 'pulse') {
      const s = 1 + 0.035 * (0.5 - 0.5 * Math.cos((timeSec * 2 * Math.PI) / 2.6));
      ctx.scale(s, s);
    } else if (evActive && node.animation === 'float') {
      const dy = -3 * (0.5 - 0.5 * Math.cos((timeSec * 2 * Math.PI) / 3.0));
      ctx.translate(0, dy);
    }

    // Active step subtle focus halo
    if (isHighlighted) {
      ctx.shadowColor = 'rgba(29, 78, 216, 0.38)';
      ctx.shadowBlur = 10;
    }

    const rightFill = node.partnerColor || node.color;
    const rightBorder = darkenHex(rightFill, 0.72);
    const rightText = getReadableTextColor(rightFill);
    const sep =
      evActive && evMeta.isDimer
        ? evalDimerSeparation(evMeta.direction || 'attach', evP)
        : 0;

    if (node.kind === 'receptor') {
      ctx.save();
      ctx.translate(-sep, 0);
      drawReceptorMonomer(ctx, -1, node.color, borderColor);
      ctx.restore();

      ctx.save();
      ctx.translate(sep, 0);
      drawReceptorMonomer(ctx, 1, rightFill, rightBorder);
      ctx.restore();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d94f4f';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -21, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const fullLabel =
        evMeta.isDimer && node.partnerLabel
          ? `${node.label} / ${node.partnerLabel}`
          : node.label;
      ctx.fillStyle = textColor;
      ctx.font = '700 11.5px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(fullLabel, 0, -42);
    } else if (evMeta.isDimer) {
      const subW = Math.max(46, node.width / 2 - 2);
      const rx = Math.min(hh, 16);

      ctx.save();
      ctx.translate(-sep, 0);
      drawRoundedRect(ctx, -subW - 1, -hh, subW, node.height, rx);
      ctx.fillStyle = node.color;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawMultilineCanvasText(ctx, node.label, -subW / 2 - 1, 0, 11.5, textColor);
      ctx.restore();

      ctx.save();
      ctx.translate(sep, 0);
      drawRoundedRect(ctx, 1, -hh, subW, node.height, rx);
      ctx.fillStyle = rightFill;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rightBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawMultilineCanvasText(
        ctx,
        node.partnerLabel || node.label,
        subW / 2 + 1,
        0,
        11.5,
        rightText
      );
      ctx.restore();
    } else {
      const nodeBorderW =
        node.borderStyle === 'none'
          ? 0
          : node.borderWidth ?? (node.kind === 'outcome' ? 1.8 : 1.5);
      const nodeFontFamily =
        node.fontFamily ||
        project.fontFamily ||
        'Inter, -apple-system, Arial, sans-serif';
      const nodeFontWeight = getFontWeightNumber(node.fontWeight);
      const nodeFontStyle = node.fontStyle || 'normal';
      const nodeFontSize =
        node.fontSize || (node.kind === 'outcome' ? 11.5 : 12);
      const nodeShape = node.shape || 'auto';
      const isCircuit = isCircuitShape(nodeShape);
      const isBioShape = isBioVectorShape(nodeShape);
      const isComplexShape = isComplexVectorShape(nodeShape);
      const isCustomGraphic =
        (nodeShape === 'custom-image' || nodeShape === 'custom-svg') &&
        Boolean(node.customGraphic);
      const labelOutsideBottom = isCircuit || isCustomGraphic || isBioShape;
      const finalTextColor =
        node.textColor ||
        (labelOutsideBottom || node.fillType === 'none'
          ? isDark
            ? '#f1f5f9'
            : '#1e293b'
          : textColor);

      ctx.save();
      if (node.rotation) {
        ctx.rotate((node.rotation * Math.PI) / 180);
      }
      if (node.flipX || node.flipY) {
        ctx.scale(node.flipX ? -1 : 1, node.flipY ? -1 : 1);
      }

      // Apply Dedicated Glow or Node Shadow (if configured)
      if (!isHighlighted && node.glowEnabled) {
        const gColor = node.glowColor || node.color || '#39ff14';
        const gRad = node.glowRadius ?? 14;
        const gInt = node.glowIntensity ?? 0.85;
        ctx.shadowColor = hexToRgba(gColor, Math.min(1, gInt));
        ctx.shadowBlur = Math.max(8, Math.round(gRad * 1.45));
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      } else if (!isHighlighted && node.shadowKind && node.shadowKind !== 'none') {
        const sColor = node.shadowColor || '#0f172a';
        const sBlur = node.shadowBlur ?? 8;
        const sOp = node.shadowOpacity ?? 0.28;
        if (node.shadowKind === 'soft') {
          ctx.shadowColor = hexToRgba(sColor, sOp);
          ctx.shadowBlur = sBlur;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 3;
        } else if (node.shadowKind === 'drop') {
          ctx.shadowColor = hexToRgba(sColor, sOp);
          ctx.shadowBlur = Math.round(sBlur * 1.3);
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 6;
        } else if (node.shadowKind === 'offset') {
          ctx.shadowColor = hexToRgba(sColor, sOp);
          ctx.shadowBlur = Math.max(2, Math.round(sBlur * 0.45));
          ctx.shadowOffsetX = 5;
          ctx.shadowOffsetY = 5;
        } else if (node.shadowKind === 'glow') {
          ctx.shadowColor = hexToRgba(sColor, Math.min(0.85, sOp + 0.3));
          ctx.shadowBlur = Math.max(6, sBlur);
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 0;
        }
      }

      const polyStr = getShapePolygonPoints(nodeShape, node.width, node.height);
      const customImg = isCustomGraphic
        ? svgLayerImages[`cgraphic-${node.id}`]
        : undefined;
      const complexImg = isComplexShape
        ? svgLayerImages[`complex-${node.id}`]
        : undefined;

      if (nodeShape === 'textbox' && (!node.fillType || node.fillType === 'none')) {
        // Transparent textbox: skip shape fill/stroke
      } else if (customImg) {
        ctx.drawImage(customImg, -hw, -hh, node.width, node.height);
      } else if (complexImg) {
        ctx.drawImage(complexImg, -hw - 16, -hh - 16, node.width + 32, node.height + 32);
      } else if (isCircuit) {
        drawCircuitShapeCanvas(
          ctx,
          node,
          borderColor === 'none'
            ? isDark
              ? '#e2e8f0'
              : '#1e293b'
            : borderColor,
          nodeBorderW || 2
        );
      } else {
        if (polyStr) {
          const pts = polyStr.split(' ').map((pair) => pair.split(',').map(Number));
          ctx.beginPath();
          pts.forEach(([px, py], i) => {
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();
        } else if (nodeShape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, Math.min(hw, hh), 0, Math.PI * 2);
        } else if (
          nodeShape === 'ellipse' ||
          (nodeShape === 'auto' && node.kind === 'outcome')
        ) {
          ctx.beginPath();
          ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
        } else if (nodeShape === 'rect') {
          drawRoundedRect(ctx, -hw, -hh, node.width, node.height, node.cornerRadius ?? 2);
        } else if (
          nodeShape === 'rounded' ||
          (nodeShape === 'auto' && node.kind === 'enzyme')
        ) {
          drawRoundedRect(ctx, -hw, -hh, node.width, node.height, node.cornerRadius ?? 9);
        } else if (
          nodeShape === 'pill' ||
          (nodeShape === 'auto' &&
            (node.kind === 'cofactor' || node.kind === 'regulator'))
        ) {
          drawRoundedRect(ctx, -hw, -hh, node.width, node.height, hh);
        } else {
          drawRoundedRect(
            ctx,
            -hw,
            -hh,
            node.width,
            node.height,
            node.cornerRadius ?? Math.min(hh, 18)
          );
        }

        fillCurrentPathWithStyle(
          ctx,
          -hw,
          -hh,
          node.width,
          node.height,
          {
            color: node.color,
            fillType: node.fillType,
            fillOpacity: node.fillOpacity,
            gradientStops: node.gradientStops,
            gradientColor2: node.gradientColor2,
            gradientAngle: node.gradientAngle,
            radialOrigin: node.radialOrigin,
            patternKind: node.patternKind,
            patternScale: node.patternScale,
            fillImageFit: node.fillImageFit,
            imageKey: `fill-n-${node.id}`,
          },
          svgLayerImages
        );
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        if (nodeBorderW > 0 && node.borderStyle !== 'none') {
          ctx.save();
          if (node.borderOpacity !== undefined && node.borderOpacity < 1) {
            ctx.globalAlpha *= node.borderOpacity;
          }
          ctx.strokeStyle = borderColor;
          ctx.lineWidth = nodeBorderW;
          const bDash = getBorderDashArrayNumbers(
            node.borderStyle,
            node.borderDashLength,
            node.borderDashGap
          );
          if (bDash.length > 0) ctx.setLineDash(bDash);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();

      const subtitleText = node.inhibited
        ? 'INHIBIDA (0%)'
        : node.kind === 'enzyme' && (node.activity ?? 100) < 100
        ? `Actividad ${node.activity}%`
        : node.subtitle;

      const labelY = labelOutsideBottom ? hh + 14 : subtitleText ? -6 : 0;
      const textAlign = labelOutsideBottom ? 'center' : node.textAlign || 'center';
      const zoomLensCx =
        getZoomCalloutLensCenterX(nodeShape, node.width, node.height) *
        (node.flipX ? -1 : 1);
      const textX = labelOutsideBottom
        ? 0
        : textAlign === 'left'
        ? -hw + 8
        : textAlign === 'right'
        ? hw - 8
        : zoomLensCx;
      drawMultilineCanvasText(
        ctx,
        node.label,
        textX,
        labelY,
        nodeFontSize,
        finalTextColor,
        nodeFontWeight,
        nodeFontFamily,
        nodeFontStyle,
        textAlign,
        node.lineHeight ?? 1.24,
        Boolean(node.textUnderline),
        Boolean(node.textStrikethrough)
      );

      if (subtitleText) {
        ctx.fillStyle = node.inhibited ? '#b91c1c' : subTextColor;
        ctx.font = `500 ${Math.max(8.5, nodeFontSize - 2.5)}px ${nodeFontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          subtitleText,
          labelOutsideBottom ? 0 : zoomLensCx,
          labelOutsideBottom
            ? hh + 14 + node.label.split('\n').length * nodeFontSize * 1.24
            : node.label.includes('\n')
            ? 14
            : 11
        );
      }
    }

    ctx.shadowBlur = 0;
    drawPtmChainCanvas(ctx, node, evActive, timeSec, globalSpeed);
    ctx.restore();
  });

  // 5. Active Emisor -> Vector -> Receptor transfers
  project.nodes.forEach((vec) => {
    if (vec.role !== 'vector' || !vec.emitterId || !vec.receptorId) return;
    const emitter = nodeMap.get(vec.emitterId);
    const receptor = nodeMap.get(vec.receptorId);
    if (!emitter || !receptor) return;

    const stepAlpha = getStepAlpha(vec.step || 1);
    if (stepAlpha <= 0.01) return;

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

    ctx.save();
    ctx.globalAlpha = emitter.inhibited ? Math.min(stepAlpha, 0.28) : stepAlpha;

    // Subtle dashed trajectory guide sampled along exact curve
    ctx.save();
    ctx.strokeStyle = vec.color;
    ctx.globalAlpha *= 0.45;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    const steps = 28;
    for (let s = 0; s <= steps; s++) {
      const pt = geom.samplePoint(s / steps);
      if (s === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();

    if (!emitter.inhibited && stepAlpha > 0.5) {
      const cycleP = (timeSec % baseDur) / baseDur;

      // Receptor interaction pulse on arrival
      if (cycleP > 0.62) {
        const rp = (cycleP - 0.62) / 0.38;
        const pulseAlpha = rp < 0.42 ? rp / 0.42 : 1 - (rp - 0.42) / 0.58;
        const pulseScale = lerp(0.96, 1.15, rp);

        if (inter === 'activate' || inter === 'inhibit') {
          ctx.save();
          ctx.translate(receptor.x, receptor.y);
          ctx.scale(pulseScale, pulseScale);
          ctx.globalAlpha *= Math.max(0, pulseAlpha * 0.9);
          ctx.strokeStyle = inter === 'inhibit' ? '#b91c1c' : interColor;
          ctx.lineWidth = 2.1;
          if (inter === 'inhibit') ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            receptor.width / 2 + 5,
            receptor.height / 2 + 5,
            0,
            0,
            Math.PI * 2
          );
          ctx.stroke();
          ctx.restore();
        } else if (inter === 'dock') {
          ctx.save();
          ctx.translate(geom.endX, geom.endY);
          ctx.scale(pulseScale, pulseScale);
          ctx.globalAlpha *= Math.max(0, pulseAlpha * 0.85);
          ctx.strokeStyle = vec.color;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (inter === 'inhibit') {
        ctx.save();
        ctx.translate(geom.endX, geom.endY);
        ctx.fillStyle = '#fee2e2';
        ctx.strokeStyle = '#b91c1c';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#b91c1c';
        ctx.font = '700 10px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⊣', 0, 0.5);
        ctx.restore();
      }

      // Moving vector units (1..3)
      for (let idx = 0; idx < count; idx++) {
        const uRaw = (timeSec / baseDur + idx / Math.max(count, 1)) % 1;
        const u =
          inter === 'catalyze'
            ? uRaw < 0.5
              ? uRaw * 2
              : (1 - uRaw) * 2
            : uRaw;
        const pt = geom.samplePoint(u);

        let unitScale = 1;
        let unitAlpha = 1;
        if (inter === 'absorb' && uRaw > 0.72) {
          const ap = (uRaw - 0.72) / 0.28;
          unitScale = lerp(1, 0.42, ap);
          unitAlpha = lerp(1, 0, ap);
        }

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.scale(unitScale, unitScale);
        ctx.globalAlpha *= unitAlpha;
        if (pillW <= 24) {
          ctx.fillStyle = vec.color;
          ctx.strokeStyle = strokeC;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          drawRoundedRect(ctx, -pillW / 2, -10, pillW, 20, 10);
          ctx.fillStyle = vec.color;
          ctx.fill();
          ctx.strokeStyle = strokeC;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.fillStyle = textC;
        ctx.font = `700 ${vec.label.length > 2 ? 9 : 10}px Inter, Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(vec.label, 0, 0.5);
        ctx.restore();
      }
    }

    ctx.restore();
  });

  // 6. Focus / Emphasis Spotlight dimming overlay
  if (fr && fr.dimOutside) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
    ctx.beginPath();
    ctx.rect(-500, -500, project.canvasWidth + 1000, project.canvasHeight + 1000);
    ctx.rect(fr.x, fr.y, fr.width, fr.height);
    ctx.fill('evenodd');
    ctx.restore();
  }

  ctx.restore();
}
