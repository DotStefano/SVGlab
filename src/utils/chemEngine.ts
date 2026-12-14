import {
  MoleculeAtom,
  MoleculeBond,
  MoleculeStereoLabels,
  ParsedMolecule2D,
} from './molecule2d';

export const SKETCH_BOND_LEN = 44;

export interface ElementMeta {
  symbol: string;
  atomicNo: number;
  weight: number;
  color: string;
  valences: number[];
}

export const ELEMENT_META: Record<string, ElementMeta> = {
  H: { symbol: 'H', atomicNo: 1, weight: 1.008, color: '#64748b', valences: [1] },
  B: { symbol: 'B', atomicNo: 5, weight: 10.81, color: '#d97706', valences: [3] },
  C: { symbol: 'C', atomicNo: 6, weight: 12.011, color: '#1e293b', valences: [4] },
  N: { symbol: 'N', atomicNo: 7, weight: 14.007, color: '#2563eb', valences: [3] },
  O: { symbol: 'O', atomicNo: 8, weight: 15.999, color: '#dc2626', valences: [2] },
  F: { symbol: 'F', atomicNo: 9, weight: 18.998, color: '#16a34a', valences: [1] },
  Na: { symbol: 'Na', atomicNo: 11, weight: 22.99, color: '#7c3aed', valences: [1] },
  Mg: { symbol: 'Mg', atomicNo: 12, weight: 24.305, color: '#059669', valences: [2] },
  Si: { symbol: 'Si', atomicNo: 14, weight: 28.085, color: '#92400e', valences: [4] },
  P: { symbol: 'P', atomicNo: 15, weight: 30.974, color: '#ea580c', valences: [3, 5] },
  S: { symbol: 'S', atomicNo: 16, weight: 32.06, color: '#ca8a04', valences: [2, 4, 6] },
  Cl: { symbol: 'Cl', atomicNo: 17, weight: 35.45, color: '#15803d', valences: [1] },
  K: { symbol: 'K', atomicNo: 19, weight: 39.098, color: '#7c3aed', valences: [1] },
  Ca: { symbol: 'Ca', atomicNo: 20, weight: 40.078, color: '#059669', valences: [2] },
  Fe: { symbol: 'Fe', atomicNo: 26, weight: 55.845, color: '#b45309', valences: [2, 3] },
  Zn: { symbol: 'Zn', atomicNo: 30, weight: 65.38, color: '#4f46e5', valences: [2] },
  Br: { symbol: 'Br', atomicNo: 35, weight: 79.904, color: '#991b1b', valences: [1] },
  I: { symbol: 'I', atomicNo: 53, weight: 126.904, color: '#7e22ce', valences: [1] },
};

export const QUICK_ELEMENTS = [
  'C',
  'N',
  'O',
  'S',
  'P',
  'F',
  'Cl',
  'Br',
  'I',
  'B',
  'H',
] as const;

export interface AtomChemState {
  bondOrderSum: number;
  implicitH: number;
  valenceError: boolean;
  errorMessage?: string;
}

/**
 * Computes chemically accurate bond order sum, implicit hydrogens, and valence validity
 * taking element hypervalence (P: 3/5, S: 2/4/6) and formal charges into account.
 */
