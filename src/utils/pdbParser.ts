import type { PdbNodeState } from '../types/pathway';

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
  /** Continuous backbone segment id: atoms are joined only within the same segment */
  seg?: number;
}

export interface ParsedPdbStructure {
  title: string;
  pdbId?: string;
  chains: string[];
  atoms: PdbAtom[];
  totalAtomCount: number;
  /** Residues (C-alpha / P) in the full structure, before thinning for drawing */
  residueCount?: number;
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

/** Max backbone points kept for drawing; larger complexes are thinned along each chain. */
const MAX_DRAWN_ATOMS = 900;

interface SsRange {
  chain: string;
  start: number;
  end: number;
}

/**
 * Shared post-processing for PDB and mmCIF: picks the backbone trace, assigns
 * secondary structure and continuous segments, thins very large structures
 * without breaking the chain, then centres the coordinates.
 */
function finalizeStructure(
  backboneAtoms: PdbAtom[],
  allAtoms: PdbAtom[],
  helices: SsRange[],
  sheets: SsRange[],
  title: string,
  pdbId: string | undefined,
  fallbackTitle: string
): ParsedPdbStructure {
  const useBackbone = backboneAtoms.length >= 4;
  const source = useBackbone ? backboneAtoms : allAtoms;
  if (source.length === 0) {
    throw new Error('No se encontraron átomos válidos (registros ATOM/HETATM) en el archivo.');
  }

  // Secondary structure (from HELIX/SHEET or _struct_conf/_struct_sheet_range)
  source.forEach((a) => {
    if (helices.some((h) => h.chain === a.chain && a.resSeq >= h.start && a.resSeq <= h.end)) {
      a.ss = 'helix';
    } else if (sheets.some((r) => r.chain === a.chain && a.resSeq >= r.start && a.resSeq <= r.end)) {
      a.ss = 'sheet';
    }
  });

  // Continuous segments: a new one starts at a chain change or a real gap.
  let seg = 0;
  source.forEach((a, i) => {
    if (i > 0) {
      const p = source[i - 1];
      const limit = !useBackbone ? 2.2 : a.name === 'P' && p.name === 'P' ? 8.5 : 4.6;
      if (p.chain !== a.chain || Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) > limit) seg++;
    }
    a.seg = seg;
  });

  // Thin very large structures along each segment, always keeping segment ends.
  let selected = source;
  if (source.length > MAX_DRAWN_ATOMS) {
    const step = Math.ceil(source.length / MAX_DRAWN_ATOMS);
    let local = 0;
    selected = source.filter((a, i) => {
      const isFirst = i === 0 || source[i - 1].seg !== a.seg;
      const isLast = i === source.length - 1 || source[i + 1].seg !== a.seg;
      if (isFirst) local = 0;
      const keep = isFirst || isLast || local % step === 0;
      local++;
      return keep;
    });
  }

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
    residueCount: source.length,
    radius: maxR,
  };
}

/** True for the C-alpha of a (possibly modified, e.g. MSE) residue, not a calcium ion. */
function isTraceAtom(name: string, element: string, resName: string, isHet: boolean): boolean {
  if (name === 'CA') return !isHet || (element.toUpperCase() === 'C' && resName !== 'CA');
  if (name === 'P') return !isHet;
  return false;
}

/**
 * Parses standard RCSB/AlphaFold .pdb text into centered 3D C-alpha/backbone atoms.
 * Only the first MODEL of multi-model (NMR) files is used.
 */
