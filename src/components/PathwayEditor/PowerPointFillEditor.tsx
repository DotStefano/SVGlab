import React, { useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  Minus,
  Pipette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BorderStyleKind,
  CustomPalette,
  FillStyleProps,
  FillType,
  GradientStop,
  PatternKind,
  RadialOrigin,
  ShadowKind,
} from '../../types/pathway';
import {
  GRADIENT_PRESETS,
  PATTERN_KINDS,
  RADIAL_ORIGINS,
  resolveGradientStops,
} from '../../utils/geometry';
import { importImageFileToCanvasAsset } from '../../utils/imageImporter';
import { FLUOR_HEX_LIST, FLUOR_SWATCHES } from '../../utils/shapes';

interface PowerPointFillEditorProps {
  value: FillStyleProps;
  swatches: string[];
  onChange: (patch: Partial<FillStyleProps>, recordHistory?: boolean) => void;
}

const PALETTE_STORAGE_KEY = 'metaboflow_custom_palettes_v1';

const BUILTIN_PALETTES: CustomPalette[] = [
  {
    id: 'pal-academic',
    name: 'Académica / BioRender',
    colors: [
      '#c7e3f4', '#3c84a8', '#c7e3bc', '#5fa45b',
      '#d98555', '#b84285', '#dfd5ef', '#6b6cc2',
      '#f5e1b8', '#f4f0cc', '#f2cfd3', '#88909c',
    ],
  },
  {
    id: 'pal-fluor',
    name: 'Flúor / Fluorescencia (GFP, DAPI, Cy5)',
    colors: FLUOR_HEX_LIST,
  },
  {
    id: 'pal-circuits',
    name: 'Circuitos / Ingeniería',
    colors: [
      '#1e293b', '#1d4ed8', '#b91c1c', '#15803d',
      '#d97706', '#0e7490', '#4f46e5', '#64748b',
      '#fef3c7', '#dbeafe', '#fee2e2', '#dcfce7',
    ],
  },
];

const FILL_MODES: { id: 'none' | 'solid' | 'gradient' | 'image' | 'pattern'; label: string }[] = [
  { id: 'none', label: 'Sin relleno' },
  { id: 'solid', label: 'Sólido' },
  { id: 'gradient', label: 'Degradado' },
  { id: 'image', label: 'Imagen' },
  { id: 'pattern', label: 'Trama' },
];

const SHADOW_OPTIONS: { id: ShadowKind; label: string }[] = [
  { id: 'none', label: 'Sin sombra' },
  { id: 'soft', label: 'Sombra suave' },
  { id: 'drop', label: 'Proyectada' },
  { id: 'offset', label: 'Desplazada' },
  { id: 'glow', label: 'Resplandor / Halo' },
];

function getUiMode(ft?: FillType): 'none' | 'solid' | 'gradient' | 'image' | 'pattern' {
  if (ft === 'none') return 'none';
  if (ft === 'linear-gradient' || ft === 'radial-gradient') return 'gradient';
  if (ft === 'image') return 'image';
  if (ft === 'pattern') return 'pattern';
  return 'solid';
}