export function computeAtomChemicalState(
  atom: MoleculeAtom,
  bonds: MoleculeBond[]
): AtomChemState {
  let bondOrderSum = 0;
  for (const b of bonds) {
    if (b.from === atom.id || b.to === atom.id) {
      bondOrderSum += b.order;
    }
  }

  const chg = atom.charge || 0;
  const el = atom.element;

  if (el === 'C') {
    const maxVal = Math.max(0, 4 - Math.abs(chg));
    const valenceError = bondOrderSum > maxVal || Math.abs(chg) > 2;
    const implicitH = valenceError ? 0 : Math.max(0, maxVal - bondOrderSum);
    return {
      bondOrderSum,
      implicitH,
      valenceError,
      errorMessage: valenceError
        ? `Carbono excede valencia (${bondOrderSum}/${maxVal})`
        : undefined,
    };
  }

  if (el === 'N') {
    const target = Math.max(0, 3 + chg);
    const valenceError = bondOrderSum > target || chg > 1 || chg < -2;
    return {
      bondOrderSum,
      implicitH: valenceError ? 0 : Math.max(0, target - bondOrderSum),
      valenceError,
      errorMessage: valenceError
        ? `Nitrógeno excede valencia (${bondOrderSum}/${target})`
        : undefined,
    };
  }

  if (el === 'O') {
    const target = Math.max(0, 2 + chg);
    const valenceError = bondOrderSum > target || chg > 1 || chg < -1;
    return {
      bondOrderSum,
      implicitH: valenceError ? 0 : Math.max(0, target - bondOrderSum),
      valenceError,
      errorMessage: valenceError
        ? `Oxígeno excede valencia (${bondOrderSum}/${target})`
        : undefined,
    };
  }

  if (el === 'F' || el === 'Cl' || el === 'Br' || el === 'I') {
    const target = Math.max(0, 1 + chg);
    const valenceError = bondOrderSum > target || chg > 1 || chg < -1;
    return {
      bondOrderSum,
      implicitH: valenceError ? 0 : Math.max(0, target - bondOrderSum),
      valenceError,
      errorMessage: valenceError
        ? `${el} excede valencia (${bondOrderSum}/${target})`
        : undefined,
    };
  }

  if (el === 'P') {
    const allowed =
      chg > 0 ? [4] : chg < 0 ? [2, 4] : [3, 5];
    const maxAllowed = allowed[allowed.length - 1];
    const valenceError = bondOrderSum > maxAllowed || Math.abs(chg) > 2;
    const chosen = allowed.find((v) => v >= bondOrderSum) ?? maxAllowed;
    return {
      bondOrderSum,
      implicitH: valenceError ? 0 : Math.max(0, chosen - bondOrderSum),
      valenceError,
      errorMessage: valenceError
        ? `Fósforo excede valencia (${bondOrderSum}/${maxAllowed})`
        : undefined,
    };
  }

  if (el === 'S') {
    const allowed =
      chg > 0 ? [3, 5] : chg < 0 ? [1, 3, 5] : [2, 4, 6];
    const maxAllowed = allowed[allowed.length - 1];
    const valenceError = bondOrderSum > maxAllowed || Math.abs(chg) > 2;
    const chosen = allowed.find((v) => v >= bondOrderSum) ?? maxAllowed;
    return {
      bondOrderSum,
      implicitH: valenceError ? 0 : Math.max(0, chosen - bondOrderSum),
      valenceError,
      errorMessage: valenceError
        ? `Azufre excede valencia (${bondOrderSum}/${maxAllowed})`
        : undefined,
    };
  }

  if (el === 'B') {
    const target = Math.max(0, 3 - chg);
    const valenceError = bondOrderSum > target || Math.abs(chg) > 1;
    return {
      bondOrderSum,
      implicitH: valenceError ? 0 : Math.max(0, target - bondOrderSum),
      valenceError,
      errorMessage: valenceError
        ? `Boro excede valencia (${bondOrderSum}/${target})`
        : undefined,
    };
  }

  if (el === 'Si') {
    const target = Math.max(0, 4 - Math.abs(chg));
    const valenceError = bondOrderSum > target;
    return {
      bondOrderSum,
      implicitH: valenceError ? 0 : Math.max(0, target - bondOrderSum),
      valenceError,
      errorMessage: valenceError
        ? `Silicio excede valencia (${bondOrderSum}/${target})`
        : undefined,
    };
  }

  if (el === 'H') {
    const target = chg === 0 ? 1 : 0;
    const valenceError = bondOrderSum > target;
    return {
      bondOrderSum,
      implicitH: 0,
      valenceError,
      errorMessage: valenceError ? 'Hidrógeno solo admite 1 enlace' : undefined,
    };
  }

  return { bondOrderSum, implicitH: 0, valenceError: false };
}

/**
 * Instant synchronous Hill-order molecular formula & molecular weight calculation.
 */
export function computeQuickFormulaAndMW(
  atoms: MoleculeAtom[],
  bonds: MoleculeBond[]
): { formula: string; mw: number; valenceErrors: number; totalCharge: number } {
  const counts: Record<string, number> = {};
  let mw = 0;
  let valenceErrors = 0;
  let totalCharge = 0;

  for (const a of atoms) {
    const st = computeAtomChemicalState(a, bonds);
    if (st.valenceError) valenceErrors++;
    totalCharge += a.charge || 0;

    counts[a.element] = (counts[a.element] || 0) + 1;
    mw += ELEMENT_META[a.element]?.weight ?? 12.011;

    if (st.implicitH > 0) {
      counts.H = (counts.H || 0) + st.implicitH;
      mw += st.implicitH * 1.008;
    }
  }

  // Hill system: C first, then H (if C present), then alphabetical
  const keys = Object.keys(counts).filter((k) => counts[k] > 0);
  const ordered: string[] = [];
  if (counts.C) {
    ordered.push('C');
    if (counts.H) ordered.push('H');
    keys
      .filter((k) => k !== 'C' && k !== 'H')
      .sort()
      .forEach((k) => ordered.push(k));
  } else {
    keys.sort().forEach((k) => ordered.push(k));
  }

  const formula = ordered
    .map((el) => `${el}${counts[el] > 1 ? counts[el] : ''}`)
    .join('');

  return { formula, mw, valenceErrors, totalCharge };
}

