import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Eraser,
  Minus,
  MousePointer2,
  Plus,
  Redo2,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  applyTemplateToMolecule,
  ChemTemplateId,
  computeAtomChemicalState,
  computeZigzagChainPoints,
  ELEMENT_META,
  getBestNewBondAngle,
  nextAtomId,
  normalizeMoleculeToSketch,
  QUICK_ELEMENTS,
  SKETCH_BOND_LEN,
  snapBondDragTarget,
} from '../../utils/chemEngine';
import {
  MoleculeAtom,
  MoleculeBond,
  MoleculeStereoLabels,
  ParsedMolecule2D,
} from '../../utils/molecule2d';

export type SketchTool =
  | 'select'
  | 'bond-single'
  | 'bond-double'
  | 'bond-triple'
  | 'bond-wedge'
  | 'bond-hash'
  | 'chain'
  | 'element'
  | 'charge-plus'
  | 'charge-minus'
  | 'erase'
  | 'template';

interface ChemSketchCanvasProps {
  mol: ParsedMolecule2D;
  onChangeMol: (next: ParsedMolecule2D) => void;
  stereoLabels?: MoleculeStereoLabels | null;
  showStereoLabels: boolean;
  onToggleStereoLabels: () => void;
  onClean2D: () => void;
  cleaning2D: boolean;
  colorMode: 'cpk' | 'mono';
  monoColor: string;
  showAllCarbons: boolean;
}