export function parsePdbText(text: string, fallbackTitle = 'Proteína PDB'): ParsedPdbStructure {
  const lines = text.split(/\r?\n/);
  const helices: SsRange[] = [];
  const sheets: SsRange[] = [];
  let title = '';
  let pdbId: string | undefined;

  const backboneAtoms: PdbAtom[] = [];
  const allAtoms: PdbAtom[] = [];

  for (const line of lines) {
    const rec = line.slice(0, 6).trim();
    if (rec === 'ENDMDL') break; // first model only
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
      if (resName === 'HOH' || resName === 'WAT' || resName === 'DOD') continue;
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
      if (isTraceAtom(name, element, resName, rec === 'HETATM')) backboneAtoms.push(atom);
    }
  }

  return finalizeStructure(backboneAtoms, allAtoms, helices, sheets, title, pdbId, fallbackTitle);
}

// ---------------------------------------------------------------- mmCIF

const CIF_TOKEN = /'(?:[^']|'(?=\S))*'|"(?:[^"]|"(?=\S))*"|\S+/g;

function cifTokens(line: string): string[] {
  const out = line.match(CIF_TOKEN) || [];
  return out.map((t) =>
    (t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))
      ? t.slice(1, -1)
      : t
  );
}

interface CifTable {
  fields: string[];
  rows: string[][];
}

/**
 * Minimal streaming mmCIF reader: keeps small categories as tables and hands
 * _atom_site rows to a callback so huge files (ribosomes, viruses) stay light.
 */
function readCif(
  text: string,
  onAtom: (row: string[], col: (name: string) => number) => boolean | void
): Map<string, CifTable> {
  const tables = new Map<string, CifTable>();
  const lines = text.split(/\r?\n/);
  let i = 0;
  const readTextField = (): string => {
    // starts at a line beginning with ';'
    let buf = lines[i].slice(1);
    i++;
    while (i < lines.length && !lines[i].startsWith(';')) {
      buf += ' ' + lines[i].trim();
      i++;
    }
    i++; // closing ';'
    return buf.trim();
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed === 'loop_') {
      i++;
      const fields: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('_')) {
        fields.push(lines[i].trim().split(/\s+/)[0]);
        i++;
      }
      if (fields.length === 0) continue;
      const cat = fields[0].split('.')[0];
      const short = fields.map((f) => f.split('.')[1] || f);
      const col = (name: string) => short.indexOf(name);
      const isAtoms = cat === '_atom_site';
      const table: CifTable = { fields: short, rows: [] };
      let pending: string[] = [];
      let stop = false;
      while (i < lines.length) {
        const l = lines[i];
        const t = l.trim();
        if (t === '' || t === '#') {
          i++;
          if (pending.length === 0) break;
          continue;
        }
        if (t === 'loop_' || t.startsWith('_') || t.startsWith('data_')) break;
        if (l.startsWith(';')) {
          pending.push(readTextField());
        } else {
          pending.push(...cifTokens(l));
          i++;
        }
        while (pending.length >= short.length) {
          const row = pending.slice(0, short.length);
          pending = pending.slice(short.length);
          if (isAtoms) {
            if (!stop && onAtom(row, col) === false) stop = true;
          } else {
            table.rows.push(row);
          }
        }
      }
      if (!isAtoms) tables.set(cat, table);
      continue;
    }
    if (trimmed.startsWith('_')) {
      // key-value item: _cat.field value  (value may be on the next line or a ;-block)
      const [key, ...rest] = cifTokens(trimmed);
      let value: string | undefined = rest.length ? rest.join(' ') : undefined;
      i++;
      if (value === undefined && i < lines.length) {
        if (lines[i].startsWith(';')) value = readTextField();
        else {
          value = cifTokens(lines[i]).join(' ');
          i++;
        }
      }
      const [cat, field] = key.split('.');
      if (field) {
        const table = tables.get(cat) || { fields: [], rows: [[]] };
        table.fields.push(field);
        table.rows[0].push(value ?? '');
        tables.set(cat, table);
      }
      continue;
    }
    i++;
  }
  return tables;
}

function cifValue(tables: Map<string, CifTable>, cat: string, field: string): string | undefined {
  const t = tables.get(cat);
  if (!t) return undefined;
  const c = t.fields.indexOf(field);
  const v = c >= 0 ? t.rows[0]?.[c] : undefined;
  return v && v !== '?' && v !== '.' ? v : undefined;
}