/**
 * Scales & centers any molecule (PubChem, demo, or SMILES) cleanly into sketchpad coordinates.
 */
export function normalizeMoleculeToSketch(
  mol: ParsedMolecule2D,
  centerX = 320,
  centerY = 205,
  targetBondLen = SKETCH_BOND_LEN
): ParsedMolecule2D {
  if (mol.atoms.length === 0) return { ...mol, atoms: [], bonds: [] };

  const atomMap = new Map(mol.atoms.map((a) => [a.id, a]));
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
  const avg = bondCount > 0 ? bondSum / bondCount : 1.4;
  const scale = targetBondLen / avg;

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
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  return {
    ...mol,
    atoms: mol.atoms.map((a) => ({
      ...a,
      x: Math.round((centerX + (a.x - midX) * scale) * 10) / 10,
      y: Math.round((centerY + (a.y - midY) * scale) * 10) / 10,
    })),
    bonds: mol.bonds.map((b) => ({ ...b })),
  };
}

export function nextAtomId(atoms: MoleculeAtom[]): number {
  return atoms.reduce((m, a) => Math.max(m, a.id), 0) + 1;
}

/**
 * Computes the chemically ideal angle (radians) for a new bond sprouting from an atom:
 * - 0 neighbors: -30° (classic ACS zigzag right-up)
 * - 1 neighbor via triple bond: 180° (linear sp)
 * - 1 neighbor otherwise: ±120° (trigonal sp² zigzag)
 * - 2+ neighbors: bisects the largest angular gap around the atom
 */
