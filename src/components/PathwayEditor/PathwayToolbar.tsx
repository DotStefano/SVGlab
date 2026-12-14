import React, { useEffect, useRef, useState } from 'react';
import {
  Atom,
  Box,
  CircleDot,
  FlaskConical,
  Focus,
  Hand,
  Layers,
  LayoutTemplate,
  Microscope,
  MousePointer2,
  Redo2,
  Send,
  Shapes,
  Spline,
  Type,
  Undo2,
} from 'lucide-react';
import { EditorTool, PathwayNode } from '../../types/pathway';
import { LinePresetAction, LinesFlyoutMenu } from './LinesFlyoutMenu';
import { ShapesFlyoutMenu } from './ShapesFlyoutMenu';

interface PathwayToolbarProps {
  activeTool: EditorTool;
  onSelectTool: (tool: EditorTool) => void;
  onSelectLineAction: (action: LinePresetAction) => void;
  onInsertShapePreset: (preset: Partial<PathwayNode>) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  isLayersOpen: boolean;
  svgLayerCount: number;
  onToggleLayers: () => void;
  onOpenShapeGallery: () => void;
  onOpenChemModal: () => void;
  onOpenTemplatesModal: () => void;
  onOpenPdbModal: () => void;
  hasFocusRegion: boolean;
  canFocusSelection: boolean;
  onToggleFocus: () => void;
}

