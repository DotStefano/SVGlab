// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { sanitizeSvgFragment, sanitizeSvgMarkup, sanitizeSlidesSvg } from '../sanitizeSvg';

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g1"><stop offset="0%" stop-color="#fff"/></linearGradient><filter id="f"><feDropShadow dx="0" dy="1" stdDeviation="2"/></filter></defs><style>.a{fill:red}</style><g id="grp"><rect data-mf-id="mf-el-0" x="1" y="1" width="9" height="9" fill="url(#g1)" filter="url(#f)"/><text paint-order="stroke">H₂O</text><use href="#grp"/></g></svg>`;

describe('SVG sanitizer', () => {
  it('keeps normal scientific SVG content', () => {
    const out = sanitizeSvgMarkup(icon);
    for (const s of ['linearGradient', 'feDropShadow', 'data-mf-id="mf-el-0"', 'fill="url(#g1)"', 'viewBox="0 0 160 160"', '<style>', 'H₂O', 'href="#grp"', 'paint-order']) {
      expect(out).toContain(s);
    }
  });

  it('removes scripts, event handlers and javascript: links', () => {
    const evil = `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><image href="x" onerror="alert(2)"/><a href="javascript:alert(3)"><rect/></a><foreignObject><img src=x onerror="alert(4)"></foreignObject><animate attributeName="href" to="javascript:alert(5)"/><rect onload="alert(6)" style="background:url(javascript:alert(7))"/></svg>`;
    const out = sanitizeSvgMarkup(evil);
    expect(out).not.toMatch(/script|onerror|onload|javascript:|foreignObject|alert/i);
  });

  it('sanitizes fragments injected into an existing <svg>', () => {
    const out = sanitizeSvgFragment(`<path d="M0 0L1 1" fill="#abc"/><image href="x" onerror="alert(1)"/>`);
    expect(out).toContain('<path');
    expect(out).toContain('fill="#abc"');
    expect(out).not.toContain('onerror');
    expect(sanitizeSvgFragment(`<rect fill="" onmouseover="alert(1)" x="0"/>`)).not.toContain('onmouseover');
  });

  it('cleans imported SVG layers in loaded slides', () => {
    const slides = [{ nodes: [], svgLayers: [{ id: 'l', sanitizedSvg: `<svg xmlns="http://www.w3.org/2000/svg"><rect onclick="alert(1)"/></svg>` }] }];
    const out = sanitizeSlidesSvg(slides);
    expect(out[0].svgLayers[0].sanitizedSvg).not.toContain('onclick');
    expect(out[0].svgLayers[0].sanitizedSvg).toContain('<rect');
  });
});
