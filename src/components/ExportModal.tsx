import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Sparkles, X } from 'lucide-react';
import { ExportTheme, PlaybackMode } from '../types/pathway';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  fileName: string;
  /** If true, shows theme & playback mode toggles (used by Pathway Editor) */
  showPathwayOptions?: boolean;
  initialMode?: PlaybackMode;
  generateSvg: (opts: { theme: ExportTheme; mode: PlaybackMode }) => string;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  title,
  fileName,
  showPathwayOptions = false,
  initialMode = 'continuous',
  generateSvg,
}) => {
  const [theme, setTheme] = useState<ExportTheme>('light');
  const [mode, setMode] = useState<PlaybackMode>(initialMode);
  const [copied, setCopied] = useState(false);

  const svgString = useMemo(() => {
    if (!isOpen) return '';
    return generateSvg({ theme, mode });
  }, [isOpen, generateSvg, theme, mode]);

  const sizeKb = useMemo(() => {
    const bytes = new Blob([svgString], { type: 'image/svg+xml' }).size;
    return (bytes / 1024).toFixed(1);
  }, [svgString]);

  const previewDataUrl = useMemo(() => {
    if (!svgString) return '';
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
  }, [svgString]);

  if (!isOpen) return null;

  const handleDownload = () => {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.svg') ? fileName : `${fileName}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(svgString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = svgString;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Sparkles size={18} className="accent-icon" />
            <div>
              <h3>{title}</h3>
              <p className="modal-subtitle">
                SVG 100% autónomo con CSS + SMIL embebidos · {sizeKb} KB
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} title="Cerrar">
            <X size={18} />
          </button>
        </div>

        {showPathwayOptions && (
          <div className="export-options-row">
            <div className="field-group">
              <label>Fondo de la figura SVG</label>
              <div className="segmented-control">
                {(['light', 'transparent', 'dark'] as ExportTheme[]).map((t) => (
                  <button
                    key={t}
                    className={theme === t ? 'active' : ''}
                    onClick={() => setTheme(t)}
                  >
                    {t === 'light' ? 'Académico (blanco)' : t === 'transparent' ? 'Transparente' : 'Oscuro'}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <label>Animación exportada</label>
              <div className="segmented-control">
                <button
                  className={mode === 'continuous' ? 'active' : ''}
                  onClick={() => setMode('continuous')}
                >
                  Flujo continuo
                </button>
                <button
                  className={mode === 'steps' ? 'active' : ''}
                  onClick={() => setMode('steps')}
                >
                  Secuencia paso a paso
                </button>
              </div>
            </div>
          </div>
        )}

        <div
          className={`export-preview-box ${
            theme === 'light'
              ? 'preview-light'
              : theme === 'transparent'
              ? 'preview-checker'
              : 'preview-dark'
          }`}
        >
          {previewDataUrl && (
            <img src={previewDataUrl} alt="Vista previa SVG animado" />
          )}
        </div>

        <p className="export-tip">
          Puedes incrustar este archivo <code>.svg</code> directamente en páginas web,
          documentación de GitHub, Notion o abrirlo en pantalla completa para exposiciones.
        </p>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={handleCopy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Código copiado' : 'Copiar código SVG'}
          </button>
          <button className="btn-primary" onClick={handleDownload}>
            <Download size={15} />
            Descargar .svg animado
          </button>
        </div>
      </div>
    </div>
  );
};
