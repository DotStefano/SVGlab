import { describe, expect, it } from 'vitest';
import { parseMmcifText, parsePdbText, parseStructureText, renderPdbToSvg } from '../pdbParser';

const pdbLine = (rec: string, serial: number, name: string, res: string, chain: string, seq: number, x: number, y: number, z: number, el: string) =>
  `${rec.padEnd(6)}${String(serial).padStart(5)}  ${name.padEnd(3)} ${res.padStart(3)} ${chain}${String(seq).padStart(4)}    ${x.toFixed(3).padStart(8)}${y.toFixed(3).padStart(8)}${z.toFixed(3).padStart(8)}  1.00  0.00          ${el.padStart(2)}`;

// straight chain of n CA atoms 3.8 Å apart
const chain = (n: number, chainId = 'A', rec = 'ATOM', start = 1, offset = 0) =>
  Array.from({ length: n }, (_, i) => pdbLine(rec, i + 1, 'CA', 'ALA', chainId, start + i, offset + i * 3.8, 0, 0, 'C'));

describe('PDB / mmCIF import', () => {
  it('uses only the first MODEL of NMR files', () => {
    const txt = ['MODEL        1', ...chain(10), 'ENDMDL', 'MODEL        2', ...chain(10), 'ENDMDL'].join('\n');
    expect(parsePdbText(txt).atoms).toHaveLength(10);
  });

  it('keeps selenomethionine (MSE) C-alphas but not calcium ions', () => {
    const txt = [...chain(5), pdbLine('HETATM', 6, 'CA', 'MSE', 'A', 6, 19, 0, 0, 'C'), pdbLine('HETATM', 7, 'CA', 'CA', 'A', 101, 40, 40, 40, 'CA')].join('\n');
    const s = parsePdbText(txt);
    expect(s.atoms.map((a) => a.resName)).toEqual(['ALA', 'ALA', 'ALA', 'ALA', 'ALA', 'MSE']);
  });

  it('thins huge structures without breaking the chain trace', () => {
    const txt = chain(3000).join('\n');
    const s = parsePdbText(txt);
    expect(s.atoms.length).toBeLessThanOrEqual(910);
    expect(s.residueCount).toBe(3000);
    const svg = renderPdbToSvg(s, { rotX: 0, rotY: 0, rotZ: 0, style: 'ribbon', colorScheme: 'mono' });
    expect((svg.match(/<g>/g) || []).length).toBe(s.atoms.length - 1);
  });

  it('does not join across a real gap or between chains', () => {
    const txt = [...chain(5, 'A'), ...chain(5, 'A', 'ATOM', 20, 60), ...chain(5, 'B', 'ATOM', 1, 200)].join('\n');
    const svg = renderPdbToSvg(parsePdbText(txt), { rotX: 0, rotY: 0, rotZ: 0, style: 'ribbon', colorScheme: 'mono' });
    expect((svg.match(/<g>/g) || []).length).toBe(12);
  });

  it('parses mmCIF with a single-row helix and detects the format', () => {
    const atoms = Array.from({ length: 6 }, (_, i) => `ATOM ${i + 1} C CA . ALA A 1 ${i + 1} ? ${(i * 3.8).toFixed(3)} 0.000 0.000 1.00 0.00 ? ${i + 1} ALA A CA 1`).join('\n');
    const cif = `data_1ABC
_entry.id 1ABC
_struct.title 'Test protein'
#
_struct_conf.conf_type_id HELX_P
_struct_conf.beg_auth_asym_id A
_struct_conf.beg_auth_seq_id 2
_struct_conf.end_auth_seq_id 4
#
loop_
_atom_site.group_PDB
_atom_site.id
_atom_site.type_symbol
_atom_site.label_atom_id
_atom_site.label_alt_id
_atom_site.label_comp_id
_atom_site.label_asym_id
_atom_site.label_entity_id
_atom_site.label_seq_id
_atom_site.pdbx_PDB_ins_code
_atom_site.Cartn_x
_atom_site.Cartn_y
_atom_site.Cartn_z
_atom_site.occupancy
_atom_site.B_iso_or_equiv
_atom_site.pdbx_formal_charge
_atom_site.auth_seq_id
_atom_site.auth_comp_id
_atom_site.auth_asym_id
_atom_site.auth_atom_id
_atom_site.pdbx_PDB_model_num
${atoms}
#
`;
    const s = parseStructureText(cif);
    expect(s.pdbId).toBe('1ABC');
    expect(s.title).toBe('Test protein');
    expect(s.atoms.map((a) => a.ss)).toEqual(['coil', 'helix', 'helix', 'helix', 'coil', 'coil']);
    expect(parseMmcifText(cif).atoms).toHaveLength(6);
  });
});

import { buildDemoPdbStructure, packStructure, unpackStructure } from '../pdbParser';

describe('Editable 3D proteins on the canvas', () => {
  it('packs and unpacks a structure without changing the drawing', () => {
    for (const s of [buildDemoPdbStructure('dimer'), parsePdbText([...chain(5, 'A'), ...chain(5, 'A', 'ATOM', 20, 60)].join('\n'))]) {
      const opts = { rotX: 10, rotY: 40, rotZ: 5, style: 'ribbon' as const, colorScheme: 'chain' as const };
      const packed = { ...packStructure(s), ...opts, monoColor: '#3b82f6' };
      const back = unpackStructure(JSON.parse(JSON.stringify(packed)));
      expect(back.atoms).toHaveLength(s.atoms.length);
      const count = (x: string) => (x.match(/<g>/g) || []).length;
      expect(count(renderPdbToSvg(back, opts))).toBe(count(renderPdbToSvg(s, opts)));
    }
  });
});