export function getBestNewBondAngle(
  atom: MoleculeAtom,
  atoms: MoleculeAtom[],
  bonds: MoleculeBond[]
): number {
  const atomMap = new Map(atoms.map((a) => [a.id, a]));
  const neighborAngles: { angle: number; order: 1 | 2 | 3 }[] = [];

  for (const b of bonds) {
    if (b.from === atom.id || b.to === atom.id) {
      const otherId = b.from === atom.id ? b.to : b.from;
      const other = atomMap.get(otherId);
      if (!other) continue;
      neighborAngles.push({
        angle: Math.atan2(other.y - atom.y, other.x - atom.x),
        order: b.order,
      });
    }
  }

  if (neighborAngles.length === 0) {
    return -Math.PI / 6; // -30°
  }

  if (neighborAngles.length === 1) {
    const { angle, order } = neighborAngles[0];
    if (order === 3) {
      return angle + Math.PI; // Linear sp geometry
    }
    const cand1 = angle + (2 * Math.PI) / 3;
    const cand2 = angle - (2 * Math.PI) / 3;
    // Prefer the candidate with fewer nearby atoms (and gentle upward/rightward zigzag tie-break)
    const score = (ang: number) => {
      const px = atom.x + Math.cos(ang) * SKETCH_BOND_LEN;
      const py = atom.y + Math.sin(ang) * SKETCH_BOND_LEN;
      let minDist = 9999;
      for (const a of atoms) {
        if (a.id === atom.id) continue;
        minDist = Math.min(minDist, Math.hypot(a.x - px, a.y - py));
      }
      return minDist + (Math.cos(ang) > 0 ? 1.5 : 0);
    };
    return score(cand1) >= score(cand2) ? cand1 : cand2;
  }

  // 2+ neighbors: sort angles and bisect the widest gap
  const sorted = neighborAngles
    .map((n) => ((n.angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI))
    .sort((a, b) => a - b);

  let bestGap = -1;
  let bestMid = 0;
  for (let i = 0; i < sorted.length; i++) {
    const a1 = sorted[i];
    const a2 = i === sorted.length - 1 ? sorted[0] + 2 * Math.PI : sorted[i + 1];
    const gap = a2 - a1;
    if (gap > bestGap) {
      bestGap = gap;
      bestMid = a1 + gap / 2;
    }
  }
  return bestMid;
}

/**
 * Snaps a dragged bond endpoint cleanly to 30° chemical increments at standard bond length
 * (unless near an existing atom, where it snaps onto that atom for ring closure!).
 */
export function snapBondDragTarget(
  origin: MoleculeAtom,
  rawX: number,
  rawY: number,
  atoms: MoleculeAtom[],
  freeAngle = false
): { x: number; y: number; snapAtom: MoleculeAtom | null } {
  // Check snap onto any existing atom (ring closure!)
  let bestAtom: MoleculeAtom | null = null;
  let bestDist = 17;
  for (const a of atoms) {
    if (a.id === origin.id) continue;
    const d = Math.hypot(a.x - rawX, a.y - rawY);
    if (d < bestDist) {
      bestDist = d;
      bestAtom = a;
    }
  }
  if (bestAtom) {
    return { x: bestAtom.x, y: bestAtom.y, snapAtom: bestAtom };
  }

  const dx = rawX - origin.x;
  const dy = rawY - origin.y;
  const rawAngle = Math.atan2(dy, dx);
  const angle = freeAngle
    ? rawAngle
    : Math.round(rawAngle / (Math.PI / 6)) * (Math.PI / 6);
  const dist = freeAngle ? Math.max(18, Math.hypot(dx, dy)) : SKETCH_BOND_LEN;
  return {
    x: Math.round((origin.x + Math.cos(angle) * dist) * 10) / 10,
    y: Math.round((origin.y + Math.sin(angle) * dist) * 10) / 10,
    snapAtom: null,
  };
}

export type ChemTemplateId =
  | 'benzene'
  | 'cyclohexane'
  | 'cyclopentane'
  | 'cyclobutane'
  | 'cyclopropane'
  | 'pyridine'
  | 'carboxyl'
  | 'phosphate';

export type TemplateAnchor =
  | { type: 'empty'; x: number; y: number }
  | { type: 'atom'; atomId: number }
  | { type: 'bond'; bondIndex: number };

/**
 * Places or fuses a chemical ring or biochemical functional group onto empty space,
 * an existing atom, or an existing bond (automatic fused bicyclic ring synthesis!).
 */
export function applyTemplateToMolecule(
  atoms: MoleculeAtom[],
  bonds: MoleculeBond[],
  templateId: ChemTemplateId,
  anchor: TemplateAnchor
): { atoms: MoleculeAtom[]; bonds: MoleculeBond[] } {
  const nextAtoms = atoms.map((a) => ({ ...a }));
  const nextBonds = bonds.map((b) => ({ ...b }));
  let idCounter = nextAtomId(nextAtoms);

  const findOrCreateAtom = (
    x: number,
    y: number,
    element: string,
    charge?: number
  ): number => {
    const hit = nextAtoms.find((a) => Math.hypot(a.x - x, a.y - y) < 12);
    if (hit) return hit.id;
    const id = idCounter++;
    nextAtoms.push({
      id,
      element,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      charge,
    });
    return id;
  };

  const upsertBond = (
    from: number,
    to: number,
    order: 1 | 2 | 3
  ) => {
    if (from === to) return;
    const existing = nextBonds.find(
      (b) => (b.from === from && b.to === to) || (b.from === to && b.to === from)
    );
    if (!existing) {
      nextBonds.push({ from, to, order, stereo: 'none' });
    }
  };

  // Functional groups: Carboxyl (-COOH) and Phosphate (-OPO3^2-)
  if (templateId === 'carboxyl' || templateId === 'phosphate') {
    let baseId: number;
    let baseX: number;
    let baseY: number;
    let dir: number;

    if (anchor.type === 'atom') {
      const a = nextAtoms.find((item) => item.id === anchor.atomId);
      if (!a) return { atoms: nextAtoms, bonds: nextBonds };
      baseId = a.id;
      baseX = a.x;
      baseY = a.y;
      dir = getBestNewBondAngle(a, nextAtoms, nextBonds);
    } else if (anchor.type === 'empty') {
      baseX = anchor.x;
      baseY = anchor.y;
      baseId = findOrCreateAtom(baseX, baseY, 'C');
      dir = 0;
    } else {
      const b = nextBonds[anchor.bondIndex];
      const a = b ? nextAtoms.find((item) => item.id === b.to) : undefined;
      if (!a) return { atoms: nextAtoms, bonds: nextBonds };
      baseId = a.id;
      baseX = a.x;
      baseY = a.y;
      dir = getBestNewBondAngle(a, nextAtoms, nextBonds);
    }

    if (templateId === 'carboxyl') {
      const cX = anchor.type === 'empty' ? baseX : baseX + Math.cos(dir) * SKETCH_BOND_LEN;
      const cY = anchor.type === 'empty' ? baseY : baseY + Math.sin(dir) * SKETCH_BOND_LEN;
      const cId =
        anchor.type === 'empty' ? baseId : findOrCreateAtom(cX, cY, 'C');
      if (anchor.type !== 'empty') upsertBond(baseId, cId, 1);

      const o1Ang = dir - Math.PI / 3;
      const o2Ang = dir + Math.PI / 3;
      const o1Id = findOrCreateAtom(
        cX + Math.cos(o1Ang) * SKETCH_BOND_LEN,
        cY + Math.sin(o1Ang) * SKETCH_BOND_LEN,
        'O'
      );
      const o2Id = findOrCreateAtom(
        cX + Math.cos(o2Ang) * SKETCH_BOND_LEN,
        cY + Math.sin(o2Ang) * SKETCH_BOND_LEN,
        'O'
      );
      upsertBond(cId, o1Id, 2);
      upsertBond(cId, o2Id, 1);
      return { atoms: nextAtoms, bonds: nextBonds };
    }

    // Phosphate: -O-P(=O)(O-)(O-) (or P(=O)(O-)(O-)OH on empty canvas)
    const pX =
      anchor.type === 'empty'
        ? baseX
        : baseX + Math.cos(dir) * SKETCH_BOND_LEN;
    const pY =
      anchor.type === 'empty'
        ? baseY
        : baseY + Math.sin(dir) * SKETCH_BOND_LEN;

    let pId: number;
    if (anchor.type === 'empty') {
      // Replace base C with P directly
      const baseAtom = nextAtoms.find((a) => a.id === baseId);
      if (baseAtom) baseAtom.element = 'P';
      pId = baseId;
      const oxLeft = findOrCreateAtom(pX - SKETCH_BOND_LEN, pY, 'O');
      upsertBond(pId, oxLeft, 1);
    } else {
      // Connect via bridging oxygen if attaching to carbon, or directly to P if attaching to oxygen
      const anchorAtom = nextAtoms.find((a) => a.id === baseId);
      if (anchorAtom && anchorAtom.element === 'O') {
        pId = findOrCreateAtom(pX, pY, 'P');
        upsertBond(baseId, pId, 1);
      } else {
        const oBridgeId = findOrCreateAtom(pX, pY, 'O');
        upsertBond(baseId, oBridgeId, 1);
        const p2X = pX + Math.cos(dir) * SKETCH_BOND_LEN;
        const p2Y = pY + Math.sin(dir) * SKETCH_BOND_LEN;
        pId = findOrCreateAtom(p2X, p2Y, 'P');
        upsertBond(oBridgeId, pId, 1);
        const pAtom = nextAtoms.find((a) => a.id === pId)!;
        const oTop = findOrCreateAtom(
          pAtom.x + Math.cos(dir - Math.PI / 2) * SKETCH_BOND_LEN,
          pAtom.y + Math.sin(dir - Math.PI / 2) * SKETCH_BOND_LEN,
          'O'
        );
        const oBot = findOrCreateAtom(
          pAtom.x + Math.cos(dir + Math.PI / 2) * SKETCH_BOND_LEN,
          pAtom.y + Math.sin(dir + Math.PI / 2) * SKETCH_BOND_LEN,
          'O',
          -1
        );
        const oEnd = findOrCreateAtom(
          pAtom.x + Math.cos(dir) * SKETCH_BOND_LEN,
          pAtom.y + Math.sin(dir) * SKETCH_BOND_LEN,
          'O',
          -1
        );
        upsertBond(pId, oTop, 2);
        upsertBond(pId, oBot, 1);
        upsertBond(pId, oEnd, 1);
        return { atoms: nextAtoms, bonds: nextBonds };
      }
    }

    const pAtom = nextAtoms.find((a) => a.id === pId)!;
    const oTop = findOrCreateAtom(
      pAtom.x + Math.cos(dir - Math.PI / 2) * SKETCH_BOND_LEN,
      pAtom.y + Math.sin(dir - Math.PI / 2) * SKETCH_BOND_LEN,
      'O'
    );
    const oBot = findOrCreateAtom(
      pAtom.x + Math.cos(dir + Math.PI / 2) * SKETCH_BOND_LEN,
      pAtom.y + Math.sin(dir + Math.PI / 2) * SKETCH_BOND_LEN,
      'O',
      -1
    );
    const oEnd = findOrCreateAtom(
      pAtom.x + Math.cos(dir) * SKETCH_BOND_LEN,
      pAtom.y + Math.sin(dir) * SKETCH_BOND_LEN,
      'O',
      -1
    );
    upsertBond(pId, oTop, 2);
    upsertBond(pId, oBot, 1);
    upsertBond(pId, oEnd, 1);
    return { atoms: nextAtoms, bonds: nextBonds };
  }

  // Regular cyclic ring templates (3, 4, 5, 6-membered + aromatic)
  const sides =
    templateId === 'cyclopropane'
      ? 3
      : templateId === 'cyclobutane'
      ? 4
      : templateId === 'cyclopentane'
      ? 5
      : 6;
  const isAromatic = templateId === 'benzene' || templateId === 'pyridine';
  const radius = SKETCH_BOND_LEN / (2 * Math.sin(Math.PI / sides));

  let cx = 0;
  let cy = 0;
  let startAngle = -Math.PI / 2;
  let fusedFromId: number | null = null;
  let fusedToId: number | null = null;

  if (anchor.type === 'empty') {
    cx = anchor.x;
    cy = anchor.y;
    startAngle = sides === 6 ? -Math.PI / 6 : -Math.PI / 2;
  } else if (anchor.type === 'atom') {
    const a = nextAtoms.find((item) => item.id === anchor.atomId);
    if (!a) return { atoms: nextAtoms, bonds: nextBonds };
    const dir = getBestNewBondAngle(a, nextAtoms, nextBonds);
    // Attach ring with vertex 0 right on the clicked atom (or connected by 1 bond if already in a ring)
    cx = a.x + Math.cos(dir) * radius;
    cy = a.y + Math.sin(dir) * radius;
    startAngle = dir + Math.PI;
  } else if (anchor.type === 'bond') {
    const b = nextBonds[anchor.bondIndex];
    if (!b) return { atoms: nextAtoms, bonds: nextBonds };
    const a1 = nextAtoms.find((item) => item.id === b.from);
    const a2 = nextAtoms.find((item) => item.id === b.to);
    if (!a1 || !a2) return { atoms: nextAtoms, bonds: nextBonds };

    fusedFromId = a1.id;
    fusedToId = a2.id;
    const edgeLen = Math.hypot(a2.x - a1.x, a2.y - a1.y) || SKETCH_BOND_LEN;
    const fusedR = edgeLen / (2 * Math.sin(Math.PI / sides));
    const apothem = fusedR * Math.cos(Math.PI / sides);
    const mx = (a1.x + a2.x) / 2;
    const my = (a1.y + a2.y) / 2;
    const ux = (a2.x - a1.x) / edgeLen;
    const uy = (a2.y - a1.y) / edgeLen;
    // Two candidate centers on either side of the bond: pick the side further from existing atoms!
    const cA = { x: mx - uy * apothem, y: my + ux * apothem };
    const cB = { x: mx + uy * apothem, y: my - ux * apothem };
    const density = (pt: { x: number; y: number }) =>
      nextAtoms.reduce(
        (acc, atom) =>
          atom.id === a1.id || atom.id === a2.id
            ? acc
            : acc + 1 / Math.max(10, Math.hypot(atom.x - pt.x, atom.y - pt.y)),
        0
      );
    const chosen = density(cA) <= density(cB) ? cA : cB;
    cx = chosen.x;
    cy = chosen.y;
    const ang1 = Math.atan2(a1.y - cy, a1.x - cx);
    const ang2 = Math.atan2(a2.y - cy, a2.x - cx);
    let delta = ((ang2 - ang1) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const step = (2 * Math.PI) / sides;
    const dirSign = Math.abs(delta - step) < Math.abs(2 * Math.PI - delta - step) ? 1 : -1;

    const ringIds: number[] = [];
    for (let i = 0; i < sides; i++) {
      if (i === 0) {
        ringIds.push(a1.id);
      } else if (i === 1) {
        ringIds.push(a2.id);
      } else {
        const ang = ang1 + dirSign * step * i;
        const el = templateId === 'pyridine' && i === 3 ? 'N' : 'C';
        ringIds.push(
          findOrCreateAtom(cx + Math.cos(ang) * fusedR, cy + Math.sin(ang) * fusedR, el)
        );
      }
    }
    const fusedBondOrder = b.order;
    for (let i = 0; i < sides; i++) {
      const u = ringIds[i];
      const v = ringIds[(i + 1) % sides];
      if (
        (u === fusedFromId && v === fusedToId) ||
        (u === fusedToId && v === fusedFromId)
      ) {
        continue; // Keep existing shared bond
      }
      const ord: 1 | 2 = isAromatic
        ? fusedBondOrder === 2
          ? i % 2 === 0
            ? 2
            : 1
          : i % 2 === 1
          ? 2
          : 1
        : 1;
      upsertBond(u, v, ord);
    }
    return { atoms: nextAtoms, bonds: nextBonds };
  }

  const ringIds: number[] = [];
  for (let i = 0; i < sides; i++) {
    const ang = startAngle + (i * 2 * Math.PI) / sides;
    const el = templateId === 'pyridine' && i === Math.floor(sides / 2) ? 'N' : 'C';
    ringIds.push(
      findOrCreateAtom(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius, el)
    );
  }
  for (let i = 0; i < sides; i++) {
    const u = ringIds[i];
    const v = ringIds[(i + 1) % sides];
    const ord: 1 | 2 = isAromatic && i % 2 === 0 ? 2 : 1;
    upsertBond(u, v, ord);
  }

  return { atoms: nextAtoms, bonds: nextBonds };
}

/**
 * Generates an alkyl zigzag chain of carbon points from (x1, y1) toward (x2, y2).
 */
export function computeZigzagChainPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number }[] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const stepX = SKETCH_BOND_LEN * Math.cos(Math.PI / 6); // ~38.1 px per step along axis
  const count = Math.max(1, Math.min(14, Math.round(dist / stepX)));
  const axisAngle = Math.atan2(dy, dx);
  const pts: { x: number; y: number }[] = [{ x: x1, y: y1 }];
  let cx = x1;
  let cy = y1;
  for (let i = 0; i < count; i++) {
    const segAngle = axisAngle + (i % 2 === 0 ? -Math.PI / 6 : Math.PI / 6);
    cx += Math.cos(segAngle) * SKETCH_BOND_LEN;
    cy += Math.sin(segAngle) * SKETCH_BOND_LEN;
    pts.push({ x: Math.round(cx * 10) / 10, y: Math.round(cy * 10) / 10 });
  }
  return pts;
}

