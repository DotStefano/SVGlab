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
  getDemoGeneticMap,
  renderGeneticMapToSvg,
} from '../plasmidRenderer';
import { parsePdbText } from '../pdbParser';
import { parseRichTextLine } from '../textFormat';
import {
  FLUOR_SWATCHES,
  getGlowCssFilter,
  getShadowCssFilter,
} from '../shapes';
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
});
