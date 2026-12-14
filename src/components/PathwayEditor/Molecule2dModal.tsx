import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FlaskConical,
  Loader2,
  Pencil,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  analyzeMoleculeWithOCL,
  ChemAnalysisReport,
  cleanMolecule2DWithOCL,
  computeQuickFormulaAndMW,
  normalizeMoleculeToSketch,
  parseSmilesOfflineWithOCL,
} from '../../utils/chemEngine';
import {
  fetchMoleculeFromPubChem,
  getDemoMolecule2D,
  ParsedMolecule2D,
  renderMolecule2DToSvg,
} from '../../utils/molecule2d';
import { ChemSketchCanvas } from './ChemSketchCanvas';
import { sanitizeSvgMarkup } from '../../utils/sanitizeSvg';

interface Molecule2dModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertMoleculeSvg: (svgCode: string, name: string, preferredMaxSize?: number) => void;
}

type ModalMode = 'draw' | 'search';

export const Molecule2dModal: React.FC<Molecule2dModalProps> = ({
  isOpen,
  onClose,
  onInsertMoleculeSvg,
}) => {
  const [mode, setMode] = useState<ModalMode>('draw');
  const [queryMode, setQueryMode] = useState<'name' | 'smiles'>('name');
  const [query, setQuery] = useState('aspirin');

  const [mol, setMol] = useState<ParsedMolecule2D>(() =>
    normalizeMoleculeToSketch(getDemoMolecule2D('aspirin'))
  );
  const [loading, setLoading] = useState(false);
  const [cleaning2D, setCleaning2D] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [smilesDraft, setSmilesDraft] = useState('');
  const [isEditingSmiles, setIsEditingSmiles] = useState(false);
  const [copiedSmiles, setCopiedSmiles] = useState(false);

  const [oclReport, setOclReport] = useState<ChemAnalysisReport | null>(null);
  const [oclBusy, setOclBusy] = useState(false);

  const [colorMode, setColorMode] = useState<'cpk' | 'mono'>('cpk');
  const [monoColor, setMonoColor] = useState('#1e293b');
  const [bondWidth, setBondWidth] = useState(2.2);
  const [showAllCarbons, setShowAllCarbons] = useState(false);
  const [showStereoLabels, setShowStereoLabels] = useState(true);
  const [showTitle, setShowTitle] = useState(true);
  const [showFormula, setShowFormula] = useState(true);
  const [transparentBg, setTransparentBg] = useState(true);

  const quickStats = useMemo(
    () => computeQuickFormulaAndMW(mol.atoms, mol.bonds),
    [mol.atoms, mol.bonds]
  );

  // Debounced live chemoinformatics analysis via lazy-loaded OpenChemLib
  useEffect(() => {
    if (!isOpen) return;
    if (mol.atoms.length === 0) {
      setOclReport(null);
      if (!isEditingSmiles) setSmilesDraft('');
      return;
    }

    let cancelled = false;
    setOclBusy(true);
    const timer = window.setTimeout(async () => {
      try {
        const rep = await analyzeMoleculeWithOCL(mol);
        if (!cancelled) {
          setOclReport(rep);
          if (!isEditingSmiles && rep) {
            setSmilesDraft(rep.smiles);
          }
        }
      } catch {
        if (!cancelled) setOclReport(null);
      } finally {
        if (!cancelled) setOclBusy(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, mol, isEditingSmiles]);

  const effectiveMol = useMemo<ParsedMolecule2D>(
    () => ({
      ...mol,
      formula: oclReport?.formula || quickStats.formula || mol.formula,
    }),
    [mol, oclReport?.formula, quickStats.formula]
  );

  const svgMarkup = useMemo(
    () =>
      renderMolecule2DToSvg(effectiveMol, {
        colorMode,
        monoColor,
        bondWidth,
        showAllCarbons,
        showTitle,
        showFormula,
        transparentBg,
        showStereoLabels,
        stereoLabels: oclReport?.stereoLabels ?? null,
      }),
    [
      effectiveMol,
      colorMode,
      monoColor,
      bondWidth,
      showAllCarbons,
      showTitle,
      showFormula,
      transparentBg,
      showStereoLabels,
      oclReport?.stereoLabels,
    ]
  );

  if (!isOpen) return null;

  const handleSearch = async () => {
    setLoading(true);
    setError(null);
    try {
      if (queryMode === 'smiles') {
        // Parse SMILES instantaneously 100% offline with OpenChemLib!
        const parsed = await parseSmilesOfflineWithOCL(query, query.trim());
        setMol(parsed);
      } else {
        const fetched = await fetchMoleculeFromPubChem(query, 'name');
        setMol(normalizeMoleculeToSketch(fetched));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo cargar la estructura.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSmilesDirect = async () => {
    if (!smilesDraft.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const parsed = await parseSmilesOfflineWithOCL(smilesDraft, mol.name || smilesDraft.trim());
      setMol(parsed);
      setIsEditingSmiles(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'SMILES inválido.');
    } finally {
      setLoading(false);
    }
  };

  const handleClean2D = async () => {
    if (mol.atoms.length === 0) return;
    setCleaning2D(true);
    setError(null);
    try {
      const cleaned = await cleanMolecule2DWithOCL(mol);
      setMol(cleaned);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo limpiar la geometría 2D.');
    } finally {
      setCleaning2D(false);
    }
  };

  const handleCopySmiles = async () => {
    const text = oclReport?.smiles || smilesDraft;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSmiles(true);
      window.setTimeout(() => setCopiedSmiles(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card chem-studio-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-wrap">
            <FlaskConical size={18} className="accent-icon" />
            <div>
              <h3>Dibujador Químico 2D · OpenChemLib &amp; PubChem</h3>
              <p className="modal-subtitle">
                Valencias reales, estereoquímica (R/S · E/Z), SMILES bidireccional, limpieza 2D y SVG editable
              </p>
            </div>
          </div>

          <div className="chem-mode-tabs">
            <button
              type="button"
              className={`chem-mode-tab ${mode === 'draw' ? 'active' : ''}`}
              onClick={() => setMode('draw')}
            >
              <Pencil size={13} />
              <span>Dibujar</span>
            </button>
            <button
              type="button"
              className={`chem-mode-tab ${mode === 'search' ? 'active' : ''}`}
              onClick={() => setMode('search')}
            >
              <Search size={13} />
              <span>PubChem / Plantillas</span>
            </button>
          </div>

          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {mode === 'search' && (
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
                SMILES (Offline)
              </button>
            </div>

            <div className="mol-search-inline">
              <input
                type="text"
                placeholder={
                  queryMode === 'smiles'
                    ? 'Ej. C[C@H](N)C(=O)O · CC(=O)Oc1ccccc1C(=O)O'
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
              <span className="small-muted">Plantillas:</span>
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
                  type="button"
                  className="link-mini-btn"
                  onClick={() => {
                    setMol(normalizeMoleculeToSketch(getDemoMolecule2D(id)));
                    setError(null);
                  }}
                >
                  {lbl}
                </button>
              ))}
              <button
                type="button"
                className="link-mini-btn"
                onClick={async () => {
                  try {
                    const ala = await parseSmilesOfflineWithOCL(
                      'C[C@H](N)C(=O)O',
                      'L-Alanina (S)'
                    );
                    setMol(ala);
                    setError(null);
                  } catch {
                    // ignore
                  }
                }}
              >
                L-Alanina (S)
              </button>
              <button
                type="button"
                className="link-mini-btn"
                onClick={async () => {
                  try {
                    const ibu = await parseSmilesOfflineWithOCL(
                      'CC(C)Cc1ccc([C@@H](C)C(=O)O)cc1',
                      '(S)-Ibuprofeno'
                    );
                    setMol(ibu);
                    setError(null);
                  } catch {
                    // ignore
                  }
                }}
              >
                (S)-Ibuprofeno
              </button>
            </div>
          </div>
        )}

        {error && <div className="video-error-box">{error}</div>}

        <div className="chem-studio-body-grid">
          <div className="chem-studio-main-col">
            {mode === 'draw' ? (
              <ChemSketchCanvas
                mol={mol}
                onChangeMol={setMol}
                stereoLabels={oclReport?.stereoLabels ?? null}
                showStereoLabels={showStereoLabels}
                onToggleStereoLabels={() => setShowStereoLabels((v) => !v)}
                onClean2D={handleClean2D}
                cleaning2D={cleaning2D}
                colorMode={colorMode}
                monoColor={monoColor}
                showAllCarbons={showAllCarbons}
              />
            ) : (
              <div className="chem-preview-wrap">
                <div
                  className="spectrum-svg-stage mol-svg-stage"
                  dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(svgMarkup) }}
                />
                <div className="chem-preview-edit-bar">
                  <span className="small-muted">
                    ¿Quieres modificar esta molécula a mano (fosforilar, metilar, cambiar átomos)?
                  </span>
                  <button
                    type="button"
                    className="chip-btn primary-chip"
                    onClick={() => setMode('draw')}
                  >
                    <Pencil size={12} />
                    <span>Editar en Dibujador</span>
                  </button>
                </div>
              </div>
            )}

            {/* BIDIRECTIONAL SMILES BAR */}
            <div className="chem-smiles-bar">
              <span className="chem-smiles-label">SMILES</span>
              <input
                type="text"
                value={smilesDraft}
                placeholder="Pega o edita un SMILES (ej. C[C@H](N)C(=O)O)…"
                onFocus={() => setIsEditingSmiles(true)}
                onBlur={() => setIsEditingSmiles(false)}
                onChange={(e) => setSmilesDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleLoadSmilesDirect();
                }}
              />
              <button
                type="button"
                className="chem-mini-btn primary-soft"
                onClick={handleLoadSmilesDirect}
                disabled={loading || !smilesDraft.trim()}
                title="Construir estructura 2D desde SMILES (100% offline)"
              >
                <Sparkles size={12} />
                <span>Cargar</span>
              </button>
              <button
                type="button"
                className="chem-mini-btn"
                onClick={handleCopySmiles}
                disabled={!smilesDraft}
                title="Copiar SMILES al portapapeles"
              >
                {copiedSmiles ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedSmiles ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>

            {/* LIVE CHEMOINFORMATICS DESCRIPTOR STRIP */}
            <div className="chem-props-strip">
              {quickStats.valenceErrors > 0 ? (
                <span className="chem-prop-pill error" title="Revisa los átomos marcados en rojo">
                  <AlertTriangle size={12} />
                  {quickStats.valenceErrors}{' '}
                  {quickStats.valenceErrors === 1 ? 'error de valencia' : 'errores de valencia'}
                </span>
              ) : (
                <span className="chem-prop-pill ok">
                  <Check size={12} />
                  Valencia OK
                </span>
              )}

              <span className="chem-prop-pill">
                <strong>Fórmula:</strong> {oclReport?.formula || quickStats.formula || '—'}
              </span>
              <span className="chem-prop-pill">
                <strong>MW:</strong>{' '}
                {(oclReport?.molecularWeight ?? quickStats.mw).toFixed(2)} g/mol
              </span>

              {oclReport ? (
                <>
                  <span className="chem-prop-pill" title="Coeficiente de partición octanol/agua (OpenChemLib)">
                    <strong>cLogP:</strong> {oclReport.logP}
                  </span>
                  <span className="chem-prop-pill" title="Área superficial polar topológica (Å²)">
                    <strong>TPSA:</strong> {oclReport.tpsa} Å²
                  </span>
                  <span className="chem-prop-pill" title="Donadores / Aceptores de puente de hidrógeno">
                    <strong>HBD/HBA:</strong> {oclReport.hbd}/{oclReport.hba}
                  </span>
                  <span
                    className={`chem-prop-pill ${
                      oclReport.lipinskiViolations === 0 ? 'ok' : 'warn'
                    }`}
                    title="Regla de los 5 de Lipinski (MW≤500, LogP≤5, HBD≤5, HBA≤10)"
                  >
                    {oclReport.lipinskiViolations === 0
                      ? 'Ro5 OK'
                      : `Ro5 (${oclReport.lipinskiViolations} viol.)`}
                  </span>
                </>
              ) : oclBusy ? (
                <span className="chem-prop-pill">
                  <Loader2 size={11} className="spin-icon" /> Analizando…
                </span>
              ) : null}
            </div>
          </div>

          {/* RIGHT STYLING & EXPORT CONTROLS */}
          <div className="spectrum-controls-col">
            <div className="field-group">
              <label>Nombre de la molécula</label>
              <input
                type="text"
                value={mol.name}
                placeholder="Ej. ATP, Dopamina, Compuesto 1"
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
                  CPK (O rojo, N azul)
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
                  checked={showStereoLabels}
                  onChange={(e) => setShowStereoLabels(e.target.checked)}
                />
                <span>Etiquetas quirales (R/S · E/Z)</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={showAllCarbons}
                  onChange={(e) => setShowAllCarbons(e.target.checked)}
                />
                <span>Mostrar carbonos explícitos (CH₃)</span>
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

            {oclReport && (
              <div className="chem-summary-box">
                <div className="chem-summary-row">
                  <span>Masa exacta</span>
                  <strong>{oclReport.exactMass} Da</strong>
                </div>
                <div className="chem-summary-row">
                  <span>Enlaces rotables</span>
                  <strong>{oclReport.rotatableBonds}</strong>
                </div>
                <div className="chem-summary-row">
                  <span>Centros quirales</span>
                  <strong>{oclReport.stereoCenters}</strong>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn-primary"
            disabled={mol.atoms.length === 0}
            onClick={() => {
              onInsertMoleculeSvg(svgMarkup, effectiveMol.name || 'Molécula 2D', 280);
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
