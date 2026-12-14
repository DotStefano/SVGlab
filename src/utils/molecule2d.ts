export interface MoleculeAtom {
  id: number;
  element: string;
  x: number;
  y: number;
  charge?: number;
}

export interface MoleculeBond {
  from: number;
  to: number;
  order: 1 | 2 | 3;
  /** Stereochemistry wedge for single bonds: 'up' (solid wedge) or 'down' (hashed wedge) */
  stereo?: 'none' | 'up' | 'down';
}

export interface ParsedMolecule2D {
  name: string;
  formula?: string;
  cid?: number;
  atoms: MoleculeAtom[];
  bonds: MoleculeBond[];
  source: 'pubchem' | 'demo' | 'sketch';
}

export interface MoleculeStereoLabels {
  atomCIP: Record<number, 'R' | 'S'>;
  bondCIP: Record<string, 'E' | 'Z'>;
}

export interface MoleculeRenderOptions {
  colorMode: 'cpk' | 'mono';
  monoColor: string;
  bondWidth: number;
  showAllCarbons: boolean;
  showTitle: boolean;
  showFormula: boolean;
  transparentBg: boolean;
  showStereoLabels?: boolean;
  stereoLabels?: MoleculeStereoLabels | null;
}

const ELEMENT_SYMBOL: Record<number, string> = {
  1: 'H', 5: 'B', 6: 'C', 7: 'N', 8: 'O', 9: 'F',
  11: 'Na', 12: 'Mg', 14: 'Si', 15: 'P', 16: 'S', 17: 'Cl',
  19: 'K', 20: 'Ca', 26: 'Fe', 30: 'Zn', 35: 'Br', 53: 'I',
};

const CPK_COLORS: Record<string, string> = {
  C: '#1e293b',
  H: '#64748b',
  O: '#dc2626',
  N: '#2563eb',
  P: '#ea580c',
  S: '#ca8a04',
  F: '#16a34a',
  Cl: '#15803d',
  Br: '#991b1b',
  I: '#7e22ce',
  B: '#d97706',
  Fe: '#b45309',
  Mg: '#059669',
  Zn: '#4f46e5',
};

