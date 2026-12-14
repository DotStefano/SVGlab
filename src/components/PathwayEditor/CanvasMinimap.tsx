import React, { useMemo, useRef } from 'react';
import { Crosshair, Maximize2, X } from 'lucide-react';
import { PathwayProject } from '../../types/pathway';
import { resolveEdgeEndpoints } from '../../utils/geometry';
import { SelectionTarget } from './PathwayCanvas';

interface CanvasMinimapProps {
  project: PathwayProject;
  stageSize: { w: number; h: number };
  pan: { x: number; y: number };
  zoom: number;
  effectiveBg: string;
  selection: SelectionTarget;
  selectedNodeIds: string[];
  hasSelection: boolean;
  onPanToWorldCenter: (worldX: number, worldY: number) => void;
  onFitToView: () => void;
  onCenterSelection: () => void;
  onClose: () => void;
}

export const CanvasMinimap: React.FC<CanvasMinimapProps> = ({
  project,
  stageSize,
  pan,
  zoom,
  effectiveBg,
  selection,
  selectedNodeIds,
  hasSelection,
  onPanToWorldCenter,
  onFitToView,
  onCenterSelection,
  onClose,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const selectedSet = useMemo(() => {
    const s = new Set(selectedNodeIds);
    if (selection?.type === 'node') s.add(selection.id);
    return s;
  }, [selectedNodeIds, selection]);

  const nodeMap = useMemo(
    () => new Map(project.nodes.map((n) => [n.id, n])),
    [project.nodes]
  );

  // Visible viewport rectangle in world coordinates
  const viewport = useMemo(() => {
    const vx = -pan.x / zoom;
    const vy = -pan.y / zoom;
    const vw = stageSize.w / zoom;
    const vh = stageSize.h / zoom;
    return { x: vx, y: vy, w: vw, h: vh };
  }, [pan.x, pan.y, zoom, stageSize.w, stageSize.h]);

  // Compute minimap world bounds: always covers the canvas page + small margin,
  // and expands slightly if nodes sit outside the page bounds
  const worldBounds = useMemo(() => {
    const padX = Math.max(60, project.canvasWidth * 0.08);
    const padY = Math.max(60, project.canvasHeight * 0.08);
    let minX = -padX;
    let minY = -padY;
    let maxX = project.canvasWidth + padX;
    let maxY = project.canvasHeight + padY;

    for (const n of project.nodes) {
      const halfW = n.width / 2;
      const halfH = n.height / 2;
      if (n.x - halfW - 20 < minX) minX = n.x - halfW - 20;
      if (n.y - halfH - 20 < minY) minY = n.y - halfH - 20;
      if (n.x + halfW + 20 > maxX) maxX = n.x + halfW + 20;
      if (n.y + halfH + 20 > maxY) maxY = n.y + halfH + 20;
    }

    return {
      x: minX,
      y: minY,
      w: Math.max(200, maxX - minX),
      h: Math.max(150, maxY - minY),
    };
  }, [project.canvasWidth, project.canvasHeight, project.nodes]);

  // Compute SVG pixel dimensions preserving aspect ratio
  const mapDimensions = useMemo(() => {
    const maxW = 196;
    const maxH = 128;
    const aspect = worldBounds.w / worldBounds.h;
    let width = maxW;
    let height = width / aspect;
    if (height > maxH) {
      height = maxH;
      width = height * aspect;
    }
    return {
      width: Math.max(120, Math.round(width)),
      height: Math.max(76, Math.round(height)),
    };
  }, [worldBounds.w, worldBounds.h]);

  const pointerToWorld = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ratioX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ratioY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return {
      x: worldBounds.x + ratioX * worldBounds.w,
      y: worldBounds.y + ratioY * worldBounds.h,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = pointerToWorld(e.clientX, e.clientY);
    if (pt) onPanToWorldCenter(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    const pt = pointerToWorld(e.clientX, e.clientY);
    if (pt) onPanToWorldCenter(pt.x, pt.y);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }
  };

  const strokeScale = Math.max(worldBounds.w / mapDimensions.width, 1);

  return (
    <div
      className="canvas-minimap-card"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="minimap-header">
        <span className="minimap-title">Minimapa</span>
        <div className="minimap-actions">
          {hasSelection && (
            <button
              className="minimap-mini-btn"
              onClick={onCenterSelection}
              title="Centrar en elemento seleccionado (Shift+2)"
            >
              <Crosshair size={11} />
            </button>
          )}
          <button
            className="minimap-mini-btn"
            onClick={onFitToView}
            title="Ajustar lienzo completo (Shift+1)"
          >
            <Maximize2 size={11} />
          </button>
          <button
            className="minimap-mini-btn"
            onClick={onClose}
            title="Ocultar minimapa"
          >
            <X size={11} />
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        className="minimap-svg"
        width={mapDimensions.width}
        height={mapDimensions.height}
        viewBox={`${worldBounds.x} ${worldBounds.y} ${worldBounds.w} ${worldBounds.h}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* Canvas page */}
        <rect
          x={0}
          y={0}
          width={project.canvasWidth}
          height={project.canvasHeight}
          rx={12}
          fill={effectiveBg}
          stroke="#94a3b8"
          strokeWidth={strokeScale * 1.1}
        />

        {/* Compartments */}
        {project.compartments.map((c) => {
          const isSel = selection?.type === 'compartment' && selection.id === c.id;
          return (
            <rect
              key={c.id}
              x={c.x}
              y={c.y}
              width={c.width}
              height={c.height}
              rx={10}
              fill={c.fillType === 'none' ? 'transparent' : c.color || '#f1f5f9'}
              fillOpacity={0.65}
              stroke={isSel ? '#2563eb' : c.borderColor || '#94a3b8'}
              strokeWidth={isSel ? strokeScale * 2 : strokeScale * 0.9}
            />
          );
        })}

        {/* Imported SVG layers */}
        {(project.svgLayers || []).map((layer) => {
          const isSel =
            (selection?.type === 'svg-layer' || selection?.type === 'svg-element') &&
            selection.layerId === layer.id;
          return (
            <rect
              key={layer.id}
              x={layer.x}
              y={layer.y}
              width={layer.width}
              height={layer.height}
              fill="rgba(124, 58, 237, 0.12)"
              stroke={isSel ? '#2563eb' : '#7c3aed'}
              strokeWidth={isSel ? strokeScale * 2 : strokeScale * 1}
              strokeDasharray={`${strokeScale * 3} ${strokeScale * 2}`}
            />
          );
        })}

        {/* Edges */}
        {project.edges.map((edge) => {
          const eps = resolveEdgeEndpoints(edge, nodeMap);
          if (!eps) return null;
          const { source: src, target: dst } = eps;
          const isSel = selection?.type === 'edge' && selection.id === edge.id;
          return (
            <line
              key={edge.id}
              x1={src.x}
              y1={src.y}
              x2={dst.x}
              y2={dst.y}
              stroke={isSel ? '#2563eb' : edge.color || '#64748b'}
              strokeWidth={isSel ? strokeScale * 2.2 : strokeScale * 0.9}
              strokeOpacity={isSel ? 1 : 0.6}
            />
          );
        })}

        {/* Nodes */}
        {project.nodes.map((n) => {
          const isSel = selectedSet.has(n.id);
          const w = Math.max(16, n.width);
          const h = Math.max(12, n.height);
          const fill = n.fillType === 'none' ? 'transparent' : n.color || '#cbd5e1';
          if (n.shape === 'circle' || n.shape === 'ellipse') {
            return (
              <ellipse
                key={n.id}
                cx={n.x}
                cy={n.y}
                rx={w / 2}
                ry={h / 2}
                fill={fill}
                stroke={isSel ? '#2563eb' : n.borderColor || '#475569'}
                strokeWidth={isSel ? strokeScale * 2.4 : strokeScale * 0.8}
              />
            );
          }
          return (
            <rect
              key={n.id}
              x={n.x - w / 2}
              y={n.y - h / 2}
              width={w}
              height={h}
              rx={n.shape === 'pill' ? h / 2 : 6}
              fill={fill}
              stroke={isSel ? '#2563eb' : n.borderColor || '#475569'}
              strokeWidth={isSel ? strokeScale * 2.4 : strokeScale * 0.8}
            />
          );
        })}

        {/* Active Viewport Indicator */}
        <rect
          className="minimap-viewport-rect"
          x={viewport.x}
          y={viewport.y}
          width={viewport.w}
          height={viewport.h}
          rx={strokeScale * 2}
          strokeWidth={strokeScale * 1.8}
        />
      </svg>
    </div>
  );
};
