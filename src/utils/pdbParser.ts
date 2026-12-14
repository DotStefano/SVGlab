export type PdbRenderStyle = 'ribbon' | 'surface' | 'backbone';
export type PdbColorScheme = 'chain' | 'rainbow' | 'secondary' | 'mono';

export interface PdbAtom {
  serial: number;
  name: string;
  resName: string;
  chain: string;
  resSeq: number;
  x: number;
  y: number;
  z: number;
  element: string;
  ss: 'helix' | 'sheet' | 'coil';
}

export interface ParsedPdbStructure {
  title: string;
  pdbId?: string;
  chains: string[];
  atoms: PdbAtom[];
  totalAtomCount: number;
  radius: number;
}

const CHAIN_COLORS = [
  '#3b82f6', // Blue
  '#ec4899', // Magenta
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#06b6d4', // Cyan
  '#ef4444', // Red
  '#84cc16', // Lime
];

function hslToHex(h: number, s: number, l: number): string {
  const s1 = s / 100;
  const l1 = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s1 * Math.min(l1, 1 - l1);
  const f = (n: number) =>
    l1 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function lightenHex(hex: string, amount = 0.45): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) + (255 - parseInt(clean.slice(0, 2), 16)) * amount));
  const g = Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) + (255 - parseInt(clean.slice(2, 4), 16)) * amount));
  const b = Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) + (255 - parseInt(clean.slice(4, 6), 16)) * amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/**
 * Parses standard RCSB/AlphaFold .pdb text into centered 3D C-alpha/backbone atoms.
 */
export function parsePdbText(text: string, fallbackTitle = 'Proteína PDB'): ParsedPdbStructure {
  const lines = text.split(/\r?\n/);
  const helices: { chain: string; start: number; end: number }[] = [];
  const sheets: { chain: string; start: number; end: number }[] = [];
  let title = '';
  let pdbId: string | undefined;

  const backboneAtoms: PdbAtom[] = [];
  const allAtoms: PdbAtom[] = [];

  for (const line of lines) {
    const rec = line.slice(0, 6).trim();
    if (rec === 'HEADER') {
      const id = line.slice(62, 66).trim();
      if (id) pdbId = id;
    } else if (rec === 'TITLE') {
      const part = line.slice(10).trim();
      if (part) title = title ? `${title} ${part}` : part;
    } else if (rec === 'HELIX') {
      const chain = line.slice(19, 20).trim() || 'A';
      const start = parseInt(line.slice(21, 25).trim(), 10);
      const end = parseInt(line.slice(33, 37).trim(), 10);
      if (!isNaN(start) && !isNaN(end)) helices.push({ chain, start, end });
    } else if (rec === 'SHEET') {
      const chain = line.slice(21, 22).trim() || 'A';
      const start = parseInt(line.slice(22, 26).trim(), 10);
      const end = parseInt(line.slice(33, 37).trim(), 10);
      if (!isNaN(start) && !isNaN(end)) sheets.push({ chain, start, end });
    } else if (rec === 'ATOM' || rec === 'HETATM') {
      const name = line.slice(12, 16).trim();
      const altLoc = line.slice(16, 17).trim();
      if (altLoc && altLoc !== 'A' && altLoc !== '1') continue;
      const resName = line.slice(17, 20).trim();
      if (resName === 'HOH' || resName === 'WAT') continue;
      const chain = line.slice(21, 22).trim() || 'A';
      const resSeq = parseInt(line.slice(22, 26).trim(), 10) || 0;
      const x = parseFloat(line.slice(30, 38).trim());
      const y = parseFloat(line.slice(38, 46).trim());
      const z = parseFloat(line.slice(46, 54).trim());
      if (isNaN(x) || isNaN(y) || isNaN(z)) continue;
      const element = line.slice(76, 78).trim() || name.replace(/[^A-Za-z]/g, '').slice(0, 1) || 'C';
      const serial = parseInt(line.slice(6, 11).trim(), 10) || allAtoms.length + 1;

      const atom: PdbAtom = { serial, name, resName, chain, resSeq, x, y, z, element, ss: 'coil' };
      allAtoms.push(atom);
      if (rec === 'ATOM' && (name === 'CA' || name === 'P')) {
        backboneAtoms.push(atom);
      }
    }
  }

  let selected = backboneAtoms.length >= 4 ? backboneAtoms : allAtoms;
  if (selected.length === 0) {
    throw new Error('No se encontraron átomos válidos (registros ATOM/HETATM) en el archivo PDB.');
  }

  // Downsample ultra-large complexes gracefully so exported SVG stays lightweight & fast
  if (selected.length > 420) {
    const step = Math.ceil(selected.length / 380);
    selected = selected.filter((_, idx) => idx % step === 0);
  }

  // Assign secondary structure
  selected.forEach((a) => {
    if (helices.some((h) => h.chain === a.chain && a.resSeq >= h.start && a.resSeq <= h.end)) {
      a.ss = 'helix';
    } else if (sheets.some((s) => s.chain === a.chain && a.resSeq >= s.start && a.resSeq <= s.end)) {
      a.ss = 'sheet';
    }
  });

  // Center at origin & compute bounding radius
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const a of selected) {
    cx += a.x;
    cy += a.y;
    cz += a.z;
  }
  cx /= selected.length;
  cy /= selected.length;
  cz /= selected.length;

  let maxR = 1;
  const centered = selected.map((a) => {
    const nx = a.x - cx;
    const ny = a.y - cy;
    const nz = a.z - cz;
    const r = Math.hypot(nx, ny, nz);
    if (r > maxR) maxR = r;
    return { ...a, x: nx, y: ny, z: nz };
  });

  const chains = Array.from(new Set(centered.map((a) => a.chain)));
  const cleanTitle = title
    ? title.length > 48
      ? `${title.slice(0, 45)}…`
      : title
    : pdbId || fallbackTitle;

  return {
    title: cleanTitle,
    pdbId,
    chains,
    atoms: centered,
    totalAtomCount: allAtoms.length,
    radius: maxR,
  };
}