const STANDARD_VALENCE: Record<string, number> = {
  C: 4,
  N: 3,
  O: 2,
  S: 2,
  P: 3,
  F: 1,
  Cl: 1,
  Br: 1,
  I: 1,
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface PubChemCompoundJson {
  PC_Compounds?: Array<{
    id?: { id?: { cid?: number } };
    atoms?: { aid?: number[]; element?: number[]; charge?: Array<{ aid: number; value: number }> };
    bonds?: { aid1?: number[]; aid2?: number[]; order?: number[] };
    coords?: Array<{
      aid?: number[];
      conformers?: Array<{ x?: number[]; y?: number[] }>;
    }>;
    props?: Array<{
      urn?: { label?: string; name?: string };
      value?: { sval?: string };
    }>;
  }>;
}

export function parsePubChemRecordJson(
  json: PubChemCompoundJson,
  fallbackName: string
): ParsedMolecule2D {
  const comp = json.PC_Compounds?.[0];
  if (!comp || !comp.atoms?.aid || !comp.atoms?.element) {
    throw new Error('No se encontraron átomos en la respuesta de PubChem.');
  }

  const aids = comp.atoms.aid;
  const elements = comp.atoms.element;
  const charges = new Map<number, number>();
  (comp.atoms.charge || []).forEach((ch) => charges.set(ch.aid, ch.value));

  const conf = comp.coords?.[0]?.conformers?.[0];
  const coordAids = comp.coords?.[0]?.aid || aids;
  const xs = conf?.x || [];
  const ys = conf?.y || [];
  const coordMap = new Map<number, { x: number; y: number }>();
  coordAids.forEach((aid, idx) => {
    coordMap.set(aid, { x: xs[idx] ?? 0, y: ys[idx] ?? 0 });
  });

  // Skip explicit hydrogens bonded to carbon for clean academic skeletal diagrams
  const atoms: MoleculeAtom[] = [];
  const keptIds = new Set<number>();
  aids.forEach((aid, idx) => {
    const el = ELEMENT_SYMBOL[elements[idx]] || 'C';
    if (el === 'H') return;
    const pt = coordMap.get(aid) || { x: 0, y: 0 };
    atoms.push({
      id: aid,
      element: el,
      x: pt.x,
      y: -pt.y, // Flip Y for SVG screen coordinates
      charge: charges.get(aid),
    });
    keptIds.add(aid);
  });

  const bonds: MoleculeBond[] = [];
  const b1 = comp.bonds?.aid1 || [];
  const b2 = comp.bonds?.aid2 || [];
  const orders = comp.bonds?.order || [];
  for (let i = 0; i < b1.length; i++) {
    if (!keptIds.has(b1[i]) || !keptIds.has(b2[i])) continue;
    const ord = orders[i] === 3 ? 3 : orders[i] === 2 ? 2 : 1;
    bonds.push({ from: b1[i], to: b2[i], order: ord });
  }

  const formulaProp = comp.props?.find(
    (p) => p.urn?.label === 'Molecular Formula'
  )?.value?.sval;

  return {
    name: fallbackName,
    formula: formulaProp,
    cid: comp.id?.id?.cid,
    atoms,
    bonds,
    source: 'pubchem',
  };
}

/**
 * Fetches a 2D molecular structure from PubChem REST API by common name OR SMILES string.
 */
export async function fetchMoleculeFromPubChem(
  query: string,
  mode: 'name' | 'smiles'
): Promise<ParsedMolecule2D> {
  const trimmed = query.trim();
  if (!trimmed) throw new Error('Escribe un nombre químico o código SMILES.');

  const endpoint =
    mode === 'smiles'
      ? `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/smiles/${encodeURIComponent(
          trimmed
        )}/JSON`
      : `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
          trimmed
        )}/JSON`;

  const resp = await fetch(endpoint);
  if (!resp.ok) {
    throw new Error(
      mode === 'smiles'
        ? `PubChem no reconoció el SMILES "${trimmed}".`
        : `No se encontró "${trimmed}" en PubChem. Prueba en inglés (ej. "glucose", "aspirin", "caffeine", "ATP").`
    );
  }
  const json = (await resp.json()) as PubChemCompoundJson;
  return parsePubChemRecordJson(json, trimmed);
}

// ==================== BUILT-IN OFFLINE ACADEMIC DEMO MOLECULES ====================

export function getDemoMolecule2D(
  id: 'aspirin' | 'glucose' | 'caffeine' | 'dopamine' | 'atp'
): ParsedMolecule2D {
  if (id === 'aspirin') {
    const r = 1.4;
    const hex = Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      return { id: i + 1, element: 'C', x: Math.cos(a) * r, y: Math.sin(a) * r };
    });
    const atoms: MoleculeAtom[] = [
      ...hex,
      // Carboxylic acid at C1 (top-right)
      { id: 7, element: 'C', x: hex[0].x + 1.25, y: hex[0].y - 0.72 },
      { id: 8, element: 'O', x: hex[0].x + 1.25, y: hex[0].y - 2.05 },
      { id: 9, element: 'O', x: hex[0].x + 2.45, y: hex[0].y - 0.02 },
      // Ester at C2 (bottom-right)
      { id: 10, element: 'O', x: hex[1].x + 1.25, y: hex[1].y + 0.72 },
      { id: 11, element: 'C', x: hex[1].x + 2.45, y: hex[1].y + 0.02 },
      { id: 12, element: 'O', x: hex[1].x + 2.45, y: hex[1].y - 1.25 },
      { id: 13, element: 'C', x: hex[1].x + 3.65, y: hex[1].y + 0.72 },
    ];
    const bonds: MoleculeBond[] = [
      { from: 1, to: 2, order: 2 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 2 },
      { from: 4, to: 5, order: 1 },
      { from: 5, to: 6, order: 2 },
      { from: 6, to: 1, order: 1 },
      { from: 1, to: 7, order: 1 },
      { from: 7, to: 8, order: 2 },
      { from: 7, to: 9, order: 1 },
      { from: 2, to: 10, order: 1 },
      { from: 10, to: 11, order: 1 },
      { from: 11, to: 12, order: 2 },
      { from: 11, to: 13, order: 1 },
    ];
    return {
      name: 'Ácido Acetilsalicílico (Aspirina)',
      formula: 'C9H8O4',
      atoms,
      bonds,
      source: 'demo',
    };
  }

  if (id === 'glucose') {
    // Haworth-style alpha-D-Glucopyranose
    const atoms: MoleculeAtom[] = [
      { id: 1, element: 'O', x: 1.0, y: -1.1 },
      { id: 2, element: 'C', x: 2.0, y: 0.0 },
      { id: 3, element: 'C', x: 1.0, y: 1.1 },
      { id: 4, element: 'C', x: -1.0, y: 1.1 },
      { id: 5, element: 'C', x: -2.0, y: 0.0 },
      { id: 6, element: 'C', x: -1.0, y: -1.1 },
      // Substituents
      { id: 7, element: 'O', x: 2.9, y: 0.9 }, // C1-OH
      { id: 8, element: 'O', x: 1.3, y: 2.3 }, // C2-OH
      { id: 9, element: 'O', x: -1.3, y: 2.3 }, // C3-OH
      { id: 10, element: 'O', x: -3.2, y: 0.4 }, // C4-OH
      { id: 11, element: 'C', x: -1.3, y: -2.35 }, // C6
      { id: 12, element: 'O', x: -2.55, y: -2.75 }, // C6-OH
    ];
    const bonds: MoleculeBond[] = [
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 1 },
      { from: 5, to: 6, order: 1 },
      { from: 6, to: 1, order: 1 },
      { from: 2, to: 7, order: 1 },
      { from: 3, to: 8, order: 1 },
      { from: 4, to: 9, order: 1 },
      { from: 5, to: 10, order: 1 },
      { from: 6, to: 11, order: 1 },
      { from: 11, to: 12, order: 1 },
    ];
    return {
      name: 'α-D-Glucosa',
      formula: 'C6H12O6',
      atoms,
      bonds,
      source: 'demo',
    };
  }

  if (id === 'dopamine') {
    const r = 1.4;
    const hex = Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      return { id: i + 1, element: 'C', x: Math.cos(a) * r, y: Math.sin(a) * r };
    });
    const atoms: MoleculeAtom[] = [
      ...hex,
      { id: 7, element: 'O', x: hex[3].x - 1.25, y: hex[3].y + 0.72 },
      { id: 8, element: 'O', x: hex[4].x - 1.25, y: hex[4].y - 0.72 },
      { id: 9, element: 'C', x: hex[0].x + 1.3, y: hex[0].y - 0.65 },
      { id: 10, element: 'C', x: hex[0].x + 2.55, y: hex[0].y + 0.1 },
      { id: 11, element: 'N', x: hex[0].x + 3.8, y: hex[0].y - 0.65 },
    ];
    const bonds: MoleculeBond[] = [
      { from: 1, to: 2, order: 2 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 2 },
      { from: 4, to: 5, order: 1 },
      { from: 5, to: 6, order: 2 },
      { from: 6, to: 1, order: 1 },
      { from: 4, to: 7, order: 1 },
      { from: 5, to: 8, order: 1 },
      { from: 1, to: 9, order: 1 },
      { from: 9, to: 10, order: 1 },
      { from: 10, to: 11, order: 1 },
    ];
    return {
      name: 'Dopamina',
      formula: 'C8H11NO2',
      atoms,
      bonds,
      source: 'demo',
    };
  }

  if (id === 'caffeine') {
    const atoms: MoleculeAtom[] = [
      { id: 1, element: 'N', x: -1.4, y: -0.8 },
      { id: 2, element: 'C', x: 0.0, y: -1.55 },
      { id: 3, element: 'N', x: 1.3, y: -0.8 },
      { id: 4, element: 'C', x: 1.3, y: 0.7 },
      { id: 5, element: 'C', x: 0.0, y: 1.45 },
      { id: 6, element: 'C', x: -1.4, y: 0.7 },
      // Imidazole ring
      { id: 7, element: 'N', x: 2.65, y: 1.15 },
      { id: 8, element: 'C', x: 3.45, y: -0.05 },
      { id: 9, element: 'N', x: 2.65, y: -1.25 },
      // Oxygens & Methyls
      { id: 10, element: 'O', x: 0.0, y: -2.9 },
      { id: 11, element: 'O', x: -2.6, y: 1.4 },
      { id: 12, element: 'C', x: -2.65, y: -1.55 },
      { id: 13, element: 'C', x: 0.0, y: 2.85 },
      { id: 14, element: 'C', x: 3.15, y: 2.45 },
    ];
    const bonds: MoleculeBond[] = [
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 2 },
      { from: 5, to: 6, order: 1 },
      { from: 6, to: 1, order: 1 },
      { from: 4, to: 7, order: 1 },
      { from: 7, to: 8, order: 1 },
      { from: 8, to: 9, order: 2 },
      { from: 9, to: 3, order: 1 },
      { from: 2, to: 10, order: 2 },
      { from: 6, to: 11, order: 2 },
      { from: 1, to: 12, order: 1 },
      { from: 5, to: 13, order: 1 },
      { from: 7, to: 14, order: 1 },
    ];
    return {
      name: 'Cafeína',
      formula: 'C8H10N4O2',
      atoms,
      bonds,
      source: 'demo',
    };
  }

  // ATP (schematic 2D triphosphate + ribose + adenine)
  const atoms: MoleculeAtom[] = [
    // Triphosphate chain
    { id: 1, element: 'O', x: -6.2, y: 0.0 },
    { id: 2, element: 'P', x: -4.9, y: 0.0 },
    { id: 3, element: 'O', x: -4.9, y: -1.3 },
    { id: 4, element: 'O', x: -4.9, y: 1.3 },
    { id: 5, element: 'O', x: -3.6, y: 0.0 },
    { id: 6, element: 'P', x: -2.3, y: 0.0 },
    { id: 7, element: 'O', x: -2.3, y: -1.3 },
    { id: 8, element: 'O', x: -2.3, y: 1.3 },
    { id: 9, element: 'O', x: -1.0, y: 0.0 },
    { id: 10, element: 'P', x: 0.3, y: 0.0 },
    { id: 11, element: 'O', x: 0.3, y: -1.3 },
    { id: 12, element: 'O', x: 0.3, y: 1.3 },
    { id: 13, element: 'O', x: 1.6, y: 0.0 },
    // Ribose
    { id: 14, element: 'C', x: 2.7, y: 0.65 },
    { id: 15, element: 'C', x: 3.9, y: 0.0 },
    { id: 16, element: 'O', x: 5.0, y: -0.8 },
    { id: 17, element: 'C', x: 6.1, y: 0.0 },
    { id: 18, element: 'C', x: 5.65, y: 1.35 },
    { id: 19, element: 'C', x: 4.35, y: 1.35 },
    { id: 20, element: 'O', x: 6.45, y: 2.35 },
    { id: 21, element: 'O', x: 3.55, y: 2.35 },
    // Adenine
    { id: 22, element: 'N', x: 7.35, y: -0.45 },
    { id: 23, element: 'C', x: 8.5, y: 0.15 },
    { id: 24, element: 'N', x: 9.45, y: -0.75 },
    { id: 25, element: 'C', x: 8.85, y: -1.95 },
    { id: 26, element: 'C', x: 7.55, y: -1.75 },
    { id: 27, element: 'C', x: 9.45, y: -3.2 },
    { id: 28, element: 'N', x: 8.7, y: -4.25 },
    { id: 29, element: 'C', x: 7.4, y: -4.05 },
    { id: 30, element: 'N', x: 6.8, y: -2.85 },
    { id: 31, element: 'N', x: 10.75, y: -3.35 },
  ];
  const bonds: MoleculeBond[] = [
    { from: 1, to: 2, order: 1 }, { from: 2, to: 3, order: 2 }, { from: 2, to: 4, order: 1 }, { from: 2, to: 5, order: 1 },
    { from: 5, to: 6, order: 1 }, { from: 6, to: 7, order: 2 }, { from: 6, to: 8, order: 1 }, { from: 6, to: 9, order: 1 },
    { from: 9, to: 10, order: 1 }, { from: 10, to: 11, order: 2 }, { from: 10, to: 12, order: 1 }, { from: 10, to: 13, order: 1 },
    { from: 13, to: 14, order: 1 }, { from: 14, to: 15, order: 1 },
    { from: 15, to: 16, order: 1 }, { from: 16, to: 17, order: 1 }, { from: 17, to: 18, order: 1 },
    { from: 18, to: 19, order: 1 }, { from: 19, to: 15, order: 1 },
    { from: 18, to: 20, order: 1 }, { from: 19, to: 21, order: 1 },
    { from: 17, to: 22, order: 1 }, { from: 22, to: 23, order: 1 }, { from: 23, to: 24, order: 2 },
    { from: 24, to: 25, order: 1 }, { from: 25, to: 26, order: 2 }, { from: 26, to: 22, order: 1 },
    { from: 25, to: 27, order: 1 }, { from: 27, to: 28, order: 2 }, { from: 28, to: 29, order: 1 },
    { from: 29, to: 30, order: 2 }, { from: 30, to: 26, order: 1 }, { from: 27, to: 31, order: 1 },
  ];
  return {
    name: 'ATP (Adenosín Trifosfato)',
    formula: 'C10H16N5O13P3',
    atoms,
    bonds,
    source: 'demo',
  };
}

