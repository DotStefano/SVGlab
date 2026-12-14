import { describe, expect, it } from 'vitest';
import {
  getDemoSpectrum,
  parseDelimitedSpectrum,
  parseJcampSpectrum,
  renderSpectrumToSvg,
} from '../spectrumParser';
import {
  getDemoMolecule2D,
  renderMolecule2DToSvg,
} from '../molecule2d';
import {
  analyzeMoleculeWithOCL,
  applyTemplateToMolecule,
  cleanMolecule2DWithOCL,
  computeAtomChemicalState,
  parseSmilesOfflineWithOCL,
} from '../chemEngine';
import {
  getDemoGeneticMap,
  renderGeneticMapToSvg,
} from '../plasmidRenderer';
import { parsePdbText } from '../pdbParser';
import { parseRichTextLine } from '../textFormat';
import {
  FLUOR_SWATCHES,
  getComplexShapeSvgMarkup,
  getGlowCssFilter,
  getShadowCssFilter,
  getZoomCalloutLensCenterX,
  isComplexVectorShape,
  isZoomCalloutShape,
} from '../shapes';
import { PathwayEdge, PathwayNode, ShapeKind } from '../../types/pathway';
import {
  computeEdgeGeometry,
  resolveEdgeEndpoints,
  snapAngle45,
} from '../geometry';
import { parseGithubRepoUrl } from '../githubIcons';

describe('Spectrum Parser (IR / NMR / UV-Vis / MS)', () => {
  it('parses CSV/TSV spectra and infers IR wavenumber inversion', () => {
    const csv = `Wavenumber (cm-1),Transmittance (%T)\n4000,95\n1750,20\n400,92\n`;
    const parsed = parseDelimitedSpectrum(csv, 'aspirin_ir.csv');
    expect(parsed.kind).toBe('ir');
    expect(parsed.invertX).toBe(true);
    expect(parsed.peakDirection).toBe('down');
    expect(parsed.points).toHaveLength(3);
  });

  it('parses JCAMP-DX XYDATA files cleanly', () => {
    const jdx = [
      '##TITLE=Demo NMR',
      '##DATA TYPE=NMR SPECTRUM',
      '##XUNITS=PPM',
      '##YUNITS=ARBITRARY UNITS',
      '##FIRSTX=0.0',
      '##LASTX=10.0',
      '##XFACTOR=1.0',
      '##YFACTOR=1.0',
      '##NPOINTS=5',
      '##XYDATA=(X++(Y..Y))',
      '0.0 10 25 90 18 5',
      '##END=',
    ].join('\n');
    const parsed = parseJcampSpectrum(jdx, 'demo.jdx');
    expect(parsed.kind).toBe('nmr');
    expect(parsed.invertX).toBe(true);
    expect(parsed.points.length).toBe(5);
  });

  it('renders valid SVG with peaks for demo IR and MS spectra', () => {
    const ir = getDemoSpectrum('ir');
    const out = renderSpectrumToSvg(ir, {
      title: ir.title,
      xLabel: ir.xLabel,
      yLabel: ir.yLabel,
      invertX: true,
      plotStyle: 'line',
      peakDirection: 'down',
      curveColor: '#1e3a8a',
      strokeWidth: 1.8,
      showGrid: true,
      showPeaks: true,
      peakThreshold: 0.35,
      maxPeaks: 6,
    });
    expect(out.svg).toContain('<svg');
    expect(out.svg).toContain('spectrum-trace');
    expect(out.peakCount).toBeGreaterThan(0);
  });
});

