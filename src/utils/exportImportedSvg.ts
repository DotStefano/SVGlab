import { ParsedSvgElement, SvgElementAnimConfig } from '../types/svgAnimator';

const DRAWABLE_TAGS = new Set([
  'path',
  'circle',
  'ellipse',
  'rect',
  'polygon',
  'polyline',
  'line',
  'text',
]);

const PATH_LIKE_TAGS = new Set([
  'path',
  'line',
  'polyline',
  'polygon',
  'rect',
  'circle',
  'ellipse',
]);

export interface ParsedSvgResult {
  sanitizedSvg: string;
  viewBox: string;
  width: number;
  height: number;
  elements: ParsedSvgElement[];
  idToUid: Record<string, string>;
}

/**
 * Converts basic SVG geometry primitives to a path `d` string so SMIL `<animateMotion>` can trace them.
 */
function elementToPathD(el: Element): string | undefined {
  const tag = el.tagName.toLowerCase();
  if (tag === 'path') {
    return el.getAttribute('d') || undefined;
  }
  if (tag === 'line') {
    const x1 = el.getAttribute('x1') ?? '0';
    const y1 = el.getAttribute('y1') ?? '0';
    const x2 = el.getAttribute('x2') ?? '0';
    const y2 = el.getAttribute('y2') ?? '0';
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  if (tag === 'polyline' || tag === 'polygon') {
    const pts = (el.getAttribute('points') || '')
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);
    if (pts.length < 4) return undefined;
    let d = `M ${pts[0]} ${pts[1]}`;
    for (let i = 2; i < pts.length - 1; i += 2) {
      d += ` L ${pts[i]} ${pts[i + 1]}`;
    }
    if (tag === 'polygon') d += ' Z';
    return d;
  }
  if (tag === 'rect') {
    const x = parseFloat(el.getAttribute('x') || '0');
    const y = parseFloat(el.getAttribute('y') || '0');
    const w = parseFloat(el.getAttribute('width') || '0');
    const h = parseFloat(el.getAttribute('height') || '0');
    if (w <= 0 || h <= 0) return undefined;
    return `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`;
  }
  if (tag === 'circle') {
    const cx = parseFloat(el.getAttribute('cx') || '0');
    const cy = parseFloat(el.getAttribute('cy') || '0');
    const r = parseFloat(el.getAttribute('r') || '0');
    if (r <= 0) return undefined;
    return `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
  }
  if (tag === 'ellipse') {
    const cx = parseFloat(el.getAttribute('cx') || '0');
    const cy = parseFloat(el.getAttribute('cy') || '0');
    const rx = parseFloat(el.getAttribute('rx') || '0');
    const ry = parseFloat(el.getAttribute('ry') || '0');
    if (rx <= 0 || ry <= 0) return undefined;
    return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
  }
  return undefined;
}

/**
 * Safely parses an SVG string, strips scripts/event handlers, injects `data-mf-id` on drawable elements,
 * and returns metadata for the layer inspector.
 */
export function parseImportedSvg(rawSvg: string): ParsedSvgResult {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
  const parseError = doc.querySelector('parsererror');
  const svgEl = doc.querySelector('svg');

  if (parseError || !svgEl) {
    throw new Error(
      'El archivo o código no es un SVG válido. Verifica que incluya una etiqueta <svg> bien formada.'
    );
  }

  // Strip potentially unsafe nodes & inline handlers
  svgEl.querySelectorAll('script, foreignObject').forEach((el) => el.remove());
  svgEl.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      if (attr.name.toLowerCase().startsWith('on')) {
        el.removeAttribute(attr.name);
      }
    });
  });

  // Ensure viewBox exists
  let viewBox = svgEl.getAttribute('viewBox') || '';
  let width = parseFloat(svgEl.getAttribute('width') || '960') || 960;
  let height = parseFloat(svgEl.getAttribute('height') || '540') || 540;
  if (!viewBox) {
    viewBox = `0 0 ${width} ${height}`;
    svgEl.setAttribute('viewBox', viewBox);
  } else {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every((n) => !Number.isNaN(n))) {
      width = parts[2];
      height = parts[3];
    }
  }

  const elements: ParsedSvgElement[] = [];
  const idToUid: Record<string, string> = {};
  let counter = 0;

  const walk = (node: Element, depth: number) => {
    const tag = node.tagName.toLowerCase();
    if (tag === 'defs' || tag === 'style' || tag === 'title' || tag === 'desc') {
      return;
    }

    if (DRAWABLE_TAGS.has(tag)) {
      const uid = `mf-el-${counter++}`;
      node.setAttribute('data-mf-id', uid);

      const originalId = node.getAttribute('id') || node.getAttribute('data-name');
      if (originalId) {
        idToUid[originalId] = uid;
      }

      const textSnippet =
        tag === 'text' ? (node.textContent || '').trim().slice(0, 26) : '';
      const displayName =
        originalId || (textSnippet ? `Texto: "${textSnippet}"` : `${tag} #${counter}`);

      elements.push({
        uid,
        tag,
        displayName,
        isPathLike: PATH_LIKE_TAGS.has(tag),
        depth,
        fill: node.getAttribute('fill') || 'inherit',
        stroke: node.getAttribute('stroke') || 'none',
        pathD: elementToPathD(node),
        transform: node.getAttribute('transform') || undefined,
      });
    }

    Array.from(node.children).forEach((child) => walk(child, depth + 1));
  };

  Array.from(svgEl.children).forEach((child) => walk(child, 0));

  const serializer = new XMLSerializer();
  const sanitizedSvg = serializer.serializeToString(svgEl);

  return {
    sanitizedSvg,
    viewBox,
    width,
    height,
    elements,
    idToUid,
  };
}

