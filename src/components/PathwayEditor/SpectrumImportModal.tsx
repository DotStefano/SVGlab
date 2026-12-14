import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Check, Upload, X } from 'lucide-react';
import {
  getDemoSpectrum,
  ParsedSpectrum,
  parseSpectrumText,
  PeakDirection,
  renderSpectrumToSvg,
  SpectrumPlotStyle,
} from '../../utils/spectrumParser';
import { sanitizeSvgMarkup } from '../../utils/sanitizeSvg';

interface SpectrumImportModalProps {
  isOpen: boolean;
  initialFile?: File | null;
  onClose: () => void;
  onInsertSpectrumSvg: (svgCode: string, name: string, preferredMaxSize?: number) => void;
}

const CURVE_SWATCHES = [
  '#1e3a8a',
  '#0f172a',
  '#0e7490',
  '#15803d',
  '#b91c1c',
  '#7c3aed',
  '#b45309',
];

export const SpectrumImportModal: React.FC<SpectrumImportModalProps> = ({
  isOpen,
  initialFile,
  onClose,
  onInsertSpectrumSvg,
}) => {
  const [spectrum, setSpectrum] = useState<ParsedSpectrum>(() => getDemoSpectrum('ir'));
  const [title, setTitle] = useState(spectrum.title);
  const [xLabel, setXLabel] = useState(spectrum.xLabel);
  const [yLabel, setYLabel] = useState(spectrum.yLabel);
  const [invertX, setInvertX] = useState(spectrum.invertX);
  const [plotStyle, setPlotStyle] = useState<SpectrumPlotStyle>(spectrum.plotStyle);
  const [peakDirection, setPeakDirection] = useState<PeakDirection>(spectrum.peakDirection);
  const [curveColor, setCurveColor] = useState('#1e3a8a');
  const [strokeWidth, setStrokeWidth] = useState(1.8);
  const [showGrid, setShowGrid] = useState(true);
  const [showPeaks, setShowPeaks] = useState(true);
  const [peakThreshold, setPeakThreshold] = useState(0.35);
  const [maxPeaks, setMaxPeaks] = useState(7);
  const [bgTransparent, setBgTransparent] = useState(false);
  const [xMinStr, setXMinStr] = useState('');
  const [xMaxStr, setXMaxStr] = useState('');
  const [error, setError] = useState<string | null>(null);

  const applyLoadedSpectrum = (next: ParsedSpectrum) => {
    setSpectrum(next);
    setTitle(next.title);
    setXLabel(next.xLabel);
    setYLabel(next.yLabel);
    setInvertX(next.invertX);
    setPlotStyle(next.plotStyle);
    setPeakDirection(next.peakDirection);
    setXMinStr('');
    setXMaxStr('');
    setError(null);
  };

  const loadFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseSpectrumText(text, file.name);
      applyLoadedSpectrum(parsed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo de espectro.'
      );
    }
  };

  useEffect(() => {
    if (isOpen && initialFile) {
      loadFile(initialFile);
    }
  }, [isOpen, initialFile]);

  const rendered = useMemo(() => {
    const xMin = xMinStr.trim() !== '' ? Number(xMinStr) : undefined;
    const xMax = xMaxStr.trim() !== '' ? Number(xMaxStr) : undefined;
    return renderSpectrumToSvg(spectrum, {
      title,
      xLabel,
      yLabel,
      invertX,
      plotStyle,
      peakDirection,
      curveColor,
      strokeWidth,
      showGrid,
      showPeaks,
      peakThreshold,
      maxPeaks,
      xMin: Number.isFinite(xMin) ? xMin : undefined,
      xMax: Number.isFinite(xMax) ? xMax : undefined,
      bgColor: bgTransparent ? 'transparent' : '#ffffff',
    });
  }, [
    spectrum,
    title,
    xLabel,
    yLabel,
    invertX,
    plotStyle,
    peakDirection,
    curveColor,
    strokeWidth,
    showGrid,
    showPeaks,
    peakThreshold,
    maxPeaks,
    xMinStr,
    xMaxStr,
    bgTransparent,
  ]);

  if (!isOpen) return null;

  const dataMinX = spectrum.points[0]?.x ?? 0;
  const dataMaxX = spectrum.points[spectrum.points.length - 1]?.x ?? 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card spectrum-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Activity size={18} className="accent-icon" />
            <div>
              <h3>Importar Espectro Científico (IR, RMN, UV-Vis, MS)</h3>
              <p className="modal-subtitle">
                Lee archivos JCAMP-DX (<code>.jdx</code>, <code>.dx</code>) y tablas{' '}
                <code>.csv</code> / <code>.tsv</code> / <code>.txt</code> y genera un SVG vectorial 100% editable y animable
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Source bar: upload local spectrum file + academic demos */}
        <div className="pdb-source-bar">
          <label className="chip-btn primary-chip">
            <Upload size={13} />
            <span>Subir .jdx / .dx / .csv / .txt</span>
            <input
              type="file"
              accept=".jdx,.dx,.jcamp,.csv,.tsv,.txt,.asc,.xy,.dpt"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadFile(f);
                e.target.value = '';
              }}
            />
          </label>

          <div className="pdb-demos">
            <span className="small-muted">Ejemplos:</span>
            <button
              className="link-mini-btn"
              onClick={() => applyLoadedSpectrum(getDemoSpectrum('ir'))}
            >
              FTIR (IR)
            </button>
            <button
              className="link-mini-btn"
              onClick={() => applyLoadedSpectrum(getDemoSpectrum('nmr'))}
            >
              ¹H RMN
            </button>
            <button
              className="link-mini-btn"
              onClick={() => applyLoadedSpectrum(getDemoSpectrum('uvvis'))}
            >
              UV-Vis
            </button>
            <button
              className="link-mini-btn"
              onClick={() => applyLoadedSpectrum(getDemoSpectrum('ms'))}
            >
              Masas (MS)
            </button>
          </div>
        </div>

        {error && <div className="video-error-box">{error}</div>}

        <div className="spectrum-body-grid">
          {/* Left: Live Vector SVG Preview */}
          <div className="spectrum-preview-col">
            <div
              className="spectrum-svg-stage"
              dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(rendered.svg) }}
            />
            <div className="pdb-viewport-meta">
              <span>
                {spectrum.points.length} puntos ({spectrum.sourceFormat.toUpperCase()}) ·{' '}
                {rendered.peakCount} picos etiquetados
              </span>
              <span>
                Rango X: {Math.round(dataMinX * 100) / 100} – {Math.round(dataMaxX * 100) / 100}
              </span>
            </div>
          </div>

          {/* Right: Scientific Styling Controls */}
          <div className="spectrum-controls-col">
            <div className="field-group">
              <label>Título de la figura</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label>Etiqueta Eje X</label>
                <input
                  type="text"
                  value={xLabel}
                  onChange={(e) => setXLabel(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label>Etiqueta Eje Y</label>
                <input
                  type="text"
                  value={yLabel}
                  onChange={(e) => setYLabel(e.target.value)}
                />
              </div>
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label>Recorte X mín.</label>
                <input
                  type="number"
                  placeholder={String(Math.round(dataMinX * 100) / 100)}
                  value={xMinStr}
                  onChange={(e) => setXMinStr(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label>Recorte X máx.</label>
                <input
                  type="number"
                  placeholder={String(Math.round(dataMaxX * 100) / 100)}
                  value={xMaxStr}
                  onChange={(e) => setXMaxStr(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label>Estilo del trazado</label>
              <div className="segmented-control mini-toggle-seg">
                <button
                  type="button"
                  className={plotStyle === 'line' ? 'active' : ''}
                  onClick={() => setPlotStyle('line')}
                >
                  Línea
                </button>
                <button
                  type="button"
                  className={plotStyle === 'area' ? 'active' : ''}
                  onClick={() => setPlotStyle('area')}
                >
                  Área
                </button>
                <button
                  type="button"
                  className={plotStyle === 'bars' ? 'active' : ''}
                  onClick={() => setPlotStyle('bars')}
                >
                  Barras (MS)
                </button>
              </div>
            </div>

            <div className="field-group">
              <label>Color y grosor ({strokeWidth.toFixed(1)}px)</label>
              <div className="swatch-row">
                {CURVE_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`swatch ${curveColor === c ? 'active' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setCurveColor(c)}
                  />
                ))}
                <input
                  type="color"
                  className="color-input-mini"
                  value={curveColor}
                  onChange={(e) => setCurveColor(e.target.value)}
                />
              </div>
              <input
                type="range"
                min={0.8}
                max={4}
                step={0.2}
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(Number(e.target.value))}
              />
            </div>

            <div className="spectrum-checks-row">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={invertX}
                  onChange={(e) => setInvertX(e.target.checked)}
                />
                <span>Invertir eje X (IR / RMN)</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={showGrid}
                  onChange={(e) => setShowGrid(e.target.checked)}
                />
                <span>Cuadrícula</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={bgTransparent}
                  onChange={(e) => setBgTransparent(e.target.checked)}
                />
                <span>Fondo transparente</span>
              </label>
            </div>

            <div className="format-section">
              <div className="format-section-head">
                <label className="checkbox-row" style={{ margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={showPeaks}
                    onChange={(e) => setShowPeaks(e.target.checked)}
                  />
                  <span>Etiquetar picos automáticamente</span>
                </label>
                {showPeaks && plotStyle !== 'bars' && (
                  <button
                    type="button"
                    className="link-mini-btn"
                    onClick={() =>
                      setPeakDirection((d) => (d === 'down' ? 'up' : 'down'))
                    }
                    title="Cambiar dirección de picos (hacia abajo para %T en IR, hacia arriba para Absorbancia/RMN)"
                  >
                    {peakDirection === 'down' ? 'Picos ↓ (%T)' : 'Picos ↑ (Abs)'}
                  </button>
                )}
              </div>

              {showPeaks && (
                <div className="field-row-2">
                  <div className="field-group">
                    <label>Umbral ({Math.round(peakThreshold * 100)}%)</label>
                    <input
                      type="range"
                      min={0.1}
                      max={0.9}
                      step={0.05}
                      value={peakThreshold}
                      onChange={(e) => setPeakThreshold(Number(e.target.value))}
                    />
                  </div>
                  <div className="field-group">
                    <label>Máx. picos ({maxPeaks})</label>
                    <input
                      type="range"
                      min={1}
                      max={14}
                      step={1}
                      value={maxPeaks}
                      onChange={(e) => setMaxPeaks(Number(e.target.value))}
                    />
                  </div>
                </div>
              )}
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
              onInsertSpectrumSvg(rendered.svg, title.trim() || 'Espectro', 580);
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
