export interface TextRun {
  text: string;
  script: 'normal' | 'sub' | 'sup';
}

/**
 * Parses lightweight scientific markup inside a single line:
 *   `H_{2}O` -> [{text:'H',normal}, {text:'2',sub}, {text:'O',normal}]
 *   `Ca^{2+}` -> [{text:'Ca',normal}, {text:'2+',sup}]
 *   `K_m` or `x^2` (single char shorthand) also supported cleanly.
 */
export function parseRichTextLine(line: string): TextRun[] {
  const runs: TextRun[] = [];
  const regex = /(_\{[^}]+\}|\^\{[^}]+\})/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ text: line.slice(lastIndex, match.index), script: 'normal' });
    }
    const token = match[0];
    const isSub = token.startsWith('_{');
    const content = token.slice(2, -1);
    runs.push({ text: content, script: isSub ? 'sub' : 'sup' });
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    runs.push({ text: line.slice(lastIndex), script: 'normal' });
  }

  return runs.length > 0 ? runs : [{ text: '', script: 'normal' }];
}

function escapeXmlText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Serializes a single line with `_{...}` / `^{...}` runs into SVG `<tspan>` inner markup.
 */
export function renderRichLineSvgInner(line: string, baseFontSize: number): string {
  const runs = parseRichTextLine(line);
  if (runs.length === 1 && runs[0].script === 'normal') {
    return escapeXmlText(runs[0].text);
  }
  const scriptSize = (baseFontSize * 0.72).toFixed(1);
  return runs
    .map((r) => {
      if (r.script === 'normal') return escapeXmlText(r.text);
      const dy = r.script === 'sub' ? (baseFontSize * 0.25).toFixed(1) : (-baseFontSize * 0.34).toFixed(1);
      const resetDy = r.script === 'sub' ? (-baseFontSize * 0.25).toFixed(1) : (baseFontSize * 0.34).toFixed(1);
      return `<tspan font-size="${scriptSize}" dy="${dy}">${escapeXmlText(r.text)}</tspan><tspan dy="${resetDy}" font-size="${baseFontSize}">&#8203;</tspan>`;
    })
    .join('');
}

/**
 * Draws a single rich text line (supporting `_{sub}` and `^{sup}`, alignment, underline & strikethrough)
 * onto a Canvas 2D context.
 */
export function drawRichCanvasLine(
  ctx: CanvasRenderingContext2D,
  line: string,
  anchorX: number,
  y: number,
  opts: {
    fontSize: number;
    fontWeight: number;
    fontStyle: string;
    fontFamily: string;
    fill: string;
    align: 'left' | 'center' | 'right';
    underline?: boolean;
    strikethrough?: boolean;
  }
) {
  const runs = parseRichTextLine(line);
  const { fontSize, fontWeight, fontStyle, fontFamily, fill, align, underline, strikethrough } = opts;
  const subSize = fontSize * 0.72;

  // Measure total width across runs
  const widths = runs.map((r) => {
    const sz = r.script === 'normal' ? fontSize : subSize;
    ctx.font = `${fontStyle} ${fontWeight} ${sz}px ${fontFamily}`;
    return ctx.measureText(r.text).width;
  });
  const totalW = widths.reduce((acc, w) => acc + w, 0);

  let curX =
    align === 'left'
      ? anchorX
      : align === 'right'
      ? anchorX - totalW
      : anchorX - totalW / 2;

  const startX = curX;
  ctx.fillStyle = fill;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  runs.forEach((r, idx) => {
    const sz = r.script === 'normal' ? fontSize : subSize;
    const yOff =
      r.script === 'sub'
        ? fontSize * 0.24
        : r.script === 'sup'
        ? -fontSize * 0.32
        : 0;
    ctx.font = `${fontStyle} ${fontWeight} ${sz}px ${fontFamily}`;
    ctx.fillText(r.text, curX, y + yOff);
    curX += widths[idx];
  });

  if (underline && totalW > 0) {
    ctx.save();
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(1, fontSize * 0.08);
    ctx.beginPath();
    ctx.moveTo(startX, y + fontSize * 0.48);
    ctx.lineTo(startX + totalW, y + fontSize * 0.48);
    ctx.stroke();
    ctx.restore();
  }
  if (strikethrough && totalW > 0) {
    ctx.save();
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(1, fontSize * 0.08);
    ctx.beginPath();
    ctx.moveTo(startX, y + 0.5);
    ctx.lineTo(startX + totalW, y + 0.5);
    ctx.stroke();
    ctx.restore();
  }
}

export function getTextDecorationString(
  underline?: boolean,
  strikethrough?: boolean
): string | undefined {
  const parts: string[] = [];
  if (underline) parts.push('underline');
  if (strikethrough) parts.push('line-through');
  return parts.length > 0 ? parts.join(' ') : undefined;
}