/**
 * Generates CSS rules for both live preview and standalone SVG export.
 */
export function buildSvgAnimatorStyles(
  configs: Record<string, SvgElementAnimConfig>,
  pathLengths: Record<string, number>,
  isPlaying: boolean,
  globalSpeed: number,
  scopePrefix = ''
): string {
  const playState = isPlaying ? 'running' : 'paused';
  const rules: string[] = [
    `
@keyframes mfaDashFlow { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -120; } }
@keyframes mfaDashFlowRev { from { stroke-dashoffset: 0; } to { stroke-dashoffset: 120; } }
@keyframes mfaPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); } }
@keyframes mfaSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes mfaSpinRev { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
@keyframes mfaFloat { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-7px); } }
@keyframes mfaFadeStep { 0%, 15% { opacity: 0.15; } 35%, 85% { opacity: 1; } 100% { opacity: 0.15; } }
`,
  ];

  Object.entries(configs).forEach(([uid, cfg]) => {
    if (!cfg || cfg.effect === 'none') return;
    const selector = `${scopePrefix}[data-mf-id="${uid}"]`;
    const dur = Math.max(0.2, cfg.duration / Math.max(0.1, globalSpeed)).toFixed(2);
    const delay = (cfg.delay || 0).toFixed(2);

    if (cfg.effect === 'draw') {
      const len = Math.max(120, Math.ceil(pathLengths[uid] || 600));
      const kfName = `mfaDraw_${uid.replace(/[^a-zA-Z0-9]/g, '_')}`;
      rules.push(`
@keyframes ${kfName} {
  0% { stroke-dashoffset: ${cfg.reverse ? -len : len}; }
  75%, 100% { stroke-dashoffset: 0; }
}
${selector} {
  stroke-dasharray: ${len};
  stroke-dashoffset: ${len};
  animation: ${kfName} ${dur}s ease-in-out ${delay}s infinite;
  animation-play-state: ${playState};
}`);
    } else if (cfg.effect === 'dash-flow') {
      const dash = cfg.dashLength || 10;
      const animName = cfg.reverse ? 'mfaDashFlowRev' : 'mfaDashFlow';
      rules.push(`
${selector} {
  stroke-dasharray: ${dash} ${Math.max(4, Math.round(dash * 0.7))};
  animation: ${animName} ${dur}s linear ${delay}s infinite;
  animation-play-state: ${playState};
}`);
    } else if (cfg.effect === 'pulse') {
      rules.push(`
${selector} {
  transform-box: fill-box;
  transform-origin: center;
  animation: mfaPulse ${dur}s ease-in-out ${delay}s infinite;
  animation-play-state: ${playState};
}`);
    } else if (cfg.effect === 'glow') {
      const kfName = `mfaGlow_${uid.replace(/[^a-zA-Z0-9]/g, '_')}`;
      const c = cfg.color || '#38bdf8';
      rules.push(`
@keyframes ${kfName} {
  0%, 100% { filter: drop-shadow(0 0 2px ${c}44); }
  50% { filter: drop-shadow(0 0 14px ${c}); }
}
${selector} {
  animation: ${kfName} ${dur}s ease-in-out ${delay}s infinite;
  animation-play-state: ${playState};
}`);
    } else if (cfg.effect === 'spin') {
      const animName = cfg.reverse ? 'mfaSpinRev' : 'mfaSpin';
      rules.push(`
${selector} {
  transform-box: fill-box;
  transform-origin: center;
  animation: ${animName} ${dur}s linear ${delay}s infinite;
  animation-play-state: ${playState};
}`);
    } else if (cfg.effect === 'float') {
      rules.push(`
${selector} {
  transform-box: fill-box;
  transform-origin: center;
  animation: mfaFloat ${dur}s ease-in-out ${delay}s infinite;
  animation-play-state: ${playState};
}`);
    } else if (cfg.effect === 'fade-step') {
      rules.push(`
${selector} {
  animation: mfaFadeStep ${dur}s ease-in-out ${delay}s infinite;
  animation-play-state: ${playState};
}`);
    }
  });

  return rules.join('\n');
}

