export type SpectrumKind = 'ir' | 'nmr' | 'uvvis' | 'ms' | 'chrom' | 'custom';
export type SpectrumPlotStyle = 'line' | 'area' | 'bars';
export type PeakDirection = 'up' | 'down';

export interface SpectrumPoint {
  x: number;
  y: number;
}

export interface ParsedSpectrum {
  title: string;
  kind: SpectrumKind;
  xLabel: string;
  yLabel: string;
  invertX: boolean;
  peakDirection: PeakDirection;
  plotStyle: SpectrumPlotStyle;
  points: SpectrumPoint[];
  sourceFormat: 'jcamp' | 'csv' | 'demo';
}

export interface DetectedPeak {
  x: number;
  y: number;
  label: string;
}

export interface SpectrumRenderOptions {
  title: string;
  xLabel: string;
  yLabel: string;
  invertX: boolean;
  plotStyle: SpectrumPlotStyle;
  peakDirection: PeakDirection;
  curveColor: string;
  strokeWidth: number;
  showGrid: boolean;
  showPeaks: boolean;
  peakThreshold: number; // 0.05 to 0.95 (prominence fraction)
  maxPeaks: number;
  xMin?: number;
  xMax?: number;
  width?: number;
  height?: number;
  bgColor?: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inferKindAndDefaults(
  rawType: string,
  rawX: string,
  rawY: string,
  points: SpectrumPoint[]
): Pick<ParsedSpectrum, 'kind' | 'xLabel' | 'yLabel' | 'invertX' | 'peakDirection' | 'plotStyle'> {
  const combined = `${rawType} ${rawX} ${rawY}`.toLowerCase();
  const yLower = rawY.toLowerCase();

  if (
    combined.includes('infrared') ||
    combined.includes('ftir') ||
    combined.includes('ir ') ||
    combined.includes('1/cm') ||
    combined.includes('cm-1') ||
    combined.includes('cm⁻¹') ||
    combined.includes('wavenumber')
  ) {
    const isTransmittance =
      yLower.includes('trans') ||
      yLower.includes('%t') ||
      (!yLower.includes('abs') && guessIsTransmittance(points));
    return {
      kind: 'ir',
      xLabel: rawX || 'Número de onda (cm⁻¹)',
      yLabel: rawY || (isTransmittance ? 'Transmitancia (%T)' : 'Absorbancia (u.a.)'),
      invertX: true,
      peakDirection: isTransmittance ? 'down' : 'up',
      plotStyle: 'line',
    };
  }

  if (
    combined.includes('nmr') ||
    combined.includes('ppm') ||
    combined.includes('chemical shift') ||
    combined.includes('desplazamiento')
  ) {
    return {
      kind: 'nmr',
      xLabel: rawX || 'Desplazamiento químico δ (ppm)',
      yLabel: rawY || 'Intensidad (u.a.)',
      invertX: true,
      peakDirection: 'up',
      plotStyle: 'line',
    };
  }

  if (
    combined.includes('mass') ||
    combined.includes('m/z') ||
    combined.includes('mz') ||
    combined.includes('ms ')
  ) {
    return {
      kind: 'ms',
      xLabel: rawX || 'm/z',
      yLabel: rawY || 'Intensidad relativa (%)',
      invertX: false,
      peakDirection: 'up',
      plotStyle: 'bars',
    };
  }

  if (
    combined.includes('uv') ||
    combined.includes('vis') ||
    combined.includes('fluor') ||
    combined.includes('nanometer') ||
    combined.includes('wavelength') ||
    combined.includes('longitud de onda') ||
    /\bnm\b/.test(combined)
  ) {
    return {
      kind: 'uvvis',
      xLabel: rawX || 'Longitud de onda (nm)',
      yLabel: rawY || 'Absorbancia (u.a.)',
      invertX: false,
      peakDirection: 'up',
      plotStyle: 'area',
    };
  }

  if (
    combined.includes('chrom') ||
    combined.includes('hplc') ||
    combined.includes('retention') ||
    combined.includes('mau') ||
    /\bmin\b/.test(combined)
  ) {
    return {
      kind: 'chrom',
      xLabel: rawX || 'Tiempo de retención (min)',
      yLabel: rawY || 'Respuesta (mAU)',
      invertX: false,
      peakDirection: 'up',
      plotStyle: 'area',
    };
  }

  return {
    kind: 'custom',
    xLabel: rawX || 'Eje X',
    yLabel: rawY || 'Intensidad (Y)',
    invertX: false,
    peakDirection: 'up',
    plotStyle: 'line',
  };
}

function guessIsTransmittance(points: SpectrumPoint[]): boolean {
  if (points.length < 10) return false;
  let minY = Infinity;
  let maxY = -Infinity;
  let sum = 0;
  for (const p of points) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    sum += p.y;
  }
  const mean = sum / points.length;
  const span = maxY - minY;
  if (span <= 0) return false;
  // In %T IR spectra, baseline sits high near maxY so mean is in upper half
  return (mean - minY) / span > 0.62;
}