function renderMiniPatternPreview(kind: PatternKind, fg: string, bg: string) {
  return (
    <svg viewBox="0 0 24 24" className="pattern-mini-svg">
      <rect width="24" height="24" fill={bg} />
      {kind === 'dots' && (
        <>
          <circle cx="6" cy="6" r="2" fill={fg} />
          <circle cx="18" cy="6" r="2" fill={fg} />
          <circle cx="6" cy="18" r="2" fill={fg} />
          <circle cx="18" cy="18" r="2" fill={fg} />
        </>
      )}
      {kind === 'stripes' && (
        <path d="M-2 10 L10 -2 M-2 22 L22 -2 M10 26 L26 10" stroke={fg} strokeWidth="2.4" />
      )}
      {kind === 'horizontal' && (
        <path d="M0 6 H24 M0 14 H24 M0 22 H24" stroke={fg} strokeWidth="2" />
      )}
      {kind === 'vertical' && (
        <path d="M6 0 V24 M14 0 V24 M22 0 V24" stroke={fg} strokeWidth="2" />
      )}
      {kind === 'grid' && (
        <path d="M0 8 H24 M0 16 H24 M8 0 V24 M16 0 V24" stroke={fg} strokeWidth="1.5" />
      )}
      {kind === 'crosshatch' && (
        <path d="M0 0 L24 24 M12 0 L24 12 M0 12 L12 24 M24 0 L0 24 M12 0 L0 12 M24 12 L12 24" stroke={fg} strokeWidth="1.2" />
      )}
      {kind === 'diamonds' && (
        <path d="M12 2 L22 12 L12 22 L2 12 Z" fill="none" stroke={fg} strokeWidth="1.6" />
      )}
    </svg>
  );
}

interface EyeDropperResult {
  sRGBHex: string;
}