describe('2D Chemical Molecule & Genetic Maps', () => {
  it('renders offline 2D molecules into ACS vector SVG', () => {
    const mol = getDemoMolecule2D('aspirin');
    const svg = renderMolecule2DToSvg(mol, {
      colorMode: 'cpk',
      monoColor: '#1e293b',
      bondWidth: 2,
      showAllCarbons: false,
      showTitle: true,
      showFormula: true,
      transparentBg: true,
    });
    expect(svg).toContain('<svg');
    expect(svg).toContain('molecule-bonds');
    expect(svg).toContain('molecule-atoms');
  });

  it('renders circular plasmids and linear operons cleanly', () => {
    const puc = renderGeneticMapToSvg(getDemoGeneticMap('puc19'));
    const lac = renderGeneticMapToSvg(getDemoGeneticMap('lac-operon'));
    expect(puc).toContain('plasmid-features');
    expect(lac).toContain('operon-features');
  });

  it('enforces real chemical valence rules and fuses aromatic rings', () => {
    // Pentavalent carbon must trigger valence error
    const badC = computeAtomChemicalState(
      { id: 1, element: 'C', x: 0, y: 0 },
      [
        { from: 1, to: 2, order: 2 },
        { from: 1, to: 3, order: 2 },
        { from: 1, to: 4, order: 1 },
      ]
    );
    expect(badC.valenceError).toBe(true);

    // Pentavalent phosphate phosphorus (O=P(O)(O)O) is chemically valid with 0 implicit H
    const goodP = computeAtomChemicalState(
      { id: 1, element: 'P', x: 0, y: 0 },
      [
        { from: 1, to: 2, order: 2 },
        { from: 1, to: 3, order: 1 },
        { from: 1, to: 4, order: 1 },
        { from: 1, to: 5, order: 1 },
      ]
    );
    expect(goodP.valenceError).toBe(false);
    expect(goodP.implicitH).toBe(0);

    // Fuse benzene onto a benzene bond -> 10-carbon naphthalene with 11 bonds
    const benz = applyTemplateToMolecule([], [], 'benzene', {
      type: 'empty',
      x: 200,
      y: 200,
    });
    expect(benz.atoms).toHaveLength(6);
    expect(benz.bonds).toHaveLength(6);
    const naph = applyTemplateToMolecule(benz.atoms, benz.bonds, 'benzene', {
      type: 'bond',
      bondIndex: 0,
    });
    expect(naph.atoms).toHaveLength(10);
    expect(naph.bonds).toHaveLength(11);
  });

  it('analyzes chiral SMILES offline with OpenChemLib (CIP R/S, cLogP, TPSA, Clean 2D)', async () => {
    const ala = await parseSmilesOfflineWithOCL('C[C@H](N)C(=O)O', 'L-Alanina');
    expect(ala.atoms.length).toBe(6);
    const report = await analyzeMoleculeWithOCL(ala);
    expect(report).not.toBeNull();
    expect(report!.formula).toBe('C3H7NO2');
    expect(report!.molecularWeight).toBeCloseTo(89.09, 1);
    expect(report!.stereoCenters).toBe(1);
    expect(Object.values(report!.stereoLabels.atomCIP)).toContain('S');
    expect(report!.tpsa).toBeGreaterThan(60);

    const cleaned = await cleanMolecule2DWithOCL(ala);
    expect(cleaned.atoms.length).toBe(6);
    const svg = renderMolecule2DToSvg(cleaned, {
      colorMode: 'cpk',
      monoColor: '#1e293b',
      bondWidth: 2,
      showAllCarbons: false,
      showTitle: true,
      showFormula: true,
      transparentBg: true,
      showStereoLabels: true,
      stereoLabels: report!.stereoLabels,
    });
    expect(svg).toContain('molecule-stereo');
    expect(svg).toContain('(S)');
  });
});

