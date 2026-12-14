import { PathwayProject } from '../types/pathway';
import { DEFAULT_SVG_ANIM_CONFIG, SvgElementAnimConfig } from '../types/svgAnimator';
import { parseImportedSvg } from '../utils/exportImportedSvg';
import { SAMPLE_BIO_SVG, SAMPLE_BIO_SVG_PRESETS } from './sampleSvg';

/**
 * Builds a unified academic figure combining an imported animated SVG diagram
 * (Electron Transport Chain) with native editable metabolic nodes & PTM events.
 */
export function buildRespirationUnifiedTemplate(): PathwayProject {
  const parsed = parseImportedSvg(SAMPLE_BIO_SVG);
  const configs: Record<string, SvgElementAnimConfig> = {};
  Object.entries(SAMPLE_BIO_SVG_PRESETS).forEach(([origId, preset]) => {
    const uid = parsed.idToUid[origId];
    if (uid) {
      configs[uid] = { ...DEFAULT_SVG_ANIM_CONFIG, ...preset };
    }
  });

  return {
    id: 'template-respiration-svg',
    name: 'Fosforilación Oxidativa (SVG Importado + Nodos Nativos)',
    description:
      'Ejemplo unificado: diagrama SVG importado con flujo de electrones/protones animados junto con nodos nativos editables y fosforilación de ADP → ATP.',
    canvasWidth: 1240,
    canvasHeight: 740,
    compartments: [],
    svgLayers: [
      {
        id: 'svg-layer-etc',
        name: 'Cadena_Respiratoria.svg',
        x: 60,
        y: 36,
        width: 960,
        height: 520,
        viewBox: parsed.viewBox,
        opacity: 1,
        sanitizedSvg: parsed.sanitizedSvg,
        elements: parsed.elements,
        configs,
      },
    ],
    nodes: [
      {
        id: 'ox-krebs-in',
        kind: 'metabolite',
        label: 'Ciclo de Krebs',
        subtitle: 'Aporte NADH / FADH₂',
        x: 215,
        y: 635,
        width: 162,
        height: 48,
        color: '#c7e3f4',
        step: 1,
        animation: 'none',
      },
      {
        id: 'ox-atp-synth',
        kind: 'metabolite',
        label: 'ADP → ATP',
        subtitle: 'Trifosfato (3P)',
        x: 892,
        y: 635,
        width: 164,
        height: 50,
        color: '#f5e1b8',
        molecularEvent: 'phosphorylate',
        phosphateCount: 3,
        eventDuration: 3.4,
        step: 2,
        animation: 'none',
      },
      {
        id: 'ox-outcome',
        kind: 'outcome',
        label: 'Síntesis de ATP\n(~30–32 ATP / Glucosa)',
        x: 1110,
        y: 375,
        width: 190,
        height: 82,
        color: '#f4f0cc',
        borderColor: '#8d7d3d',
        step: 3,
        animation: 'none',
      },
    ],
    edges: [
      {
        id: 'ox-e1',
        sourceId: 'ox-krebs-in',
        targetId: 'ox-atp-synth',
        kind: 'indirect',
        label: 'Fuerza protón-motriz (Δp)',
        curveOffset: 0,
        color: '#334155',
        particleColor: '#1d4ed8',
        strokeWidth: 1.7,
        animation: 'particles',
        particleCount: 3,
        particleSize: 3.3,
        speed: 0.95,
        step: 2,
      },
      {
        id: 'ox-e2',
        sourceId: 'ox-atp-synth',
        targetId: 'ox-outcome',
        kind: 'irreversible',
        curveOffset: 24,
        color: '#1e293b',
        particleColor: '#b45309',
        strokeWidth: 1.9,
        animation: 'particles',
        particleCount: 2,
        particleSize: 3.3,
        speed: 1.0,
        step: 3,
      },
    ],
  };
}
