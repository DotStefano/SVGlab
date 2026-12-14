import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { PathwayEdge, PathwayNode } from '../../types/pathway';

export type LinePresetAction =
  | { kind: 'connect'; label: string; edgePatch: Partial<PathwayEdge> }
  | { kind: 'insert-shape'; label: string; nodePreset: Partial<PathwayNode> };

interface LinesFlyoutMenuProps {
  onSelectAction: (action: LinePresetAction) => void;
  onClose: () => void;
}

type LineCategory =
  | 'lines'
  | 'arrows'
  | 'inhibitor'
  | 'dots'
  | 'neurons'
  | 'circular'
  | 'brackets';

interface LineItem {
  id: string;
  title: string;
  action: LinePresetAction;
  svg: React.ReactNode;
}

const CATEGORIES: { id: LineCategory; label: string; icon: React.ReactNode }[] = [
  {
    id: 'lines',
    label: 'Líneas',
    icon: (
      <svg viewBox="0 0 28 16" width="22" height="14">
        <line x1="2" y1="8" x2="26" y2="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'arrows',
    label: 'Flechas',
    icon: (
      <svg viewBox="0 0 28 16" width="22" height="14">
        <line x1="2" y1="8" x2="22" y2="8" stroke="currentColor" strokeWidth="2" />
        <polygon points="26,8 19,4 19,12" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'inhibitor',
    label: 'Inhibición',
    icon: (
      <svg viewBox="0 0 28 16" width="22" height="14">
        <line x1="2" y1="8" x2="23" y2="8" stroke="currentColor" strokeWidth="2" />
        <line x1="23" y1="3" x2="23" y2="13" stroke="currentColor" strokeWidth="2.2" />
      </svg>
    ),
  },
  {
    id: 'dots',
    label: 'Puntos',
    icon: (
      <svg viewBox="0 0 28 16" width="22" height="14">
        <line x1="2" y1="8" x2="21" y2="8" stroke="currentColor" strokeWidth="2" />
        <circle cx="22" cy="8" r="3.2" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'neurons',
    label: 'Neuronas',
    icon: (
      <svg viewBox="0 0 28 16" width="22" height="14">
        <path d="M 3 4 L 7 8 L 3 12" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <line x1="7" y1="8" x2="21" y2="8" stroke="currentColor" strokeWidth="2" />
        <circle cx="22" cy="8" r="3.2" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'circular',
    label: 'Circular',
    icon: (
      <svg viewBox="0 0 22 22" width="20" height="18">
        <path d="M 16 6 A 7.5 7.5 0 1 1 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'brackets',
    label: 'Corchetes',
    icon: (
      <svg viewBox="0 0 22 22" width="20" height="18">
        <path d="M 14 3 L 8 3 L 8 19 L 14 19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
];

const ITEMS_BY_CAT: Record<LineCategory, LineItem[]> = {
  lines: [
    {
      id: 'ln-straight',
      title: 'Línea recta continua',
      action: { kind: 'connect', label: 'Línea recta', edgePatch: { lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'none', endMarker: 'none', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="32" y2="12" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'ln-faded',
      title: 'Línea recta desvanecida',
      action: { kind: 'connect', label: 'Línea desvanecida', edgePatch: { lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'none', endMarker: 'none', fadedStart: true, animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="32" y2="12" stroke="currentColor" strokeWidth="2" strokeOpacity="0.45" /><line x1="16" y1="12" x2="32" y2="12" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'ln-dashed',
      title: 'Línea recta discontinua',
      action: { kind: 'connect', label: 'Línea discontinua', edgePatch: { lineStyle: 'straight', strokeStyle: 'dashed', dashLength: 5, dashGap: 4, startMarker: 'none', endMarker: 'none', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="32" y2="12" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /></svg>,
    },
    {
      id: 'ln-elbow',
      title: 'Línea ortogonal 90°',
      action: { kind: 'connect', label: 'Línea ortogonal', edgePatch: { lineStyle: 'elbow', strokeStyle: 'solid', startMarker: 'none', endMarker: 'none', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 7 L 30 7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'ln-elbow-round',
      title: 'Línea ortogonal redondeada',
      action: { kind: 'connect', label: 'Línea codo suave', edgePatch: { lineStyle: 'elbow-rounded', strokeStyle: 'solid', startMarker: 'none', endMarker: 'none', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 12 Q 6 7 11 7 L 30 7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'ln-elbow-dash',
      title: 'Línea ortogonal discontinua',
      action: { kind: 'connect', label: 'Línea codo discontinua', edgePatch: { lineStyle: 'elbow', strokeStyle: 'dashed', dashLength: 5, dashGap: 4, startMarker: 'none', endMarker: 'none', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 7 L 30 7" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /></svg>,
    },
    {
      id: 'ln-curve',
      title: 'Arco curvo',
      action: { kind: 'connect', label: 'Arco curvo', edgePatch: { lineStyle: 'curved', curveOffset: 38, strokeStyle: 'solid', startMarker: 'none', endMarker: 'none', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 17 Q 18 4 31 17" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'ln-curve-dash',
      title: 'Arco curvo discontinuo',
      action: { kind: 'connect', label: 'Arco discontinuo', edgePatch: { lineStyle: 'curved', curveOffset: 38, strokeStyle: 'dashed', dashLength: 4, dashGap: 3, startMarker: 'none', endMarker: 'none', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 17 Q 18 4 31 17" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /></svg>,
    },
    {
      id: 'ln-wave',
      title: 'Línea sinusoidal / onda',
      action: { kind: 'connect', label: 'Línea onda', edgePatch: { lineStyle: 'wave', strokeStyle: 'solid', startMarker: 'none', endMarker: 'none', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 4 12 C 10 2 14 2 18 12 C 22 22 26 22 32 12" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'ln-arch-shape',
      title: 'Arco en U (objeto libre)',
      action: { kind: 'insert-shape', label: 'Arco U', nodePreset: { kind: 'shape', shape: 'line-arch', label: '', width: 92, height: 84, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 9 20 C 9 3 27 3 27 20" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'ln-bell-shape',
      title: 'Curva campana / pico (objeto libre)',
      action: { kind: 'insert-shape', label: 'Curva campana', nodePreset: { kind: 'shape', shape: 'line-bell', label: '', width: 112, height: 74, color: '#3b82f6', borderColor: '#1e293b', fillType: 'solid', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 4 19 C 12 19 13 5 18 5 C 23 5 24 19 32 19" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'ln-dotted',
      title: 'Línea punteada',
      action: { kind: 'connect', label: 'Línea punteada', edgePatch: { lineStyle: 'straight', strokeStyle: 'dotted', dashLength: 2, dashGap: 4, startMarker: 'none', endMarker: 'none', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="32" y2="12" stroke="currentColor" strokeWidth="2.2" strokeDasharray="2 3.5" strokeLinecap="round" /></svg>,
    },
  ],

  arrows: [
    {
      id: 'ar-straight',
      title: 'Flecha recta',
      action: { kind: 'connect', label: 'Flecha recta', edgePatch: { lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'none', endMarker: 'arrow', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="27" y2="12" stroke="currentColor" strokeWidth="2" /><polygon points="32,12 25,8 25,16" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-faded',
      title: 'Flecha desvanecida',
      action: { kind: 'connect', label: 'Flecha desvanecida', edgePatch: { lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'none', endMarker: 'arrow', fadedStart: true, animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="27" y2="12" stroke="currentColor" strokeWidth="2" strokeOpacity="0.4" /><line x1="16" y1="12" x2="27" y2="12" stroke="currentColor" strokeWidth="2" /><polygon points="32,12 25,8 25,16" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-double',
      title: 'Flecha doble (reversible)',
      action: { kind: 'connect', label: 'Flecha doble', edgePatch: { kind: 'reversible', lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'arrow', endMarker: 'arrow', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><line x1="9" y1="12" x2="27" y2="12" stroke="currentColor" strokeWidth="2" /><polygon points="4,12 11,8 11,16" fill="currentColor" /><polygon points="32,12 25,8 25,16" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-dashed',
      title: 'Flecha discontinua',
      action: { kind: 'connect', label: 'Flecha discontinua', edgePatch: { kind: 'indirect', lineStyle: 'straight', strokeStyle: 'dashed', dashLength: 5, dashGap: 4, startMarker: 'none', endMarker: 'arrow', animation: 'dash' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="26" y2="12" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /><polygon points="32,12 25,8 25,16" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-curve',
      title: 'Flecha curva',
      action: { kind: 'connect', label: 'Flecha curva', edgePatch: { lineStyle: 'curved', curveOffset: 36, strokeStyle: 'solid', startMarker: 'none', endMarker: 'arrow', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 16 Q 18 5 29 14" fill="none" stroke="currentColor" strokeWidth="2" /><polygon points="32,16 24,15 28,9" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-curve-double',
      title: 'Flecha curva doble',
      action: { kind: 'connect', label: 'Flecha curva doble', edgePatch: { kind: 'reversible', lineStyle: 'curved', curveOffset: 36, strokeStyle: 'solid', startMarker: 'arrow', endMarker: 'arrow', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 7 15 Q 18 5 29 15" fill="none" stroke="currentColor" strokeWidth="2" /><polygon points="4,17 8,10 12,16" fill="currentColor" /><polygon points="32,17 24,16 28,10" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-curve-dash',
      title: 'Flecha curva discontinua',
      action: { kind: 'connect', label: 'Flecha curva discontinua', edgePatch: { kind: 'indirect', lineStyle: 'curved', curveOffset: 36, strokeStyle: 'dashed', dashLength: 4, dashGap: 3, startMarker: 'none', endMarker: 'arrow', animation: 'dash' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 16 Q 18 5 29 14" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /><polygon points="32,16 24,15 28,9" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-open',
      title: 'Flecha abierta (V)',
      action: { kind: 'connect', label: 'Flecha abierta', edgePatch: { lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'none', endMarker: 'open-arrow', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="29" y2="12" stroke="currentColor" strokeWidth="2" /><path d="M 24 7 L 30 12 L 24 17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
    },
    {
      id: 'ar-elbow',
      title: 'Flecha ortogonal 90°',
      action: { kind: 'connect', label: 'Flecha ortogonal', edgePatch: { lineStyle: 'elbow', strokeStyle: 'solid', startMarker: 'none', endMarker: 'arrow', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 8 L 27 8" fill="none" stroke="currentColor" strokeWidth="2" /><polygon points="32,8 25,4 25,12" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-elbow-round',
      title: 'Flecha codo redondeado',
      action: { kind: 'connect', label: 'Flecha codo suave', edgePatch: { lineStyle: 'elbow-rounded', strokeStyle: 'solid', startMarker: 'none', endMarker: 'arrow', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 13 Q 6 8 11 8 L 27 8" fill="none" stroke="currentColor" strokeWidth="2" /><polygon points="32,8 25,4 25,12" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-elbow-dash',
      title: 'Flecha codo discontinua',
      action: { kind: 'connect', label: 'Flecha codo discontinua', edgePatch: { lineStyle: 'elbow-rounded', strokeStyle: 'dashed', dashLength: 5, dashGap: 4, startMarker: 'none', endMarker: 'arrow', animation: 'dash' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 13 Q 6 8 11 8 L 27 8" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /><polygon points="32,8 25,4 25,12" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-bold',
      title: 'Flecha gruesa (flujo fuerte)',
      action: { kind: 'connect', label: 'Flecha gruesa', edgePatch: { lineStyle: 'straight', strokeWidth: 3.4, strokeStyle: 'solid', startMarker: 'none', endMarker: 'arrow', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="25" y2="12" stroke="currentColor" strokeWidth="3.6" /><polygon points="33,12 24,6.5 24,17.5" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-wave',
      title: 'Flecha ondulatoria (conector)',
      action: { kind: 'connect', label: 'Flecha onda', edgePatch: { lineStyle: 'wave', strokeStyle: 'solid', startMarker: 'none', endMarker: 'arrow', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 4 12 C 9 3 13 3 17 12 C 21 21 25 21 29 10" fill="none" stroke="currentColor" strokeWidth="1.9" /><polygon points="32,7 25,9 30,14" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-wave-dash',
      title: 'Flecha ondulatoria discontinua',
      action: { kind: 'connect', label: 'Flecha onda discontinua', edgePatch: { lineStyle: 'wave', strokeStyle: 'dashed', dashLength: 4, dashGap: 3, startMarker: 'none', endMarker: 'arrow', animation: 'dash' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 4 12 C 9 3 13 3 17 12 C 21 21 25 21 29 10" fill="none" stroke="currentColor" strokeWidth="1.9" strokeDasharray="3.5 2.5" /><polygon points="32,7 25,9 30,14" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-wave-obj',
      title: 'Flecha onda libre (objeto)',
      action: { kind: 'insert-shape', label: 'Onda', nodePreset: { kind: 'shape', shape: 'line-wave', label: '', width: 112, height: 56, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 4 14 C 9 5 14 5 18 14 C 22 22 26 20 30 11" fill="none" stroke="currentColor" strokeWidth="1.9" /><polygon points="33,8 26,10 31,15" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-fork2',
      title: 'Flecha bifurcada 1 → 2',
      action: { kind: 'insert-shape', label: 'Bifurcación 1→2', nodePreset: { kind: 'shape', shape: 'fork-arrow-2', label: '', width: 108, height: 84, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 4 12 L 14 12 Q 18 12 18 6 L 28 6 M 14 12 Q 18 12 18 18 L 28 18" fill="none" stroke="currentColor" strokeWidth="1.9" /><polygon points="32,6 26,3 26,9" fill="currentColor" /><polygon points="32,18 26,15 26,21" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-fork3',
      title: 'Flecha bifurcada 1 → 3',
      action: { kind: 'insert-shape', label: 'Bifurcación 1→3', nodePreset: { kind: 'shape', shape: 'fork-arrow-3', label: '', width: 112, height: 96, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 4 12 L 28 12 M 14 12 Q 18 12 18 5 L 28 5 M 14 12 Q 18 12 18 19 L 28 19" fill="none" stroke="currentColor" strokeWidth="1.8" /><polygon points="32,5 26,2.5 26,7.5" fill="currentColor" /><polygon points="32,12 26,9.5 26,14.5" fill="currentColor" /><polygon points="32,19 26,16.5 26,21.5" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-merge2',
      title: 'Flecha convergente 2 → 1',
      action: { kind: 'insert-shape', label: 'Convergencia 2→1', nodePreset: { kind: 'shape', shape: 'merge-arrow-2', label: '', width: 108, height: 84, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 6 L 14 6 Q 18 6 18 12 L 28 12 M 5 18 L 14 18 Q 18 18 18 12" fill="none" stroke="currentColor" strokeWidth="1.9" /><polygon points="32,12 26,8.5 26,15.5" fill="currentColor" /></svg>,
    },
    {
      id: 'ar-merge3',
      title: 'Flecha convergente 3 → 1',
      action: { kind: 'insert-shape', label: 'Convergencia 3→1', nodePreset: { kind: 'shape', shape: 'merge-arrow-3', label: '', width: 112, height: 96, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 12 L 28 12 M 5 5 L 14 5 Q 18 5 18 12 M 5 19 L 14 19 Q 18 19 18 12" fill="none" stroke="currentColor" strokeWidth="1.8" /><polygon points="32,12 26,8.5 26,15.5" fill="currentColor" /></svg>,
    },
  ],

  inhibitor: [
    {
      id: 'in-straight',
      title: 'Inhibición recta (⊣)',
      action: { kind: 'connect', label: 'Inhibición recta', edgePatch: { kind: 'inhibition', lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'none', endMarker: 'tbar', color: '#b91c1c', particleColor: '#b91c1c', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="29" y2="12" stroke="currentColor" strokeWidth="2" /><line x1="29" y1="6" x2="29" y2="18" stroke="currentColor" strokeWidth="2.4" /></svg>,
    },
    {
      id: 'in-faded',
      title: 'Inhibición desvanecida',
      action: { kind: 'connect', label: 'Inhibición desvanecida', edgePatch: { kind: 'inhibition', lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'none', endMarker: 'tbar', fadedStart: true, color: '#b91c1c', particleColor: '#b91c1c', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="29" y2="12" stroke="currentColor" strokeWidth="2" strokeOpacity="0.4" /><line x1="16" y1="12" x2="29" y2="12" stroke="currentColor" strokeWidth="2" /><line x1="29" y1="6" x2="29" y2="18" stroke="currentColor" strokeWidth="2.4" /></svg>,
    },
    {
      id: 'in-dashed',
      title: 'Inhibición discontinua',
      action: { kind: 'connect', label: 'Inhibición discontinua', edgePatch: { kind: 'inhibition', lineStyle: 'straight', strokeStyle: 'dashed', dashLength: 5, dashGap: 4, startMarker: 'none', endMarker: 'tbar', color: '#b91c1c', particleColor: '#b91c1c', animation: 'dash' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="28" y2="12" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /><line x1="29" y1="6" x2="29" y2="18" stroke="currentColor" strokeWidth="2.4" /></svg>,
    },
    {
      id: 'in-elbow',
      title: 'Inhibición ortogonal 90°',
      action: { kind: 'connect', label: 'Inhibición ortogonal', edgePatch: { kind: 'inhibition', lineStyle: 'elbow', strokeStyle: 'solid', startMarker: 'none', endMarker: 'tbar', color: '#b91c1c', particleColor: '#b91c1c', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 8 L 29 8" fill="none" stroke="currentColor" strokeWidth="2" /><line x1="29" y1="3" x2="29" y2="13" stroke="currentColor" strokeWidth="2.4" /></svg>,
    },
    {
      id: 'in-elbow-round',
      title: 'Inhibición codo suave',
      action: { kind: 'connect', label: 'Inhibición codo suave', edgePatch: { kind: 'inhibition', lineStyle: 'elbow-rounded', strokeStyle: 'solid', startMarker: 'none', endMarker: 'tbar', color: '#b91c1c', particleColor: '#b91c1c', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 13 Q 6 8 11 8 L 29 8" fill="none" stroke="currentColor" strokeWidth="2" /><line x1="29" y1="3" x2="29" y2="13" stroke="currentColor" strokeWidth="2.4" /></svg>,
    },
    {
      id: 'in-elbow-dash',
      title: 'Inhibición codo discontinua',
      action: { kind: 'connect', label: 'Inhibición codo discontinua', edgePatch: { kind: 'inhibition', lineStyle: 'elbow-rounded', strokeStyle: 'dashed', dashLength: 4, dashGap: 3, startMarker: 'none', endMarker: 'tbar', color: '#b91c1c', particleColor: '#b91c1c', animation: 'dash' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 13 Q 6 8 11 8 L 29 8" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /><line x1="29" y1="3" x2="29" y2="13" stroke="currentColor" strokeWidth="2.4" /></svg>,
    },
    {
      id: 'in-curve',
      title: 'Inhibición curva',
      action: { kind: 'connect', label: 'Inhibición curva', edgePatch: { kind: 'inhibition', lineStyle: 'curved', curveOffset: 36, strokeStyle: 'solid', startMarker: 'none', endMarker: 'tbar', color: '#b91c1c', particleColor: '#b91c1c', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 16 Q 18 5 29 14" fill="none" stroke="currentColor" strokeWidth="2" /><line x1="26" y1="18" x2="32" y2="11" stroke="currentColor" strokeWidth="2.4" /></svg>,
    },
    {
      id: 'in-curve-dash',
      title: 'Inhibición curva discontinua',
      action: { kind: 'connect', label: 'Inhibición curva discontinua', edgePatch: { kind: 'inhibition', lineStyle: 'curved', curveOffset: 36, strokeStyle: 'dashed', dashLength: 4, dashGap: 3, startMarker: 'none', endMarker: 'tbar', color: '#b91c1c', particleColor: '#b91c1c', animation: 'dash' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 16 Q 18 5 29 14" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /><line x1="26" y1="18" x2="32" y2="11" stroke="currentColor" strokeWidth="2.4" /></svg>,
    },
  ],

  dots: [
    {
      id: 'dt-straight',
      title: 'Conector con punto (●)',
      action: { kind: 'connect', label: 'Línea con punto', edgePatch: { lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'none', endMarker: 'circle', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="27" y2="12" stroke="currentColor" strokeWidth="2" /><circle cx="29" cy="12" r="3.5" fill="currentColor" /></svg>,
    },
    {
      id: 'dt-both',
      title: 'Línea con puntos en ambos extremos',
      action: { kind: 'connect', label: 'Línea punto-punto', edgePatch: { lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'circle', endMarker: 'circle', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><line x1="8" y1="12" x2="28" y2="12" stroke="currentColor" strokeWidth="2" /><circle cx="7" cy="12" r="3.3" fill="currentColor" /><circle cx="29" cy="12" r="3.3" fill="currentColor" /></svg>,
    },
    {
      id: 'dt-dash',
      title: 'Línea discontinua con punto',
      action: { kind: 'connect', label: 'Discontinua con punto', edgePatch: { lineStyle: 'straight', strokeStyle: 'dashed', dashLength: 4, dashGap: 3, startMarker: 'none', endMarker: 'circle', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="26" y2="12" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /><circle cx="29" cy="12" r="3.5" fill="currentColor" /></svg>,
    },
    {
      id: 'dt-diamond',
      title: 'Conector con rombo (◆ unión)',
      action: { kind: 'connect', label: 'Unión rombo', edgePatch: { lineStyle: 'straight', strokeStyle: 'solid', startMarker: 'none', endMarker: 'diamond', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><line x1="4" y1="12" x2="25" y2="12" stroke="currentColor" strokeWidth="2" /><polygon points="24,12 28.5,8 33,12 28.5,16" fill="currentColor" /></svg>,
    },
    {
      id: 'dt-elbow',
      title: 'Conector ortogonal con punto',
      action: { kind: 'connect', label: 'Codo con punto', edgePatch: { lineStyle: 'elbow-rounded', strokeStyle: 'solid', startMarker: 'none', endMarker: 'circle', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 19 L 6 13 Q 6 8 11 8 L 28 8" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="29" cy="8" r="3.5" fill="currentColor" /></svg>,
    },
    {
      id: 'dt-curve',
      title: 'Curva con punto',
      action: { kind: 'connect', label: 'Curva con punto', edgePatch: { lineStyle: 'curved', curveOffset: 36, strokeStyle: 'solid', startMarker: 'none', endMarker: 'circle', animation: 'none' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 16 Q 18 5 29 14" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="29" cy="14" r="3.5" fill="currentColor" /></svg>,
    },
  ],

  neurons: [
    {
      id: 'nr-syn',
      title: 'Conexión sináptica (objeto libre)',
      action: { kind: 'insert-shape', label: 'Sinapsis', nodePreset: { kind: 'shape', shape: 'line-neuron', label: '', width: 120, height: 36, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 7 L 10 12 L 5 17" fill="none" stroke="currentColor" strokeWidth="2" /><line x1="10" y1="12" x2="27" y2="12" stroke="currentColor" strokeWidth="2" /><circle cx="29" cy="12" r="3.5" fill="currentColor" /></svg>,
    },
    {
      id: 'nr-conn',
      title: 'Conector neuronal (⊢━━●)',
      action: { kind: 'connect', label: 'Conector neuronal', edgePatch: { lineStyle: 'curved', curveOffset: 0, strokeStyle: 'solid', startMarker: 'open-arrow', endMarker: 'circle', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 7 L 10 12 L 5 17" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M 10 12 Q 18 6 27 12" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="29" cy="12" r="3.5" fill="currentColor" /></svg>,
    },
    {
      id: 'nr-dash',
      title: 'Señal neuronal discontinua',
      action: { kind: 'connect', label: 'Señal neuronal', edgePatch: { lineStyle: 'curved', curveOffset: 24, strokeStyle: 'dashed', dashLength: 4, dashGap: 3, startMarker: 'none', endMarker: 'circle', animation: 'particles' } },
      svg: <svg viewBox="0 0 36 24"><path d="M 5 15 Q 18 5 28 13" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /><circle cx="29" cy="13" r="3.5" fill="currentColor" /></svg>,
    },
  ],

  circular: [
    {
      id: 'cy-270',
      title: 'Flecha circular 270° (ciclo)',
      action: { kind: 'insert-shape', label: 'Ciclo', nodePreset: { kind: 'shape', shape: 'cycle-270', label: '', width: 92, height: 92, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 24 6 A 9 9 0 1 1 11 7" fill="none" stroke="currentColor" strokeWidth="2" /><polygon points="9,8 12,3 14,9" fill="currentColor" /></svg>,
    },
    {
      id: 'cy-2',
      title: 'Ciclo de 2 flechas',
      action: { kind: 'insert-shape', label: 'Ciclo 2', nodePreset: { kind: 'shape', shape: 'cycle-2', label: '', width: 96, height: 96, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 10 9 A 9 9 0 0 1 26 9" fill="none" stroke="currentColor" strokeWidth="1.9" /><polygon points="28,11 23,10 26,6" fill="currentColor" /><path d="M 26 15 A 9 9 0 0 1 10 15" fill="none" stroke="currentColor" strokeWidth="1.9" /><polygon points="8,13 13,14 10,18" fill="currentColor" /></svg>,
    },
    {
      id: 'cy-3',
      title: 'Ciclo de 3 flechas',
      action: { kind: 'insert-shape', label: 'Ciclo 3', nodePreset: { kind: 'shape', shape: 'cycle-3', label: '', width: 102, height: 102, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><circle cx="18" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeDasharray="13 5" /></svg>,
    },
    {
      id: 'cy-loop',
      title: 'Bucle de retroalimentación (Feedback)',
      action: { kind: 'insert-shape', label: 'Feedback', nodePreset: { kind: 'shape', shape: 'cycle-loop', label: '', width: 108, height: 68, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 7 18 C 7 4 29 4 29 16" fill="none" stroke="currentColor" strokeWidth="2" /><polygon points="29,20 25,14 33,14" fill="currentColor" /></svg>,
    },
  ],

  brackets: [
    {
      id: 'br-sq',
      title: 'Corchete cuadrado [',
      action: { kind: 'insert-shape', label: '', nodePreset: { kind: 'shape', shape: 'bracket-square', label: '', width: 42, height: 110, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 22 4 L 14 4 L 14 20 L 22 20" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'br-rd',
      title: 'Paréntesis curvo (',
      action: { kind: 'insert-shape', label: '', nodePreset: { kind: 'shape', shape: 'bracket-round', label: '', width: 38, height: 110, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 21 4 C 13 7 13 17 21 20" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'br-cu',
      title: 'Llave curva {',
      action: { kind: 'insert-shape', label: '', nodePreset: { kind: 'shape', shape: 'bracket-curly', label: '', width: 42, height: 116, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 22 4 C 18 4 18 6 18 9 C 18 11 16 12 13 12 C 16 12 18 13 18 15 C 18 18 18 20 22 20" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'br-f2',
      title: 'Llave bifurcación 2 ramas (izq)',
      action: { kind: 'insert-shape', label: '', nodePreset: { kind: 'shape', shape: 'bracket-fork-2', label: '', width: 72, height: 96, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 12 L 16 12 M 26 5 L 16 5 L 16 19 L 26 19" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'br-f3',
      title: 'Llave bifurcación 3 ramas (izq)',
      action: { kind: 'insert-shape', label: '', nodePreset: { kind: 'shape', shape: 'bracket-fork-3', label: '', width: 72, height: 108, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2 } },
      svg: <svg viewBox="0 0 36 24"><path d="M 6 12 L 26 12 M 26 5 L 16 5 L 16 19 L 26 19" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'br-f2-r',
      title: 'Llave bifurcación 2 ramas (der)',
      action: { kind: 'insert-shape', label: '', nodePreset: { kind: 'shape', shape: 'bracket-fork-2', label: '', width: 72, height: 96, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2, flipX: true } },
      svg: <svg viewBox="0 0 36 24"><path d="M 30 12 L 20 12 M 10 5 L 20 5 L 20 19 L 10 19" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
    {
      id: 'br-f3-r',
      title: 'Llave bifurcación 3 ramas (der)',
      action: { kind: 'insert-shape', label: '', nodePreset: { kind: 'shape', shape: 'bracket-fork-3', label: '', width: 72, height: 108, color: '#334155', borderColor: '#334155', fillType: 'none', borderWidth: 2.2, flipX: true } },
      svg: <svg viewBox="0 0 36 24"><path d="M 30 12 L 10 12 M 10 5 L 20 5 L 20 19 L 10 19" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
    },
  ],
};

export const LinesFlyoutMenu: React.FC<LinesFlyoutMenuProps> = ({
  onSelectAction,
  onClose,
}) => {
  const [activeCat, setActiveCat] = useState<LineCategory>('arrows');

  return (
    <div className="biorender-flyout" onClick={(e) => e.stopPropagation()}>
      <div className="flyout-cat-col">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            className={`flyout-cat-row ${activeCat === c.id ? 'active' : ''}`}
            onMouseEnter={() => setActiveCat(c.id)}
            onClick={() => setActiveCat(c.id)}
          >
            <span className="flyout-cat-icon">{c.icon}</span>
            <span className="flyout-cat-label">{c.label}</span>
            <ChevronRight size={13} className="flyout-chevron" />
          </button>
        ))}
      </div>

      <div className="flyout-grid-col">
        <div className="flyout-grid-title">
          {CATEGORIES.find((c) => c.id === activeCat)?.label}
        </div>
        <div className="flyout-icon-grid cols-4">
          {ITEMS_BY_CAT[activeCat].map((item) => (
            <button
              key={item.id}
              className="flyout-icon-cell"
              title={item.title}
              onClick={() => {
                onSelectAction(item.action);
                onClose();
              }}
            >
              {item.svg}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
