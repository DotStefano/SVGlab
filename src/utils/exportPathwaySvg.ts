import {
  Compartment,
  ExportTheme,
  ImportedSvgLayer,
  PathwayNode,
  PathwayProject,
  PlaybackMode,
} from '../types/pathway';
import { buildSvgAnimatorStyles } from './exportImportedSvg';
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
  VECTOR_INTERACTIONS,
} from './geometry';
import {
  getCircuitShapeSvgMarkup,
  getComplexShapeSvgMarkup,
  getGlowCssFilter,
  getShadowCssFilter,
  getShapePolygonPoints,
  getZoomCalloutLensCenterX,
  isBioVectorShape,
  isCircuitShape,
  isComplexVectorShape,
} from './shapes';
import {
  getTextDecorationString,
  renderRichLineSvgInner,
} from './textFormat';
import { sanitizeSvgMarkup } from './sanitizeSvg';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface PathwayExportOptions {
  theme: ExportTheme;
  mode: PlaybackMode;
  globalSpeed: number;
  stepDurationSec?: number;
  svgPathLengths?: Record<string, number>;
}

function renderMultilineTextSvg(
  text: string,
  fill: string,
  fontSize: number,
  fontWeight: number,
  yCenterOffset: number,
  xOffset = 0,
  fontFamily?: string,
  fontStyle = 'normal',
  align: 'left' | 'center' | 'right' = 'center',
  lineHeightMult = 1.24,
  textDecoration?: string
): string {
  const lines = text.split('\n');
  const lineHeight = fontSize * lineHeightMult;
  const startY = yCenterOffset - ((lines.length - 1) * lineHeight) / 2;
  const ffAttr = fontFamily ? ` font-family="${escapeXml(fontFamily)}"` : '';
  const fsAttr = fontStyle !== 'normal' ? ` font-style="${fontStyle}"` : '';
  const tdAttr = textDecoration ? ` text-decoration="${textDecoration}"` : '';
  const anchor =
    align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle';
  return lines
    .map(
      (line, i) =>
        `<text x="${xOffset.toFixed(1)}" y="${(startY + i * lineHeight).toFixed(1)}" text-anchor="${anchor}" fill="${fill}" class="mf-label" font-size="${fontSize}" font-weight="${fontWeight}"${ffAttr}${fsAttr}${tdAttr}>${renderRichLineSvgInner(line, fontSize)}</text>`
    )
    .join('');
}

function renderReceptorNodeSvg(
  node: PathwayNode,
  border: string,
  textColor: string,
  eventDurSec: number
): string {
  const ev = node.molecularEvent || 'none';
  const isDimerEvent = ev === 'dimerize' || ev === 'dissociate';
  const leftAnim =
    ev === 'dimerize'
      ? `style="animation: mfDimerLeft ${eventDurSec.toFixed(2)}s ease-in-out infinite;"`
      : ev === 'dissociate'
      ? `style="animation: mfDissociateLeft ${eventDurSec.toFixed(2)}s ease-in-out infinite;"`
      : '';
  const rightAnim =
    ev === 'dimerize'
      ? `style="animation: mfDimerRight ${eventDurSec.toFixed(2)}s ease-in-out infinite;"`
      : ev === 'dissociate'
      ? `style="animation: mfDissociateRight ${eventDurSec.toFixed(2)}s ease-in-out infinite;"`
      : '';

  const rightFill = node.partnerColor || node.color;
  const rightBorder = darkenHex(rightFill, 0.72);
  const fullLabel =
    isDimerEvent && node.partnerLabel
      ? `${node.label} / ${node.partnerLabel}`
      : node.label;

  return `
    <g>
      <g ${leftAnim}>
        <path d="M -22 -30 C -22 -14, -6 -14, -6 -2 L -6 28 C -6 34, -17 34, -17 28 L -17 -6 C -25 -10, -27 -22, -22 -30 Z" fill="${node.color}" stroke="${border}" stroke-width="1.4" />
      </g>
      <g ${rightAnim}>
        <path d="M 22 -30 C 22 -14, 6 -14, 6 -2 L 6 28 C 6 34, 17 34, 17 28 L 17 -6 C 25 -10, 27 -22, 22 -30 Z" fill="${rightFill}" stroke="${rightBorder}" stroke-width="1.4" />
      </g>
      <circle cx="0" cy="-21" r="5.5" fill="#d94f4f" stroke="#7f1d1d" stroke-width="1" />
      <text x="0" y="-42" text-anchor="middle" fill="${textColor}" class="mf-label" font-size="11.5" font-weight="700">${escapeXml(fullLabel)}</text>
    </g>`;
}

function renderDimerPillNodeSvg(
  node: PathwayNode,
  border: string,
  eventDurSec: number
): string {
  const ev = node.molecularEvent || 'dimerize';
  const leftAnim =
    ev === 'dimerize'
      ? `style="animation: mfDimerLeft ${eventDurSec.toFixed(2)}s ease-in-out infinite;"`
      : `style="animation: mfDissociateLeft ${eventDurSec.toFixed(2)}s ease-in-out infinite;"`;
  const rightAnim =
    ev === 'dimerize'
      ? `style="animation: mfDimerRight ${eventDurSec.toFixed(2)}s ease-in-out infinite;"`
      : `style="animation: mfDissociateRight ${eventDurSec.toFixed(2)}s ease-in-out infinite;"`;

  const subW = Math.max(46, node.width / 2 - 2);
  const hh = node.height / 2;
  const rx = Math.min(hh, 16);
  const rightFill = node.partnerColor || node.color;
  const rightBorder = darkenHex(rightFill, 0.72);
  const leftText = getReadableTextColor(node.color, node.textTone);
  const rightText = getReadableTextColor(rightFill);
  const rightLabel = node.partnerLabel || node.label;

  return `
    <g>
      <g ${leftAnim}>
        <rect x="${(-subW - 1).toFixed(1)}" y="${(-hh).toFixed(1)}" width="${subW.toFixed(1)}" height="${node.height}" rx="${rx}" fill="${node.color}" stroke="${border}" stroke-width="1.5" />
        ${renderMultilineTextSvg(node.label, leftText, 11.5, 700, 3.5, -subW / 2 - 1)}
      </g>
      <g ${rightAnim}>
        <rect x="1" y="${(-hh).toFixed(1)}" width="${subW.toFixed(1)}" height="${node.height}" rx="${rx}" fill="${rightFill}" stroke="${rightBorder}" stroke-width="1.5" />
        ${renderMultilineTextSvg(rightLabel, rightText, 11.5, 700, 3.5, subW / 2 + 1)}
      </g>
    </g>`;
}