// ==================== LAZY-LOADED OPENCHEMLIB CHEMOINFORMATICS ENGINE ====================

type OclModule = typeof import('openchemlib');
let oclPromise: Promise<OclModule> | null = null;

export function loadOpenChemLib(): Promise<OclModule> {
  if (!oclPromise) {
    oclPromise = import('openchemlib');
  }
  return oclPromise;
}

export interface ChemAnalysisReport {
  smiles: string;
  formula: string;
  molecularWeight: number;
  exactMass: number;
  logP: number;
  tpsa: number;
  hbd: number;
  hba: number;
  rotatableBonds: number;
  stereoCenters: number;
  lipinskiViolations: number;
  stereoLabels: MoleculeStereoLabels;
}

function buildOclMolecule(OCL: OclModule, mol: ParsedMolecule2D) {
  const oclMol = new OCL.Molecule(mol.atoms.length + 4, mol.bonds.length + 4);
  const idToIdx = new Map<number, number>();
  const idxToId: number[] = [];

  for (const a of mol.atoms) {
    const atomicNo =
      ELEMENT_META[a.element]?.atomicNo ??
      OCL.Molecule.getAtomicNoFromLabel(a.element) ??
      6;
    const idx = oclMol.addAtom(atomicNo);
    // Scale coordinates to ~1.5 Å bond length so OCL stereo geometry works cleanly
    oclMol.setAtomX(idx, a.x / 28);
    oclMol.setAtomY(idx, a.y / 28);
    if (a.charge) {
      oclMol.setAtomCharge(idx, a.charge);
    }
    idToIdx.set(a.id, idx);
    idxToId[idx] = a.id;
  }

  for (const b of mol.bonds) {
    const i1 = idToIdx.get(b.from);
    const i2 = idToIdx.get(b.to);
    if (i1 === undefined || i2 === undefined || i1 === i2) continue;
    const bIdx = oclMol.addBond(i1, i2);
    if (b.order === 2) {
      oclMol.setBondType(bIdx, OCL.Molecule.cBondTypeDouble);
    } else if (b.order === 3) {
      oclMol.setBondType(bIdx, OCL.Molecule.cBondTypeTriple);
    } else if (b.stereo === 'up') {
      oclMol.setBondType(bIdx, OCL.Molecule.cBondTypeUp);
    } else if (b.stereo === 'down') {
      oclMol.setBondType(bIdx, OCL.Molecule.cBondTypeDown);
    } else {
      oclMol.setBondType(bIdx, OCL.Molecule.cBondTypeSingle);
    }
  }

  oclMol.ensureHelperArrays(OCL.Molecule.cHelperCIP);
  return { oclMol, idxToId };
}

