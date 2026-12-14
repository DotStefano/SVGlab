import DOMPurify from 'dompurify';

/**
 * Central SVG sanitizer.
 *
 * Every piece of SVG markup that reaches the DOM through innerHTML / importNode,
 * or that is written into an exported file, must pass through here. Project
 * files (.json), community templates, cloud projects and autosave can all carry
 * SVG written by someone else, so markup is cleaned again at render time and
 * not only when it was first imported.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

// DOMPurify's allow-lists are lowercase. In XML mode names keep their case, so the
// camelCase SVG names have to be listed explicitly.
const CAMEL_TAGS = [
  'linearGradient', 'radialGradient', 'clipPath', 'textPath', 'animateTransform', 'animateMotion',
  'feBlend', 'feColorMatrix', 'feComponentTransfer', 'feComposite', 'feConvolveMatrix',
  'feDiffuseLighting', 'feDisplacementMap', 'feDistantLight', 'feDropShadow', 'feFlood',
  'feFuncA', 'feFuncB', 'feFuncG', 'feFuncR', 'feGaussianBlur', 'feImage', 'feMerge',
  'feMergeNode', 'feMorphology', 'feOffset', 'fePointLight', 'feSpecularLighting',
  'feSpotLight', 'feTile', 'feTurbulence',
];
const CAMEL_ATTRS = [
  'viewBox', 'preserveAspectRatio', 'gradientUnits', 'gradientTransform', 'spreadMethod',
  'patternUnits', 'patternContentUnits', 'patternTransform', 'clipPathUnits', 'maskUnits',
  'maskContentUnits', 'filterUnits', 'primitiveUnits', 'stdDeviation', 'markerWidth',
  'markerHeight', 'markerUnits', 'refX', 'refY', 'textLength', 'lengthAdjust', 'startOffset',
  'baseFrequency', 'numOctaves', 'stitchTiles', 'kernelMatrix', 'kernelUnitLength',
  'specularExponent', 'specularConstant', 'diffuseConstant', 'surfaceScale', 'tableValues',
  'xChannelSelector', 'yChannelSelector', 'pathLength', 'attributeName', 'attributeType',
  'repeatCount', 'repeatDur', 'keyTimes', 'keySplines', 'keyPoints', 'calcMode',
  'limitingConeAngle', 'pointsAtX', 'pointsAtY', 'pointsAtZ', 'edgeMode', 'targetX', 'targetY',
  'requiredFeatures', 'systemLanguage',
];

const PURIFY_CONFIG = {
  USE_PROFILES: { svg: true, svgFilters: true },
  // Keep our own data-mf-id markers and the editing ids used by the animator.
  ALLOW_DATA_ATTR: true,
  // Inline <style> is used by imported scientific SVGs and the animator.
  ADD_TAGS: ['style', 'use', ...CAMEL_TAGS],
  ADD_ATTR: ['role', 'xlink:href', 'href', 'paint-order', 'vector-effect', ...CAMEL_ATTRS],
  FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'embed', 'object'],
};

// XML parsing keeps camelCase SVG names (feDropShadow, linearGradient…) that the
// HTML parser would otherwise lowercase and break. Used when the markup is well-formed.
const XML_CONFIG = { ...PURIFY_CONFIG, PARSER_MEDIA_TYPE: 'application/xhtml+xml' as const };

function isWellFormedXml(markup: string): boolean {
  try {
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    return !doc.querySelector('parsererror');
  } catch {
    return false;
  }
}

let hooksInstalled = false;

function installHooks(): void {
  if (hooksInstalled) return;
  hooksInstalled = true;
  // Only allow local fragment refs or data: images in href attributes.
  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    const name = data.attrName.toLowerCase();
    if (name === 'href' || name === 'xlink:href') {
      const v = data.attrValue.trim().toLowerCase();
      const ok =
        v.startsWith('#') ||
        v.startsWith('data:image/png') ||
        v.startsWith('data:image/jpeg') ||
        v.startsWith('data:image/webp') ||
        v.startsWith('data:image/gif') ||
        v.startsWith('https://') ||
        v.startsWith('http://');
      if (!ok) data.keepAttr = false;
    }
    // Strip CSS that can pull in javascript: or expressions.
    if (name === 'style' && /javascript:|expression\s*\(|@import/i.test(data.attrValue)) {
      data.keepAttr = false;
    }
  });
  DOMPurify.addHook('uponSanitizeElement', (node, data) => {
    // <animate>/<set> must not rewrite links or event handlers.
    const tag = (data.tagName || '').toLowerCase();
    if (['animate', 'set', 'animatetransform', 'animatemotion'].includes(tag)) {
      const el = node as Element;
      const target = (el.getAttribute?.('attributeName') || '').toLowerCase();
      const values = `${el.getAttribute?.('to') || ''} ${el.getAttribute?.('values') || ''} ${el.getAttribute?.('from') || ''}`;
      if (target.includes('href') || target.startsWith('on') || /javascript:/i.test(values)) {
        el.parentNode?.removeChild(el);
        return;
      }
    }
    if (data.tagName === 'style' && node.textContent) {
      if (/javascript:|expression\s*\(|@import/i.test(node.textContent)) {
        node.textContent = '';
      }
    }
  });
}

/** Sanitize a complete `<svg>…</svg>` document string. Returns '' if nothing safe is left. */
export function sanitizeSvgMarkup(svg: string): string {
  if (!svg) return '';
  installHooks();
  const config = isWellFormedXml(svg) ? XML_CONFIG : PURIFY_CONFIG;
  const clean = DOMPurify.sanitize(svg, config) as unknown as string;
  return typeof clean === 'string' ? clean : String(clean);
}

/**
 * Sanitize SVG child markup that will be injected into an existing `<svg>`
 * (e.g. `<svg dangerouslySetInnerHTML>`). It is wrapped in an <svg> so that
 * DOMPurify parses it in the SVG namespace, then unwrapped.
 */
const fragmentCache = new Map<string, string>();
const FRAGMENT_CACHE_MAX = 600;

export function sanitizeSvgFragment(fragment: string): string {
  if (!fragment) return '';
  const hit = fragmentCache.get(fragment);
  if (hit !== undefined) return hit;
  const out = sanitizeFragmentUncached(fragment);
  if (fragmentCache.size >= FRAGMENT_CACHE_MAX) {
    const first = fragmentCache.keys().next().value;
    if (first !== undefined) fragmentCache.delete(first);
  }
  fragmentCache.set(fragment, out);
  return out;
}

function sanitizeFragmentUncached(fragment: string): string {
  const wrapped = sanitizeSvgMarkup(`<svg xmlns="${SVG_NS}">${fragment}</svg>`);
  const m = wrapped.match(/^<svg[^>]*>([\s\S]*)<\/svg>\s*$/);
  if (m) return m[1];
  return /^<svg[^>]*\/>\s*$/.test(wrapped) ? '' : wrapped;
}

/** Sanitize the imported-SVG layers of a list of slides loaded from outside (file, template, cloud, autosave). */
export function sanitizeSlidesSvg<T>(slides: T): T {
  if (!Array.isArray(slides)) return slides;
  return slides.map((slide) => {
    const s = slide as unknown as { svgLayers?: { sanitizedSvg?: string }[] };
    if (!s || !Array.isArray(s.svgLayers)) return slide;
    return {
      ...s,
      svgLayers: s.svgLayers.map((layer) =>
        layer && typeof layer.sanitizedSvg === 'string'
          ? { ...layer, sanitizedSvg: sanitizeSvgMarkup(layer.sanitizedSvg) }
          : layer
      ),
    };
  }) as unknown as T;
}