function cifRanges(
  tables: Map<string, CifTable>,
  cat: string,
  filter?: (row: string[], col: (f: string) => number) => boolean
): SsRange[] {
  const t = tables.get(cat);
  if (!t) return [];
  const col = (f: string) => t.fields.indexOf(f);
  const cChain = col('beg_auth_asym_id') >= 0 ? col('beg_auth_asym_id') : col('beg_label_asym_id');
  const cStart = col('beg_auth_seq_id') >= 0 ? col('beg_auth_seq_id') : col('beg_label_seq_id');
  const cEnd = col('end_auth_seq_id') >= 0 ? col('end_auth_seq_id') : col('end_label_seq_id');
  if (cChain < 0 || cStart < 0 || cEnd < 0) return [];
  return t.rows
    .filter((r) => !filter || filter(r, col))
    .map((r) => ({ chain: r[cChain], start: parseInt(r[cStart], 10), end: parseInt(r[cEnd], 10) }))
    .filter((r) => !isNaN(r.start) && !isNaN(r.end));
}

/** Parses PDBx/mmCIF text (the format RCSB uses for large structures). First model only. */
export function parseMmcifText(text: string, fallbackTitle = 'Proteína PDB'): ParsedPdbStructure {
  const backboneAtoms: PdbAtom[] = [];
  const allAtoms: PdbAtom[] = [];
  let firstModel: string | null = null;

  const tables = readCif(text, (row, col) => {
    const get = (a: string, b?: string) => {
      let c = col(a);
      if (c < 0 && b) c = col(b);
      return c >= 0 ? row[c] : '';
    };
    const model = get('pdbx_PDB_model_num');
    if (model) {
      if (firstModel === null) firstModel = model;
      else if (model !== firstModel) return false; // later models: stop
    }
    const group = get('group_PDB');
    const alt = get('label_alt_id');
    if (alt && alt !== '.' && alt !== '?' && alt !== 'A' && alt !== '1') return;
    const resName = get('auth_comp_id', 'label_comp_id');
    if (resName === 'HOH' || resName === 'WAT' || resName === 'DOD') return;
    const name = get('auth_atom_id', 'label_atom_id').replace(/"/g, '');
    const chain = get('auth_asym_id', 'label_asym_id') || 'A';
    const resSeq = parseInt(get('auth_seq_id', 'label_seq_id'), 10) || 0;
    const x = parseFloat(get('Cartn_x'));
    const y = parseFloat(get('Cartn_y'));
    const z = parseFloat(get('Cartn_z'));
    if (isNaN(x) || isNaN(y) || isNaN(z)) return;
    const element = get('type_symbol') || name.slice(0, 1) || 'C';
    const serial = parseInt(get('id'), 10) || allAtoms.length + 1;
    const atom: PdbAtom = { serial, name, resName, chain, resSeq, x, y, z, element, ss: 'coil' };
    allAtoms.push(atom);
    if (isTraceAtom(name, element, resName, group === 'HETATM')) backboneAtoms.push(atom);
  });

  if (allAtoms.length === 0) {
    throw new Error('El archivo mmCIF no contiene coordenadas (_atom_site).');
  }

  const helices = cifRanges(tables, '_struct_conf', (r, col) => {
    const c = col('conf_type_id');
    return c < 0 || /^HELX/i.test(r[c]);
  });
  const sheets = cifRanges(tables, '_struct_sheet_range');
  const pdbId = cifValue(tables, '_entry', 'id');
  const title = cifValue(tables, '_struct', 'title') || '';
  return finalizeStructure(backboneAtoms, allAtoms, helices, sheets, title, pdbId, fallbackTitle);
}

/** Detects PDB vs mmCIF and parses either. */
export function parseStructureText(text: string, fallbackTitle = 'Proteína PDB'): ParsedPdbStructure {
  const head = text.slice(0, 4000);
  const isCif = /^\s*data_/m.test(head) || head.includes('_atom_site.') || /\n_atom_site\./.test(text.slice(0, 200000));
  return isCif ? parseMmcifText(text, fallbackTitle) : parsePdbText(text, fallbackTitle);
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
    // Thinner tubes for big structures so helices and strands stay readable
    const widthScale =
      (size / 260) * Math.max(0.32, Math.min(1, Math.sqrt(140 / Math.max(1, projected.length))));
    for (let i = 0; i < projected.length - 1; i++) {
      const a = projected[i];
      const b = projected[i + 1];
      if (a.atom.chain !== b.atom.chain) continue;
      if (a.atom.seg !== undefined && b.atom.seg !== undefined) {
        // Parsed structures: join only within a continuous segment (also after thinning)
        if (a.atom.seg !== b.atom.seg) continue;
      } else {
        const dist3d = Math.hypot(
          a.atom.x - b.atom.x,
          a.atom.y - b.atom.y,
          a.atom.z - b.atom.z
        );
        // Skip chain breaks
        if (dist3d > 9.5) continue;
      }

      const avgZ = (a.z + b.z) / 2;
      const avgNorm = (a.zNorm + b.zNorm) / 2;
      const wBase = isRibbon
        ? a.atom.ss === 'helix'
          ? 8.8
          : a.atom.ss === 'sheet'
          ? 7.8
          : 4.8
        : 4.2;
      const w = wBase * widthScale * (0.76 + avgNorm * 0.38);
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

const SS_CODE: Record<PdbAtom['ss'], number> = { coil: 0, helix: 1, sheet: 2 };
const SS_NAME: PdbAtom['ss'][] = ['coil', 'helix', 'sheet'];

/** Compact, JSON-friendly copy of a structure (stored on the canvas node for re-editing). */
export function packStructure(s: ParsedPdbStructure): Pick<
  PdbNodeState,
  'title' | 'pdbId' | 'chains' | 'residueCount' | 'totalAtomCount' | 'radius' | 'atoms'
> {
  const chainIdx = new Map(s.chains.map((c, i) => [c, i]));
  const atoms: number[] = [];
  s.atoms.forEach((a) => {
    atoms.push(
      Math.round(a.x * 10),
      Math.round(a.y * 10),
      Math.round(a.z * 10),
      chainIdx.get(a.chain) ?? 0,
      SS_CODE[a.ss] ?? 0,
      a.seg ?? chainIdx.get(a.chain) ?? 0
    );
  });
  return {
    title: s.title,
    pdbId: s.pdbId,
    chains: s.chains,
    residueCount: s.residueCount,
    totalAtomCount: s.totalAtomCount,
    radius: Math.round(s.radius * 10) / 10,
    atoms,
  };
}

export function unpackStructure(p: PdbNodeState): ParsedPdbStructure {
  const atoms: PdbAtom[] = [];
  const hasSeg = p.atoms.length % 6 === 0;
  for (let i = 0; hasSeg && i + 5 < p.atoms.length; i += 6) {
    const chain = p.chains[p.atoms[i + 3]] ?? 'A';
    const seg = p.atoms[i + 5];
    atoms.push({
      serial: i / 6 + 1,
      name: 'CA',
      resName: '',
      chain,
      resSeq: i / 6 + 1,
      x: p.atoms[i] / 10,
      y: p.atoms[i + 1] / 10,
      z: p.atoms[i + 2] / 10,
      element: 'C',
      ss: SS_NAME[p.atoms[i + 4]] ?? 'coil',
      seg,
    });
  }
  return {
    title: p.title,
    pdbId: p.pdbId,
    chains: p.chains,
    atoms,
    totalAtomCount: p.totalAtomCount,
    residueCount: p.residueCount,
    radius: p.radius,
  };
}