function extractParsedFromOcl(
  OCL: OclModule,
  oclMol: InstanceType<OclModule['Molecule']>,
  name: string
): ParsedMolecule2D {
  oclMol.ensureHelperArrays(OCL.Molecule.cHelperCIP);
  const atoms: MoleculeAtom[] = [];
  const atomCount = oclMol.getAllAtoms();
  const keptIdxToId = new Map<number, number>();

  for (let i = 0; i < atomCount; i++) {
    const el = oclMol.getAtomLabel(i) || 'C';
    // Skip explicit hydrogens attached to carbons unless stereo wedge points to them
    const charge = oclMol.getAtomCharge(i);
    const id = atoms.length + 1;
    atoms.push({
      id,
      element: el,
      x: oclMol.getAtomX(i),
      y: oclMol.getAtomY(i),
      charge: charge !== 0 ? charge : undefined,
    });
    keptIdxToId.set(i, id);
  }

  const bonds: MoleculeBond[] = [];
  const bondCount = oclMol.getAllBonds();
  for (let i = 0; i < bondCount; i++) {
    const a1 = oclMol.getBondAtom(0, i);
    const a2 = oclMol.getBondAtom(1, i);
    const from = keptIdxToId.get(a1);
    const to = keptIdxToId.get(a2);
    if (!from || !to) continue;
    const rawType = oclMol.getBondType(i);
    const rawOrd = oclMol.getBondOrder(i);
    const order: 1 | 2 | 3 = rawOrd === 3 ? 3 : rawOrd === 2 ? 2 : 1;
    let stereo: 'none' | 'up' | 'down' = 'none';
    if (order === 1) {
      if (rawType === OCL.Molecule.cBondTypeUp) stereo = 'up';
      else if (rawType === OCL.Molecule.cBondTypeDown) stereo = 'down';
    }
    bonds.push({ from, to, order, stereo });
  }

  const mf = oclMol.getMolecularFormula();
  return normalizeMoleculeToSketch({
    name,
    formula: mf.formula || undefined,
    atoms,
    bonds,
    source: 'sketch',
  });
}