// ==================== ACS-STYLE 2D SKELETAL VECTOR SVG RENDERER ====================

function formatFormulaSubscripts(formula: string): string {
  return escapeXml(formula).replace(
    /(\d+)/g,
    '<tspan dy="3" font-size="78%">$1</tspan><tspan dy="-3"> </tspan>'
  );
}

export function renderMolecule2DToSvg(
  mol: ParsedMolecule2D,
  opts: MoleculeRenderOptions
): string {
  if (mol.atoms.length === 0) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120"></svg>';
  }

  const atomMap = new Map(mol.atoms.map((a) => [a.id, a]));
  const bondOrderSum = new Map<number, number>();
  for (const b of mol.bonds) {
    bondOrderSum.set(b.from, (bondOrderSum.get(b.from) || 0) + b.order);
    bondOrderSum.set(b.to, (bondOrderSum.get(b.to) || 0) + b.order);
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const a of mol.atoms) {
    if (a.x < minX) minX = a.x;
    if (a.x > maxX) maxX = a.x;
    if (a.y < minY) minY = a.y;
    if (a.y > maxY) maxY = a.y;
  }

  // Compute average bond length to normalize scale nicely (~38px per bond)
  let bondSum = 0;
  let bondCount = 0;
  for (const b of mol.bonds) {
    const a1 = atomMap.get(b.from);
    const a2 = atomMap.get(b.to);
    if (!a1 || !a2) continue;
    const d = Math.hypot(a2.x - a1.x, a2.y - a1.y);
    if (d > 0.05) {
      bondSum += d;
      bondCount++;
    }
  }
  const avgBond = bondCount > 0 ? bondSum / bondCount : 1.4;
  const scale = 38 / avgBond;

  const pad = 40;
  const footerH = opts.showTitle || opts.showFormula ? 36 : 0;
  const rawW = Math.max(80, (maxX - minX) * scale);
  const rawH = Math.max(60, (maxY - minY) * scale);
  const W = Math.round(rawW + pad * 2);
  const H = Math.round(rawH + pad * 2 + footerH);

  const sx = (x: number) => pad + (x - minX) * scale;
  const sy = (y: number) => pad + (y - minY) * scale;

  const getAtomColor = (el: string) =>
    opts.colorMode === 'mono' ? opts.monoColor : CPK_COLORS[el] || '#1e293b';

  const shouldLabelAtom = (a: MoleculeAtom): boolean =>
    a.element !== 'C' ||
    opts.showAllCarbons ||
    Boolean(a.charge && a.charge !== 0) ||
    (bondOrderSum.get(a.id) || 0) === 0;

  const bondLines: string[] = [];
  const stereoAnnotations: string[] = [];
  for (const b of mol.bonds) {
    const a1 = atomMap.get(b.from);
    const a2 = atomMap.get(b.to);
    if (!a1 || !a2) continue;
    const x1 = sx(a1.x);
    const y1 = sy(a1.y);
    const x2 = sx(a2.x);
    const y2 = sy(a2.y);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    const trim1 = shouldLabelAtom(a1) ? 10 : 0;
    const trim2 = shouldLabelAtom(a2) ? 10 : 0;
    const px1 = x1 + ux * trim1;
    const py1 = y1 + uy * trim1;
    const px2 = x2 - ux * trim2;
    const py2 = y2 - uy * trim2;
    const strokeC = opts.colorMode === 'mono' ? opts.monoColor : '#1e293b';

    if (b.order === 1 && b.stereo === 'up') {
      // Solid ACS wedge widening from atom1 (chiral center) to atom2
      const halfTip = Math.max(3.6, opts.bondWidth * 2.05);
      const p2aX = px2 + nx * halfTip;
      const p2aY = py2 + ny * halfTip;
      const p2bX = px2 - nx * halfTip;
      const p2bY = py2 - ny * halfTip;
      bondLines.push(
        `<polygon points="${px1.toFixed(1)},${py1.toFixed(1)} ${p2aX.toFixed(1)},${p2aY.toFixed(1)} ${p2bX.toFixed(1)},${p2bY.toFixed(1)}" fill="${strokeC}" stroke="${strokeC}" stroke-width="0.6" stroke-linejoin="round" />`
      );
    } else if (b.order === 1 && b.stereo === 'down') {
      // Hashed ACS wedge: 6 crisp tapering dashes from atom1 to atom2
      const steps = 6;
      const maxHalf = Math.max(3.8, opts.bondWidth * 2.1);
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 0.35);
        const cx = px1 + (px2 - px1) * t;
        const cy = py1 + (py2 - py1) * t;
        const hw = Math.max(0.8, maxHalf * t);
        bondLines.push(
          `<line x1="${(cx + nx * hw).toFixed(1)}" y1="${(cy + ny * hw).toFixed(1)}" x2="${(cx - nx * hw).toFixed(1)}" y2="${(cy - ny * hw).toFixed(1)}" stroke="${strokeC}" stroke-width="${Math.max(1.2, opts.bondWidth * 0.72).toFixed(2)}" stroke-linecap="round" />`
        );
      }
    } else if (b.order === 1) {
      bondLines.push(
        `<line x1="${px1.toFixed(1)}" y1="${py1.toFixed(1)}" x2="${px2.toFixed(1)}" y2="${py2.toFixed(1)}" stroke="${strokeC}" stroke-width="${opts.bondWidth}" stroke-linecap="round" />`
      );
    } else if (b.order === 2) {
      const off = 2.6;
      bondLines.push(
        `<line x1="${(px1 + nx * off).toFixed(1)}" y1="${(py1 + ny * off).toFixed(1)}" x2="${(px2 + nx * off).toFixed(1)}" y2="${(py2 + ny * off).toFixed(1)}" stroke="${strokeC}" stroke-width="${opts.bondWidth}" stroke-linecap="round" />`,
        `<line x1="${(px1 - nx * off).toFixed(1)}" y1="${(py1 - ny * off).toFixed(1)}" x2="${(px2 - nx * off).toFixed(1)}" y2="${(py2 - ny * off).toFixed(1)}" stroke="${strokeC}" stroke-width="${opts.bondWidth}" stroke-linecap="round" />`
      );
      if (opts.showStereoLabels && opts.stereoLabels) {
        const ez =
          opts.stereoLabels.bondCIP[`${b.from}-${b.to}`] ||
          opts.stereoLabels.bondCIP[`${b.to}-${b.from}`];
        if (ez) {
          const mx = (px1 + px2) / 2 + nx * 11;
          const my = (py1 + py2) / 2 + ny * 11;
          stereoAnnotations.push(
            `<text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" font-style="italic" font-family="Inter, Arial, sans-serif" fill="#7c3aed">(${ez})</text>`
          );
        }
      }
    } else {
      const off = 3.6;
      bondLines.push(
        `<line x1="${px1.toFixed(1)}" y1="${py1.toFixed(1)}" x2="${px2.toFixed(1)}" y2="${py2.toFixed(1)}" stroke="${strokeC}" stroke-width="${opts.bondWidth}" stroke-linecap="round" />`,
        `<line x1="${(px1 + nx * off).toFixed(1)}" y1="${(py1 + ny * off).toFixed(1)}" x2="${(px2 + nx * off).toFixed(1)}" y2="${(py2 + ny * off).toFixed(1)}" stroke="${strokeC}" stroke-width="${opts.bondWidth}" stroke-linecap="round" />`,
        `<line x1="${(px1 - nx * off).toFixed(1)}" y1="${(py1 - ny * off).toFixed(1)}" x2="${(px2 - nx * off).toFixed(1)}" y2="${(py2 - ny * off).toFixed(1)}" stroke="${strokeC}" stroke-width="${opts.bondWidth}" stroke-linecap="round" />`
      );
    }
  }

  const atomLabels: string[] = [];
  for (const a of mol.atoms) {
    const x = sx(a.x);
    const y = sy(a.y);

    if (opts.showStereoLabels && opts.stereoLabels?.atomCIP[a.id]) {
      const cip = opts.stereoLabels.atomCIP[a.id];
      stereoAnnotations.push(
        `<text x="${(x + 11).toFixed(1)}" y="${(y - 7).toFixed(1)}" text-anchor="start" font-size="9.5" font-weight="700" font-style="italic" font-family="Inter, Arial, sans-serif" fill="#7c3aed">(${cip})</text>`
      );
    }

    if (!shouldLabelAtom(a)) continue;
    const col = getAtomColor(a.element);
    const usedVal = bondOrderSum.get(a.id) || 0;
    const chg = a.charge || 0;
    let hCount = 0;
    if (a.element === 'C') {
      hCount = Math.max(0, 4 - usedVal - Math.abs(chg));
    } else if (a.element === 'P') {
      const targetVal = usedVal > 3 ? 5 : 3;
      hCount = Math.max(0, targetVal - usedVal + chg);
    } else if (a.element === 'S') {
      const targetVal = usedVal > 4 ? 6 : usedVal > 2 ? 4 : 2;
      hCount = Math.max(0, targetVal - usedVal + chg);
    } else if (STANDARD_VALENCE[a.element] !== undefined) {
      hCount = Math.max(0, STANDARD_VALENCE[a.element] - usedVal + chg);
    }
    const hSuffix =
      hCount === 1
        ? 'H'
        : hCount > 1
        ? `H<tspan dy="3" font-size="75%">${hCount}</tspan>`
        : '';
    const chgSuffix =
      chg !== 0
        ? `<tspan dy="-4" font-size="72%">${
            chg > 0 ? (chg === 1 ? '+' : `${chg}+`) : chg === -1 ? '−' : `${Math.abs(chg)}−`
          }</tspan>`
        : '';

    atomLabels.push(
      `<text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" font-family="Inter, Arial, sans-serif" fill="${col}">${escapeXml(a.element)}${hSuffix}${chgSuffix}</text>`
    );
  }

  const bgRect = opts.transparentBg
    ? ''
    : `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1" />`;

  const captionParts: string[] = [];
  if (opts.showTitle) captionParts.push(escapeXml(mol.name));
  if (opts.showFormula && mol.formula) {
    captionParts.push(formatFormulaSubscripts(mol.formula));
  }
  const captionEl =
    captionParts.length > 0
      ? `<text x="${(W / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="12" font-weight="600" font-family="Inter, Arial, sans-serif" fill="#334155">${captionParts.join(' · ')}</text>`
      : '';

  const stereoGroup =
    stereoAnnotations.length > 0
      ? `\n  <g id="molecule-stereo">\n    ${stereoAnnotations.join('\n    ')}\n  </g>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  ${bgRect}
  <g id="molecule-bonds">
    ${bondLines.join('\n    ')}
  </g>
  <g id="molecule-atoms">
    ${atomLabels.join('\n    ')}
  </g>${stereoGroup}
  ${captionEl}
</svg>`;
}