export const PathwayToolbar: React.FC<PathwayToolbarProps> = ({
  activeTool,
  onSelectTool,
  onSelectLineAction,
  onInsertShapePreset,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isLayersOpen,
  svgLayerCount,
  onToggleLayers,
  onOpenShapeGallery,
  onOpenChemModal,
  onOpenTemplatesModal,
  onOpenPdbModal,
  hasFocusRegion,
  canFocusSelection,
  onToggleFocus,
}) => {
  const [openFlyout, setOpenFlyout] = useState<'lines' | 'shapes' | null>(null);
  const dockRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!openFlyout) return;
    const handleOutside = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpenFlyout(null);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [openFlyout]);

  const isConnectActive = activeTool.startsWith('connect-');

  return (
    <aside ref={dockRef} className="tool-dock biorender-dock">
      <div className="tool-group">
        <button
          className={`dock-tile-btn ${activeTool === 'select' && !openFlyout ? 'active' : ''}`}
          onClick={() => {
            setOpenFlyout(null);
            onSelectTool('select');
          }}
        >
          <MousePointer2 size={17} />
          <span>Cursor</span>
          <span className="tool-tooltip">
            Seleccionar, caja de selección y manipular (V) · Espacio+arrastrar mueve el lienzo
          </span>
        </button>

        <button
          className={`dock-tile-btn ${activeTool === 'pan' && !openFlyout ? 'active' : ''}`}
          onClick={() => {
            setOpenFlyout(null);
            onSelectTool('pan');
          }}
        >
          <Hand size={17} />
          <span>Mano</span>
          <span className="tool-tooltip">Desplazar el lienzo (H o mantener Espacio)</span>
        </button>

        <button
          className={`dock-tile-btn ${activeTool === 'add-text' ? 'active' : ''}`}
          onClick={() => {
            setOpenFlyout(null);
            onSelectTool('add-text');
          }}
        >
          <Type size={17} />
          <span>Texto</span>
          <span className="tool-tooltip">Insertar cuadro de texto libre (T)</span>
        </button>

        {/* LINES FLYOUT */}
        <div className="dock-flyout-anchor">
          <button
            className={`dock-tile-btn ${
              openFlyout === 'lines' || isConnectActive ? 'active' : ''
            }`}
            onClick={() =>
              setOpenFlyout((cur) => (cur === 'lines' ? null : 'lines'))
            }
          >
            <Spline size={17} />
            <span>Líneas</span>
            <span className="tool-tooltip">
              Líneas, Flechas, Inhibición, Puntos, Circular, Corchetes
            </span>
          </button>
          {openFlyout === 'lines' && (
            <LinesFlyoutMenu
              onSelectAction={onSelectLineAction}
              onClose={() => setOpenFlyout(null)}
            />
          )}
        </div>

        {/* SHAPES FLYOUT */}
        <div className="dock-flyout-anchor">
          <button
            className={`dock-tile-btn ${openFlyout === 'shapes' ? 'active' : ''}`}
            onClick={() =>
              setOpenFlyout((cur) => (cur === 'shapes' ? null : 'shapes'))
            }
          >
            <Shapes size={17} />
            <span>Formas</span>
            <span className="tool-tooltip">
              Formas geométricas, flechas bloque y texto
            </span>
          </button>
          {openFlyout === 'shapes' && (
            <ShapesFlyoutMenu
              onInsertPreset={onInsertShapePreset}
              onOpenFullGallery={onOpenShapeGallery}
              onClose={() => setOpenFlyout(null)}
            />
          )}
        </div>

        <button
          className="dock-tile-btn"
          onClick={() => {
            setOpenFlyout(null);
            onOpenShapeGallery();
          }}
        >
          <Microscope size={17} />
          <span>Icons</span>
          <span className="tool-tooltip">
            Icons: Bioicons, SVGlab-icons, Repositorios, Receptores y Células (G)
          </span>
        </button>

        <button
          className="dock-tile-btn"
          onClick={() => {
            setOpenFlyout(null);
            onOpenChemModal();
          }}
        >
          <FlaskConical size={17} />
          <span>Química</span>
          <span className="tool-tooltip">
            Dibujador Químico 2D (ChemDraw, SMILES, valencias, R/S y PubChem)
          </span>
        </button>

        <button
          className="dock-tile-btn"
          onClick={() => {
            setOpenFlyout(null);
            onOpenTemplatesModal();
          }}
        >
          <LayoutTemplate size={17} />
          <span>Templates</span>
          <span className="tool-tooltip">
            Templates preestablecidos, comunitarios y propios
          </span>
        </button>

        <button
          className="dock-tile-btn pdb-tile-btn"
          onClick={() => {
            setOpenFlyout(null);
            onOpenPdbModal();
          }}
        >
          <Atom size={17} />
          <span>PDB 3D</span>
          <span className="tool-tooltip">
            Importar proteína 3D (.pdb / RCSB)
          </span>
        </button>
      </div>

      <div className="tool-divider" />

      <div className="tool-group">
        <button
          className={`dock-tile-btn ${activeTool === 'add-metabolite' ? 'active' : ''}`}
          onClick={() => {
            setOpenFlyout(null);
            onSelectTool('add-metabolite');
          }}
        >
          <CircleDot size={16} />
          <span>Nodo</span>
          <span className="tool-tooltip">Proteína / Metabolito rápido (M)</span>
        </button>

        <button
          className={`dock-tile-btn ${activeTool === 'add-vector' ? 'active' : ''}`}
          onClick={() => {
            setOpenFlyout(null);
            onSelectTool('add-vector');
          }}
        >
          <Send size={15} />
          <span>Vector</span>
          <span className="tool-tooltip">Vector móvil Emisor → Receptor (W)</span>
        </button>

        <button
          className={`dock-tile-btn ${activeTool === 'add-compartment' ? 'active' : ''}`}
          onClick={() => {
            setOpenFlyout(null);
            onSelectTool('add-compartment');
          }}
        >
          <Box size={16} />
          <span>Zona</span>
          <span className="tool-tooltip">Compartimento / Membrana</span>
        </button>
      </div>

      <div className="tool-divider" />

      <div className="tool-group">
        <button
          className={`dock-tile-btn ${hasFocusRegion ? 'active' : ''}`}
          onClick={onToggleFocus}
          disabled={!hasFocusRegion && !canFocusSelection}
        >
          <Focus size={16} />
          <span>Zoom</span>
          <span className="tool-tooltip">
            {hasFocusRegion
              ? 'Quitar Énfasis / Zoom'
              : 'Hacer Énfasis / Zoom en selección'}
          </span>
        </button>

        <button
          className={`dock-tile-btn ${isLayersOpen ? 'active' : ''}`}
          onClick={onToggleLayers}
        >
          <Layers size={16} />
          <span>Capas</span>
          {svgLayerCount > 0 && (
            <span className="dock-count-badge">{svgLayerCount}</span>
          )}
          <span className="tool-tooltip">Capas SVG importadas</span>
        </button>
      </div>

      <div className="tool-spacer" />

      <div className="tool-group undo-row">
        <button
          className="tool-btn mini-undo-btn"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Deshacer"
        >
          <Undo2 size={14} />
          <span className="tool-tooltip">Deshacer (Ctrl/Cmd+Z)</span>
        </button>
        <button
          className="tool-btn mini-undo-btn"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Rehacer"
        >
          <Redo2 size={14} />
          <span className="tool-tooltip">Rehacer (Ctrl/Cmd+Y)</span>
        </button>
      </div>
    </aside>
  );
};
