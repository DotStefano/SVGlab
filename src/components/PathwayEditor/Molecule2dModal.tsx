import React, { useMemo, useState } from 'react';
import { Check, FlaskConical, Loader2, Search, X } from 'lucide-react';
import {
  fetchMoleculeFromPubChem,
  getDemoMolecule2D,
  ParsedMolecule2D,
  renderMolecule2DToSvg,
} from '../../utils/molecule2d';

interface Molecule2dModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertMoleculeSvg: (svgCode: string, name: string, preferredMaxSize?: number) => void;
}

export const Molecule2dModal: React.FC<Molecule2dModalProps> = ({
  isOpen,
  onClose,
  onInsertMoleculeSvg,
}) => {
  const [queryMode, setQueryMode] = useState<'name' | 'smiles'>('name');
  const [query, setQuery] = useState('aspirin');
  const [mol, setMol] = useState<ParsedMolecule2D>(() => getDemoMolecule2D('aspirin'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [colorMode, setColorMode] = useState<'cpk' | 'mono'>('cpk');
  const [monoColor, setMonoColor] = useState('#1e293b');
  const [bondWidth, setBondWidth] = useState(2.2);
  const [showAllCarbons, setShowAllCarbons] = useState(false);
  const [showTitle, setShowTitle] = useState(true);
  const [showFormula, setShowFormula] = useState(true);
  const [transparentBg, setTransparentBg] = useState(true);

  const svgMarkup = useMemo(
    () =>
      renderMolecule2DToSvg(mol, {
        colorMode,
        monoColor,
        bondWidth,
        showAllCarbons,
        showTitle,
        showFormula,
        transparentBg,
      }),
    [mol, colorMode, monoColor, bondWidth, showAllCarbons, showTitle, showFormula, transparentBg]
  );

  if (!isOpen) return null;

  const handleSearch = async () => {
    setLoading(true);
    setError(null);
    try {
      const fetched = await fetchMoleculeFromPubChem(query, queryMode);
      setMol(fetched);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo consultar PubChem.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card spectrum-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-wrap">
            <FlaskConical size={18} className="accent-icon" />
            <div>
              <h3>Estructura Química 2D (Nombre / SMILES → SVG)</h3>
              <p className="modal-subtitle">
                Consulta PubChem por nombre o SMILES y genera un vector 2D estilo ACS 100% editable
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="pdb-source-bar">
          <div className="segmented-control mini-toggle-seg">
            <button
              type="button"
              className={queryMode === 'name' ? 'active' : ''}
              onClick={() => setQueryMode('name')}
            >
              Nombre (PubChem)
            </button>
            <button
              type="button"
              className={queryMode === 'smiles' ? 'active' : ''}
              onClick={() => setQueryMode('smiles')}
            >
              SMILES
            </button>
          </div>

          <div className="mol-search-inline">
            <input
              type="text"
              placeholder={
                queryMode === 'smiles'
                  ? 'Ej. CC(=O)Oc1ccccc1C(=O)O'
                  : 'Ej. glucose, caffeine, ATP, ibuprofen...'
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearch();
              }}
            />
            <button
              type="button"
              className="chip-btn primary-chip"
              disabled={loading || !query.trim()}
              onClick={handleSearch}
            >
              {loading ? <Loader2 size={13} className="spin-icon" /> : <Search size={13} />}
              <span>Buscar</span>
            </button>
          </div>

          <div className="pdb-demos">
            <span className="small-muted">Offline:</span>
            {(
              [
                ['aspirin', 'Aspirina'],
                ['glucose', 'Glucosa'],
                ['caffeine', 'Cafeína'],
                ['dopamine', 'Dopamina'],
                ['atp', 'ATP'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                className="link-mini-btn"
                onClick={() => {
                  setMol(getDemoMolecule2D(id));
                  setError(null);
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="video-error-box">{error}</div>}

        <div className="spectrum-body-grid">
          <div className="spectrum-preview-col">
            <div
              className="spectrum-svg-stage mol-svg-stage"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
            <div className="pdb-viewport-meta">
              <span>
                {mol.atoms.length} átomos pesados · {mol.bonds.length} enlaces
                {mol.cid ? ` · PubChem CID ${mol.cid}` : ' · Demo local'}
              </span>
              {mol.formula && <span>Fórmula: {mol.formula}</span>}
            </div>
          </div>

          <div className="spectrum-controls-col">
            <div className="field-group">
              <label>Nombre mostrado</label>
              <input
                type="text"
                value={mol.name}
                onChange={(e) => setMol((prev) => ({ ...prev, name: e.target.value }))}
              />
            </div>

            <div className="field-group">
              <label>Esquema de color</label>
              <div className="segmented-control mini-toggle-seg">
                <button
                  type="button"
                  className={colorMode === 'cpk' ? 'active' : ''}
                  onClick={() => setColorMode('cpk')}
                >
                  CPK (O rojo, N azul, P naranja)
                </button>
                <button
                  type="button"
                  className={colorMode === 'mono' ? 'active' : ''}
                  onClick={() => setColorMode('mono')}
                >
                  Monocromo
                </button>
              </div>
            </div>

            {colorMode === 'mono' && (
              <div className="field-group">
                <label>Color de enlaces y átomos</label>
                <input
                  type="color"
                  className="color-input-full"
                  value={monoColor}
                  onChange={(e) => setMonoColor(e.target.value)}
                />
              </div>
            )}

            <div className="field-group">
              <label>Grosor de enlace ({bondWidth.toFixed(1)}px)</label>
              <input
                type="range"
                min={1.2}
                max={4}
                step={0.2}
                value={bondWidth}
                onChange={(e) => setBondWidth(Number(e.target.value))}
              />
            </div>

            <div className="spectrum-checks-row">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={showAllCarbons}
                  onChange={(e) => setShowAllCarbons(e.target.checked)}
                />
                <span>Mostrar letras C explícitas</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={showTitle}
                  onChange={(e) => setShowTitle(e.target.checked)}
                />
                <span>Mostrar nombre debajo</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={showFormula}
                  onChange={(e) => setShowFormula(e.target.checked)}
                />
                <span>Mostrar fórmula molecular</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={transparentBg}
                  onChange={(e) => setTransparentBg(e.target.checked)}
                />
                <span>Fondo transparente</span>
              </label>
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              onInsertMoleculeSvg(svgMarkup, mol.name || 'Molécula 2D', 280);
              onClose();
            }}
          >
            <Check size={14} />
            <span>Insertar en el lienzo (SVG editable)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