/**
 * Generates an instant offline synthetic 3D PDB protein domain (for testing without network).
 */
export function buildDemoPdbStructure(variant: 'kinase' | 'dimer'): ParsedPdbStructure {
  const atoms: PdbAtom[] = [];
  let serial = 1;

  if (variant === 'kinase') {
    // 3-helix bundle + beta hairpin loop (academic kinase domain)
    for (let i = 0; i < 110; i++) {
      let x = 0;
      let y = 0;
      let z = 0;
      let ss: PdbAtom['ss'] = 'coil';
      if (i < 30) {
        // Helix 1
        const t = i * 1.1;
        x = -11 + Math.cos(t) * 3.1;
        y = -14 + i * 0.92;
        z = Math.sin(t) * 3.1;
        ss = 'helix';
      } else if (i < 42) {
        // Connecting loop 1
        const u = (i - 30) / 12;
        x = -11 + u * 11;
        y = 13.6 + Math.sin(u * Math.PI) * 5;
        z = Math.sin(u * Math.PI) * 4;
        ss = 'coil';
      } else if (i < 72) {
        // Helix 2
        const t = (i - 42) * 1.1;
        x = 0 + Math.cos(t) * 3.2;
        y = 13.6 - (i - 42) * 0.92;
        z = 4 + Math.sin(t) * 3.2;
        ss = 'helix';
      } else if (i < 84) {
        // Beta strand
        const u = (i - 72) / 12;
        x = u * 11;
        y = -13.6 + u * 16 + (i % 2 === 0 ? 1.1 : -1.1);
        z = -5 + u * 3;
        ss = 'sheet';
      } else {
        // Helix 3
        const t = (i - 84) * 1.1;
        x = 11 + Math.cos(t) * 3.1;
        y = 2.4 + (i - 84) * 0.72;
        z = -2 + Math.sin(t) * 3.1;
        ss = 'helix';
      }
      atoms.push({
        serial: serial++,
        name: 'CA',
        resName: 'ALA',
        chain: 'A',
        resSeq: i + 1,
        x,
        y,
        z,
        element: 'C',
        ss,
      });
    }
    return {
      title: 'Dominio Quinasa (3D Demo)',
      pdbId: 'DEMO',
      chains: ['A'],
      atoms,
      totalAtomCount: atoms.length * 8,
      radius: 21,
    };
  }

  // Homodimer (Chain A + Chain B intertwined helices)
  for (let c = 0; c < 2; c++) {
    const chain = c === 0 ? 'A' : 'B';
    const sign = c === 0 ? -1 : 1;
    for (let i = 0; i < 65; i++) {
      const t = i * 0.95;
      const u = i / 64;
      const x = sign * (7 + Math.sin(u * Math.PI * 2) * 3.5) + Math.cos(t) * 2.8;
      const y = -16 + u * 32;
      const z = sign * 3.2 * Math.cos(u * Math.PI) + Math.sin(t) * 2.8;
      atoms.push({
        serial: serial++,
        name: 'CA',
        resName: 'LEU',
        chain,
        resSeq: i + 1,
        x,
        y,
        z,
        element: 'C',
        ss: i > 6 && i < 58 ? 'helix' : 'coil',
      });
    }
  }
  return {
    title: 'Dímero Proteico A/B (3D Demo)',
    pdbId: 'DIMER',
    chains: ['A', 'B'],
    atoms,
    totalAtomCount: atoms.length * 8,
    radius: 21,
  };
}