/**
 * Full chemoinformatics analysis via lazy-loaded OpenChemLib:
 * Canonical isomeric SMILES, Hill formula, MW, Exact Mass, cLogP, TPSA, HBD/HBA, Lipinski Ro5, and CIP R/S & E/Z!
 */
export async function analyzeMoleculeWithOCL(
  mol: ParsedMolecule2D
): Promise<ChemAnalysisReport | null> {
  if (mol.atoms.length === 0) return null;
  const OCL = await loadOpenChemLib();
  const { oclMol, idxToId } = buildOclMolecule(OCL, mol);

  const mf = oclMol.getMolecularFormula();
  const props = new OCL.MoleculeProperties(oclMol);
  const smiles = oclMol.toSmiles();

  const atomCIP: Record<number, 'R' | 'S'> = {};
  const nAtoms = oclMol.getAllAtoms();
  for (let i = 0; i < nAtoms; i++) {
    const p = oclMol.getAtomCIPParity(i);
    const origId = idxToId[i];
    if (origId === undefined) continue;
    if (p === OCL.Molecule.cAtomCIPParityRorM) atomCIP[origId] = 'R';
    else if (p === OCL.Molecule.cAtomCIPParitySorP) atomCIP[origId] = 'S';
  }

  const bondCIP: Record<string, 'E' | 'Z'> = {};
  const nBonds = oclMol.getAllBonds();
  for (let i = 0; i < nBonds; i++) {
    if (oclMol.getBondOrder(i) !== 2) continue;
    const p = oclMol.getBondCIPParity(i);
    const id1 = idxToId[oclMol.getBondAtom(0, i)];
    const id2 = idxToId[oclMol.getBondAtom(1, i)];
    if (id1 === undefined || id2 === undefined) continue;
    if (p === OCL.Molecule.cBondCIPParityEorP) bondCIP[`${id1}-${id2}`] = 'E';
    else if (p === OCL.Molecule.cBondCIPParityZorM) bondCIP[`${id1}-${id2}`] = 'Z';
  }

  let lipinskiViolations = 0;
  if (mf.relativeWeight > 500) lipinskiViolations++;
  if (props.logP > 5) lipinskiViolations++;
  if (props.donorCount > 5) lipinskiViolations++;
  if (props.acceptorCount > 10) lipinskiViolations++;

  return {
    smiles,
    formula: mf.formula || '',
    molecularWeight: Number(mf.relativeWeight.toFixed(2)),
    exactMass: Number(mf.absoluteWeight.toFixed(4)),
    logP: Number(props.logP.toFixed(2)),
    tpsa: Number(props.polarSurfaceArea.toFixed(1)),
    hbd: props.donorCount,
    hba: props.acceptorCount,
    rotatableBonds: props.rotatableBondCount,
    stereoCenters: props.stereoCenterCount,
    lipinskiViolations,
    stereoLabels: { atomCIP, bondCIP },
  };
}