// ==================== JCAMP-DX ASDF / SQZ / DIF / DUP DECODER ====================

const SQZ_POS: Record<string, string> = {
  '@': '0', A: '1', B: '2', C: '3', D: '4', E: '5', F: '6', G: '7', H: '8', I: '9',
};
const SQZ_NEG: Record<string, string> = {
  a: '1', b: '2', c: '3', d: '4', e: '5', f: '6', g: '7', h: '8', i: '9',
};
const DIF_POS: Record<string, string> = {
  '%': '0', J: '1', K: '2', L: '3', M: '4', N: '5', O: '6', P: '7', Q: '8', R: '9',
};
const DIF_NEG: Record<string, string> = {
  j: '1', k: '2', l: '3', m: '4', n: '5', o: '6', p: '7', q: '8', r: '9',
};
const DUP_MAP: Record<string, string> = {
  S: '1', T: '2', U: '3', V: '4', W: '5', X: '6', Y: '7', Z: '8', s: '9',
};

function decodeJcampDataLine(line: string): { xRaw: number; yRaws: number[] } | null {
  const clean = line.replace(/\$\$.*$/, '').trim();
  if (!clean) return null;

  // Fast path: plain whitespace- or comma-separated numeric line (FIX / PAC)
  if (/^[+-]?\d/.test(clean) && !/[A-Za-z@%]/.test(clean.replace(/[eE][+-]?\d+/g, ''))) {
    const nums = clean
      .replace(/,/g, ' ')
      .split(/\s+/)
      .map(Number)
      .filter((n) => Number.isFinite(n));
    if (nums.length >= 2) {
      return { xRaw: nums[0], yRaws: nums.slice(1) };
    }
    return null;
  }

  // ASDF (SQZ / DIF / DUP) tokenizer
  const tokens = clean.match(/[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[@A-Ia-i%J-Rj-rS-Zs]\d*/g);
  if (!tokens || tokens.length < 2) return null;

  const xRaw = Number(tokens[0]);
  if (!Number.isFinite(xRaw)) return null;

  const yRaws: number[] = [];
  let lastY = 0;
  let lastDiff = 0;
  let inDiff = false;

  for (let i = 1; i < tokens.length; i++) {
    const tok = tokens[i];
    const ch = tok[0];
    const rest = tok.slice(1);

    if (DUP_MAP[ch]) {
      const count = Number(`${DUP_MAP[ch]}${rest}`) || 1;
      for (let d = 1; d < count; d++) {
        if (inDiff) {
          lastY += lastDiff;
          yRaws.push(lastY);
        } else {
          yRaws.push(lastY);
        }
      }
      continue;
    }

    if (SQZ_POS[ch]) {
      lastY = Number(`${SQZ_POS[ch]}${rest}`);
      inDiff = false;
      yRaws.push(lastY);
    } else if (SQZ_NEG[ch]) {
      lastY = -Number(`${SQZ_NEG[ch]}${rest}`);
      inDiff = false;
      yRaws.push(lastY);
    } else if (DIF_POS[ch]) {
      lastDiff = Number(`${DIF_POS[ch]}${rest}`);
      lastY += lastDiff;
      inDiff = true;
      yRaws.push(lastY);
    } else if (DIF_NEG[ch]) {
      lastDiff = -Number(`${DIF_NEG[ch]}${rest}`);
      lastY += lastDiff;
      inDiff = true;
      yRaws.push(lastY);
    } else {
      const n = Number(tok);
      if (Number.isFinite(n)) {
        lastY = n;
        inDiff = false;
        yRaws.push(lastY);
      }
    }
  }

  return yRaws.length > 0 ? { xRaw, yRaws } : null;
}

export function parseJcampSpectrum(text: string, fallbackName = 'Espectro'): ParsedSpectrum {
  const lines = text.split(/\r?\n/);
  const headers: Record<string, string> = {};
  let mode: 'none' | 'xydata' | 'xypoints' | 'peaks' = 'none';
  const rawLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('##')) {
      const eq = trimmed.indexOf('=');
      if (eq > 2) {
        const key = trimmed.slice(2, eq).trim().toUpperCase();
        const val = trimmed.slice(eq + 1).trim();
        headers[key] = val;
        if (key === 'XYDATA') {
          mode = 'xydata';
          continue;
        } else if (key === 'XYPOINTS') {
          mode = 'xypoints';
          continue;
        } else if (key === 'PEAK TABLE') {
          mode = 'peaks';
          continue;
        } else if (key === 'END') {
          if (rawLines.length > 0) break;
          mode = 'none';
          continue;
        } else {
          if (mode !== 'none' && rawLines.length > 0) {
            mode = 'none';
          }
        }
      }
      continue;
    }

    if (mode !== 'none') {
      rawLines.push(trimmed);
    }
  }

  const xFactor = Number(headers['XFACTOR']) || 1;
  const yFactor = Number(headers['YFACTOR']) || 1;
  const firstX = Number(headers['FIRSTX']);
  const lastX = Number(headers['LASTX']);
  const nPoints = Number(headers['NPOINTS']);

  const points: SpectrumPoint[] = [];

  if (mode === 'xypoints' || mode === 'peaks' || (headers['PEAK TABLE'] && !headers['XYDATA'])) {
    const joined = rawLines.join(' ');
    const pairs = joined.split(/[;\n]+/);
    for (const pair of pairs) {
      const cleaned = pair.replace(/[()]/g, ' ').trim();
      if (!cleaned) continue;
      const parts = cleaned
        .split(/[\s,]+/)
        .map(Number)
        .filter((n) => Number.isFinite(n));
      for (let i = 0; i + 1 < parts.length; i += 2) {
        points.push({ x: parts[i] * xFactor, y: parts[i + 1] * yFactor });
      }
    }
  } else {
    const decodedLines = rawLines
      .map(decodeJcampDataLine)
      .filter((d): d is { xRaw: number; yRaws: number[] } => Boolean(d));

    let totalYs = 0;
    for (const d of decodedLines) totalYs += d.yRaws.length;

    const deltaX =
      Number.isFinite(firstX) && Number.isFinite(lastX) && (nPoints > 1 || totalYs > 1)
        ? (lastX - firstX) / Math.max(1, (nPoints > 1 ? nPoints : totalYs) - 1)
        : decodedLines.length >= 2
        ? ((decodedLines[1].xRaw - decodedLines[0].xRaw) * xFactor) /
          Math.max(1, decodedLines[0].yRaws.length)
        : 1;

    for (let li = 0; li < decodedLines.length; li++) {
      const cur = decodedLines[li];
      const next = decodedLines[li + 1];
      const startX = cur.xRaw * xFactor;
      const lineStep =
        next && cur.yRaws.length > 0
          ? (next.xRaw * xFactor - startX) / cur.yRaws.length
          : deltaX;

      for (let yi = 0; yi < cur.yRaws.length; yi++) {
        points.push({
          x: startX + yi * lineStep,
          y: cur.yRaws[yi] * yFactor,
        });
      }
    }
  }

  if (points.length < 2) {
    throw new Error(
      'No se pudieron extraer puntos XY válidos de este archivo JCAMP-DX (.jdx / .dx).'
    );
  }

  points.sort((a, b) => a.x - b.x);
  const defaults = inferKindAndDefaults(
    headers['DATA TYPE'] || '',
    headers['XUNITS'] || '',
    headers['YUNITS'] || '',
    points
  );

  return {
    title: headers['TITLE'] || fallbackName,
    ...defaults,
    points,
    sourceFormat: 'jcamp',
  };
}

