import React, { useMemo } from 'react';

interface CanvasRulersProps {
  width: number;
  height: number;
  pan: { x: number; y: number };
  zoom: number;
  cursorWorld: { x: number; y: number } | null;
}

function chooseStep(zoom: number): number {
  const pxPer50 = 50 * zoom;
  if (pxPer50 >= 42) return 50;
  if (100 * zoom >= 42) return 100;
  return 200;
}

export const CanvasRulers: React.FC<CanvasRulersProps> = ({
  width,
  height,
  pan,
  zoom,
  cursorWorld,
}) => {
  const step = chooseStep(zoom);
  const subStep = step / 5;

  const hTicks = useMemo(() => {
    const startWorld = Math.floor((-pan.x / zoom) / subStep) * subStep;
    const endWorld = Math.ceil(((width - pan.x) / zoom) / subStep) * subStep;
    const out: { pos: number; label?: string; major: boolean }[] = [];
    for (let w = startWorld; w <= endWorld; w += subStep) {
      const pos = w * zoom + pan.x;
      if (pos < 22 || pos > width) continue;
      const major = Math.abs(Math.round(w) % step) < 0.001;
      out.push({ pos, major, label: major ? String(Math.round(w)) : undefined });
    }
    return out;
  }, [width, pan.x, zoom, step, subStep]);

  const vTicks = useMemo(() => {
    const startWorld = Math.floor((-pan.y / zoom) / subStep) * subStep;
    const endWorld = Math.ceil(((height - pan.y) / zoom) / subStep) * subStep;
    const out: { pos: number; label?: string; major: boolean }[] = [];
    for (let w = startWorld; w <= endWorld; w += subStep) {
      const pos = w * zoom + pan.y;
      if (pos < 22 || pos > height) continue;
      const major = Math.abs(Math.round(w) % step) < 0.001;
      out.push({ pos, major, label: major ? String(Math.round(w)) : undefined });
    }
    return out;
  }, [height, pan.y, zoom, step, subStep]);

  const cursorScreenX = cursorWorld ? cursorWorld.x * zoom + pan.x : null;
  const cursorScreenY = cursorWorld ? cursorWorld.y * zoom + pan.y : null;

  return (
    <div className="rulers-layer" aria-hidden="true">
      {/* Top-left corner badge */}
      <div className="ruler-corner">px</div>

      {/* Horizontal Top Ruler */}
      <svg className="ruler-horizontal" width={width} height={22}>
        <rect x={0} y={0} width={width} height={22} fill="#f8fafc" />
        <line x1={0} y1={21.5} x2={width} y2={21.5} stroke="#cbd5e1" strokeWidth={1} />
        {hTicks.map((t, i) => (
          <g key={i}>
            <line
              x1={t.pos}
              y1={t.major ? 4 : 14}
              x2={t.pos}
              y2={22}
              stroke={t.major ? '#64748b' : '#cbd5e1'}
              strokeWidth={1}
            />
            {t.label && (
              <text
                x={t.pos + 3}
                y={11}
                fill="#475569"
                fontSize={9}
                fontFamily="JetBrains Mono, monospace"
              >
                {t.label}
              </text>
            )}
          </g>
        ))}
        {cursorScreenX !== null && cursorScreenX >= 22 && cursorScreenX <= width && (
          <line
            x1={cursorScreenX}
            y1={0}
            x2={cursorScreenX}
            y2={22}
            stroke="#1d4ed8"
            strokeWidth={1.5}
          />
        )}
      </svg>

      {/* Vertical Left Ruler */}
      <svg className="ruler-vertical" width={22} height={height}>
        <rect x={0} y={0} width={22} height={height} fill="#f8fafc" />
        <line x1={21.5} y1={0} x2={21.5} y2={height} stroke="#cbd5e1" strokeWidth={1} />
        {vTicks.map((t, i) => (
          <g key={i}>
            <line
              x1={t.major ? 4 : 14}
              y1={t.pos}
              x2={22}
              y2={t.pos}
              stroke={t.major ? '#64748b' : '#cbd5e1'}
              strokeWidth={1}
            />
            {t.label && (
              <text
                x={10}
                y={t.pos + 3}
                fill="#475569"
                fontSize={9}
                fontFamily="JetBrains Mono, monospace"
                transform={`rotate(-90, 10, ${t.pos + 3})`}
              >
                {t.label}
              </text>
            )}
          </g>
        ))}
        {cursorScreenY !== null && cursorScreenY >= 22 && cursorScreenY <= height && (
          <line
            x1={0}
            y1={cursorScreenY}
            x2={22}
            y2={cursorScreenY}
            stroke="#1d4ed8"
            strokeWidth={1.5}
          />
        )}
      </svg>
    </div>
  );
};