function renderCompartmentSvg(comp: Compartment, isDark: boolean): string {
  const style = comp.style || 'plain';
  const ck = comp.id.replace(/[^a-zA-Z0-9]/g, '');
  const stroke =
    comp.borderColor ||
    (style === 'membrane'
      ? darkenHex(comp.color || '#e5a957', 0.82)
      : style === 'mitochondria'
      ? '#c79a63'
      : isDark
      ? '#334155'
      : '#cbd5e1');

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
  const compStyleAttr = compFilter ? ` style="filter: ${compFilter};"` : '';

  if (style === 'membrane') {
    return `
  <g class="mf-compartment"${compStyleAttr}>
    <rect x="${comp.x}" y="${comp.y}" width="${comp.width}" height="${comp.height}" rx="4"
      fill="url(#mfLipid-${ck})" stroke="${stroke}" stroke-width="1" />
  </g>`;
  }

  if (style === 'cytoplasm') {
    return `
  <g class="mf-compartment"${compStyleAttr}>
    <rect x="${comp.x}" y="${comp.y}" width="${comp.width}" height="${comp.height}" rx="12"
      fill="url(#mfCyto-${ck})" stroke="${stroke}" stroke-width="1.3" />
    <text x="${comp.x + 16}" y="${comp.y + comp.height - 14}" fill="${isDark ? '#94a3b8' : '#64748b'}" class="mf-label" font-size="11" font-weight="700" letter-spacing="0.06em">${escapeXml(comp.label)}</text>
  </g>`;
  }

  if (style === 'mitochondria') {
    return `
  <g class="mf-compartment"${compStyleAttr}>
    <rect x="${comp.x}" y="${comp.y}" width="${comp.width}" height="${comp.height}" rx="28"
      fill="url(#mfMito-${ck})" stroke="${stroke}" stroke-width="2.2" />
    <rect x="${comp.x + 7}" y="${comp.y + 7}" width="${comp.width - 14}" height="${comp.height - 14}" rx="22"
      fill="none" stroke="${stroke}" stroke-width="1.1" stroke-dasharray="6 4" opacity="0.7" />
    <text x="${comp.x + 24}" y="${comp.y + 30}" fill="${isDark ? '#cbd5e1' : '#475569'}" class="mf-label" font-size="11.5" font-weight="700" letter-spacing="0.06em">${escapeXml(comp.label)}</text>
  </g>`;
  }

  return `
  <g class="mf-compartment"${compStyleAttr}>
    <rect x="${comp.x}" y="${comp.y}" width="${comp.width}" height="${comp.height}" rx="16"
      fill="${comp.color}55" stroke="${stroke}" stroke-width="1.4"
      ${comp.dashed ? 'stroke-dasharray="7 5"' : ''} />
    <text x="${comp.x + 18}" y="${comp.y + 24}" fill="${isDark ? '#94a3b8' : '#475569'}" class="mf-label" font-size="11" font-weight="700" letter-spacing="0.06em">${escapeXml(comp.label)}</text>
  </g>`;
}

/**
 * Serializes an ImportedSvgLayer into an embedded nested <svg> with scoped CSS + SMIL particles.
 */
function renderImportedSvgLayer(
  layer: ImportedSvgLayer,
  globalSpeed: number,
  svgPathLengths: Record<string, number>
): { css: string; markup: string } {
  const scopeClass = `mf-svg-layer-${layer.id.replace(/[^a-zA-Z0-9]/g, '_')}`;
  const css = buildSvgAnimatorStyles(
    layer.configs,
    svgPathLengths,
    true,
    globalSpeed,
    `.${scopeClass} `
  );

  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitizeSvgMarkup(layer.sanitizedSvg), 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) {
    return { css: '', markup: '' };
  }

  const ns = 'http://www.w3.org/2000/svg';
  const elemMap = new Map(layer.elements.map((e) => [e.uid, e]));

  Object.entries(layer.configs).forEach(([uid, cfg]) => {
    if (!cfg || cfg.effect !== 'particles') return;
    const meta = elemMap.get(uid);
    if (!meta?.pathD) return;
    const domEl = svgEl.querySelector(`[data-mf-id="${uid}"]`);
    if (!domEl || !domEl.parentNode) return;

    const group = doc.createElementNS(ns, 'g');
    if (meta.transform) group.setAttribute('transform', meta.transform);

    const dur = Math.max(0.25, cfg.duration / Math.max(0.1, globalSpeed));
    const count = Math.max(1, Math.min(10, cfg.particleCount || 3));

    for (let i = 0; i < count; i++) {
      const circle = doc.createElementNS(ns, 'circle');
      circle.setAttribute('r', String(cfg.particleSize || 4));
      circle.setAttribute('fill', cfg.color || '#1d4ed8');
      circle.setAttribute('stroke', '#ffffff');
      circle.setAttribute('stroke-width', '1');

      const anim = doc.createElementNS(ns, 'animateMotion');
      anim.setAttribute('dur', `${dur.toFixed(2)}s`);
      anim.setAttribute(
        'begin',
        `${((dur / count) * i + (cfg.delay || 0)).toFixed(2)}s`
      );
      anim.setAttribute('repeatCount', 'indefinite');
      anim.setAttribute('path', meta.pathD);
      if (cfg.reverse) {
        anim.setAttribute('keyPoints', '1;0');
        anim.setAttribute('keyTimes', '0;1');
        anim.setAttribute('calcMode', 'linear');
      }
      circle.appendChild(anim);
      group.appendChild(circle);
    }

    domEl.parentNode.insertBefore(group, domEl.nextSibling);
  });

  svgEl.setAttribute('x', '0');
  svgEl.setAttribute('y', '0');
  svgEl.setAttribute('width', String(layer.width));
  svgEl.setAttribute('height', String(layer.height));
  svgEl.setAttribute('viewBox', layer.viewBox);
  svgEl.setAttribute('class', scopeClass);

  const serializer = new XMLSerializer();
  const innerSvg = serializer.serializeToString(svgEl);
  const cx = layer.width / 2;
  const cy = layer.height / 2;
  const xforms: string[] = [];
  if (layer.rotation) xforms.push(`rotate(${layer.rotation}, ${cx}, ${cy})`);
  if (layer.flipX || layer.flipY) {
    xforms.push(
      `translate(${cx}, ${cy}) scale(${layer.flipX ? -1 : 1}, ${layer.flipY ? -1 : 1}) translate(${-cx}, ${-cy})`
    );
  }
  const opAttr = layer.opacity < 1 ? ` opacity="${layer.opacity}"` : '';
  const glowCss = getGlowCssFilter(
    layer.glowEnabled,
    layer.glowColor || '#39ff14',
    layer.glowRadius ?? 14,
    layer.glowIntensity ?? 0.85
  );
  const glowStyleAttr = glowCss ? ` style="filter: ${glowCss};"` : '';
  const innerWrap =
    xforms.length > 0 || glowStyleAttr
      ? `<g${xforms.length > 0 ? ` transform="${xforms.join(' ')}"` : ''}${glowStyleAttr}>${innerSvg}</g>`
      : innerSvg;
  return {
    css,
    markup: `<g transform="translate(${layer.x}, ${layer.y})"${opAttr}>${innerWrap}</g>`,
  };
}