/**
 * Projects a ParsedPdbStructure at (rotX, rotY, rotZ) degrees into a crisp BioRender-style SVG!
 */
export function renderPdbToSvg(
  structure: ParsedPdbStructure,
  opts: {
    rotX: number;
    rotY: number;
    rotZ: number;
    style: PdbRenderStyle;
    colorScheme: PdbColorScheme;
    monoColor?: string;
    size?: number;
  }
): string {
  const size = opts.size || 240;
  const half = size / 2;
  const rx = (opts.rotX * Math.PI) / 180;
  const ry = (opts.rotY * Math.PI) / 180;
  const rz = (opts.rotZ * Math.PI) / 180;

  const cosX = Math.cos(rx), sinX = Math.sin(rx);
  const cosY = Math.cos(ry), sinY = Math.sin(ry);
  const cosZ = Math.cos(rz), sinZ = Math.sin(rz);

  const scale = (size * 0.41) / Math.max(1, structure.radius);
  const chainIndexMap = new Map(structure.chains.map((c, idx) => [c, idx]));

  const projected = structure.atoms.map((a, idx) => {
    // Rotate X
    const y1 = a.y * cosX - a.z * sinX;
    const z1 = a.y * sinX + a.z * cosX;
    const x1 = a.x;
    // Rotate Y
    const x2 = x1 * cosY + z1 * sinY;
    const z2 = -x1 * sinY + z1 * cosY;
    const y2 = y1;
    // Rotate Z
    const x3 = x2 * cosZ - y2 * sinZ;
    const y3 = x2 * sinZ + y2 * cosZ;
    const z3 = z2;

    // Gentle perspective
    const persp = 1 + (z3 / Math.max(12, structure.radius * 3.8));
    const px = half + x3 * scale * persp;
    const py = half - y3 * scale * persp;
    const zNorm = Math.max(0, Math.min(1, (z3 / Math.max(1, structure.radius) + 1) / 2));

    let baseColor = opts.monoColor || '#3b82f6';
    if (opts.colorScheme === 'chain') {
      const ci = chainIndexMap.get(a.chain) || 0;
      baseColor = CHAIN_COLORS[ci % CHAIN_COLORS.length];
    } else if (opts.colorScheme === 'rainbow') {
      const hue = Math.round((idx / Math.max(1, structure.atoms.length - 1)) * 270);
      baseColor = hslToHex(hue, 72, 52);
    } else if (opts.colorScheme === 'secondary') {
      baseColor =
        a.ss === 'helix'
          ? '#d946ef'
          : a.ss === 'sheet'
          ? '#0ea5e9'
          : '#64748b';
    }

    return { atom: a, px, py, z: z3, zNorm, baseColor };
  });

  const elements: { z: number; svg: string }[] = [];

  if (opts.style === 'surface') {
    const baseR = Math.max(5.5, Math.min(13, (size / Math.sqrt(projected.length)) * 0.72));
    projected.forEach((p, idx) => {
      const r = baseR * (0.78 + p.zNorm * 0.34);
      const shaded = shadeHex(p.baseColor, 0.58 + p.zNorm * 0.52);
      const stroke = shadeHex(p.baseColor, 0.42);
      const hi = lightenHex(p.baseColor, 0.58);
      elements.push({
        z: p.z,
        svg: `<g key="${idx}"><circle cx="${p.px.toFixed(1)}" cy="${p.py.toFixed(1)}" r="${r.toFixed(1)}" fill="${shaded}" stroke="${stroke}" stroke-width="0.9" /><circle cx="${(p.px - r * 0.28).toFixed(1)}" cy="${(p.py - r * 0.28).toFixed(1)}" r="${(r * 0.34).toFixed(1)}" fill="${hi}" fill-opacity="0.55" /></g>`,
      });
    });
  } else {
    // Ribbon or Backbone depth-sorted 3D segments
    const isRibbon = opts.style === 'ribbon';
    for (let i = 0; i < projected.length - 1; i++) {
      const a = projected[i];
      const b = projected[i + 1];
      if (a.atom.chain !== b.atom.chain) continue;
      const dist3d = Math.hypot(
        a.atom.x - b.atom.x,
        a.atom.y - b.atom.y,
        a.atom.z - b.atom.z
      );
      // Skip chain breaks
      if (dist3d > 9.5) continue;

      const avgZ = (a.z + b.z) / 2;
      const avgNorm = (a.zNorm + b.zNorm) / 2;
      const wBase = isRibbon
        ? a.atom.ss === 'helix'
          ? 8.8
          : a.atom.ss === 'sheet'
          ? 7.8
          : 4.8
        : 4.2;
      const w = wBase * (0.76 + avgNorm * 0.38);
      const fillCol = shadeHex(a.baseColor, 0.62 + avgNorm * 0.48);
      const outlineCol = shadeHex(a.baseColor, 0.36);
      const highlightCol = lightenHex(a.baseColor, 0.62);

      elements.push({
        z: avgZ,
        svg: `<g><line x1="${a.px.toFixed(1)}" y1="${a.py.toFixed(1)}" x2="${b.px.toFixed(1)}" y2="${b.py.toFixed(1)}" stroke="${outlineCol}" stroke-width="${(w + 2.2).toFixed(1)}" stroke-linecap="round" /><line x1="${a.px.toFixed(1)}" y1="${a.py.toFixed(1)}" x2="${b.px.toFixed(1)}" y2="${b.py.toFixed(1)}" stroke="${fillCol}" stroke-width="${w.toFixed(1)}" stroke-linecap="round" />${
          isRibbon
            ? `<line x1="${(a.px - 0.8).toFixed(1)}" y1="${(a.py - 1.1).toFixed(1)}" x2="${(b.px - 0.8).toFixed(1)}" y2="${(b.py - 1.1).toFixed(1)}" stroke="${highlightCol}" stroke-width="${Math.max(1.2, w * 0.32).toFixed(1)}" stroke-opacity="0.6" stroke-linecap="round" />`
            : ''
        }</g>`,
      });
    }
  }

  elements.sort((a, b) => a.z - b.z);
  const body = elements.map((e) => e.svg).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${body}</svg>`;
}
