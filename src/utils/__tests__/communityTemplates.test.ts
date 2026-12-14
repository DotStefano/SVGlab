// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { loadCommunityTemplate } from '../communityTemplates';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540"><g id="layer"><rect x="10" y="10" width="100" height="50" fill="#abc"/><text x="20" y="40">Paso 1</text></g><script>alert(1)</script></svg>`;

describe('Community templates', () => {
  it('loads an SVG template from SVGlab-icons as one slide with an editable layer', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(svg)));
    const slides = await loadCommunityTemplate({ id: 'x', name: 'Resumen grafico', path: 'Templates/Resumen.svg', url: 'https://example/x.svg', kind: 'svg' });
    expect(slides).toHaveLength(1);
    const layer = slides[0].svgLayers![0];
    expect(layer.width).toBe(960);
    expect(layer.height).toBe(540);
    expect(layer.elements.length).toBeGreaterThan(0);
    expect(layer.sanitizedSvg).not.toContain('script');
    vi.unstubAllGlobals();
  });

  it('still loads saved JSON projects', async () => {
    const proj = { id: 'p', name: 'P', description: '', canvasWidth: 10, canvasHeight: 10, compartments: [], nodes: [], edges: [] };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ slides: [proj, proj] }))));
    const slides = await loadCommunityTemplate({ id: 'y', name: 'P', path: 'Templates/P.json', url: 'https://example/p.json', kind: 'json' });
    expect(slides).toHaveLength(2);
    vi.unstubAllGlobals();
  });
});
