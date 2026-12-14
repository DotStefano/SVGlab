import React, { useEffect, useMemo, useRef } from 'react';
import { ImportedSvgLayer } from '../../types/pathway';
import { buildSvgAnimatorStyles } from '../../utils/exportImportedSvg';
import { getGlowCssFilter } from '../../utils/shapes';
import { sanitizeSvgMarkup } from '../../utils/sanitizeSvg';

interface ImportedSvgLayerNodeProps {
  layer: ImportedSvgLayer;
  isLayerSelected: boolean;
  selectedElementUid: string | null;
  isPlaying: boolean;
  globalSpeed: number;
  interactive: boolean;
  pathLengths: Record<string, number>;
  onMeasuredLengths: (layerId: string, lengths: Record<string, number>) => void;
  onSelectLayer: (layerId: string) => void;
  onSelectElement: (layerId: string, uid: string) => void;
  onStartDragLayer: (e: React.PointerEvent, layer: ImportedSvgLayer) => void;
  onStartResizeLayer: (e: React.PointerEvent, layer: ImportedSvgLayer) => void;
}

export const ImportedSvgLayerNode: React.FC<ImportedSvgLayerNodeProps> = ({
  layer,
  isLayerSelected,
  selectedElementUid,
  isPlaying,
  globalSpeed,
  interactive,
  pathLengths,
  onMeasuredLengths,
  onSelectLayer,
  onSelectElement,
  onStartDragLayer,
  onStartResizeLayer,
}) => {
  const hostRef = useRef<SVGGElement | null>(null);
  const scopeClass = useMemo(
    () => `mf-live-svg-${layer.id.replace(/[^a-zA-Z0-9]/g, '_')}`,
    [layer.id]
  );

  // Mount sanitized SVG into nested <svg> and measure path lengths
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    while (host.firstChild) {
      host.removeChild(host.firstChild);
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(sanitizeSvgMarkup(layer.sanitizedSvg), 'image/svg+xml');
    const parsedSvg = doc.querySelector('svg');
    if (!parsedSvg) return;

    const imported = document.importNode(parsedSvg, true) as SVGSVGElement;
    imported.setAttribute('x', '0');
    imported.setAttribute('y', '0');
    imported.setAttribute('width', String(layer.width));
    imported.setAttribute('height', String(layer.height));
    imported.setAttribute('viewBox', layer.viewBox);
    imported.setAttribute('class', scopeClass);
    imported.style.overflow = 'visible';

    host.appendChild(imported);

    // Measure lengths for accurate stroke-draw animation
    const measured: Record<string, number> = {};
    imported.querySelectorAll('[data-mf-id]').forEach((node) => {
      const uid = node.getAttribute('data-mf-id');
      if (!uid) return;
      const geom = node as unknown as SVGGeometryElement;
      if (typeof geom.getTotalLength === 'function') {
        try {
          const len = geom.getTotalLength();
          if (Number.isFinite(len) && len > 0) {
            measured[uid] = Math.ceil(len);
          }
        } catch {
          // Ignore non-rendered elements
        }
      }
    });
    onMeasuredLengths(layer.id, measured);
  }, [layer.id, layer.sanitizedSvg, layer.viewBox, scopeClass, onMeasuredLengths]);

  // Keep nested SVG width/height synced smoothly during resize without remounting DOM
  useEffect(() => {
    const host = hostRef.current;
    const svg = host?.querySelector('svg');
    if (!svg) return;
    svg.setAttribute('width', String(layer.width));
    svg.setAttribute('height', String(layer.height));
  }, [layer.width, layer.height]);

  // Synchronize live SMIL particle overlays whenever layer configs or speed change
  useEffect(() => {
    const host = hostRef.current;
    const svg = host?.querySelector('svg');
    if (!svg) return;

    svg.querySelectorAll('[data-mf-live-particles]').forEach((el) => el.remove());

    const ns = 'http://www.w3.org/2000/svg';
    const elemMap = new Map(layer.elements.map((e) => [e.uid, e]));

    Object.entries(layer.configs).forEach(([uid, cfg]) => {
      if (!cfg || cfg.effect !== 'particles') return;
      const meta = elemMap.get(uid);
      if (!meta?.pathD) return;
      const domEl = svg.querySelector(`[data-mf-id="${uid}"]`);
      if (!domEl || !domEl.parentNode) return;

      const group = document.createElementNS(ns, 'g');
      group.setAttribute('data-mf-live-particles', uid);
      group.style.pointerEvents = 'none';
      if (meta.transform) group.setAttribute('transform', meta.transform);

      const dur = Math.max(0.25, cfg.duration / Math.max(0.1, globalSpeed));
      const count = Math.max(1, Math.min(10, cfg.particleCount || 3));

      for (let i = 0; i < count; i++) {
        const circle = document.createElementNS(ns, 'circle');
        circle.setAttribute('r', String(cfg.particleSize || 4));
        circle.setAttribute('fill', cfg.color || '#1d4ed8');
        circle.setAttribute('stroke', '#ffffff');
        circle.setAttribute('stroke-width', '1');

        const anim = document.createElementNS(ns, 'animateMotion');
        anim.setAttribute('dur', `${dur.toFixed(2)}s`);
        anim.setAttribute(
          'begin',
          `${((dur / count) * i + (cfg.delay || 0)).toFixed(2)}s`
        );
        anim.setAttribute('repeatCount', 'indefinite');
        anim.setAttribute('path', meta.pathD);
        if (cfg.reverse) {
          anim.setAttribute('keyPoints', '1;0');
          anim.setAttribute('keyTimes', '0;1');
          anim.setAttribute('calcMode', 'linear');
        }
        circle.appendChild(anim);
        group.appendChild(circle);
      }

      domEl.parentNode.insertBefore(group, domEl.nextSibling);
    });
  }, [layer.configs, layer.elements, globalSpeed, layer.sanitizedSvg]);

  const scopedCss = useMemo(() => {
    const base = buildSvgAnimatorStyles(
      layer.configs,
      pathLengths,
      isPlaying,
      globalSpeed,
      `.${scopeClass} `
    );
    const selCss = selectedElementUid
      ? `.${scopeClass} [data-mf-id="${selectedElementUid}"] { outline: 2px dashed #1d4ed8; outline-offset: 3px; }`
      : '';
    return `${base}\n${selCss}`;
  }, [layer.configs, pathLengths, isPlaying, globalSpeed, scopeClass, selectedElementUid]);

  const isActive = isLayerSelected || Boolean(selectedElementUid);

  const innerTransform = useMemo(() => {
    const cx = layer.width / 2;
    const cy = layer.height / 2;
    const parts: string[] = [];
    if (layer.rotation) {
      parts.push(`rotate(${layer.rotation}, ${cx}, ${cy})`);
    }
    if (layer.flipX || layer.flipY) {
      const sx = layer.flipX ? -1 : 1;
      const sy = layer.flipY ? -1 : 1;
      parts.push(`translate(${cx}, ${cy}) scale(${sx}, ${sy}) translate(${-cx}, ${-cy})`);
    }
    return parts.length > 0 ? parts.join(' ') : undefined;
  }, [layer.width, layer.height, layer.rotation, layer.flipX, layer.flipY]);

  const handlePointerDownInside = (e: React.PointerEvent) => {
    if (!interactive) return;
    e.stopPropagation();

    // First click on an unselected SVG layer selects and drags the entire icon smoothly
    if (!isActive) {
      onSelectLayer(layer.id);
      if (!layer.locked) {
        onStartDragLayer(e, layer);
      }
      return;
    }

    // Once active, clicking a specific path/shape selects it for direct editing (color, stroke, animation)
    const target = e.target as Element | null;
    const match = target?.closest('[data-mf-id]');
    if (match) {
      const uid = match.getAttribute('data-mf-id');
      if (uid) {
        onSelectElement(layer.id, uid);
        return;
      }
    }
    onSelectLayer(layer.id);
    if (!layer.locked) {
      onStartDragLayer(e, layer);
    }
  };

  const glowFilter = useMemo(
    () =>
      getGlowCssFilter(
        layer.glowEnabled,
        layer.glowColor || '#39ff14',
        layer.glowRadius ?? 14,
        layer.glowIntensity ?? 0.85
      ),
    [layer.glowEnabled, layer.glowColor, layer.glowRadius, layer.glowIntensity]
  );

  return (
    <g
      transform={`translate(${layer.x}, ${layer.y})`}
      opacity={layer.opacity}
      style={{ pointerEvents: interactive ? 'auto' : 'none' }}
    >
      <style>{scopedCss}</style>

      {/* Embedded imported SVG content (with optional rotation, mirror & fluor glow) */}
      <g
        transform={innerTransform}
        style={glowFilter ? { filter: glowFilter } : undefined}
      >
        <g
          ref={hostRef}
          style={{
            cursor: interactive ? (isActive ? 'pointer' : 'move') : 'default',
          }}
          onPointerDown={handlePointerDownInside}
        />
      </g>

      {/* Selection frame & move/resize handles */}
      {isActive && (
        <g>
          <rect
            x={-2}
            y={-2}
            width={layer.width + 4}
            height={layer.height + 4}
            rx={6}
            fill="none"
            stroke="#1d4ed8"
            strokeWidth={1.6}
            strokeDasharray="6 4"
            style={{ pointerEvents: 'none' }}
          />
          {/* Draggable header tab to move entire imported SVG layer */}
          <g
            transform="translate(0, -24)"
            style={{ cursor: layer.locked ? 'not-allowed' : 'move' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              onSelectLayer(layer.id);
              if (!layer.locked) onStartDragLayer(e, layer);
            }}
          >
            <rect
              x={0}
              y={0}
              width={Math.max(120, layer.name.length * 7 + 26)}
              height={22}
              rx={5}
              fill="#1e3a8a"
            />
            <text
              x={10}
              y={14.5}
              fill="#ffffff"
              fontSize={10.5}
              fontWeight={600}
              style={{ userSelect: 'none' }}
            >
              SVG · {layer.name}
            </text>
          </g>

          {/* Bottom-right resize handle */}
          {!layer.locked && (
            <rect
              x={layer.width - 6}
              y={layer.height - 6}
              width={13}
              height={13}
              rx={3}
              fill="#1d4ed8"
              stroke="#ffffff"
              strokeWidth={1.6}
              style={{ cursor: 'nwse-resize' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                onStartResizeLayer(e, layer);
              }}
            />
          )}
        </g>
      )}
    </g>
  );
};
