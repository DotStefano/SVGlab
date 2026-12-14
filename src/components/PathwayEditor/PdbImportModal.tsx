import React, { useMemo, useRef, useState } from 'react';
import {
  Atom,
  Download,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { PathwayNode } from '../../types/pathway';
import {
  buildDemoPdbStructure,
  ParsedPdbStructure,
  parsePdbText,
  PdbColorScheme,
  PdbRenderStyle,
  renderPdbToSvg,
} from '../../utils/pdbParser';
import { sanitizeSvgMarkup } from '../../utils/sanitizeSvg';

interface PdbImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertPdbNode: (preset: Partial<PathwayNode>) => void;
}

export const PdbImportModal: React.FC<PdbImportModalProps> = ({
  isOpen,
  onClose,
  onInsertPdbNode,
}) => {
  const [structure, setStructure] = useState<ParsedPdbStructure>(() =>
    buildDemoPdbStructure('kinase')
  );
  const [pdbIdInput, setPdbIdInput] = useState('1UBQ');
  const [isFetching, setIsFetching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [rotX, setRotX] = useState(20);
  const [rotY, setRotY] = useState(-32);
  const [rotZ, setRotZ] = useState(0);
  const [style, setStyle] = useState<PdbRenderStyle>('ribbon');
  const [colorScheme, setColorScheme] = useState<PdbColorScheme>('rainbow');
  const [monoColor, setMonoColor] = useState('#3b82f6');
  const [label, setLabel] = useState('Dominio Quinasa');

  const dragRef = useRef<{ x: number; y: number; rx: number; ry: number } | null>(
    null
  );

  const previewSvg = useMemo(
    () =>
      renderPdbToSvg(structure, {
        rotX,
        rotY,
        rotZ,
        style,
        colorScheme,
        monoColor,
        size: 260,
      }),
    [structure, rotX, rotY, rotZ, style, colorScheme, monoColor]
  );

  if (!isOpen) return null;

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parsePdbText(
          String(reader.result || ''),
          file.name.replace(/\.[^.]+$/, '')
        );
        setStructure(parsed);
        setLabel(parsed.pdbId || parsed.title);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Error leyendo el archivo .pdb.'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleFetchRcsb = async () => {
    const id = pdbIdInput.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(id)) {
      setErrorMsg('Introduce un código PDB de 4 caracteres (ej. 1UBQ, 1CRN, 4HHB).');
      return;
    }
    setErrorMsg(null);
    setIsFetching(true);
    try {
      const resp = await fetch(`https://files.rcsb.org/download/${id}.pdb`);
      if (!resp.ok) {
        throw new Error(`No se encontró el código PDB "${id}" en RCSB.`);
      }
      const txt = await resp.text();
      const parsed = parsePdbText(txt, id);
      setStructure(parsed);
      setLabel(id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo descargar desde RCSB. Puedes subir el archivo .pdb localmente.'
      );
    } finally {
      setIsFetching(false);
    }
  };

  const handleInsert = () => {
    const finalSvg = renderPdbToSvg(structure, {
      rotX,
      rotY,
      rotZ,
      style,
      colorScheme,
      monoColor,
      size: 280,
    });
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(finalSvg)}`;
    onInsertPdbNode({
      kind: 'shape',
      shape: 'custom-image',
      customGraphic: dataUrl,
      label: label.trim() || structure.pdbId || 'Proteína PDB',
      subtitle: structure.pdbId ? `PDB: ${structure.pdbId}` : undefined,
      width: 136,
      height: 136,
      color: '#ffffff',
      fillType: 'none',
      borderStyle: 'none',
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card pdb-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Atom size={18} className="accent-icon" />
            <div>
              <h3>Importar Estructura Proteica 3D (.pdb)</h3>
              <p className="modal-subtitle">
                Sube un archivo <code>.pdb</code> (RCSB / AlphaFold) o busca por código PDB, rota en 3D e insértala como vector en el lienzo
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Source bar: Upload local .pdb / Fetch RCSB ID / Demo */}
        <div className="pdb-source-bar">
          <label className="chip-btn primary-chip" style={{ cursor: 'pointer' }}>
            <Upload size={13} />
            <span>Subir .pdb</span>
            <input
              type="file"
              accept=".pdb,.ent,.txt"
              style={{ display: 'none' }}
              onChange={handleUploadFile}
            />
          </label>

          <div className="pdb-fetch-group">
            <input
              type="text"
              maxLength={4}
              value={pdbIdInput}
              onChange={(e) => setPdbIdInput(e.target.value.toUpperCase())}
              placeholder="1UBQ"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFetchRcsb();
              }}
            />
            <button
              className="chip-btn"
              disabled={isFetching}
              onClick={handleFetchRcsb}
              title="Descargar directamente desde RCSB PDB"
            >
              {isFetching ? (
                <Loader2 size={12} className="spin-icon" />
              ) : (
                <Download size={12} />
              )}
              <span>Buscar RCSB</span>
            </button>
          </div>

          <div className="pdb-demos">
            <button
              className="link-mini-btn"
              onClick={() => {
                const d = buildDemoPdbStructure('kinase');
                setStructure(d);
                setLabel('Dominio Quinasa');
              }}
            >
              Demo Quinasa
            </button>
            <button
              className="link-mini-btn"
              onClick={() => {
                const d = buildDemoPdbStructure('dimer');
                setStructure(d);
                setLabel('Dímero A/B');
              }}
            >
              Demo Dímero
            </button>
          </div>
        </div>

        {errorMsg && <div className="video-error-box">{errorMsg}</div>}

        <div className="pdb-body-grid">
          {/* Interactive 3D Viewport */}
          <div className="pdb-viewport-col">
            <div
              className="pdb-3d-stage"
              title="Arrastra con el mouse para rotar la proteína en 3D"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  rx: rotX,
                  ry: rotY,
                };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const dx = e.clientX - dragRef.current.x;
                const dy = e.clientY - dragRef.current.y;
                setRotY(Math.round((dragRef.current.ry + dx * 0.8) % 360));
                setRotX(Math.round((dragRef.current.rx + dy * 0.8) % 360));
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(previewSvg) }}
            />
            <div className="pdb-viewport-meta">
              <span>
                <b>{structure.title}</b> · {structure.chains.length} cadena(s) ·{' '}
                {structure.atoms.length} residuos
              </span>
              <button
                className="link-mini-btn"
                onClick={() => {
                  setRotX(20);
                  setRotY(-32);
                  setRotZ(0);
                }}
              >
                <RotateCcw size={11} /> Centrar
              </button>
            </div>
          </div>

          {/* Controls Column */}
          <div className="pdb-controls-col">
            <div className="field-group">
              <label>Etiqueta en el lienzo</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label>Representación 3D</label>
              <div className="segmented-control full-seg">
                {(
                  [
                    { id: 'ribbon', label: 'Cinta (Ribbon)' },
                    { id: 'surface', label: 'Superficie' },
                    { id: 'backbone', label: 'Esqueleto' },
                  ] as { id: PdbRenderStyle; label: string }[]
                ).map((st) => (
                  <button
                    key={st.id}
                    className={style === st.id ? 'active' : ''}
                    onClick={() => setStyle(st.id)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <label>Esquema de color</label>
              <select
                value={colorScheme}
                onChange={(e) => setColorScheme(e.target.value as PdbColorScheme)}
              >
                <option value="rainbow">Arcoíris (N → C terminal)</option>
                <option value="chain">Por cadena (Chain A, B…)</option>
                <option value="secondary">Estructura 2ª (α-hélice / β-lámina)</option>
                <option value="mono">Color sólido personalizado</option>
              </select>
            </div>

            {colorScheme === 'mono' && (
              <div className="inline-color-row">
                <span className="small-muted">Color proteína:</span>
                <input
                  type="color"
                  className="color-input-mini"
                  value={monoColor}
                  onChange={(e) => setMonoColor(e.target.value)}
                />
              </div>
            )}

            <div className="field-group">
              <label>Rotación X ({rotX}°)</label>
              <input
                type="range"
                min={-180}
                max={180}
                value={rotX}
                onChange={(e) => setRotX(Number(e.target.value))}
              />
            </div>
            <div className="field-group">
              <label>Rotación Y ({rotY}°)</label>
              <input
                type="range"
                min={-180}
                max={180}
                value={rotY}
                onChange={(e) => setRotY(Number(e.target.value))}
              />
            </div>
            <div className="field-group">
              <label>Rotación Z ({rotZ}°)</label>
              <input
                type="range"
                min={-180}
                max={180}
                value={rotZ}
                onChange={(e) => setRotZ(Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={handleInsert}>
            Insertar proteína en el lienzo
          </button>
        </div>
      </div>
    </div>
  );
};
