import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileImage, Loader2, Printer, Sparkles, X } from 'lucide-react';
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
  const [dpi, setDpi] = useState<150 | 300 | 600>(300);
  const [exportingPng, setExportingPng] = useState(false);
  const [copied, setCopied] = useState(false);

  const svgString = useMemo(() => {
    if (!isOpen) return '';
    return generateSvg({ theme, mode });
  }, [isOpen, generateSvg, theme, mode]);

  const sizeKb = useMemo(() => {
    const bytes = new Blob([svgString], { type: 'image/svg+xml' }).size;
    return (bytes / 1024).toFixed(1);
  }, [svgString]);

  const svgDims = useMemo(() => {
    const wMatch = /\bwidth="([\d.]+)"/.exec(svgString);
    const hMatch = /\bheight="([\d.]+)"/.exec(svgString);
    return {
      w: Math.max(100, Number(wMatch?.[1]) || 1220),
      h: Math.max(100, Number(hMatch?.[1]) || 760),
    };
  }, [svgString]);

  const previewDataUrl = useMemo(() => {
    if (!svgString) return '';
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
  }, [svgString]);

  if (!isOpen) return null;

  const baseFileName = fileName.replace(/\.svg$/i, '');

  const handleDownload = () => {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseFileName}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadHighDpiPng = async () => {
    setExportingPng(true);
    try {
      const scale = dpi / 96;
      // Cap canvas max edge to 8192px for browser safety while keeping print sharpness
      const maxEdge = Math.max(svgDims.w * scale, svgDims.h * scale);
      const safeScale = maxEdge > 8192 ? (8192 / Math.max(svgDims.w, svgDims.h)) : scale;
      const outW = Math.round(svgDims.w * safeScale);
      const outH = Math.round(svgDims.h * safeScale);

      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Error al rasterizar SVG'));
        image.src = blobUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (theme === 'light') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, outW, outH);
        } else if (theme === 'dark') {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.drawImage(img, 0, 0, outW, outH);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${baseFileName}-${dpi}dpi.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      URL.revokeObjectURL(blobUrl);
    } finally {
      setExportingPng(false);
    }
  };

  const handleExportVectorPdf = () => {
    const win = window.open('', '_blank', 'width=1100,height=780');
    if (!win) return;
    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${baseFileName}</title>
    <style>
      @page { margin: 8mm; size: landscape; }
      html, body { margin: 0; padding: 0; width: 100%; height: 100%; display: grid; place-items: center; background: ${theme === 'dark' ? '#0f172a' : '#ffffff'}; }
      svg { max-width: 100%; max-height: 100vh; width: auto; height: auto; }
    </style>
  </head>
  <body>${svgString}</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 350);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(svgString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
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

  const outPngW = Math.min(8192, Math.round((svgDims.w * dpi) / 96));
  const outPngH = Math.min(8192, Math.round((svgDims.h * dpi) / 96));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Sparkles size={18} className="accent-icon" />
            <div>
              <h3>{title}</h3>
              <p className="modal-subtitle">
                SVG vectorial ({sizeKb} KB) · PNG publicación ({dpi} DPI · {outPngW}×{outPngH} px) · PDF vectorial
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
              <label>Fondo de la figura</label>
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
              <label>Animación (.svg)</label>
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
                  Paso a paso
                </button>
              </div>
            </div>

            <div className="field-group">
              <label>Resolución PNG (Nature / Cell / Science)</label>
              <div className="segmented-control">
                {([150, 300, 600] as const).map((val) => (
                  <button
                    key={val}
                    className={dpi === val ? 'active' : ''}
                    onClick={() => setDpi(val)}
                  >
                    {val} DPI
                  </button>
                ))}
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
          Descarga <b>.svg</b> para animaciones web/GitHub, <b>PNG {dpi} DPI</b> listo para revistas científicas o <b>PDF vectorial</b> para manuscritos y pósters.
        </p>

        <div className="modal-actions export-actions-wrap">
          <button className="btn-secondary" onClick={handleCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copiado' : 'Copiar SVG'}
          </button>
          <button className="btn-secondary" onClick={handleExportVectorPdf}>
            <Printer size={14} />
            PDF Vectorial
          </button>
          <button
            className="btn-secondary"
            disabled={exportingPng}
            onClick={handleDownloadHighDpiPng}
          >
            {exportingPng ? <Loader2 size={14} className="spin-icon" /> : <FileImage size={14} />}
            PNG {dpi} DPI
          </button>
          <button className="btn-primary" onClick={handleDownload}>
            <Download size={14} />
            Descargar .svg
          </button>
        </div>
      </div>
    </div>
  );
};