const TEMPLATE_ITEMS: {
  id: ChemTemplateId;
  label: string;
  title: string;
  svg: React.ReactNode;
}[] = [
  {
    id: 'benzene',
    label: 'Ph',
    title: 'Benceno (clic en enlace para fusionar)',
    svg: (
      <svg viewBox="0 0 28 28" width="20" height="20">
        <polygon points="14,3 23.5,8.5 23.5,19.5 14,25 4.5,19.5 4.5,8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="14" cy="14" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  {
    id: 'cyclohexane',
    label: 'C6',
    title: 'Ciclohexano (clic en enlace para fusionar)',
    svg: (
      <svg viewBox="0 0 28 28" width="20" height="20">
        <polygon points="14,3 23.5,8.5 23.5,19.5 14,25 4.5,19.5 4.5,8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    id: 'cyclopentane',
    label: 'C5',
    title: 'Ciclopentano (clic en enlace para fusionar)',
    svg: (
      <svg viewBox="0 0 28 28" width="20" height="20">
        <polygon points="14,3.5 24,11 20,23.5 8,23.5 4,11" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    id: 'cyclobutane',
    label: 'C4',
    title: 'Ciclobutano',
    svg: (
      <svg viewBox="0 0 28 28" width="20" height="20">
        <rect x="6" y="6" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    id: 'cyclopropane',
    label: 'C3',
    title: 'Ciclopropano',
    svg: (
      <svg viewBox="0 0 28 28" width="20" height="20">
        <polygon points="14,4.5 24,22.5 4,22.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    id: 'pyridine',
    label: 'Py',
    title: 'Piridina (anillo aromático con N)',
    svg: (
      <svg viewBox="0 0 28 28" width="20" height="20">
        <polygon points="14,3 23.5,8.5 23.5,19.5 14,25 4.5,19.5 4.5,8.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <text x="14" y="17.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#2563eb">N</text>
      </svg>
    ),
  },
  {
    id: 'carboxyl',
    label: 'COOH',
    title: 'Grupo Carboxilo (-COOH)',
    svg: (
      <svg viewBox="0 0 36 22" width="26" height="18">
        <text x="18" y="14.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="currentColor">COOH</text>
      </svg>
    ),
  },
  {
    id: 'phosphate',
    label: 'PO₄',
    title: 'Grupo Fosfato (-OPO₃²⁻)',
    svg: (
      <svg viewBox="0 0 36 22" width="26" height="18">
        <text x="18" y="14.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#ea580c">PO₄²⁻</text>
      </svg>
    ),
  },
];

const VIEW_W = 640;
const VIEW_H = 410;

export const ChemSketchCanvas: React.FC<ChemSketchCanvasProps> = ({
  mol,
  onChangeMol,
  stereoLabels,
  showStereoLabels,
  onToggleStereoLabels,
  onClean2D,
  cleaning2D,
  colorMode,
  monoColor,
  showAllCarbons,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [tool, setTool] = useState<SketchTool>('bond-single');
  const [activeElement, setActiveElement] = useState<string>('N');
  const [activeTemplate, setActiveTemplate] = useState<ChemTemplateId>('benzene');

  const [hoveredAtomId, setHoveredAtomId] = useState<number | null>(null);
  const [hoveredBondIdx, setHoveredBondIdx] = useState<number | null>(null);

  const [undoStack, setUndoStack] = useState<ParsedMolecule2D[]>([]);
  const [redoStack, setRedoStack] = useState<ParsedMolecule2D[]>([]);

  const [dragBondPreview, setDragBondPreview] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    snapAtomId: number | null;
  } | null>(null);
  const [dragChainPreview, setDragChainPreview] = useState<{ x: number; y: number }[] | null>(null);

  const dragRef = useRef<
    | {
        kind: 'bond';
        originAtom: MoleculeAtom;
        createdOrigin: boolean;
        moved: boolean;
        targetX: number;
        targetY: number;
        snapAtomId: number | null;
      }
    | {
        kind: 'chain';
        originAtomId: number | null;
        startX: number;
        startY: number;
        pts: { x: number; y: number }[];
      }
    | {
        kind: 'move-atom';
        atomId: number;
        startX: number;
        startY: number;
        origX: number;
        origY: number;
        snapshot: ParsedMolecule2D;
        moved: boolean;
      }
    | {
        kind: 'pan-mol';
        startX: number;
        startY: number;
        snapshot: ParsedMolecule2D;
        moved: boolean;
      }
    | null
  >(null);

  const commitChange = useCallback(
    (nextAtoms: MoleculeAtom[], nextBonds: MoleculeBond[], customSnapshot?: ParsedMolecule2D) => {
      const snap = customSnapshot || mol;
      setUndoStack((prev) => [...prev.slice(-39), snap]);
      setRedoStack([]);
      onChangeMol({
        ...mol,
        atoms: nextAtoms,
        bonds: nextBonds,
        source: 'sketch',
      });
    },
    [mol, onChangeMol]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-39), mol]);
      onChangeMol(last);
      return prev.slice(0, -1);
    });
  }, [mol, onChangeMol]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-39), mol]);
      onChangeMol(next);
      return prev.slice(0, -1);
    });
  }, [mol, onChangeMol]);

  // Keyboard shortcuts: ChemDraw-style hover element mutation + Undo/Redo!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      const key = e.key.toLowerCase();

      // If hovering over an atom, apply ChemDraw-style instant element/charge/delete shortcuts!
      if (hoveredAtomId !== null) {
        const hoverElMap: Record<string, string> = {
          c: 'C',
          n: 'N',
          o: 'O',
          s: 'S',
          p: 'P',
          f: 'F',
          b: 'B',
          h: 'H',
          i: 'I',
          l: 'Cl',
          r: 'Br',
        };
        if (hoverElMap[key]) {
          e.preventDefault();
          const newEl = hoverElMap[key];
          commitChange(
            mol.atoms.map((a) =>
              a.id === hoveredAtomId ? { ...a, element: newEl } : a
            ),
            mol.bonds
          );
          return;
        }
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          commitChange(
            mol.atoms.map((a) =>
              a.id === hoveredAtomId
                ? { ...a, charge: Math.min(3, (a.charge || 0) + 1) }
                : a
            ),
            mol.bonds
          );
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          commitChange(
            mol.atoms.map((a) =>
              a.id === hoveredAtomId
                ? { ...a, charge: Math.max(-3, (a.charge || 0) - 1) }
                : a
            ),
            mol.bonds
          );
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          commitChange(
            mol.atoms.filter((a) => a.id !== hoveredAtomId),
            mol.bonds.filter((b) => b.from !== hoveredAtomId && b.to !== hoveredAtomId)
          );
          setHoveredAtomId(null);
          return;
        }
      }

      // If hovering over a bond, allow 1/2/3 order or Delete!
      if (hoveredBondIdx !== null && mol.bonds[hoveredBondIdx]) {
        if (key === '1' || key === '2' || key === '3') {
          e.preventDefault();
          const ord = Number(key) as 1 | 2 | 3;
          commitChange(
            mol.atoms,
            mol.bonds.map((b, idx) =>
              idx === hoveredBondIdx
                ? { ...b, order: ord, stereo: ord === 1 ? b.stereo : 'none' }
                : b
            )
          );
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          commitChange(
            mol.atoms,
            mol.bonds.filter((_, idx) => idx !== hoveredBondIdx)
          );
          setHoveredBondIdx(null);
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hoveredAtomId, hoveredBondIdx, mol, commitChange, handleUndo, handleRedo]);

  const atomMap = useMemo(
    () => new Map(mol.atoms.map((a) => [a.id, a])),
    [mol.atoms]
  );

  const atomStates = useMemo(() => {
    const map = new Map<number, ReturnType<typeof computeAtomChemicalState>>();
    for (const a of mol.atoms) {
      map.set(a.id, computeAtomChemicalState(a, mol.bonds));
    }
    return map;
  }, [mol.atoms, mol.bonds]);

  const clientToSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: VIEW_W / 2, y: VIEW_H / 2 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H,
    };
  }, []);

  const isBondTool =
    tool === 'bond-single' ||
    tool === 'bond-double' ||
    tool === 'bond-triple' ||
    tool === 'bond-wedge' ||
    tool === 'bond-hash';

  const getBondSpecForTool = (): { order: 1 | 2 | 3; stereo: 'none' | 'up' | 'down' } => {
    if (tool === 'bond-double') return { order: 2, stereo: 'none' };
    if (tool === 'bond-triple') return { order: 3, stereo: 'none' };
    if (tool === 'bond-wedge') return { order: 1, stereo: 'up' };
    if (tool === 'bond-hash') return { order: 1, stereo: 'down' };
    return { order: 1, stereo: 'none' };
  };

  const handleAtomPointerDown = (e: React.PointerEvent, atom: MoleculeAtom) => {
    e.stopPropagation();
    if (e.button !== 0) return;

    if (tool === 'erase') {
      commitChange(
        mol.atoms.filter((a) => a.id !== atom.id),
        mol.bonds.filter((b) => b.from !== atom.id && b.to !== atom.id)
      );
      setHoveredAtomId(null);
      return;
    }

    if (tool === 'element') {
      commitChange(
        mol.atoms.map((a) =>
          a.id === atom.id ? { ...a, element: activeElement } : a
        ),
        mol.bonds
      );
      return;
    }

    if (tool === 'charge-plus' || tool === 'charge-minus') {
      const delta = tool === 'charge-plus' ? 1 : -1;
      commitChange(
        mol.atoms.map((a) =>
          a.id === atom.id
            ? { ...a, charge: Math.max(-3, Math.min(3, (a.charge || 0) + delta)) }
            : a
        ),
        mol.bonds
      );
      return;
    }

    if (tool === 'template') {
      const res = applyTemplateToMolecule(mol.atoms, mol.bonds, activeTemplate, {
        type: 'atom',
        atomId: atom.id,
      });
      commitChange(res.atoms, res.bonds);
      return;
    }

    if (tool === 'chain') {
      dragRef.current = {
        kind: 'chain',
        originAtomId: atom.id,
        startX: atom.x,
        startY: atom.y,
        pts: [{ x: atom.x, y: atom.y }],
      };
      setDragChainPreview([{ x: atom.x, y: atom.y }]);
      return;
    }

    if (tool === 'select') {
      const pt = clientToSvg(e.clientX, e.clientY);
      dragRef.current = {
        kind: 'move-atom',
        atomId: atom.id,
        startX: pt.x,
        startY: pt.y,
        origX: atom.x,
        origY: atom.y,
        snapshot: mol,
        moved: false,
      };
      return;
    }

    if (isBondTool) {
      dragRef.current = {
        kind: 'bond',
        originAtom: atom,
        createdOrigin: false,
        moved: false,
        targetX: atom.x,
        targetY: atom.y,
        snapAtomId: null,
      };
    }
  };

  const handleBondPointerDown = (e: React.PointerEvent, bondIdx: number) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const bond = mol.bonds[bondIdx];
    if (!bond) return;

    if (tool === 'erase') {
      commitChange(
        mol.atoms,
        mol.bonds.filter((_, i) => i !== bondIdx)
      );
      setHoveredBondIdx(null);
      return;
    }

    if (tool === 'template') {
      const res = applyTemplateToMolecule(mol.atoms, mol.bonds, activeTemplate, {
        type: 'bond',
        bondIndex: bondIdx,
      });
      commitChange(res.atoms, res.bonds);
      return;
    }

    if (tool === 'bond-wedge' || tool === 'bond-hash') {
      const desired: 'up' | 'down' = tool === 'bond-wedge' ? 'up' : 'down';
      commitChange(
        mol.atoms,
        mol.bonds.map((b, i) => {
          if (i !== bondIdx) return b;
          if (b.order === 1 && b.stereo === desired) {
            // Flip wedge direction on second click!
            return { ...b, from: b.to, to: b.from };
          }
          return { ...b, order: 1, stereo: desired };
        })
      );
      return;
    }

    if (tool === 'bond-double') {
      commitChange(
        mol.atoms,
        mol.bonds.map((b, i) =>
          i === bondIdx
            ? { ...b, order: b.order === 2 ? 1 : 2, stereo: 'none' }
            : b
        )
      );
      return;
    }

    if (tool === 'bond-triple') {
      commitChange(
        mol.atoms,
        mol.bonds.map((b, i) =>
          i === bondIdx
            ? { ...b, order: b.order === 3 ? 1 : 3, stereo: 'none' }
            : b
        )
      );
      return;
    }

    if (tool === 'bond-single' || tool === 'select') {
      // Cycle bond order 1 -> 2 -> 3 -> 1 like ChemDraw!
      const nextOrd: 1 | 2 | 3 = bond.order === 1 ? 2 : bond.order === 2 ? 3 : 1;
      commitChange(
        mol.atoms,
        mol.bonds.map((b, i) =>
          i === bondIdx ? { ...b, order: nextOrd, stereo: 'none' } : b
        )
      );
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const pt = clientToSvg(e.clientX, e.clientY);

    if (tool === 'select') {
      dragRef.current = {
        kind: 'pan-mol',
        startX: pt.x,
        startY: pt.y,
        snapshot: mol,
        moved: false,
      };
      return;
    }

    if (tool === 'element') {
      const id = nextAtomId(mol.atoms);
      commitChange(
        [
          ...mol.atoms,
          {
            id,
            element: activeElement,
            x: Math.round(pt.x * 10) / 10,
            y: Math.round(pt.y * 10) / 10,
          },
        ],
        mol.bonds
      );
      return;
    }

    if (tool === 'template') {
      const res = applyTemplateToMolecule(mol.atoms, mol.bonds, activeTemplate, {
        type: 'empty',
        x: pt.x,
        y: pt.y,
      });
      commitChange(res.atoms, res.bonds);
      return;
    }

    if (tool === 'chain') {
      dragRef.current = {
        kind: 'chain',
        originAtomId: null,
        startX: pt.x,
        startY: pt.y,
        pts: [{ x: pt.x, y: pt.y }],
      };
      setDragChainPreview([{ x: pt.x, y: pt.y }]);
      return;
    }

    if (isBondTool) {
      const virtualOrigin: MoleculeAtom = {
        id: nextAtomId(mol.atoms),
        element: 'C',
        x: Math.round(pt.x * 10) / 10,
        y: Math.round(pt.y * 10) / 10,
      };
      dragRef.current = {
        kind: 'bond',
        originAtom: virtualOrigin,
        createdOrigin: true,
        moved: false,
        targetX: virtualOrigin.x,
        targetY: virtualOrigin.y,
        snapAtomId: null,
      };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const pt = clientToSvg(e.clientX, e.clientY);

    if (drag.kind === 'move-atom') {
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      if (Math.hypot(dx, dy) > 2) drag.moved = true;
      onChangeMol({
        ...mol,
        atoms: mol.atoms.map((a) =>
          a.id === drag.atomId
            ? {
                ...a,
                x: Math.round((drag.origX + dx) * 10) / 10,
                y: Math.round((drag.origY + dy) * 10) / 10,
              }
            : a
        ),
        source: 'sketch',
      });
      return;
    }

    if (drag.kind === 'pan-mol') {
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      if (Math.hypot(dx, dy) > 2) drag.moved = true;
      onChangeMol({
        ...drag.snapshot,
        atoms: drag.snapshot.atoms.map((a) => ({
          ...a,
          x: Math.round((a.x + dx) * 10) / 10,
          y: Math.round((a.y + dy) * 10) / 10,
        })),
        source: 'sketch',
      });
      return;
    }

    if (drag.kind === 'chain') {
      const pts = computeZigzagChainPoints(drag.startX, drag.startY, pt.x, pt.y);
      drag.pts = pts;
      setDragChainPreview(pts);
      return;
    }

    if (drag.kind === 'bond') {
      const dist = Math.hypot(pt.x - drag.originAtom.x, pt.y - drag.originAtom.y);
      if (dist > 10) {
        drag.moved = true;
        const snapped = snapBondDragTarget(
          drag.originAtom,
          pt.x,
          pt.y,
          mol.atoms,
          e.altKey
        );
        drag.targetX = snapped.x;
        drag.targetY = snapped.y;
        drag.snapAtomId = snapped.snapAtom?.id ?? null;
        setDragBondPreview({
          x1: drag.originAtom.x,
          y1: drag.originAtom.y,
          x2: snapped.x,
          y2: snapped.y,
          snapAtomId: drag.snapAtomId,
        });
      } else {
        drag.moved = false;
        setDragBondPreview(null);
      }
    }
  };

  const handleCanvasPointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragBondPreview(null);
    setDragChainPreview(null);

    if (!drag) return;

    if (drag.kind === 'move-atom' || drag.kind === 'pan-mol') {
      if (drag.moved) {
        setUndoStack((prev) => [...prev.slice(-39), drag.snapshot]);
        setRedoStack([]);
      }
      return;
    }

    if (drag.kind === 'chain') {
      if (drag.pts.length < 2) return;
      const nextAtoms = mol.atoms.map((a) => ({ ...a }));
      const nextBonds = mol.bonds.map((b) => ({ ...b }));
      let idCounter = nextAtomId(nextAtoms);
      const chainIds: number[] = [];

      drag.pts.forEach((p, idx) => {
        if (idx === 0 && drag.originAtomId !== null) {
          chainIds.push(drag.originAtomId);
          return;
        }
        const near = nextAtoms.find((a) => Math.hypot(a.x - p.x, a.y - p.y) < 13);
        if (near) {
          chainIds.push(near.id);
        } else {
          const id = idCounter++;
          nextAtoms.push({ id, element: 'C', x: p.x, y: p.y });
          chainIds.push(id);
        }
      });

      for (let i = 0; i < chainIds.length - 1; i++) {
        const u = chainIds[i];
        const v = chainIds[i + 1];
        if (u === v) continue;
        const exists = nextBonds.some(
          (b) => (b.from === u && b.to === v) || (b.from === v && b.to === u)
        );
        if (!exists) {
          nextBonds.push({ from: u, to: v, order: 1, stereo: 'none' });
        }
      }
      commitChange(nextAtoms, nextBonds);
      return;
    }

    if (drag.kind === 'bond') {
      const spec = getBondSpecForTool();
      const nextAtoms = mol.atoms.map((a) => ({ ...a }));
      const nextBonds = mol.bonds.map((b) => ({ ...b }));
      let originId = drag.originAtom.id;

      if (drag.createdOrigin) {
        nextAtoms.push({ ...drag.originAtom });
      }

      let destId: number;
      if (drag.moved) {
        if (drag.snapAtomId !== null) {
          destId = drag.snapAtomId;
        } else {
          destId = nextAtomId(nextAtoms);
          nextAtoms.push({
            id: destId,
            element: 'C',
            x: drag.targetX,
            y: drag.targetY,
          });
        }
      } else {
        // Single click: sprout bond automatically at ideal chemical ACS angle!
        const angle = drag.createdOrigin
          ? -Math.PI / 6
          : getBestNewBondAngle(drag.originAtom, nextAtoms, nextBonds);
        const nx = Math.round((drag.originAtom.x + Math.cos(angle) * SKETCH_BOND_LEN) * 10) / 10;
        const ny = Math.round((drag.originAtom.y + Math.sin(angle) * SKETCH_BOND_LEN) * 10) / 10;
        const existingHit = nextAtoms.find(
          (a) => a.id !== originId && Math.hypot(a.x - nx, a.y - ny) < 14
        );
        if (existingHit) {
          destId = existingHit.id;
        } else {
          destId = nextAtomId(nextAtoms);
          nextAtoms.push({ id: destId, element: 'C', x: nx, y: ny });
        }
      }

      if (originId !== destId) {
        const existingIdx = nextBonds.findIndex(
          (b) =>
            (b.from === originId && b.to === destId) ||
            (b.from === destId && b.to === originId)
        );
        if (existingIdx >= 0) {
          nextBonds[existingIdx] = {
            from: originId,
            to: destId,
            order: spec.order,
            stereo: spec.stereo,
          };
        } else {
          nextBonds.push({
            from: originId,
            to: destId,
            order: spec.order,
            stereo: spec.stereo,
          });
        }
      }

      commitChange(nextAtoms, nextBonds);
    }
  };

  const getAtomDisplayColor = (el: string) =>
    colorMode === 'mono' ? monoColor : ELEMENT_META[el]?.color || '#1e293b';

  const shouldRenderLabel = (a: MoleculeAtom) => {
    const st = atomStates.get(a.id);
    return (
      a.element !== 'C' ||
      showAllCarbons ||
      Boolean(a.charge && a.charge !== 0) ||
      (st?.bondOrderSum || 0) === 0
    );
  };

  return (
    <div className="chem-sketch-shell">
      {/* TOP ELEMENT & ACTION STRIP */}
      <div className="chem-sketch-topbar">
        <div className="chem-elem-strip" title="Haz clic para pintar átomos, o pasa el ratón por un vértice y pulsa C, N, O, S, P, F, L (Cl), R (Br)">
          {QUICK_ELEMENTS.map((el) => {
            const active = tool === 'element' && activeElement === el;
            return (
              <button
                key={el}
                type="button"
                className={`chem-elem-btn ${active ? 'active' : ''}`}
                style={{
                  color: active ? '#ffffff' : ELEMENT_META[el]?.color || '#1e293b',
                }}
                onClick={() => {
                  setActiveElement(el);
                  setTool('element');
                }}
                title={`Átomo ${el}`}
              >
                {el}
              </button>
            );
          })}
        </div>

        <div className="chem-action-strip">
          <button
            type="button"
            className="chem-mini-btn"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Deshacer (Cmd/Ctrl+Z)"
          >
            <Undo2 size={13} />
          </button>
          <button
            type="button"
            className="chem-mini-btn"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Rehacer (Cmd/Ctrl+Shift+Z)"
          >
            <Redo2 size={13} />
          </button>
          <button
            type="button"
            className="chem-mini-btn primary-soft"
            onClick={onClean2D}
            disabled={cleaning2D || mol.atoms.length === 0}
            title="Reacomodar geometría 2D IUPAC/ACS con OpenChemLib"
          >
            <Sparkles size={13} />
            <span>{cleaning2D ? 'Limpiando…' : 'Limpiar 2D'}</span>
          </button>
          <button
            type="button"
            className={`chem-mini-btn ${showStereoLabels ? 'active' : ''}`}
            onClick={onToggleStereoLabels}
            title="Mostrar estereoquímica Cahn-Ingold-Prelog (R/S y E/Z)"
          >
            <span>R/S · E/Z</span>
          </button>
          <button
            type="button"
            className="chem-mini-btn"
            onClick={() => {
              if (mol.atoms.length === 0) return;
              onChangeMol(normalizeMoleculeToSketch(mol, VIEW_W / 2, VIEW_H / 2));
            }}
            title="Centrar estructura en el lienzo"
          >
            <Crosshair size={13} />
          </button>
          <button
            type="button"
            className="chem-mini-btn danger"
            onClick={() => commitChange([], [])}
            disabled={mol.atoms.length === 0}
            title="Vaciar lienzo químico"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* MAIN WORKSPACE: LEFT TOOL RAIL + INTERACTIVE SVG SKETCHPAD */}
      <div className="chem-sketch-main">
        <div className="chem-tool-rail">
          <button
            type="button"
            className={`chem-tool-btn ${tool === 'select' ? 'active' : ''}`}
            onClick={() => setTool('select')}
            title="Mover átomos / Ciclar orden de enlace"
          >
            <MousePointer2 size={15} />
          </button>
          <button
            type="button"
            className={`chem-tool-btn ${tool === 'bond-single' ? 'active' : ''}`}
            onClick={() => setTool('bond-single')}
            title="Enlace simple (clic para 120° automático o arrastra para cerrar anillo)"
          >
            <svg viewBox="0 0 24 24" width="18" height="18">
              <line x1="4" y1="18" x2="20" y2="6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className={`chem-tool-btn ${tool === 'bond-double' ? 'active' : ''}`}
            onClick={() => setTool('bond-double')}
            title="Enlace doble (=)"
          >
            <svg viewBox="0 0 24 24" width="18" height="18">
              <line x1="4" y1="16" x2="18" y2="5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="6" y1="19.5" x2="20" y2="9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className={`chem-tool-btn ${tool === 'bond-triple' ? 'active' : ''}`}
            onClick={() => setTool('bond-triple')}
            title="Enlace triple (≡, geometría lineal 180°)"
          >
            <svg viewBox="0 0 24 24" width="18" height="18">
              <line x1="3.5" y1="14.5" x2="16.5" y2="4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              <line x1="5.5" y1="17.5" x2="18.5" y2="7.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              <line x1="7.5" y1="20.5" x2="20.5" y2="10.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className={`chem-tool-btn ${tool === 'bond-wedge' ? 'active' : ''}`}
            onClick={() => setTool('bond-wedge')}
            title="Cuña sólida (estereoquímica hacia adelante · clic para invertir)"
          >
            <svg viewBox="0 0 24 24" width="18" height="18">
              <polygon points="4,18 18,4 21,9" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            className={`chem-tool-btn ${tool === 'bond-hash' ? 'active' : ''}`}
            onClick={() => setTool('bond-hash')}
            title="Cuña punteada (estereoquímica hacia atrás · clic para invertir)"
          >
            <svg viewBox="0 0 24 24" width="18" height="18">
              <line x1="5" y1="17" x2="6.5" y2="18.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="8" y1="14" x2="10.5" y2="16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="11" y1="10.5" x2="14.5" y2="14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="14.5" y1="7" x2="19" y2="11.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className={`chem-tool-btn ${tool === 'chain' ? 'active' : ''}`}
            onClick={() => setTool('chain')}
            title="Cadena alquílica zigzag (arrastra para dibujar C₂–C₁₄)"
          >
            <svg viewBox="0 0 24 24" width="18" height="18">
              <polyline points="2,16 7,8 12,16 17,8 22,16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <div className="chem-rail-sep" />

          <button
            type="button"
            className={`chem-tool-btn ${tool === 'charge-plus' ? 'active' : ''}`}
            onClick={() => setTool('charge-plus')}
            title="Carga formal positiva (+1)"
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            className={`chem-tool-btn ${tool === 'charge-minus' ? 'active' : ''}`}
            onClick={() => setTool('charge-minus')}
            title="Carga formal negativa (−1)"
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className={`chem-tool-btn ${tool === 'erase' ? 'active' : ''}`}
            onClick={() => setTool('erase')}
            title="Borrador (o pulsa Supr/Backspace sobre átomo/enlace)"
          >
            <Eraser size={15} />
          </button>
        </div>

        <div className="chem-sketch-stage">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="chem-sketch-svg"
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerLeave={handleCanvasPointerUp}
          >
            <defs>
              <pattern
                id="chemSketchDots"
                width="22"
                height="22"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="11" cy="11" r="0.85" fill="#cbd5e1" />
              </pattern>
            </defs>

            <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="url(#chemSketchDots)" />

            {mol.atoms.length === 0 && !dragBondPreview && !dragChainPreview && (
              <text
                x={VIEW_W / 2}
                y={VIEW_H / 2}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="13"
                fontWeight="500"
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                Haz clic o arrastra para dibujar enlaces · Usa anillos abajo o carga un SMILES
              </text>
            )}

            {/* BONDS */}
            {mol.bonds.map((b, idx) => {
              const a1 = atomMap.get(b.from);
              const a2 = atomMap.get(b.to);
              if (!a1 || !a2) return null;
              const dx = a2.x - a1.x;
              const dy = a2.y - a1.y;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;
              const nx = -uy;
              const ny = ux;
              const trim1 = shouldRenderLabel(a1) ? 11 : 0;
              const trim2 = shouldRenderLabel(a2) ? 11 : 0;
              const x1 = a1.x + ux * trim1;
              const y1 = a1.y + uy * trim1;
              const x2 = a2.x - ux * trim2;
              const y2 = a2.y - uy * trim2;
              const isHov = hoveredBondIdx === idx;
              const strokeC = colorMode === 'mono' ? monoColor : '#1e293b';
              const ez =
                showStereoLabels && b.order === 2 && stereoLabels
                  ? stereoLabels.bondCIP[`${b.from}-${b.to}`] ||
                    stereoLabels.bondCIP[`${b.to}-${b.from}`]
                  : undefined;

              return (
                <g
                  key={`b-${idx}-${b.from}-${b.to}`}
                  onPointerEnter={() => setHoveredBondIdx(idx)}
                  onPointerLeave={() =>
                    setHoveredBondIdx((cur) => (cur === idx ? null : cur))
                  }
                  onPointerDown={(e) => handleBondPointerDown(e, idx)}
                  style={{ cursor: tool === 'erase' ? 'not-allowed' : 'pointer' }}
                >
                  {/* Wide transparent hit line */}
                  <line
                    x1={a1.x}
                    y1={a1.y}
                    x2={a2.x}
                    y2={a2.y}
                    stroke={
                      isHov
                        ? tool === 'erase'
                          ? 'rgba(239,68,68,0.28)'
                          : 'rgba(37,99,235,0.20)'
                        : 'transparent'
                    }
                    strokeWidth={13}
                    strokeLinecap="round"
                  />

                  {b.order === 1 && b.stereo === 'up' ? (
                    <polygon
                      points={`${x1.toFixed(1)},${y1.toFixed(1)} ${(x2 + nx * 4.6).toFixed(1)},${(y2 + ny * 4.6).toFixed(1)} ${(x2 - nx * 4.6).toFixed(1)},${(y2 - ny * 4.6).toFixed(1)}`}
                      fill={strokeC}
                    />
                  ) : b.order === 1 && b.stereo === 'down' ? (
                    Array.from({ length: 6 }).map((_, si) => {
                      const t = (si + 1) / 6.35;
                      const cx = x1 + (x2 - x1) * t;
                      const cy = y1 + (y2 - y1) * t;
                      const hw = Math.max(1, 4.8 * t);
                      return (
                        <line
                          key={si}
                          x1={cx + nx * hw}
                          y1={cy + ny * hw}
                          x2={cx - nx * hw}
                          y2={cy - ny * hw}
                          stroke={strokeC}
                          strokeWidth={1.6}
                          strokeLinecap="round"
                        />
                      );
                    })
                  ) : b.order === 1 ? (
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={strokeC}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                    />
                  ) : b.order === 2 ? (
                    <>
                      <line
                        x1={x1 + nx * 2.8}
                        y1={y1 + ny * 2.8}
                        x2={x2 + nx * 2.8}
                        y2={y2 + ny * 2.8}
                        stroke={strokeC}
                        strokeWidth={2.1}
                        strokeLinecap="round"
                      />
                      <line
                        x1={x1 - nx * 2.8}
                        y1={y1 - ny * 2.8}
                        x2={x2 - nx * 2.8}
                        y2={y2 - ny * 2.8}
                        stroke={strokeC}
                        strokeWidth={2.1}
                        strokeLinecap="round"
                      />
                    </>
                  ) : (
                    <>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={strokeC}
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                      <line
                        x1={x1 + nx * 3.9}
                        y1={y1 + ny * 3.9}
                        x2={x2 + nx * 3.9}
                        y2={y2 + ny * 3.9}
                        stroke={strokeC}
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                      <line
                        x1={x1 - nx * 3.9}
                        y1={y1 - ny * 3.9}
                        x2={x2 - nx * 3.9}
                        y2={y2 - ny * 3.9}
                        stroke={strokeC}
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                    </>
                  )}

                  {ez && (
                    <text
                      x={(x1 + x2) / 2 + nx * 12}
                      y={(y1 + y2) / 2 + ny * 12 + 3}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fontStyle="italic"
                      fill="#7c3aed"
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      ({ez})
                    </text>
                  )}
                </g>
              );
            })}

            {/* LIVE DRAG BOND PREVIEW */}
            {dragBondPreview && (
              <g style={{ pointerEvents: 'none' }}>
                <line
                  x1={dragBondPreview.x1}
                  y1={dragBondPreview.y1}
                  x2={dragBondPreview.x2}
                  y2={dragBondPreview.y2}
                  stroke="#2563eb"
                  strokeWidth={2.2}
                  strokeDasharray="5 3"
                  strokeLinecap="round"
                />
                {dragBondPreview.snapAtomId !== null && (
                  <circle
                    cx={dragBondPreview.x2}
                    cy={dragBondPreview.y2}
                    r={11}
                    fill="rgba(16,185,129,0.22)"
                    stroke="#10b981"
                    strokeWidth={2}
                  />
                )}
              </g>
            )}

            {/* LIVE ZIGZAG CHAIN PREVIEW */}
            {dragChainPreview && dragChainPreview.length > 1 && (
              <g style={{ pointerEvents: 'none' }}>
                <polyline
                  points={dragChainPreview
                    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth={2.2}
                  strokeDasharray="5 3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect
                  x={dragChainPreview[dragChainPreview.length - 1].x + 8}
                  y={dragChainPreview[dragChainPreview.length - 1].y - 18}
                  width={32}
                  height={18}
                  rx={5}
                  fill="#1e40af"
                />
                <text
                  x={dragChainPreview[dragChainPreview.length - 1].x + 24}
                  y={dragChainPreview[dragChainPreview.length - 1].y - 6}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="700"
                >
                  C{dragChainPreview.length}
                </text>
              </g>
            )}

            {/* ATOMS */}
            {mol.atoms.map((a) => {
              const st = atomStates.get(a.id);
              const isHov = hoveredAtomId === a.id;
              const isValErr = Boolean(st?.valenceError);
              const showLbl = shouldRenderLabel(a);
              const col = getAtomDisplayColor(a.element);
              const hCount = st?.implicitH || 0;
              const chg = a.charge || 0;
              const cip =
                showStereoLabels && stereoLabels?.atomCIP[a.id]
                  ? stereoLabels.atomCIP[a.id]
                  : undefined;

              return (
                <g
                  key={`a-${a.id}`}
                  transform={`translate(${a.x}, ${a.y})`}
                  onPointerEnter={() => setHoveredAtomId(a.id)}
                  onPointerLeave={() =>
                    setHoveredAtomId((cur) => (cur === a.id ? null : cur))
                  }
                  onPointerDown={(e) => handleAtomPointerDown(e, a)}
                  style={{
                    cursor:
                      tool === 'select'
                        ? 'grab'
                        : tool === 'erase'
                        ? 'not-allowed'
                        : 'pointer',
                  }}
                >
                  {/* Valence Error Warning Halo (ChemDraw style!) */}
                  {isValErr && (
                    <rect
                      x={-13}
                      y={-12}
                      width={26}
                      height={24}
                      rx={5}
                      fill="rgba(239,68,68,0.14)"
                      stroke="#ef4444"
                      strokeWidth={1.8}
                      strokeDasharray="3 2"
                    >
                      <title>{st?.errorMessage || 'Error de valencia'}</title>
                    </rect>
                  )}

                  {/* Hit / Hover Circle */}
                  <circle
                    r={11.5}
                    fill={
                      isHov
                        ? tool === 'erase'
                          ? 'rgba(239,68,68,0.22)'
                          : 'rgba(37,99,235,0.16)'
                        : 'transparent'
                    }
                    stroke={isHov ? (tool === 'erase' ? '#ef4444' : '#2563eb') : 'none'}
                    strokeWidth={1.3}
                  />

                  {showLbl && (
                    <>
                      <circle r={9} fill="#ffffff" fillOpacity={0.86} style={{ pointerEvents: 'none' }} />
                      <text
                        x={0}
                        y={4.5}
                        textAnchor="middle"
                        fontSize="13.5"
                        fontWeight="700"
                        fontFamily="Inter, Arial, sans-serif"
                        fill={isValErr ? '#dc2626' : col}
                        style={{ pointerEvents: 'none', userSelect: 'none' }}
                      >
                        {a.element}
                        {hCount === 1 && 'H'}
                        {hCount > 1 && (
                          <>
                            H
                            <tspan dy="3" fontSize="74%">
                              {hCount}
                            </tspan>
                          </>
                        )}
                        {chg !== 0 && (
                          <tspan dy={hCount > 1 ? '-7' : '-4'} fontSize="72%">
                            {chg > 0
                              ? chg === 1
                                ? '+'
                                : `${chg}+`
                              : chg === -1
                              ? '−'
                              : `${Math.abs(chg)}−`}
                          </tspan>
                        )}
                      </text>
                    </>
                  )}

                  {cip && (
                    <text
                      x={12}
                      y={-7}
                      textAnchor="start"
                      fontSize="10"
                      fontWeight="700"
                      fontStyle="italic"
                      fill="#7c3aed"
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      ({cip})
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* BOTTOM RING & FUNCTIONAL GROUP TEMPLATE BAR */}
      <div className="chem-template-bar">
        <span className="chem-bar-caption">Anillos y grupos:</span>
        {TEMPLATE_ITEMS.map((tpl) => {
          const active = tool === 'template' && activeTemplate === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              className={`chem-tpl-btn ${active ? 'active' : ''}`}
              onClick={() => {
                setActiveTemplate(tpl.id);
                setTool('template');
              }}
              title={tpl.title}
            >
              {tpl.svg}
            </button>
          );
        })}
        <span className="chem-hover-hint">
          <AlertTriangle size={11} style={{ display: 'none' }} />
          Tip: pasa el cursor por un átomo y pulsa <strong>C, N, O, S, P, F, L (Cl), R (Br)</strong> o <strong>Supr</strong>
        </span>
      </div>
    </div>
  );
};
