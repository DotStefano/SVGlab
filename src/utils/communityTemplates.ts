import { PathwayProject } from '../types/pathway';
import { parseImportedSvg } from './exportImportedSvg';
import { CommunityTemplateEntry } from './githubIcons';
import { sanitizeSlidesSvg } from './sanitizeSvg';

/**
 * Downloads a community template from SVGlab-icons/Templates and returns it as slides.
 * - `.json`: a saved SVGlab project (`{ slides: [...] }` or a single project).
 * - `.svg`:  an editable figure; it becomes one slide with the SVG as an animatable layer.
 */
export async function loadCommunityTemplate(
  entry: CommunityTemplateEntry
): Promise<PathwayProject[]> {
  const resp = await fetch(entry.url);
  if (!resp.ok) throw new Error('No se pudo descargar la plantilla.');

  const isSvg = entry.kind === 'svg' || /\.svg$/i.test(entry.path);
  if (isSvg) {
    const parsed = parseImportedSvg(await resp.text());
    const pad = 20;
    const project: PathwayProject = {
      id: `slide-${Date.now()}`,
      name: entry.name,
      description: `Plantilla SVG de SVGlab-icons (${entry.path})`,
      canvasWidth: Math.round(parsed.width + pad * 2),
      canvasHeight: Math.round(parsed.height + pad * 2),
      compartments: [],
      svgLayers: [
        {
          id: `svg-layer-${Date.now()}`,
          name: entry.path.split('/').pop() || 'plantilla.svg',
          x: pad,
          y: pad,
          width: parsed.width,
          height: parsed.height,
          viewBox: parsed.viewBox,
          opacity: 1,
          sanitizedSvg: parsed.sanitizedSvg,
          elements: parsed.elements,
          configs: {},
        },
      ],
      nodes: [],
      edges: [],
    };
    return [project];
  }

  const parsed = await resp.json();
  const slides: PathwayProject[] | null =
    parsed && Array.isArray(parsed.slides) && parsed.slides.length > 0
      ? parsed.slides
      : parsed && Array.isArray(parsed.nodes)
      ? [parsed]
      : null;
  if (!slides) throw new Error('Formato JSON de plantilla no válido.');
  return sanitizeSlidesSvg(slides);
}