/**
 * Generates a unified standalone academic animated SVG document containing:
 * compartments, imported animated SVG layers, native edges/particles, and
 * native proteins with dynamic phosphorylation/methylation/dimerization animations.
 */
export function buildStandalonePathwaySvg(
  project: PathwayProject,
  options: PathwayExportOptions
): string {
  const {
    theme,
    mode,
    globalSpeed,
    stepDurationSec = 2.2,
    svgPathLengths = {},
  } = options;
  const bgFill =
    theme === 'transparent'
      ? 'none'
      : theme === 'dark'
      ? '#0f172a'
      : project.canvasBg || '#ffffff';
  const isDark =
    theme === 'dark' ||
    (bgFill !== 'none' && getReadableTextColor(bgFill) === '#ffffff');
  const labelPillBg = isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)';
  const labelPillText = isDark ? '#f1f5f9' : '#1e293b';

  const maxStep = Math.max(
    1,
    ...project.nodes.map((n) => n.step || 1),
    ...project.edges.map((e) => e.step || 1)
  );
  const totalStepLoopSec = Math.max(2, maxStep * stepDurationSec);

  const uniqueColors = Array.from(
    new Set(
      project.edges.map((e) =>
        isDark && e.color === '#1e293b' ? '#cbd5e1' : e.color
      )
    )
  );
  const colorKey = (hex: string) => hex.replace(/[^a-zA-Z0-9]/g, '');

  const markersSvg = uniqueColors
    .map((color) => {
      const k = colorKey(color);
      return `
    <marker id="arrow-${k}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="${color}" />
    </marker>
    <marker id="open-arrow-${k}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 1.5 1.8 L 8.5 5 L 1.5 8.2" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
    <marker id="diamond-${k}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <polygon points="1,5 5,1.5 9,5 5,8.5" fill="${color}" />
    </marker>
    <marker id="circle-${k}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <circle cx="5" cy="5" r="3.4" fill="${color}" />
    </marker>
    <marker id="tbar-${k}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="8" markerHeight="8" orient="auto">
      <line x1="5" y1="0.8" x2="5" y2="9.2" stroke="${color}" stroke-width="2" stroke-linecap="round" />
    </marker>`;
    })
    .join('');

  let stepKeyframesCss = '';
  if (mode === 'steps') {
    for (let s = 1; s <= maxStep; s++) {
      const startPct = (((s - 1) / maxStep) * 100).toFixed(2);
      const endPct = ((s / maxStep) * 100).toFixed(2);
      const fadeInPct = Math.min(100, Number(startPct) + 1.5).toFixed(2);
      stepKeyframesCss += `
    @keyframes mfStep${s} {
      0%, ${startPct}% { opacity: 0.2; }
      ${fadeInPct}%, ${endPct}% { opacity: 1; }
      100% { opacity: 1; }
    }
    .mf-step-${s} {
      animation: mfStep${s} ${totalStepLoopSec.toFixed(2)}s linear infinite;
    }`;
    }
  }

  // Render imported SVG layers
  const importedParts = (project.svgLayers || []).map((layer) =>
    renderImportedSvgLayer(layer, globalSpeed, svgPathLengths)
  );
  const importedCss = importedParts.map((p) => p.css).join('\n');
  const importedMarkup = importedParts.map((p) => p.markup).join('\n');

  const defaultFontFamily =
    project.fontFamily ||
    'Inter, -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif';
  const styleBlock = `
  <style>
    .mf-label { font-family: ${defaultFontFamily}; }
    @keyframes mfDashFlow {
      from { stroke-dashoffset: 0; }
      to { stroke-dashoffset: -28; }
    }
    @keyframes mfPulse {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.035); }
    }
    @keyframes mfHighlight {
      0%, 100% { filter: drop-shadow(0 1px 2px rgba(15,23,42,0.12)); }
      50% { filter: drop-shadow(0 0 7px rgba(29,78,216,0.45)); }
    }
    @keyframes mfFloat {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-3px); }
    }
    @keyframes mfPtmAttach0 {
      0% { transform: translate(22px, -20px) scale(0.72); opacity: 0; }
      10% { opacity: 1; }
      24% { transform: translate(0px, 0px) scale(1.12); opacity: 1; }
      32%, 86% { transform: translate(0px, 0px) scale(1); opacity: 1; }
      97%, 100% { transform: translate(0px, 0px) scale(0.9); opacity: 0; }
    }
    @keyframes mfPtmAttach1 {
      0%, 18% { transform: translate(22px, -20px) scale(0.72); opacity: 0; }
      28% { opacity: 1; }
      44% { transform: translate(0px, 0px) scale(1.12); opacity: 1; }
      52%, 86% { transform: translate(0px, 0px) scale(1); opacity: 1; }
      97%, 100% { transform: translate(0px, 0px) scale(0.9); opacity: 0; }
    }
    @keyframes mfPtmAttach2 {
      0%, 38% { transform: translate(22px, -20px) scale(0.72); opacity: 0; }
      48% { opacity: 1; }
      64% { transform: translate(0px, 0px) scale(1.12); opacity: 1; }
      72%, 86% { transform: translate(0px, 0px) scale(1); opacity: 1; }
      97%, 100% { transform: translate(0px, 0px) scale(0.9); opacity: 0; }
    }
    @keyframes mfPtmDetach0 {
      0%, 14% { transform: translate(0px, 0px) scale(1); opacity: 1; }
      36% { transform: translate(24px, -22px) scale(0.78); opacity: 0.7; }
      46%, 90% { transform: translate(30px, -26px) scale(0.65); opacity: 0; }
      100% { transform: translate(0px, 0px) scale(1); opacity: 1; }
    }
    @keyframes mfPtmDetach1 {
      0%, 34% { transform: translate(0px, 0px) scale(1); opacity: 1; }
      56% { transform: translate(24px, -22px) scale(0.78); opacity: 0.7; }
      66%, 90% { transform: translate(30px, -26px) scale(0.65); opacity: 0; }
      100% { transform: translate(0px, 0px) scale(1); opacity: 1; }
    }
    @keyframes mfPtmDetach2 {
      0%, 54% { transform: translate(0px, 0px) scale(1); opacity: 1; }
      76% { transform: translate(24px, -22px) scale(0.78); opacity: 0.7; }
      86%, 90% { transform: translate(30px, -26px) scale(0.65); opacity: 0; }
      100% { transform: translate(0px, 0px) scale(1); opacity: 1; }
    }
    @keyframes mfDimerLeft {
      0%, 16% { transform: translateX(-16px); }
      48%, 82% { transform: translateX(0px); }
      100% { transform: translateX(-16px); }
    }
    @keyframes mfDimerRight {
      0%, 16% { transform: translateX(16px); }
      48%, 82% { transform: translateX(0px); }
      100% { transform: translateX(16px); }
    }
    @keyframes mfDissociateLeft {
      0%, 24% { transform: translateX(0px); }
      62%, 86% { transform: translateX(-16px); }
      100% { transform: translateX(0px); }
    }
    @keyframes mfDissociateRight {
      0%, 24% { transform: translateX(0px); }
      62%, 86% { transform: translateX(16px); }
      100% { transform: translateX(0px); }
    }
    @keyframes mfVecInteractPulse {
      0%, 62% { opacity: 0; transform: scale(0.96); }
      78% { opacity: 0.9; transform: scale(1.06); }
      100% { opacity: 0; transform: scale(1.16); }
    }
    @keyframes mfVecAbsorb {
      0%, 72% { opacity: 1; transform: scale(1); }
      100% { opacity: 0; transform: scale(0.42); }
    }
    @keyframes lipidBob0 {
      0%, 100% { transform: translate(0px, 0px); }
      50% { transform: translate(1.4px, -1.5px); }
    }
    @keyframes lipidBob1 {
      0%, 100% { transform: translate(0px, -1px); }
      50% { transform: translate(-1.3px, 1.3px); }
    }
    @keyframes lipidBob2 {
      0%, 100% { transform: translate(0.9px, 1px); }
      50% { transform: translate(-1px, -1.4px); }
    }
    .lipid-unit-bob-0 { animation: lipidBob0 2.6s ease-in-out infinite; }
    .lipid-unit-bob-1 { animation: lipidBob1 2.8s ease-in-out infinite; }
    .lipid-unit-bob-2 { animation: lipidBob2 2.4s ease-in-out infinite; }
    .mf-anim-pulse { transform-box: fill-box; transform-origin: center; animation: mfPulse 2.6s ease-in-out infinite; }
    .mf-anim-highlight { animation: mfHighlight 2.6s ease-in-out infinite; }
    .mf-anim-float { transform-box: fill-box; transform-origin: center; animation: mfFloat 3s ease-in-out infinite; }
    ${stepKeyframesCss}
    ${importedCss}
  </style>`;

  const compartmentsSvg = project.compartments
    .map((c) => renderCompartmentSvg(c, isDark))
    .join('');

  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  const edgesSvg = project.edges
    .map((edge) => {
      const eps = resolveEdgeEndpoints(edge, nodeMap);
      if (!eps) return '';
      const { source, target } = eps;

      const geom = computeEdgeGeometry(source, target, edge);
      const activity = getEdgeActivityMultiplier(edge, project.nodes);
      const effSpeed = Math.max(0.05, edge.speed * globalSpeed * activity);
      const durSec = 2.8 / effSpeed;
      const strokeColor =
        isDark && edge.color === '#1e293b' ? '#cbd5e1' : edge.color;
      const beadColor = edge.particleColor || strokeColor;
      const k = colorKey(strokeColor);
      const stepClass = mode === 'steps' ? `mf-step-${edge.step || 1}` : '';

      const resolvedMarkers = resolveEdgeMarkers(edge);
      const markerEnd =
        resolvedMarkers.end === 'none'
          ? undefined
          : `url(#${resolvedMarkers.end}-${k})`;
      const markerStart =
        resolvedMarkers.start === 'none'
          ? undefined
          : `url(#${resolvedMarkers.start}-${k})`;
      const baseDash = resolveEdgeDashArray(edge);
      const showDashAnim =
        activity > 0 && (edge.animation === 'dash' || edge.animation === 'both');
      const showParticles =
        activity > 0 &&
        (edge.animation === 'particles' || edge.animation === 'both');

      const dashDur = (1.5 / effSpeed).toFixed(2);
      const opacity = activity === 0 ? 0.28 : 0.95;

      const particlesSvg = showParticles
        ? Array.from({ length: edge.particleCount })
            .map((_, idx) => {
              const begin = ((durSec / edge.particleCount) * idx).toFixed(2);
              return `
      <circle r="${edge.particleSize}" fill="${beadColor}" stroke="#ffffff" stroke-width="0.9">
        <animateMotion dur="${durSec.toFixed(2)}s" begin="${begin}s" repeatCount="indefinite" path="${geom.d}" />
      </circle>`;
            })
            .join('')
        : '';

      const labelSvg = edge.label
        ? `
      <g transform="translate(${geom.midX.toFixed(1)}, ${(geom.midY - 10).toFixed(1)})">
        <rect x="${-(edge.label.length * 3.3 + 7).toFixed(1)}" y="-9" width="${(edge.label.length * 6.6 + 14).toFixed(1)}" height="18" rx="4" fill="${labelPillBg}" stroke="${isDark ? '#334155' : '#cbd5e1'}" stroke-width="0.8" />
        <text x="0" y="3.2" text-anchor="middle" fill="${labelPillText}" class="mf-label" font-size="10.5" font-weight="600">${escapeXml(edge.label)}</text>
      </g>`
        : '';

      const fadeId = `mfFade-${edge.id.replace(/[^a-zA-Z0-9]/g, '')}`;
      const fadeDef = edge.fadedStart
        ? `<defs><linearGradient id="${fadeId}" gradientUnits="userSpaceOnUse" x1="${geom.startX.toFixed(1)}" y1="${geom.startY.toFixed(1)}" x2="${geom.endX.toFixed(1)}" y2="${geom.endY.toFixed(1)}"><stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.06" /><stop offset="45%" stop-color="${strokeColor}" stop-opacity="0.95" /><stop offset="100%" stop-color="${strokeColor}" stop-opacity="1" /></linearGradient></defs>`
        : '';

      return `
  <g class="${stepClass}" opacity="${opacity}">
    ${fadeDef}
    <path d="${geom.d}" fill="none" stroke="${edge.fadedStart ? `url(#${fadeId})` : strokeColor}" stroke-width="${edge.strokeWidth}"
      stroke-linecap="round" stroke-linejoin="round"
      ${baseDash ? `stroke-dasharray="${baseDash}"` : ''}
      ${markerStart ? `marker-start="${markerStart}"` : ''}
      ${markerEnd ? `marker-end="${markerEnd}"` : ''} />
    ${
      showDashAnim
        ? `<path d="${geom.d}" fill="none" stroke="${beadColor}" stroke-width="${(edge.strokeWidth + 0.3).toFixed(1)}"
      stroke-linecap="round" stroke-dasharray="7 7"
      style="animation: mfDashFlow ${dashDur}s linear infinite;" />`
        : ''
    }
    ${particlesSvg}
    ${labelSvg}
  </g>`;
    })
    .join('');

  const nodesSvg = project.nodes
    .map((node) => {
      if (
        node.role === 'vector' &&
        node.emitterId &&
        node.receptorId &&
        nodeMap.has(node.emitterId) &&
        nodeMap.has(node.receptorId)
      ) {
        return '';
      }
      const stepClass = mode === 'steps' ? `mf-step-${node.step || 1}` : '';
      const animClass =
        node.animation !== 'none' && !node.inhibited
          ? `mf-anim-${node.animation}`
          : '';
      const border = node.inhibited
        ? '#b91c1c'
        : node.borderStyle === 'none'
        ? 'none'
        : node.borderColor || darkenHex(node.color, 0.72);
      const borderW =
        node.borderStyle === 'none'
          ? 0
          : node.borderWidth ?? (node.kind === 'outcome' ? 1.8 : 1.5);
      const borderDash = getBorderDashArray(
        node.borderStyle,
        node.borderDashLength,
        node.borderDashGap
      );
      const dashAttr = borderDash ? ` stroke-dasharray="${borderDash}"` : '';
      const nodeKey = node.id.replace(/[^a-zA-Z0-9]/g, '');
      const hasCustomFill =
        node.fillType &&
        node.fillType !== 'solid' &&
        node.fillType !== 'none' &&
        (node.fillType !== 'image' || Boolean(node.fillImage));
      const fillPaint =
        node.fillType === 'none'
          ? 'none'
          : hasCustomFill
          ? `url(#mfFill-n-${nodeKey})`
          : node.color;
      const fillOpAttr =
        node.fillType === 'none'
          ? ' fill-opacity="0"'
          : node.fillOpacity !== undefined && node.fillOpacity < 1
          ? ` fill-opacity="${node.fillOpacity}"`
          : '';
      const strokeOpAttr =
        node.borderStyle === 'none'
          ? ''
          : node.borderOpacity !== undefined && node.borderOpacity < 1
          ? ` stroke-opacity="${node.borderOpacity}"`
          : '';
      const nodeShape = node.shape || 'auto';
      const isCircuit = isCircuitShape(nodeShape);
      const isBioShape = isBioVectorShape(nodeShape);
      const isComplexShape = isComplexVectorShape(nodeShape);
      const isCustomGraphic =
        (nodeShape === 'custom-image' || nodeShape === 'custom-svg') &&
        Boolean(node.customGraphic);
      const polyPoints = getShapePolygonPoints(nodeShape, node.width, node.height);
      const labelOutsideBottom = isCircuit || isCustomGraphic || isBioShape;
      const rot = node.rotation || 0;
      const sx = node.flipX ? -1 : 1;
      const sy = node.flipY ? -1 : 1;
      const tfAttr =
        rot !== 0 || sx !== 1 || sy !== 1
          ? ` transform="rotate(${rot}) scale(${sx}, ${sy})"`
          : '';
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
      const filterAttr = shadowFilter ? ` style="filter: ${shadowFilter};"` : '';

      const textColor =
        node.textColor ||
        (node.kind === 'receptor' || labelOutsideBottom || node.fillType === 'none'
          ? isDark
            ? '#f1f5f9'
            : '#1e293b'
          : getReadableTextColor(node.color, node.textTone));
      const subTextColor =
        textColor === '#ffffff' ? 'rgba(255,255,255,0.85)' : '#475569';
      const fontSize = node.fontSize || (node.kind === 'outcome' ? 11.5 : 12);
      const fontWeight = getFontWeightNumber(node.fontWeight);
      const fontStyle = node.fontStyle || 'normal';
      const hw = node.width / 2;
      const hh = node.height / 2;

      const evMeta = getMolecularEventMeta(node.molecularEvent);
      const eventDurSec = Math.max(
        0.8,
        (node.eventDuration || 3.2) / Math.max(0.15, globalSpeed)
      );

      let bodySvg = '';
      if (node.kind === 'receptor') {
        bodySvg = renderReceptorNodeSvg(node, border, textColor, eventDurSec);
      } else if (evMeta.isDimer) {
        bodySvg = renderDimerPillNodeSvg(node, border, eventDurSec);
      } else {
        let shapeSvg = '';
        if (nodeShape === 'textbox') {
          shapeSvg =
            node.fillType && node.fillType !== 'none'
              ? `<rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="${node.cornerRadius ?? 4}" fill="${fillPaint}"${fillOpAttr} stroke="${border}"${strokeOpAttr} stroke-width="${borderW}"${dashAttr} />`
              : '';
        } else if (isCustomGraphic && node.customGraphic) {
          shapeSvg = `<image href="${escapeXml(node.customGraphic)}" x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" preserveAspectRatio="xMidYMid meet" />`;
        } else if (isCircuit) {
          shapeSvg = getCircuitShapeSvgMarkup(
            node,
            border === 'none' ? (isDark ? '#e2e8f0' : '#1e293b') : border,
            fillPaint === 'none' ? node.color : fillPaint,
            borderW || 2
          );
        } else if (isComplexShape) {
          shapeSvg = getComplexShapeSvgMarkup(
            node,
            fillPaint,
            border,
            borderW || 1.6,
            node.fillOpacity ?? 1,
            borderDash
          );
        } else if (polyPoints) {
          shapeSvg = `<polygon points="${polyPoints}" fill="${fillPaint}"${fillOpAttr} stroke="${border}"${strokeOpAttr} stroke-width="${borderW}"${dashAttr} stroke-linejoin="round" />`;
        } else if (nodeShape === 'circle') {
          shapeSvg = `<circle cx="0" cy="0" r="${Math.min(hw, hh)}" fill="${fillPaint}"${fillOpAttr} stroke="${border}"${strokeOpAttr} stroke-width="${borderW}"${dashAttr} />`;
        } else if (nodeShape === 'ellipse' || (nodeShape === 'auto' && node.kind === 'outcome')) {
          shapeSvg = `<ellipse cx="0" cy="0" rx="${hw}" ry="${hh}" fill="${fillPaint}"${fillOpAttr} stroke="${border}"${strokeOpAttr} stroke-width="${borderW}"${dashAttr} />`;
        } else if (nodeShape === 'rect') {
          shapeSvg = `<rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="${node.cornerRadius ?? 2}" fill="${fillPaint}"${fillOpAttr} stroke="${border}"${strokeOpAttr} stroke-width="${borderW}"${dashAttr} />`;
        } else if (nodeShape === 'rounded' || (nodeShape === 'auto' && node.kind === 'enzyme')) {
          shapeSvg = `<rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="${node.cornerRadius ?? 9}" fill="${fillPaint}"${fillOpAttr} stroke="${border}"${strokeOpAttr} stroke-width="${borderW}"${dashAttr} />`;
        } else if (
          nodeShape === 'pill' ||
          (nodeShape === 'auto' &&
            (node.kind === 'cofactor' || node.kind === 'regulator'))
        ) {
          shapeSvg = `<rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="${hh}" fill="${fillPaint}"${fillOpAttr} stroke="${border}"${strokeOpAttr} stroke-width="${borderW}"${dashAttr} />`;
        } else {
          shapeSvg = `<rect x="${-hw}" y="${-hh}" width="${node.width}" height="${node.height}" rx="${node.cornerRadius ?? Math.min(hh, 18)}" fill="${fillPaint}"${fillOpAttr} stroke="${border}"${strokeOpAttr} stroke-width="${borderW}"${dashAttr} />`;
        }

        const subtitleText = node.inhibited
          ? 'INHIBIDA (0%)'
          : node.subtitle || '';
        const textY = labelOutsideBottom ? hh + 14 : subtitleText ? -3 : 3.5;
        const subY =
          labelOutsideBottom
            ? hh + 14 + node.label.split('\n').length * fontSize * 1.24
            : node.label.includes('\n')
            ? 16
            : 13;

        const textAlign = labelOutsideBottom ? 'center' : node.textAlign || 'center';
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
        const textDec = getTextDecorationString(
          node.textUnderline,
          node.textStrikethrough
        );

        bodySvg = `
      <g${tfAttr}${filterAttr}>${shapeSvg}</g>
      ${renderMultilineTextSvg(
        node.label,
        textColor,
        fontSize,
        fontWeight,
        textY,
        textX,
        node.fontFamily,
        fontStyle,
        textAlign,
        node.lineHeight ?? 1.24,
        textDec
      )}
      ${
        subtitleText
          ? `<text x="${(labelOutsideBottom ? 0 : zoomLensCx).toFixed(1)}" y="${subY.toFixed(1)}" text-anchor="middle" fill="${node.inhibited ? '#b91c1c' : subTextColor}" class="mf-label" font-size="${Math.max(8.5, fontSize - 2.5)}" font-weight="500"${node.fontFamily ? ` font-family="${escapeXml(node.fontFamily)}"` : ''}>${escapeXml(subtitleText)}</text>`
          : ''
      }`;
      }

      // Dynamic PTM badge (supports Mono/Di/Tri-phosphate chains!) takes priority over static PTM badge
      let ptmBadgeSvg = '';
      if (evMeta.badge && !node.inhibited) {
        const isPhosphateEv =
          node.molecularEvent === 'phosphorylate' ||
          node.molecularEvent === 'dephosphorylate';
        const count = isPhosphateEv ? node.phosphateCount || 1 : 1;
        const st = PTM_STYLE_MAP[evMeta.badge];
        const bx = node.kind === 'receptor' ? 22 : hw - 6;
        const by = node.kind === 'receptor' ? 22 : -hh + 2;
        const spacing = 17;

        const badges = Array.from({ length: count })
          .map((_, idx) => {
            const offsetX = count === 1 ? 0 : (idx - (count - 1)) * spacing;
            const phase =
              evMeta.direction === 'detach' ? count - 1 - idx : idx;
            const animName =
              evMeta.direction === 'detach'
                ? `mfPtmDetach${phase}`
                : `mfPtmAttach${phase}`;
            const linkLine =
              idx > 0
                ? `<line x1="${(-spacing + 8).toFixed(1)}" y1="0" x2="-8" y2="0" stroke="${st.stroke}" stroke-width="2" stroke-linecap="round" />`
                : '';
            return `
        <g transform="translate(${offsetX.toFixed(1)}, 0)">
          <g style="animation: ${animName} ${eventDurSec.toFixed(2)}s ease-in-out infinite;">
            ${linkLine}
            <circle r="9.2" fill="${st.bg}" stroke="${st.stroke}" stroke-width="1.2" />
            <text x="0" y="3.2" text-anchor="middle" fill="${st.text}" class="mf-label" font-size="${st.glyph.length > 1 ? 7.8 : 9.2}" font-weight="700">${escapeXml(st.glyph)}</text>
          </g>
        </g>`;
          })
          .join('');

        ptmBadgeSvg = `
      <g transform="translate(${bx.toFixed(1)}, ${by.toFixed(1)})">${badges}
      </g>`;
      } else if (node.ptm && node.ptm !== 'none') {
        const st = PTM_STYLE_MAP[node.ptm];
        const count = st.count || 1;
        const bx = node.kind === 'receptor' ? 22 : hw - 6;
        const by = node.kind === 'receptor' ? 22 : -hh + 2;
        const spacing = 17;

        const badges = Array.from({ length: count })
          .map((_, idx) => {
            const offsetX = count === 1 ? 0 : (idx - (count - 1)) * spacing;
            const linkLine =
              idx > 0
                ? `<line x1="${(-spacing + 8).toFixed(1)}" y1="0" x2="-8" y2="0" stroke="${st.stroke}" stroke-width="2" stroke-linecap="round" />`
                : '';
            return `
        <g transform="translate(${offsetX.toFixed(1)}, 0)">
          ${linkLine}
          <circle r="9" fill="${st.bg}" stroke="${st.stroke}" stroke-width="1.2" />
          <text x="0" y="3.1" text-anchor="middle" fill="${st.text}" class="mf-label" font-size="${st.glyph.length > 1 ? 7.8 : 9}" font-weight="700">${escapeXml(st.glyph)}</text>
        </g>`;
          })
          .join('');

        ptmBadgeSvg = `
      <g transform="translate(${bx.toFixed(1)}, ${by.toFixed(1)})">${badges}
      </g>`;
      }

      return `
  <g transform="translate(${node.x.toFixed(1)}, ${node.y.toFixed(1)})" class="${stepClass}">
    <g class="${animClass}">
      ${bodySvg}
      ${ptmBadgeSvg}
    </g>
  </g>`;
    })
    .join('');

  // Bound Emisor -> Vector -> Receptor transfers
  const vectorTransfersSvg = project.nodes
    .map((vec) => {
      if (vec.role !== 'vector' || !vec.emitterId || !vec.receptorId) return '';
      const emitter = nodeMap.get(vec.emitterId);
      const receptor = nodeMap.get(vec.receptorId);
      if (!emitter || !receptor) return '';

      const stepClass = mode === 'steps' ? `mf-step-${vec.step || 1}` : '';
      const traj = vec.vectorTrajectory || 'arc';
      const inter = vec.vectorInteraction || 'dock';
      const count = vec.vectorCount || 1;
      const geom = computeVectorTransferPath(emitter, receptor, traj, inter);
      const baseDur = Math.max(
        0.7,
        (vec.eventDuration || 2.8) /
          Math.max(0.15, globalSpeed * (traj === 'burst' ? 1.35 : 1))
      );
      const durStr = `${baseDur.toFixed(2)}s`;
      const strokeC = darkenHex(vec.color, 0.72);
      const textC = getReadableTextColor(vec.color);
      const pillW = Math.max(22, vec.label.length * 7.2 + 10);
      const motionPath = inter === 'catalyze' ? geom.roundTripD : geom.d;
      const interMeta = VECTOR_INTERACTIONS.find((v) => v.id === inter);
      const interColor = interMeta?.color || vec.color;

      const interactSvg =
        !emitter.inhibited && inter === 'activate'
          ? `<ellipse cx="${receptor.x.toFixed(1)}" cy="${receptor.y.toFixed(1)}" rx="${(receptor.width / 2 + 5).toFixed(1)}" ry="${(receptor.height / 2 + 5).toFixed(1)}" fill="none" stroke="${interColor}" stroke-width="2.2" style="transform-box: fill-box; transform-origin: center; animation: mfVecInteractPulse ${durStr} ease-out infinite;" />`
          : !emitter.inhibited && inter === 'inhibit'
          ? `<ellipse cx="${receptor.x.toFixed(1)}" cy="${receptor.y.toFixed(1)}" rx="${(receptor.width / 2 + 4).toFixed(1)}" ry="${(receptor.height / 2 + 4).toFixed(1)}" fill="none" stroke="#b91c1c" stroke-width="2" stroke-dasharray="4 3" style="transform-box: fill-box; transform-origin: center; animation: mfVecInteractPulse ${durStr} ease-out infinite;" />`
          : !emitter.inhibited && inter === 'dock'
          ? `<circle cx="${geom.endX.toFixed(1)}" cy="${geom.endY.toFixed(1)}" r="12" fill="none" stroke="${vec.color}" stroke-width="1.8" style="transform-box: fill-box; transform-origin: center; animation: mfVecInteractPulse ${durStr} ease-out infinite;" />`
          : '';

      const unitsSvg = !emitter.inhibited
        ? Array.from({ length: count })
            .map((_, idx) => {
              const begin = ((baseDur / Math.max(count, 1)) * idx).toFixed(2);
              const shape =
                pillW <= 24
                  ? `<circle r="10.5" fill="${vec.color}" stroke="${strokeC}" stroke-width="1.4" />`
                  : `<rect x="${(-pillW / 2).toFixed(1)}" y="-10" width="${pillW.toFixed(1)}" height="20" rx="10" fill="${vec.color}" stroke="${strokeC}" stroke-width="1.4" />`;
              const innerStyle =
                inter === 'absorb'
                  ? `style="transform-box: fill-box; transform-origin: center; animation: mfVecAbsorb ${durStr} linear ${begin}s infinite;"`
                  : '';
              return `
      <g>
        <g ${innerStyle}>
          ${shape}
          <text x="0" y="3.4" text-anchor="middle" fill="${textC}" class="mf-label" font-size="${vec.label.length > 2 ? 9 : 10}" font-weight="700">${escapeXml(vec.label)}</text>
        </g>
        <animateMotion dur="${durStr}" begin="${begin}s" repeatCount="indefinite" path="${motionPath}" />
      </g>`;
            })
            .join('')
        : '';

      return `
  <g class="${stepClass}" opacity="${emitter.inhibited ? '0.28' : '1'}">
    <path d="${geom.d}" fill="none" stroke="${vec.color}" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.45" />
    ${interactSvg}
    ${unitsSvg}
  </g>`;
    })
    .join('');

  const compartmentDefsSvg = project.compartments
    .map((comp) => {
      const ck = comp.id.replace(/[^a-zA-Z0-9]/g, '');
      const headColor = comp.color || '#e5a957';
      const headStroke = darkenHex(headColor, 0.72);
      const fadeEnd = bgFill === 'none' ? '#ffffff' : bgFill;
      return `
    <linearGradient id="mfCyto-${ck}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${comp.color || '#dfeafa'}" stop-opacity="0.95" />
      <stop offset="60%" stop-color="${comp.color || '#dfeafa'}" stop-opacity="0.42" />
      <stop offset="100%" stop-color="${fadeEnd}" stop-opacity="0.15" />
    </linearGradient>
    <linearGradient id="mfMito-${ck}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${comp.color || '#f7efe5'}" stop-opacity="0.85" />
      <stop offset="100%" stop-color="${fadeEnd}" stop-opacity="0.35" />
    </linearGradient>
    <pattern id="mfLipid-${ck}" x="0" y="0" width="36" height="38" patternUnits="userSpaceOnUse">
      <rect x="0" y="5" width="36" height="28" fill="${headColor}" fill-opacity="0.18" />
      ${[6, 18, 30]
        .map((cx, i) => {
          const fluidDur = (
            2.6 / Math.max(0.25, (comp.membraneFluidSpeed ?? 1) * globalSpeed)
          ).toFixed(2);
          const clsAttr = comp.membraneFluid
            ? ` class="lipid-unit-bob-${i}" style="animation-duration:${fluidDur}s"`
            : '';
          return `<g${clsAttr}>
        <path d="M ${cx - 1.6} 8 C ${cx - 3.2} 12 ${cx - 0.4} 15 ${cx - 1.5} 18.2" fill="none" stroke="${headStroke}" stroke-width="1.05" stroke-linecap="round" opacity="0.72" />
        <path d="M ${cx + 1.6} 8 C ${cx + 3.4} 12.5 ${cx + 0.3} 15 ${cx + 2.1} 18.2" fill="none" stroke="${headStroke}" stroke-width="1.05" stroke-linecap="round" opacity="0.72" />
        <path d="M ${cx - 1.6} 30 C ${cx - 3.2} 26 ${cx - 0.4} 23 ${cx - 1.5} 19.8" fill="none" stroke="${headStroke}" stroke-width="1.05" stroke-linecap="round" opacity="0.72" />
        <path d="M ${cx + 1.6} 30 C ${cx + 3.4} 25.5 ${cx + 0.3} 23 ${cx + 2.1} 19.8" fill="none" stroke="${headStroke}" stroke-width="1.05" stroke-linecap="round" opacity="0.72" />
        <circle cx="${cx}" cy="5.2" r="4.1" fill="${headColor}" stroke="${headStroke}" stroke-width="0.75" />
        <circle cx="${cx - 1.2}" cy="4" r="1.15" fill="#ffffff" fill-opacity="0.58" />
        <circle cx="${cx}" cy="32.8" r="4.1" fill="${headColor}" stroke="${headStroke}" stroke-width="0.75" />
        <circle cx="${cx - 1.2}" cy="31.6" r="1.15" fill="#ffffff" fill-opacity="0.58" />
      </g>`;
        })
        .join('')}
    </pattern>`;
    })
    .join('');

  const customFillDefsSvg = [
    ...project.nodes.map((n) => ({
      key: `n-${n.id.replace(/[^a-zA-Z0-9]/g, '')}`,
      item: n,
      fallback2: darkenHex(n.color, 0.78),
    })),
    ...project.compartments.map((c) => ({
      key: `c-${c.id.replace(/[^a-zA-Z0-9]/g, '')}`,
      item: c,
      fallback2: bgFill === 'none' ? '#ffffff' : bgFill,
    })),
  ]
    .map(({ key, item, fallback2 }) => {
      const ft = item.fillType;
      if (!ft || ft === 'solid' || ft === 'none') return '';
      if (ft === 'linear-gradient') {
        const g = angleToLinearGradientCoords(item.gradientAngle ?? 135);
        const stops = resolveGradientStops(item, fallback2)
          .map(
            (st) =>
              `<stop offset="${st.offset}%" stop-color="${st.color}" stop-opacity="${st.opacity ?? 1}" />`
          )
          .join('\n      ');
        return `
    <linearGradient id="mfFill-${key}" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}">
      ${stops}
    </linearGradient>`;
      }
      if (ft === 'radial-gradient') {
        const ro = getRadialOriginCoords(item.radialOrigin);
        const stops = resolveGradientStops(item, fallback2)
          .map(
            (st) =>
              `<stop offset="${st.offset}%" stop-color="${st.color}" stop-opacity="${st.opacity ?? 1}" />`
          )
          .join('\n      ');
        return `
    <radialGradient id="mfFill-${key}" cx="${ro.cx}" cy="${ro.cy}" r="72%">
      ${stops}
    </radialGradient>`;
      }
      if (ft === 'pattern') {
        const sz = item.patternScale || 12;
        const half = sz / 2;
        const fg = item.gradientColor2 || '#475569';
        const pk = item.patternKind || 'dots';
        const patBody =
          pk === 'dots'
            ? `<circle cx="${half}" cy="${half}" r="${Math.max(1.3, sz * 0.16).toFixed(1)}" fill="${fg}" opacity="0.7" />`
            : pk === 'stripes'
            ? `<path d="M -2 ${sz} L ${sz} -2 M ${half} ${sz + 2} L ${sz + 2} ${half}" stroke="${fg}" stroke-width="${Math.max(1.5, sz * 0.18).toFixed(1)}" opacity="0.55" />`
            : pk === 'horizontal'
            ? `<line x1="0" y1="${half}" x2="${sz}" y2="${half}" stroke="${fg}" stroke-width="${Math.max(1.4, sz * 0.15).toFixed(1)}" opacity="0.55" />`
            : pk === 'vertical'
            ? `<line x1="${half}" y1="0" x2="${half}" y2="${sz}" stroke="${fg}" stroke-width="${Math.max(1.4, sz * 0.15).toFixed(1)}" opacity="0.55" />`
            : pk === 'grid'
            ? `<path d="M ${sz} 0 L 0 0 0 ${sz}" fill="none" stroke="${fg}" stroke-width="${Math.max(1, sz * 0.1).toFixed(1)}" opacity="0.55" />`
            : pk === 'diamonds'
            ? `<path d="M ${half} 1 L ${sz - 1} ${half} L ${half} ${sz - 1} L 1 ${half} Z" fill="none" stroke="${fg}" stroke-width="${Math.max(1, sz * 0.1).toFixed(1)}" opacity="0.55" />`
            : `<path d="M 0 0 L ${sz} ${sz} M ${sz} 0 L 0 ${sz}" stroke="${fg}" stroke-width="${Math.max(1, sz * 0.09).toFixed(1)}" opacity="0.5" />`;
        return `
    <pattern id="mfFill-${key}" width="${sz}" height="${sz}" patternUnits="userSpaceOnUse">
      <rect width="${sz}" height="${sz}" fill="${item.color}" />
      ${patBody}
    </pattern>`;
      }
      if (ft === 'image' && item.fillImage) {
        if (item.fillImageFit === 'tile') {
          return `
    <pattern id="mfFill-${key}" width="48" height="48" patternUnits="userSpaceOnUse">
      <image href="${escapeXml(item.fillImage)}" x="0" y="0" width="48" height="48" preserveAspectRatio="xMidYMid slice" />
    </pattern>`;
        }
        return `
    <pattern id="mfFill-${key}" width="1" height="1" patternContentUnits="objectBoundingBox">
      <image href="${escapeXml(item.fillImage)}" x="0" y="0" width="1" height="1" preserveAspectRatio="${item.fillImageFit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice'}" />
    </pattern>`;
      }
      return '';
    })
    .join('');

  const fr = project.focusRegion;
  const vb = fr
    ? `${fr.x} ${fr.y} ${fr.width} ${fr.height}`
    : `0 0 ${project.canvasWidth} ${project.canvasHeight}`;
  const outW = fr ? fr.width : project.canvasWidth;
  const outH = fr ? fr.height : project.canvasHeight;
  const focusMaskDef = fr && fr.dimOutside
    ? `\n    <mask id="mfFocusMask"><rect x="0" y="0" width="${project.canvasWidth}" height="${project.canvasHeight}" fill="#ffffff" /><rect x="${fr.x}" y="${fr.y}" width="${fr.width}" height="${fr.height}" rx="18" fill="#000000" /></mask>`
    : '';
  const focusOverlay = fr && fr.dimOutside
    ? `\n  <rect x="0" y="0" width="${project.canvasWidth}" height="${project.canvasHeight}" fill="rgba(15,23,42,0.52)" mask="url(#mfFocusMask)" />`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${outW}" height="${outH}">
  <title>${escapeXml(project.name)}</title>
  <defs>${compartmentDefsSvg}${customFillDefsSvg}${markersSvg}${focusMaskDef}
  </defs>
  ${styleBlock}
  ${bgFill !== 'none' ? `<rect x="0" y="0" width="${project.canvasWidth}" height="${project.canvasHeight}" fill="${bgFill}" />` : ''}
  ${compartmentsSvg}
  ${importedMarkup}
  ${edgesSvg}
  ${nodesSvg}
  ${vectorTransfersSvg}${focusOverlay}
</svg>`;
}