/**
 * Produces a standalone animated `.svg` string from an imported SVG and element animation configs.
 */
export function buildStandaloneImportedSvg(
  sanitizedSvg: string,
  elements: ParsedSvgElement[],
  configs: Record<string, SvgElementAnimConfig>,
  pathLengths: Record<string, number>,
  globalSpeed: number
): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitizedSvg, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return sanitizedSvg;

  const ns = 'http://www.w3.org/2000/svg';

  // Ensure glow filter in <defs>
  let defs = svgEl.querySelector('defs');
  if (!defs) {
    defs = doc.createElementNS(ns, 'defs');
    svgEl.insertBefore(defs, svgEl.firstChild);
  }
  if (!defs.querySelector('#mfaParticleGlow')) {
    const filter = doc.createElementNS(ns, 'filter');
    filter.setAttribute('id', 'mfaParticleGlow');
    filter.setAttribute('x', '-50%');
    filter.setAttribute('y', '-50%');
    filter.setAttribute('width', '200%');
    filter.setAttribute('height', '200%');
    const blur = doc.createElementNS(ns, 'feGaussianBlur');
    blur.setAttribute('stdDeviation', '2.4');
    blur.setAttribute('result', 'blur');
    const merge = doc.createElementNS(ns, 'feMerge');
    const n1 = doc.createElementNS(ns, 'feMergeNode');
    n1.setAttribute('in', 'blur');
    const n2 = doc.createElementNS(ns, 'feMergeNode');
    n2.setAttribute('in', 'SourceGraphic');
    merge.appendChild(n1);
    merge.appendChild(n2);
    filter.appendChild(blur);
    filter.appendChild(merge);
    defs.appendChild(filter);
  }

  // Inject <style> block
  const styleEl = doc.createElementNS(ns, 'style');
  styleEl.textContent = buildSvgAnimatorStyles(
    configs,
    pathLengths,
    true,
    globalSpeed,
    ''
  );
  svgEl.insertBefore(styleEl, defs.nextSibling);

  // Inject SMIL <animateMotion> particles right after any element configured with 'particles'
  const elemMap = new Map(elements.map((e) => [e.uid, e]));
  Object.entries(configs).forEach(([uid, cfg]) => {
    if (!cfg || cfg.effect !== 'particles') return;
    const meta = elemMap.get(uid);
    if (!meta?.pathD) return;
    const domEl = svgEl.querySelector(`[data-mf-id="${uid}"]`);
    if (!domEl || !domEl.parentNode) return;

    const group = doc.createElementNS(ns, 'g');
    group.setAttribute('data-mf-particles-for', uid);
    if (meta.transform) {
      group.setAttribute('transform', meta.transform);
    }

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
      anim.setAttribute('begin', `${((dur / count) * i + (cfg.delay || 0)).toFixed(2)}s`);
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

  const serializer = new XMLSerializer();
  return `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(svgEl)}`;
}