// ==================== CSV / TSV / TXT XY PARSER ====================

export function parseDelimitedSpectrum(
  text: string,
  fallbackName = 'Espectro'
): ParsedSpectrum {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('//'));

  if (lines.length < 2) {
    throw new Error('El archivo no contiene suficientes filas de datos XY.');
  }

  let headerX = '';
  let headerY = '';
  const points: SpectrumPoint[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Detect separator priority: tab > semicolon > comma > whitespace
    let parts: string[];
    if (line.includes('\t')) {
      parts = line.split('\t').map((s) => s.trim().replace(',', '.'));
    } else if (line.includes(';')) {
      parts = line.split(';').map((s) => s.trim().replace(',', '.'));
    } else if (line.includes(',')) {
      parts = line.split(',').map((s) => s.trim());
    } else {
      parts = line.split(/\s+/);
    }

    if (parts.length < 2) continue;
    const x = Number(parts[0]);
    const y = Number(parts[1]);

    if (Number.isFinite(x) && Number.isFinite(y)) {
      points.push({ x, y });
    } else if (i === 0 && points.length === 0) {
      headerX = parts[0].replace(/^["']|["']$/g, '');
      headerY = parts[1].replace(/^["']|["']$/g, '');
    }
  }

  if (points.length < 2) {
    throw new Error(
      'No se encontraron columnas numéricas X, Y válidas. Asegúrate de usar formato CSV, TSV o TXT de dos columnas.'
    );
  }

  points.sort((a, b) => a.x - b.x);
  const defaults = inferKindAndDefaults(fallbackName, headerX, headerY, points);

  return {
    title: fallbackName,
    ...defaults,
    points,
    sourceFormat: 'csv',
  };
}

export function parseSpectrumText(text: string, fileName = 'Espectro'): ParsedSpectrum {
  const cleanName = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Espectro';
  if (/##(?:TITLE|XYDATA|XYPOINTS|PEAK TABLE|JCAMP-DX)\s*=/i.test(text)) {
    return parseJcampSpectrum(text, cleanName);
  }
  return parseDelimitedSpectrum(text, cleanName);
}

// ==================== BUILT-IN ACADEMIC DEMO SPECTRA ====================

function lorentzian(x: number, center: number, width: number, height: number): number {
  const d = (x - center) / width;
  return height / (1 + d * d);
}

function gaussian(x: number, center: number, sigma: number, height: number): number {
  const d = (x - center) / sigma;
  return height * Math.exp(-0.5 * d * d);
}

export function getDemoSpectrum(kind: 'ir' | 'nmr' | 'uvvis' | 'ms'): ParsedSpectrum {
  if (kind === 'ir') {
    const points: SpectrumPoint[] = [];
    const bands: [number, number, number][] = [
      [3010, 145, 36], // Broad O-H carboxylic acid
      [2920, 48, 22],  // C-H stretch
      [1754, 16, 78],  // Ester C=O
      [1689, 18, 82],  // Acid C=O
      [1605, 14, 54],  // Aromatic C=C
      [1458, 16, 46],  // C-H bend / ring
      [1370, 15, 38],
      [1305, 18, 66],  // C-O acid
      [1186, 17, 79],  // C-O ester
      [1095, 14, 34],
      [916, 16, 48],   // O-H out-of-plane
      [754, 14, 62],   // Ortho-disubstituted ring
      [704, 12, 30],
    ];
    for (let wn = 400; wn <= 4000; wn += 4) {
      let t = 96 - 0.0006 * (4000 - wn);
      for (const [c, w, h] of bands) {
        t -= lorentzian(wn, c, w, h);
      }
      points.push({ x: wn, y: Math.max(4, Math.min(100, Number(t.toFixed(2)))) });
    }
    return {
      title: 'FTIR · Ácido Acetilsalicílico (Aspirina)',
      kind: 'ir',
      xLabel: 'Número de onda (cm⁻¹)',
      yLabel: 'Transmitancia (%T)',
      invertX: true,
      peakDirection: 'down',
      plotStyle: 'line',
      points,
      sourceFormat: 'demo',
    };
  }

  if (kind === 'nmr') {
    const points: SpectrumPoint[] = [];
    // Ethyl acetate in CDCl3: 7.26 (CHCl3), 4.12 (quartet), 2.05 (singlet), 1.26 (triplet)
    const J = 0.018;
    const peaks: [number, number, number][] = [
      [7.26, 0.012, 18],
      // Quartet at 4.12 ppm (1:3:3:1)
      [4.12 + 1.5 * J, 0.009, 20],
      [4.12 + 0.5 * J, 0.009, 58],
      [4.12 - 0.5 * J, 0.009, 58],
      [4.12 - 1.5 * J, 0.009, 20],
      // Singlet at 2.05 ppm (CH3-C=O)
      [2.05, 0.011, 95],
      // Triplet at 1.26 ppm (1:2:1)
      [1.26 + J, 0.009, 40],
      [1.26, 0.009, 82],
      [1.26 - J, 0.009, 40],
      // TMS 0.00 ppm
      [0.0, 0.01, 14],
    ];
    for (let ppm = -0.2; ppm <= 9.0; ppm += 0.008) {
      let y = 0.4;
      for (const [c, w, h] of peaks) {
        y += lorentzian(ppm, c, w, h);
      }
      points.push({ x: Number(ppm.toFixed(3)), y: Number(y.toFixed(2)) });
    }
    return {
      title: '¹H RMN (400 MHz, CDCl₃) · Acetato de Etilo',
      kind: 'nmr',
      xLabel: 'Desplazamiento químico δ (ppm)',
      yLabel: 'Intensidad (u.a.)',
      invertX: true,
      peakDirection: 'up',
      plotStyle: 'line',
      points,
      sourceFormat: 'demo',
    };
  }

  if (kind === 'uvvis') {
    const points: SpectrumPoint[] = [];
    for (let nm = 350; nm <= 750; nm += 1.5) {
      const y =
        0.02 +
        gaussian(nm, 412, 14, 0.52) +
        gaussian(nm, 431, 12, 0.96) +
        gaussian(nm, 578, 16, 0.09) +
        gaussian(nm, 616, 14, 0.19) +
        gaussian(nm, 662, 11, 0.78);
      points.push({ x: Number(nm.toFixed(1)), y: Number(y.toFixed(3)) });
    }
    return {
      title: 'UV-Vis · Clorofila a (Soret 431 nm / Q 662 nm)',
      kind: 'uvvis',
      xLabel: 'Longitud de onda (nm)',
      yLabel: 'Absorbancia (u.a.)',
      invertX: false,
      peakDirection: 'up',
      plotStyle: 'area',
      points,
      sourceFormat: 'demo',
    };
  }

  // EI-MS Caffeine
  const msPeaks: [number, number][] = [
    [42, 14], [55, 38], [67, 46], [82, 34], [94, 12],
    [109, 68], [110, 9], [137, 16], [165, 11], [193, 18], [194, 100], [195, 11],
  ];
  return {
    title: 'EI-MS · Cafeína (M⁺ = 194 m/z)',
    kind: 'ms',
    xLabel: 'm/z',
    yLabel: 'Intensidad relativa (%)',
    invertX: false,
    peakDirection: 'up',
    plotStyle: 'bars',
    points: msPeaks.map(([x, y]) => ({ x, y })),
    sourceFormat: 'demo',
  };
}

// ==================== PEAK DETECTION & DECIMATION ====================

function decimatePreservingExtrema(
  points: SpectrumPoint[],
  maxBuckets = 900
): SpectrumPoint[] {
  if (points.length <= maxBuckets * 2) return points;
  const out: SpectrumPoint[] = [];
  const bucketSize = points.length / maxBuckets;
  for (let b = 0; b < maxBuckets; b++) {
    const start = Math.floor(b * bucketSize);
    const end = Math.min(points.length, Math.floor((b + 1) * bucketSize));
    if (start >= end) continue;
    let minPt = points[start];
    let maxPt = points[start];
    for (let i = start + 1; i < end; i++) {
      if (points[i].y < minPt.y) minPt = points[i];
      if (points[i].y > maxPt.y) maxPt = points[i];
    }
    if (minPt.x <= maxPt.x) {
      out.push(minPt);
      if (maxPt !== minPt) out.push(maxPt);
    } else {
      out.push(maxPt);
      out.push(minPt);
    }
  }
  return out;
}

function formatAxisNumber(val: number, span: number): string {
  if (Math.abs(val) < 1e-9) return '0';
  if (span >= 100) return String(Math.round(val));
  if (span >= 10) return Number(val.toFixed(1)).toString();
  return Number(val.toFixed(2)).toString();
}

export function detectSpectrumPeaks(
  points: SpectrumPoint[],
  direction: PeakDirection,
  thresholdFrac: number,
  maxPeaks: number,
  isBars: boolean
): DetectedPeak[] {
  if (points.length < 3) return [];
  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of points) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
  }
  const ySpan = Math.max(1e-9, maxY - minY);
  const xSpan = Math.max(1e-9, maxX - minX);
  const minSpacingX = xSpan * 0.045;

  const candidates: { x: number; y: number; strength: number }[] = [];

  if (isBars) {
    for (const p of points) {
      const strength = (p.y - minY) / ySpan;
      if (strength >= thresholdFrac) {
        candidates.push({ x: p.x, y: p.y, strength });
      }
    }
  } else {
    for (let i = 1; i < points.length - 1; i++) {
      const prev = points[i - 1].y;
      const cur = points[i].y;
      const next = points[i + 1].y;
      if (direction === 'down') {
        if (cur <= prev && cur < next) {
          const strength = (maxY - cur) / ySpan;
          if (strength >= thresholdFrac) {
            candidates.push({ x: points[i].x, y: cur, strength });
          }
        }
      } else {
        if (cur >= prev && cur > next) {
          const strength = (cur - minY) / ySpan;
          if (strength >= thresholdFrac) {
            candidates.push({ x: points[i].x, y: cur, strength });
          }
        }
      }
    }
  }

  candidates.sort((a, b) => b.strength - a.strength);
  const selected: DetectedPeak[] = [];
  for (const c of candidates) {
    if (selected.length >= maxPeaks) break;
    if (selected.some((s) => Math.abs(s.x - c.x) < minSpacingX)) continue;
    selected.push({
      x: c.x,
      y: c.y,
      label: formatAxisNumber(c.x, xSpan),
    });
  }
  return selected.sort((a, b) => a.x - b.x);
}

// ==================== PUBLICATION-GRADE VECTOR SVG GENERATOR ====================

export function renderSpectrumToSvg(
  spectrum: ParsedSpectrum,
  opts: SpectrumRenderOptions
): { svg: string; peakCount: number; plottedPoints: number } {
  const W = opts.width || 680;
  const H = opts.height || 380;
  const padL = 62;
  const padR = 24;
  const padT = opts.title.trim() ? 42 : 24;
  const padB = 54;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const rawMinX = opts.xMin !== undefined && Number.isFinite(opts.xMin)
    ? opts.xMin
    : spectrum.points[0].x;
  const rawMaxX = opts.xMax !== undefined && Number.isFinite(opts.xMax)
    ? opts.xMax
    : spectrum.points[spectrum.points.length - 1].x;
  const loX = Math.min(rawMinX, rawMaxX);
  const hiX = Math.max(rawMinX, rawMaxX);

  const cropped = spectrum.points.filter((p) => p.x >= loX && p.x <= hiX);
  const working = cropped.length >= 2 ? cropped : spectrum.points;

  let minX = working[0].x;
  let maxX = working[working.length - 1].x;
  if (opts.plotStyle === 'bars') {
    const padX = Math.max(5, (maxX - minX) * 0.06);
    minX = Math.max(0, minX - padX);
    maxX = maxX + padX;
  }
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of working) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  if (opts.plotStyle === 'bars' || opts.peakDirection === 'up') {
    minY = Math.min(0, minY);
  }
  const ySpanRaw = Math.max(1e-6, maxY - minY);
  const yPadTop = opts.peakDirection === 'up' ? ySpanRaw * 0.14 : ySpanRaw * 0.06;
  const yPadBot = opts.peakDirection === 'down' ? ySpanRaw * 0.16 : ySpanRaw * 0.05;
  const yLo = opts.plotStyle === 'bars' ? 0 : minY - yPadBot;
  const yHi = maxY + yPadTop;
  const xSpan = Math.max(1e-6, maxX - minX);
  const ySpan = Math.max(1e-6, yHi - yLo);

  const mapX = (x: number) => {
    const norm = (x - minX) / xSpan;
    return padL + (opts.invertX ? 1 - norm : norm) * plotW;
  };
  const mapY = (y: number) => padT + (1 - (y - yLo) / ySpan) * plotH;

  const peaks = opts.showPeaks
    ? detectSpectrumPeaks(
        working,
        opts.peakDirection,
        opts.peakThreshold,
        opts.maxPeaks,
        opts.plotStyle === 'bars'
      )
    : [];

  const decimated =
    opts.plotStyle === 'bars' ? working : decimatePreservingExtrema(working, 750);

  // Build ticks (6 X ticks, 5 Y ticks)
  const xTicks: number[] = [];
  const xTickCount = 6;
  for (let i = 0; i <= xTickCount; i++) {
    xTicks.push(minX + (xSpan * i) / xTickCount);
  }
  const yTicks: number[] = [];
  const yTickCount = 4;
  for (let i = 0; i <= yTickCount; i++) {
    yTicks.push(yLo + (ySpan * i) / yTickCount);
  }

  const gridLines: string[] = [];
  const tickMarks: string[] = [];

  for (const tx of xTicks) {
    const sx = mapX(tx);
    if (opts.showGrid) {
      gridLines.push(
        `<line x1="${sx.toFixed(1)}" y1="${padT}" x2="${sx.toFixed(1)}" y2="${padT + plotH}" stroke="#e2e8f0" stroke-width="0.9" stroke-dasharray="3 3" />`
      );
    }
    tickMarks.push(
      `<line x1="${sx.toFixed(1)}" y1="${padT + plotH}" x2="${sx.toFixed(1)}" y2="${padT + plotH + 5}" stroke="#334155" stroke-width="1.2" />`
    );
    tickMarks.push(
      `<text x="${sx.toFixed(1)}" y="${padT + plotH + 18}" text-anchor="middle" font-size="10.5" font-family="Inter, Arial, sans-serif" fill="#475569">${escapeXml(formatAxisNumber(tx, xSpan))}</text>`
    );
  }

  for (const ty of yTicks) {
    const sy = mapY(ty);
    if (opts.showGrid) {
      gridLines.push(
        `<line x1="${padL}" y1="${sy.toFixed(1)}" x2="${padL + plotW}" y2="${sy.toFixed(1)}" stroke="#e2e8f0" stroke-width="0.9" stroke-dasharray="3 3" />`
      );
    }
    tickMarks.push(
      `<line x1="${padL - 5}" y1="${sy.toFixed(1)}" x2="${padL}" y2="${sy.toFixed(1)}" stroke="#334155" stroke-width="1.2" />`
    );
    tickMarks.push(
      `<text x="${padL - 9}" y="${(sy + 3.5).toFixed(1)}" text-anchor="end" font-size="10" font-family="Inter, Arial, sans-serif" fill="#475569">${escapeXml(formatAxisNumber(ty, ySpan))}</text>`
    );
  }

  let dataMarkup = '';
  if (opts.plotStyle === 'bars') {
    const baseY = mapY(yLo);
    const barW = Math.max(1.5, opts.strokeWidth + 0.6);
    dataMarkup = decimated
      .map((p) => {
        const sx = mapX(p.x).toFixed(1);
        const sy = mapY(p.y).toFixed(1);
        return `<line x1="${sx}" y1="${baseY.toFixed(1)}" x2="${sx}" y2="${sy}" stroke="${opts.curveColor}" stroke-width="${barW.toFixed(1)}" stroke-linecap="round" />`;
      })
      .join('\n    ');
  } else {
    const pathD = decimated
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)}`
      )
      .join(' ');
    const baseY = opts.peakDirection === 'down' ? padT : padT + plotH;
    const firstX = mapX(decimated[0].x).toFixed(1);
    const lastX = mapX(decimated[decimated.length - 1].x).toFixed(1);
    const areaD = `${pathD} L ${lastX} ${baseY.toFixed(1)} L ${firstX} ${baseY.toFixed(1)} Z`;

    const areaEl =
      opts.plotStyle === 'area'
        ? `<path id="spectrum-area" d="${areaD}" fill="${opts.curveColor}" fill-opacity="0.16" stroke="none" />`
        : '';
    dataMarkup = `${areaEl}
    <path id="spectrum-trace" d="${pathD}" fill="none" stroke="${opts.curveColor}" stroke-width="${opts.strokeWidth}" stroke-linejoin="round" stroke-linecap="round" />`;
  }

  const peakMarkup = peaks
    .map((pk) => {
      const sx = mapX(pk.x);
      const sy = mapY(pk.y);
      const isDown = opts.peakDirection === 'down';
      const stemEnd = isDown
        ? Math.min(padT + plotH - 14, sy + 16)
        : Math.max(padT + 14, sy - 16);
      const textY = isDown ? stemEnd + 11 : stemEnd - 4;
      return `<g>
      <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.6" fill="#dc2626" />
      <line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${sx.toFixed(1)}" y2="${stemEnd.toFixed(1)}" stroke="#dc2626" stroke-width="0.9" stroke-dasharray="2 2" />
      <text x="${sx.toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" font-family="Inter, Arial, sans-serif" fill="#991b1b">${escapeXml(pk.label)}</text>
    </g>`;
    })
    .join('\n    ');

  const bgRect =
    opts.bgColor && opts.bgColor !== 'transparent'
      ? `<rect id="spectrum-bg" x="0" y="0" width="${W}" height="${H}" rx="8" fill="${opts.bgColor}" stroke="#cbd5e1" stroke-width="1" />`
      : '';

  const titleEl = opts.title.trim()
    ? `<text id="spectrum-title" x="${(padL + plotW / 2).toFixed(1)}" y="24" text-anchor="middle" font-size="13.5" font-weight="700" font-family="Inter, Arial, sans-serif" fill="#0f172a">${escapeXml(opts.title.trim())}</text>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  ${bgRect}
  ${titleEl}
  <g id="spectrum-grid">
    ${gridLines.join('\n    ')}
  </g>
  <g id="spectrum-data">
    ${dataMarkup}
  </g>
  <g id="spectrum-peaks">
    ${peakMarkup}
  </g>
  <g id="spectrum-axes">
    <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#334155" stroke-width="1.35" />
    ${tickMarks.join('\n    ')}
    <text id="axis-x-label" x="${(padL + plotW / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="11.5" font-weight="600" font-family="Inter, Arial, sans-serif" fill="#1e293b">${escapeXml(opts.xLabel)}</text>
    <text id="axis-y-label" x="17" y="${(padT + plotH / 2).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="600" font-family="Inter, Arial, sans-serif" fill="#1e293b" transform="rotate(-90 17 ${(padT + plotH / 2).toFixed(1)})">${escapeXml(opts.yLabel)}</text>
  </g>
</svg>`;

  return {
    svg,
    peakCount: peaks.length,
    plottedPoints: decimated.length,
  };
}