describe('PDB Parser, Rich Scientific Text & Fluor Glow', () => {
  it('parses minimal PDB ATOM records', () => {
    const pdb = [
      'HEADER    TEST PROTEIN',
      'ATOM      1  CA  ALA A   1      10.000  10.000  10.000  1.00 20.00           C',
      'ATOM      2  CA  GLY A   2      13.800  10.500  10.000  1.00 20.00           C',
      'ATOM      3  CA  LEU A   3      17.400  11.000  11.200  1.00 20.00           C',
      'END',
    ].join('\n');
    const parsed = parsePdbText(pdb, 'Test');
    expect(parsed.atoms.length).toBe(3);
    expect(parsed.chains).toContain('A');
  });

  it('parses scientific subscript and superscript notation', () => {
    const runs = parseRichTextLine('Ca^{2+} + H_{2}O');
    expect(runs.some((r) => r.script === 'sup' && r.text === '2+')).toBe(true);
    expect(runs.some((r) => r.script === 'sub' && r.text === '2')).toBe(true);
  });

  it('generates multi-layer neon fluor glow filters', () => {
    expect(FLUOR_SWATCHES.length).toBeGreaterThanOrEqual(10);
    const glow = getGlowCssFilter(true, '#39ff14', 16, 0.9);
    expect(glow).toContain('drop-shadow');
    const combined = getShadowCssFilter('soft', '#0f172a', 8, 0.25, {
      enabled: true,
      color: '#00f5ff',
      radius: 14,
      intensity: 0.85,
    });
    expect(combined).toContain('rgba(0, 245, 255');
  });

  it('parses GitHub repository URLs and subfolders', () => {
    expect(parseGithubRepoUrl('DotStefano/SVGlab-icons')).toEqual({
      repo: 'DotStefano/SVGlab-icons',
      subfolder: undefined,
    });
    expect(
      parseGithubRepoUrl('https://github.com/duerrsimon/bioicons/tree/main/static/icons')
    ).toEqual({
      repo: 'duerrsimon/bioicons',
      subfolder: 'static/icons',
    });
  });

  it('renders all 12 scientific zoom callout shapes with valid tangent geometry', () => {
    const callouts: ShapeKind[] = [
      'callout-zoom-cone-circle',
      'callout-zoom-point-circle',
      'callout-zoom-point-circle-center',
      'callout-zoom-circle-circle',
      'callout-zoom-circle-circle-shaded',
      'callout-zoom-cone-square',
      'callout-zoom-point-square',
      'callout-zoom-square-square',
      'callout-zoom-point-rounded',
      'callout-pin-circle',
      'callout-pin-square',
      'callout-pin-bent-circle',
    ];
    for (const shape of callouts) {
      expect(isZoomCalloutShape(shape)).toBe(true);
      expect(isComplexVectorShape(shape)).toBe(true);
      const node = {
        id: `test-${shape}`,
        kind: 'shape',
        shape,
        label: '',
        x: 0,
        y: 0,
        width: 220,
        height: 132,
        color: '#ffffff',
        borderColor: '#334155',
        step: 1,
        animation: 'none',
      } as PathwayNode;
      const svg = getComplexShapeSvgMarkup(node, '#ffffff', '#334155', 1.6, 1);
      expect(svg).toContain('<g>');
      expect(svg).not.toContain('NaN');
      expect(getZoomCalloutLensCenterX(shape, 220, 132)).toBeGreaterThan(0);
    }
  });

  it('computes geometry for free-standing lines and 45-degree angle snapping', () => {
    const freeEdge: PathwayEdge = {
      id: 'free-1',
      sourceId: '',
      targetId: '',
      sourcePoint: { x: 100, y: 120 },
      targetPoint: { x: 340, y: 200 },
      kind: 'irreversible',
      lineStyle: 'straight',
      curveOffset: 0,
      color: '#1e293b',
      strokeWidth: 2,
      animation: 'none',
      particleCount: 0,
      particleSize: 3,
      speed: 1,
      step: 1,
    };
    const eps = resolveEdgeEndpoints(freeEdge, new Map());
    expect(eps).not.toBeNull();
    expect(eps!.source.isFree).toBe(true);
    expect(eps!.target.isFree).toBe(true);
    const geom = computeEdgeGeometry(eps!.source, eps!.target, freeEdge);
    expect(geom.startX).toBe(100);
    expect(geom.startY).toBe(120);
    expect(geom.endX).toBe(340);
    expect(geom.endY).toBe(200);
    expect(geom.d).toContain('M 100.0 120.0 L 340.0 200.0');

    const snappedH = snapAngle45(100, 100, 220, 112);
    expect(snappedH.y).toBe(100);
    const snappedDiag = snapAngle45(0, 0, 100, 92);
    expect(Math.abs(snappedDiag.x - snappedDiag.y)).toBeLessThanOrEqual(1);
  });
});