export const PowerPointFillEditor: React.FC<PowerPointFillEditorProps> = ({
  value,
  onChange,
}) => {
  const uiMode = getUiMode(value.fillType);
  const stops = resolveGradientStops(value);
  const [activeStopIdx, setActiveStopIdx] = useState(0);

  // Custom Color Palettes persisted in localStorage
  const [customColors, setCustomColors] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PALETTE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : ['#1e3a8a', '#0f766e', '#be123c', '#ca8a04'];
    } catch {
      return ['#1e3a8a', '#0f766e', '#be123c', '#ca8a04'];
    }
  });
  const [activePaletteId, setActivePaletteId] = useState<string>('pal-academic');
  const [eyedropperMsg, setEyedropperMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, JSON.stringify(customColors));
    } catch {
      // Ignore
    }
  }, [customColors]);

  useEffect(() => {
    if (activeStopIdx >= stops.length) {
      setActiveStopIdx(Math.max(0, stops.length - 1));
    }
  }, [activeStopIdx, stops.length]);

  const selectedStop = stops[Math.min(activeStopIdx, stops.length - 1)] || stops[0];
  const transparencyPct = Math.round((1 - (value.fillOpacity ?? 1)) * 100);
  const borderTransPct = Math.round((1 - (value.borderOpacity ?? 1)) * 100);
  const hasBorder = value.borderStyle !== 'none';

  const activeSwatches =
    activePaletteId === 'pal-custom'
      ? customColors
      : BUILTIN_PALETTES.find((p) => p.id === activePaletteId)?.colors ||
        BUILTIN_PALETTES[0].colors;

  const pickWithEyedropper = async (applyColor: (hex: string) => void) => {
    const win = window as unknown as {
      EyeDropper?: new () => { open: () => Promise<EyeDropperResult> };
    };
    if (win.EyeDropper) {
      try {
        const dropper = new win.EyeDropper();
        const res = await dropper.open();
        if (res?.sRGBHex) {
          applyColor(res.sRGBHex);
        }
      } catch {
        // User cancelled eyedropper
      }
    } else {
      setEyedropperMsg(
        'Tu navegador no expone el cuentagotas nativo (disponible en Chrome/Edge); usa el selector de color.'
      );
      window.setTimeout(() => setEyedropperMsg(null), 3500);
    }
  };

  const addCurrentColorToCustomPalette = (hex: string) => {
    if (!customColors.includes(hex)) {
      setCustomColors((prev) => [hex, ...prev.slice(0, 15)]);
    }
    setActivePaletteId('pal-custom');
  };

  const selectUiMode = (mode: 'none' | 'solid' | 'gradient' | 'image' | 'pattern') => {
    if (mode === 'none') {
      onChange({ fillType: 'none' }, true);
    } else if (mode === 'solid') {
      onChange({ fillType: 'solid' }, true);
    } else if (mode === 'gradient') {
      const nextStops = resolveGradientStops(value, '#ffffff');
      onChange(
        {
          fillType:
            value.fillType === 'radial-gradient'
              ? 'radial-gradient'
              : 'linear-gradient',
          gradientStops: nextStops,
          gradientAngle: value.gradientAngle ?? 135,
          radialOrigin: value.radialOrigin || 'top-left',
        },
        true
      );
    } else if (mode === 'image') {
      onChange(
        {
          fillType: 'image',
          fillImageFit: value.fillImageFit || 'cover',
        },
        true
      );
    } else {
      onChange(
        {
          fillType: 'pattern',
          patternKind: value.patternKind || 'dots',
          patternScale: value.patternScale || 12,
          gradientColor2: value.gradientColor2 || '#475569',
        },
        true
      );
    }
  };

  const updateStop = (
    idx: number,
    patch: Partial<GradientStop>,
    record = true
  ) => {
    const next = stops.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChange(
      {
        gradientStops: next,
        color: next[0]?.color || value.color,
        gradientColor2: next[next.length - 1]?.color || value.gradientColor2,
      },
      record
    );
  };

  const addStop = () => {
    if (stops.length >= 5) return;
    const midOffset = Math.round(
      ((stops[activeStopIdx]?.offset ?? 50) +
        (stops[Math.min(stops.length - 1, activeStopIdx + 1)]?.offset ?? 100)) /
        2
    );
    const clamped = Math.max(5, Math.min(95, midOffset));
    const next: GradientStop[] = [
      ...stops,
      { offset: clamped, color: '#ffffff', opacity: 1 },
    ].sort((a, b) => a.offset - b.offset);
    onChange({ gradientStops: next }, true);
    setActiveStopIdx(next.findIndex((s) => s.offset === clamped));
  };

  const removeStop = () => {
    if (stops.length <= 2) return;
    const next = stops.filter((_, i) => i !== activeStopIdx);
    onChange(
      {
        gradientStops: next,
        color: next[0]?.color || value.color,
      },
      true
    );
    setActiveStopIdx(Math.max(0, activeStopIdx - 1));
  };

  const previewGradCss = `linear-gradient(90deg, ${stops
    .map((s) => `${s.color} ${s.offset}%`)
    .join(', ')})`;

  return (
    <div className="ppt-format-stack">
      {/* ==================== RELLENO (CON / SIN RELLENO) ==================== */}
      <div className="format-section">
        <div className="format-section-head">
          <span className="format-section-title">Relleno</span>
          <button
            className="icon-btn mini-stop-btn"
            onClick={() =>
              pickWithEyedropper((hex) =>
                onChange(
                  { color: hex, fillType: uiMode === 'none' ? 'solid' : value.fillType },
                  true
                )
              )
            }
            title="Cuentagotas: tomar cualquier color de la pantalla"
          >
            <Pipette size={13} />
          </button>
        </div>

        <div className="fill-mode-pills">
          {FILL_MODES.map((m) => (
            <button
              key={m.id}
              className={uiMode === m.id ? 'active' : ''}
              onClick={() => selectUiMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        {eyedropperMsg && <div className="small-muted">{eyedropperMsg}</div>}

        {/* SOLID FILL + CUSTOM PALETTES */}
        {uiMode === 'solid' && (
          <div className="format-sub-stack">
            <div className="field-group">
              <div className="stops-header-row">
                <label>Paleta</label>
                <select
                  className="mini-palette-select"
                  value={activePaletteId}
                  onChange={(e) => setActivePaletteId(e.target.value)}
                >
                  {BUILTIN_PALETTES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  <option value="pal-custom">
                    Mi Paleta ({customColors.length})
                  </option>
                </select>
              </div>

              <div className="swatch-row">
                {activeSwatches.map((c) => (
                  <button
                    key={c}
                    className={`swatch ${value.color === c ? 'active' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => onChange({ color: c }, true)}
                  />
                ))}
                <input
                  type="color"
                  className="color-input-mini"
                  value={value.color}
                  onChange={(e) => onChange({ color: e.target.value }, false)}
                />
                <button
                  className="icon-btn mini-stop-btn"
                  onClick={() => addCurrentColorToCustomPalette(value.color)}
                  title="Guardar color actual en Mi Paleta"
                >
                  <Plus size={12} />
                </button>
                {activePaletteId === 'pal-custom' && customColors.includes(value.color) && (
                  <button
                    className="icon-btn danger mini-stop-btn"
                    onClick={() =>
                      setCustomColors((prev) => prev.filter((x) => x !== value.color))
                    }
                    title="Quitar este color de Mi Paleta"
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </div>

              {activePaletteId !== 'pal-fluor' && (
                <div className="fluor-quick-strip">
                  <span className="fluor-quick-label">Flúor</span>
                  <div className="swatch-row">
                    {FLUOR_SWATCHES.map((f) => (
                      <button
                        key={f.hex}
                        type="button"
                        className={`swatch fluor-swatch ${
                          value.color.toLowerCase() === f.hex ? 'active' : ''
                        }`}
                        style={{ backgroundColor: f.hex }}
                        title={f.label}
                        onClick={() => onChange({ color: f.hex }, true)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="field-group">
              <label>Transparencia ({transparencyPct}%)</label>
              <input
                type="range"
                min={0}
                max={95}
                step={5}
                value={transparencyPct}
                onChange={(e) =>
                  onChange(
                    { fillOpacity: Number((1 - Number(e.target.value) / 100).toFixed(2)) },
                    false
                  )
                }
              />
            </div>
          </div>
        )}

        {/* MULTI-STOP GRADIENT */}
        {uiMode === 'gradient' && (
          <div className="format-sub-stack">
            <div className="grad-preset-row">
              {GRADIENT_PRESETS.map((pr) => (
                <button
                  key={pr.label}
                  className="grad-preset-chip"
                  title={pr.label}
                  style={{
                    background: `linear-gradient(${pr.angle}deg, ${pr.stops
                      .map((s) => `${s.color} ${s.offset}%`)
                      .join(', ')})`,
                  }}
                  onClick={() =>
                    onChange(
                      {
                        fillType:
                          value.fillType === 'radial-gradient'
                            ? 'radial-gradient'
                            : 'linear-gradient',
                        gradientStops: pr.stops.map((s) => ({ ...s })),
                        gradientAngle: pr.angle,
                        color: pr.stops[0].color,
                        gradientColor2: pr.stops[pr.stops.length - 1].color,
                      },
                      true
                    )
                  }
                />
              ))}
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label>Tipo</label>
                <select
                  value={
                    value.fillType === 'radial-gradient'
                      ? 'radial-gradient'
                      : 'linear-gradient'
                  }
                  onChange={(e) =>
                    onChange({ fillType: e.target.value as FillType }, true)
                  }
                >
                  <option value="linear-gradient">Lineal</option>
                  <option value="radial-gradient">Radial</option>
                </select>
              </div>

              {value.fillType === 'radial-gradient' ? (
                <div className="field-group">
                  <label>Dirección</label>
                  <select
                    value={value.radialOrigin || 'top-left'}
                    onChange={(e) =>
                      onChange(
                        { radialOrigin: e.target.value as RadialOrigin },
                        true
                      )
                    }
                  >
                    {RADIAL_ORIGINS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="field-group">
                  <label>Ángulo ({value.gradientAngle ?? 135}°)</label>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={15}
                    value={value.gradientAngle ?? 135}
                    onChange={(e) =>
                      onChange({ gradientAngle: Number(e.target.value) }, false)
                    }
                  />
                </div>
              )}
            </div>

            <div className="field-group">
              <div className="stops-header-row">
                <label>Puntos ({stops.length})</label>
                <div className="stops-actions">
                  <button
                    className="icon-btn mini-stop-btn"
                    onClick={addStop}
                    disabled={stops.length >= 5}
                    title="Agregar punto"
                  >
                    <Plus size={12} />
                  </button>
                  <button
                    className="icon-btn mini-stop-btn"
                    onClick={removeStop}
                    disabled={stops.length <= 2}
                    title="Quitar punto"
                  >
                    <Minus size={12} />
                  </button>
                </div>
              </div>

              <div className="grad-bar-wrap">
                <div
                  className="grad-bar-preview"
                  style={{ background: previewGradCss }}
                />
                <div className="grad-stops-track">
                  {stops.map((st, idx) => (
                    <button
                      key={idx}
                      className={`grad-stop-handle ${
                        idx === activeStopIdx ? 'active' : ''
                      }`}
                      style={{
                        left: `${st.offset}%`,
                        backgroundColor: st.color,
                      }}
                      onClick={() => setActiveStopIdx(idx)}
                      title={`Punto ${idx + 1} (${st.offset}%)`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="stop-editor-box">
              <div className="field-row-2">
                <div className="field-group">
                  <label>Color punto {activeStopIdx + 1}</label>
                  <div className="inline-color-row">
                    <input
                      type="color"
                      className="color-input-mini"
                      value={selectedStop.color}
                      onChange={(e) =>
                        updateStop(activeStopIdx, { color: e.target.value }, false)
                      }
                    />
                    <button
                      className="icon-btn mini-stop-btn"
                      onClick={() =>
                        pickWithEyedropper((hex) =>
                          updateStop(activeStopIdx, { color: hex }, true)
                        )
                      }
                      title="Cuentagotas para este punto"
                    >
                      <Pipette size={11} />
                    </button>
                  </div>
                </div>
                <div className="field-group">
                  <label>Posición ({selectedStop.offset}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={selectedStop.offset}
                    onChange={(e) =>
                      updateStop(
                        activeStopIdx,
                        { offset: Number(e.target.value) },
                        false
                      )
                    }
                  />
                </div>
              </div>

              <div className="field-group">
                <label>
                  Transparencia (
                  {Math.round((1 - (selectedStop.opacity ?? 1)) * 100)}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round((1 - (selectedStop.opacity ?? 1)) * 100)}
                  onChange={(e) =>
                    updateStop(
                      activeStopIdx,
                      {
                        opacity: Number(
                          (1 - Number(e.target.value) / 100).toFixed(2)
                        ),
                      },
                      false
                    )
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* IMAGE FILL */}
        {uiMode === 'image' && (
          <div className="format-sub-stack">
            <div className="inline-color-row">
              <label className="chip-btn primary-chip">
                <Upload size={12} />
                <span>Insertar imagen</span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.tif,.tiff,.svg,image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    e.target.value = '';
                    try {
                      const asset = await importImageFileToCanvasAsset(file);
                      onChange({ fillImage: asset.dataUrl }, true);
                    } catch {
                      // Fallback to raw data URL
                      const reader = new FileReader();
                      reader.onload = () =>
                        onChange({ fillImage: String(reader.result || '') }, true);
                      reader.readAsDataURL(file);
                    }
                  }}
                />
              </label>
              {value.fillImage && (
                <button
                  className="link-mini-btn"
                  onClick={() => onChange({ fillImage: undefined }, true)}
                >
                  Quitar
                </button>
              )}
            </div>

            {value.fillImage && (
              <div className="fill-img-thumb">
                <ImageIcon size={12} />
                <img src={value.fillImage} alt="Relleno" />
              </div>
            )}

            <div className="field-row-2">
              <div className="field-group">
                <label>Ajuste</label>
                <select
                  value={value.fillImageFit || 'cover'}
                  onChange={(e) =>
                    onChange(
                      { fillImageFit: e.target.value as 'cover' | 'contain' | 'tile' },
                      true
                    )
                  }
                >
                  <option value="cover">Rellenar</option>
                  <option value="contain">Ajustar</option>
                  <option value="tile">Mosaico</option>
                </select>
              </div>
              <div className="field-group">
                <label>Transparencia ({transparencyPct}%)</label>
                <input
                  type="range"
                  min={0}
                  max={90}
                  step={5}
                  value={transparencyPct}
                  onChange={(e) =>
                    onChange(
                      { fillOpacity: Number((1 - Number(e.target.value) / 100).toFixed(2)) },
                      false
                    )
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* PATTERN FILL */}
        {uiMode === 'pattern' && (
          <div className="format-sub-stack">
            <div className="pattern-picker-grid">
              {PATTERN_KINDS.map((pk) => (
                <button
                  key={pk.id}
                  className={`pattern-cell ${
                    (value.patternKind || 'dots') === pk.id ? 'active' : ''
                  }`}
                  onClick={() => onChange({ patternKind: pk.id }, true)}
                  title={pk.label}
                >
                  {renderMiniPatternPreview(
                    pk.id,
                    value.gradientColor2 || '#475569',
                    value.color
                  )}
                </button>
              ))}
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label>Primer plano</label>
                <input
                  type="color"
                  className="color-input-full"
                  value={value.gradientColor2 || '#475569'}
                  onChange={(e) =>
                    onChange({ gradientColor2: e.target.value }, false)
                  }
                />
              </div>
              <div className="field-group">
                <label>Fondo</label>
                <input
                  type="color"
                  className="color-input-full"
                  value={value.color}
                  onChange={(e) => onChange({ color: e.target.value }, false)}
                />
              </div>
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label>Escala ({value.patternScale || 12}px)</label>
                <input
                  type="range"
                  min={6}
                  max={24}
                  step={2}
                  value={value.patternScale || 12}
                  onChange={(e) =>
                    onChange({ patternScale: Number(e.target.value) }, false)
                  }
                />
              </div>
              <div className="field-group">
                <label>Transparencia ({transparencyPct}%)</label>
                <input
                  type="range"
                  min={0}
                  max={90}
                  step={5}
                  value={transparencyPct}
                  onChange={(e) =>
                    onChange(
                      { fillOpacity: Number((1 - Number(e.target.value) / 100).toFixed(2)) },
                      false
                    )
                  }
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================== LÍNEA / BORDE (CON / SIN BORDE) ==================== */}
      <div className="format-section">
        <div className="format-section-head">
          <span className="format-section-title">Línea (Borde)</span>
          <div className="segmented-control mini-toggle-seg">
            <button
              className={hasBorder ? 'active' : ''}
              onClick={() => onChange({ borderStyle: 'solid' }, true)}
            >
              Con borde
            </button>
            <button
              className={!hasBorder ? 'active' : ''}
              onClick={() => onChange({ borderStyle: 'none' }, true)}
            >
              Sin borde
            </button>
          </div>
        </div>

        {hasBorder && (
          <>
            <div className="field-row-2">
              <div className="field-group">
                <label>Estilo</label>
                <select
                  value={value.borderStyle || 'solid'}
                  onChange={(e) => {
                    const st = e.target.value as BorderStyleKind;
                    onChange(
                      {
                        borderStyle: st,
                        ...(st === 'dashed'
                          ? {
                              borderDashLength: value.borderDashLength ?? 6,
                              borderDashGap: value.borderDashGap ?? 4,
                            }
                          : st === 'dotted'
                          ? {
                              borderDashLength: value.borderDashLength ?? 2,
                              borderDashGap: value.borderDashGap ?? 3,
                            }
                          : {}),
                      },
                      true
                    );
                  }}
                >
                  <option value="solid">Continua (───)</option>
                  <option value="dashed">Discontinua (- - -)</option>
                  <option value="dotted">Punteada (⋯⋯)</option>
                </select>
              </div>
              <div className="field-group">
                <label>Ancho ({value.borderWidth ?? 1.5}pt)</label>
                <input
                  type="range"
                  min={0.5}
                  max={8}
                  step={0.5}
                  value={value.borderWidth ?? 1.5}
                  onChange={(e) =>
                    onChange({ borderWidth: Number(e.target.value) }, false)
                  }
                />
              </div>
            </div>

            {(value.borderStyle === 'dashed' || value.borderStyle === 'dotted') && (
              <div className="dash-custom-box">
                <svg viewBox="0 0 220 14" className="dash-preview-svg">
                  <line
                    x1="4"
                    y1="7"
                    x2="216"
                    y2="7"
                    stroke={value.borderColor || '#334155'}
                    strokeWidth={Math.min(4, value.borderWidth ?? 1.8)}
                    strokeDasharray={`${
                      value.borderDashLength ??
                      (value.borderStyle === 'dotted' ? 2 : 6)
                    } ${
                      value.borderDashGap ??
                      (value.borderStyle === 'dotted' ? 3 : 4)
                    }`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="field-row-2">
                  <div className="field-group">
                    <label>
                      Largo guion (
                      {value.borderDashLength ??
                        (value.borderStyle === 'dotted' ? 2 : 6)}
                      px)
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={24}
                      step={1}
                      value={
                        value.borderDashLength ??
                        (value.borderStyle === 'dotted' ? 2 : 6)
                      }
                      onChange={(e) =>
                        onChange(
                          { borderDashLength: Number(e.target.value) },
                          false
                        )
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>
                      Separación (
                      {value.borderDashGap ??
                        (value.borderStyle === 'dotted' ? 3 : 4)}
                      px)
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={24}
                      step={1}
                      value={
                        value.borderDashGap ??
                        (value.borderStyle === 'dotted' ? 3 : 4)
                      }
                      onChange={(e) =>
                        onChange(
                          { borderDashGap: Number(e.target.value) },
                          false
                        )
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="field-row-2">
              <div className="field-group">
                <label>Color</label>
                <div className="inline-color-row">
                  <input
                    type="color"
                    className="color-input-mini"
                    value={value.borderColor || '#334155'}
                    onChange={(e) =>
                      onChange({ borderColor: e.target.value }, false)
                    }
                  />
                  <button
                    className="icon-btn mini-stop-btn"
                    onClick={() =>
                      pickWithEyedropper((hex) =>
                        onChange({ borderColor: hex }, true)
                      )
                    }
                    title="Cuentagotas para el borde"
                  >
                    <Pipette size={11} />
                  </button>
                </div>
              </div>
              <div className="field-group">
                <label>Transparencia ({borderTransPct}%)</label>
                <input
                  type="range"
                  min={0}
                  max={95}
                  step={5}
                  value={borderTransPct}
                  onChange={(e) =>
                    onChange(
                      { borderOpacity: Number((1 - Number(e.target.value) / 100).toFixed(2)) },
                      false
                    )
                  }
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* ==================== GLOW / RESPLANDOR FLÚOR ==================== */}
      <div className="format-section glow-control-section">
        <div className="format-section-head">
          <span className="format-section-title glow-title-inline">
            <Sparkles size={12} />
            <span>Glow / Resplandor</span>
          </span>
          <div className="segmented-control mini-toggle-seg">
            <button
              type="button"
              className={!value.glowEnabled ? 'active' : ''}
              onClick={() => onChange({ glowEnabled: false }, true)}
            >
              Off
            </button>
            <button
              type="button"
              className={value.glowEnabled ? 'active' : ''}
              onClick={() =>
                onChange(
                  {
                    glowEnabled: true,
                    glowColor: value.glowColor || value.color || '#39ff14',
                    glowRadius: value.glowRadius ?? 14,
                    glowIntensity: value.glowIntensity ?? 0.85,
                  },
                  true
                )
              }
            >
              On
            </button>
          </div>
        </div>

        <div className="fluor-quick-strip">
          <div className="stops-header-row">
            <span className="fluor-quick-label">Color Flúor (1 clic)</span>
            <button
              type="button"
              className="link-mini-btn"
              onClick={() =>
                onChange(
                  {
                    glowEnabled: true,
                    glowColor: value.color || '#39ff14',
                    glowRadius: value.glowRadius ?? 14,
                    glowIntensity: value.glowIntensity ?? 0.85,
                  },
                  true
                )
              }
            >
              Igual al relleno
            </button>
          </div>
          <div className="swatch-row">
            {FLUOR_SWATCHES.map((f) => (
              <button
                key={f.hex}
                type="button"
                className={`swatch fluor-swatch ${
                  value.glowEnabled &&
                  (value.glowColor || '').toLowerCase() === f.hex
                    ? 'active'
                    : ''
                }`}
                style={{ backgroundColor: f.hex }}
                title={`Glow ${f.label}`}
                onClick={() =>
                  onChange(
                    {
                      glowEnabled: true,
                      glowColor: f.hex,
                      glowRadius: value.glowRadius ?? 14,
                      glowIntensity: value.glowIntensity ?? 0.85,
                    },
                    true
                  )
                }
              />
            ))}
            <input
              type="color"
              className="color-input-mini"
              value={value.glowColor || value.color || '#39ff14'}
              title="Color personalizado de Glow"
              onChange={(e) =>
                onChange(
                  {
                    glowEnabled: true,
                    glowColor: e.target.value,
                    glowRadius: value.glowRadius ?? 14,
                    glowIntensity: value.glowIntensity ?? 0.85,
                  },
                  false
                )
              }
            />
          </div>
        </div>

        {value.glowEnabled && (
          <>
            <div className="glow-preset-row">
              {[
                { label: 'Suave', radius: 9, intensity: 0.55 },
                { label: 'Flúor', radius: 15, intensity: 0.85 },
                { label: 'Neón intenso', radius: 24, intensity: 1.0 },
              ].map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  className="mini-action-btn"
                  onClick={() =>
                    onChange(
                      {
                        glowEnabled: true,
                        glowRadius: pr.radius,
                        glowIntensity: pr.intensity,
                      },
                      true
                    )
                  }
                >
                  {pr.label}
                </button>
              ))}
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label>Radio ({value.glowRadius ?? 14}px)</label>
                <input
                  type="range"
                  min={4}
                  max={40}
                  step={1}
                  value={value.glowRadius ?? 14}
                  onChange={(e) =>
                    onChange({ glowRadius: Number(e.target.value) }, false)
                  }
                />
              </div>
              <div className="field-group">
                <label>
                  Intensidad ({Math.round((value.glowIntensity ?? 0.85) * 100)}%)
                </label>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={Math.round((value.glowIntensity ?? 0.85) * 100)}
                  onChange={(e) =>
                    onChange(
                      { glowIntensity: Number(e.target.value) / 100 },
                      false
                    )
                  }
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* ==================== SOMBRA (SHADOWS) ==================== */}
      <div className="format-section">
        <div className="format-section-title">Sombra</div>
        <div className="field-group">
          <select
            value={value.shadowKind || 'none'}
            onChange={(e) =>
              onChange(
                {
                  shadowKind: e.target.value as ShadowKind,
                  shadowColor: value.shadowColor || '#0f172a',
                  shadowBlur: value.shadowBlur ?? 8,
                  shadowOpacity: value.shadowOpacity ?? 0.28,
                },
                true
              )
            }
          >
            {SHADOW_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {value.shadowKind && value.shadowKind !== 'none' && (
          <div className="field-row-2">
            <div className="field-group">
              <label>Color</label>
              <input
                type="color"
                className="color-input-full"
                value={value.shadowColor || '#0f172a'}
                onChange={(e) =>
                  onChange({ shadowColor: e.target.value }, false)
                }
              />
            </div>
            <div className="field-group">
              <label>Desenfoque ({value.shadowBlur ?? 8}px)</label>
              <input
                type="range"
                min={2}
                max={24}
                value={value.shadowBlur ?? 8}
                onChange={(e) =>
                  onChange({ shadowBlur: Number(e.target.value) }, false)
                }
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