/**
 * Parses ANY SMILES string 100% offline using OpenChemLib and generates crisp 2D ACS coordinates!
 */
export async function parseSmilesOfflineWithOCL(
  smiles: string,
  name?: string
): Promise<ParsedMolecule2D> {
  const trimmed = smiles.trim();
  if (!trimmed) throw new Error('Escribe un código SMILES válido.');
  const OCL = await loadOpenChemLib();
  let oclMol: InstanceType<OclModule['Molecule']>;
  try {
    oclMol = OCL.Molecule.fromSmiles(trimmed);
  } catch {
    throw new Error(`SMILES inválido: "${trimmed}"`);
  }
  if (oclMol.getAllAtoms() === 0) {
    throw new Error(`No se pudo interpretar el SMILES "${trimmed}".`);
  }
  oclMol.inventCoordinates();
  return extractParsedFromOcl(OCL, oclMol, name || trimmed);
}

/**
 * Re-computes clean IUPAC/ACS 2D coordinates for any hand-drawn structure using OpenChemLib!
 */
export async function cleanMolecule2DWithOCL(
  mol: ParsedMolecule2D
): Promise<ParsedMolecule2D> {
  if (mol.atoms.length === 0) return mol;
  const OCL = await loadOpenChemLib();
  const { oclMol } = buildOclMolecule(OCL, mol);
  oclMol.inventCoordinates();
  return extractParsedFromOcl(OCL, oclMol, mol.name);
}
