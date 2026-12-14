import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Microscope,
  Square,
  Type,
  ZoomIn,
} from 'lucide-react';
import { PathwayNode } from '../../types/pathway';

interface ShapesFlyoutMenuProps {
  onInsertPreset: (preset: Partial<PathwayNode>) => void;
  onOpenFullGallery: () => void;
  onClose: () => void;
}

type ShapeMenuCat = 'shapes' | 'callouts' | 'arrows' | 'text';

interface ShapeFlyoutItem {
  id: string;
  title: string;
  preset: Partial<PathwayNode>;
  svg: React.ReactNode;
}

const BASIC_FLYOUT_SHAPES: ShapeFlyoutItem[] = [
  // Row 1: Rectangles & Pills
  {
    id: 'sh-sq',
    title: 'Cuadrado',
    preset: { kind: 'shape', shape: 'rect', label: '', width: 84, height: 84, color: '#e2e8f0', borderColor: '#334155', cornerRadius: 0 },
    svg: <svg viewBox="0 0 32 32"><rect x="6" y="6" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    id: 'sh-rsq',
    title: 'Cuadrado redondeado',
    preset: { kind: 'shape', shape: 'rounded', label: '', width: 88, height: 84, color: '#dfeafa', borderColor: '#334155', cornerRadius: 14 },
    svg: <svg viewBox="0 0 32 32"><rect x="6" y="6" width="20" height="20" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    id: 'sh-rect',
    title: 'Rectángulo horizontal',
    preset: { kind: 'shape', shape: 'rect', label: 'Bloque', width: 132, height: 48, color: '#c7e3f4', borderColor: '#334155', cornerRadius: 0 },
    svg: <svg viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    id: 'sh-rrect',
    title: 'Rectángulo redondeado',
    preset: { kind: 'shape', shape: 'rounded', label: 'Bloque', width: 132, height: 48, color: '#dfeafa', borderColor: '#334155', cornerRadius: 10 },
    svg: <svg viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" rx="4" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    id: 'sh-pill',
    title: 'Cápsula / Píldora',
    preset: { kind: 'shape', shape: 'pill', label: 'Proteína', width: 128, height: 44, color: '#c7e3bc', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><rect x="4" y="9" width="24" height="14" rx="7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  // Row 2: Circles, Pies, Rings
  {
    id: 'sh-circ',
    title: 'Círculo',
    preset: { kind: 'shape', shape: 'circle', label: '', width: 84, height: 84, color: '#c7e3f4', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    id: 'sh-pie270',
    title: 'Sector circular 3/4 (270°)',
    preset: { kind: 'shape', shape: 'pie-270', label: '', width: 88, height: 88, color: '#fde68a', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><path d="M 16 16 L 26 16 A 10 10 0 1 1 16 6 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-pie90',
    title: 'Cuarto de círculo (90°)',
    preset: { kind: 'shape', shape: 'pie-90', label: '', width: 88, height: 88, color: '#f5e1b8', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><path d="M 7 25 L 7 7 A 18 18 0 0 1 25 25 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-ring',
    title: 'Anillo / Plásmido',
    preset: { kind: 'shape', shape: 'ring', label: '', width: 92, height: 92, color: '#c7e3f4', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="16" cy="16" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>,
  },
  {
    id: 'sh-rnotch',
    title: 'Anillo abierto / Sitio activo',
    preset: { kind: 'shape', shape: 'ring-notch', label: '', width: 92, height: 92, color: '#dfd5ef', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><path d="M 16 6 A 10 10 0 1 0 26 16 L 21 16 A 5 5 0 1 1 16 11 Z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" /></svg>,
  },
  // Row 3: Polygons
  {
    id: 'sh-pent',
    title: 'Pentágono',
    preset: { kind: 'shape', shape: 'pentagon', label: '', width: 88, height: 84, color: '#f2cfd3', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="16,5 26,13 22,25 10,25 6,13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-hex',
    title: 'Hexágono',
    preset: { kind: 'shape', shape: 'hexagon', label: '', width: 102, height: 74, color: '#bde0ef', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="10,6 22,6 27,16 22,26 10,26 5,16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-oct',
    title: 'Octágono',
    preset: { kind: 'shape', shape: 'octagon', label: '', width: 88, height: 88, color: '#fecaca', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="11,5 21,5 27,11 27,21 21,27 11,27 5,21 5,11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-oval',
    title: 'Óvalo / Elipse',
    preset: { kind: 'shape', shape: 'ellipse', label: '', width: 136, height: 68, color: '#f4f0cc', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><ellipse cx="16" cy="16" rx="12" ry="8" fill="none" stroke="currentColor" strokeWidth="2" /></svg>,
  },
  {
    id: 'sh-cyl',
    title: 'Cilindro / Canal',
    preset: { kind: 'shape', shape: 'cylinder', label: '', width: 88, height: 96, color: '#dbeafe', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><ellipse cx="16" cy="9" rx="9" ry="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M 7 9 L 7 23 A 9 3.5 0 0 0 25 23 L 25 9" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>,
  },
  // Row 4: Triangles, Trapezoid, Parallelogram
  {
    id: 'sh-tri',
    title: 'Triángulo',
    preset: { kind: 'shape', shape: 'triangle', label: '', width: 92, height: 80, color: '#f5e1b8', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="16,6 27,25 5,25" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-rtri',
    title: 'Triángulo rectángulo',
    preset: { kind: 'shape', shape: 'right-triangle', label: '', width: 92, height: 80, color: '#e0e7ff', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="6,25 25,6 25,25" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-trap',
    title: 'Trapecio',
    preset: { kind: 'shape', shape: 'trapezoid', label: '', width: 122, height: 64, color: '#ccfbf1', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="10,9 22,9 27,23 5,23" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-para',
    title: 'Paralelogramo',
    preset: { kind: 'shape', shape: 'parallelogram', label: '', width: 126, height: 60, color: '#e0e7ff', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="10,8 27,8 22,24 5,24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-plus',
    title: 'Cruz (+)',
    preset: { kind: 'shape', shape: 'plus', label: '', width: 76, height: 76, color: '#dcfce7', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="12,5 20,5 20,12 27,12 27,20 20,20 20,27 12,27 12,20 5,20 5,12 12,12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>,
  },
  // Row 5: Stars & Bursts
  {
    id: 'sh-star5',
    title: 'Estrella 5 puntas',
    preset: { kind: 'shape', shape: 'star', label: '', width: 88, height: 88, color: '#fde68a', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="16,4 19,12 27,12 21,17 23,25 16,20 9,25 11,17 5,12 13,12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-star4',
    title: 'Estrella 4 puntas (destello)',
    preset: { kind: 'shape', shape: 'star-4', label: '', width: 86, height: 86, color: '#fef08a', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="16,4 19.5,12.5 28,16 19.5,19.5 16,28 12.5,19.5 4,16 12.5,12.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-star6',
    title: 'Estrella 6 puntas',
    preset: { kind: 'shape', shape: 'star-6', label: '', width: 88, height: 88, color: '#fed7aa', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="16,4 19,10 26,10 22,16 26,22 19,22 16,28 13,22 6,22 10,16 6,10 13,10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-burst',
    title: 'Estallido / Explosión (12 puntas)',
    preset: { kind: 'shape', shape: 'starburst', label: 'ATP', width: 92, height: 92, color: '#fef08a', borderColor: '#b45309' },
    svg: <svg viewBox="0 0 32 32"><polygon points="16,4 18,8 22,6 22,10 27,10 24,14 28,16 24,18 27,22 22,22 22,26 18,24 16,28 14,24 10,26 10,22 5,22 8,18 4,16 8,14 5,10 10,10 10,6 14,8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-cloud',
    title: 'Nube / Vesícula',
    preset: { kind: 'shape', shape: 'cloud', label: '', width: 128, height: 82, color: '#f1f5f9', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><path d="M 9 23 C 5 23 4 19 6 16 C 5 12 9 9 13 10 C 15 7 21 7 23 11 C 27 10 29 14 27 18 C 29 20 27 23 23 23 Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>,
  },
  // Row 6: Diamond, Arches, Callout
  {
    id: 'sh-dia',
    title: 'Rombo',
    preset: { kind: 'shape', shape: 'diamond', label: '', width: 108, height: 68, color: '#dfd5ef', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><polygon points="16,8 28,16 16,24 4,16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-arch-t',
    title: 'Arco superior / Cúpula',
    preset: { kind: 'shape', shape: 'arch-top', label: '', width: 112, height: 68, color: '#dbeafe', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><path d="M 6 23 L 6 15 A 10 9 0 0 1 26 15 L 26 23 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-arch-b',
    title: 'Arco inferior / Cuenca',
    preset: { kind: 'shape', shape: 'arch-bottom', label: '', width: 112, height: 68, color: '#dcfce7', borderColor: '#334155' },
    svg: <svg viewBox="0 0 32 32"><path d="M 6 9 L 26 9 L 26 17 A 10 9 0 0 1 6 17 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'sh-call',
    title: 'Bocadillo / Nota',
    preset: { kind: 'shape', shape: 'callout', label: 'Nota', width: 138, height: 74, color: '#fef9c3', borderColor: '#854d0e' },
    svg: <svg viewBox="0 0 32 32"><path d="M 5 7 L 27 7 L 27 20 L 17 20 L 11 26 L 11 20 L 5 20 Z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" /></svg>,
  },
];

const CALLOUT_ZOOM_SHAPES: ShapeFlyoutItem[] = [
  {
    id: 'co-cone-c',
    title: 'Zoom cono sombreado + Círculo',
    preset: {
      kind: 'shape',
      shape: 'callout-zoom-cone-circle',
      label: '',
      width: 210,
      height: 132,
      color: '#ffffff',
      borderColor: '#5b84b1',
      borderWidth: 1.8,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <path d="M 4 24 L 18 9 A 10 10 0 0 0 28 24 Z" fill="currentColor" fillOpacity="0.26" />
        <circle cx="29" cy="14" r="10" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-pt-c',
    title: 'Zoom punteado diagonal + Círculo',
    preset: {
      kind: 'shape',
      shape: 'callout-zoom-point-circle',
      label: '',
      width: 210,
      height: 132,
      color: '#ffffff',
      borderColor: '#334155',
      borderWidth: 1.6,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <line x1="4" y1="23" x2="21" y2="7" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
        <line x1="4" y1="23" x2="29" y2="24" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
        <circle cx="29" cy="14" r="10" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-pt-cc',
    title: 'Zoom punteado simétrico + Círculo',
    preset: {
      kind: 'shape',
      shape: 'callout-zoom-point-circle-center',
      label: '',
      width: 210,
      height: 128,
      color: '#f0f9ff',
      borderColor: '#334155',
      borderWidth: 1.6,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <line x1="4" y1="14" x2="24" y2="5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
        <line x1="4" y1="14" x2="24" y2="23" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
        <circle cx="29" cy="14" r="10" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-c2c',
    title: 'Zoom Círculo a Círculo (punteado)',
    preset: {
      kind: 'shape',
      shape: 'callout-zoom-circle-circle',
      label: '',
      width: 230,
      height: 136,
      color: '#ffffff',
      borderColor: '#334155',
      borderWidth: 1.6,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <line x1="7.5" y1="16" x2="22" y2="6.5" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.2 2" />
        <line x1="9" y1="24" x2="29" y2="23.8" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.2 2" />
        <circle cx="8.5" cy="20" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="29.5" cy="14" r="9.8" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-cone-sq',
    title: 'Zoom cono sombreado + Cuadrado',
    preset: {
      kind: 'shape',
      shape: 'callout-zoom-cone-square',
      label: '',
      width: 210,
      height: 126,
      color: '#ffffff',
      borderColor: '#5b84b1',
      borderWidth: 1.8,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <polygon points="4,14 20,4 20,24" fill="currentColor" fillOpacity="0.26" />
        <rect x="20" y="4" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-pt-sq',
    title: 'Zoom punteado + Cuadrado',
    preset: {
      kind: 'shape',
      shape: 'callout-zoom-point-square',
      label: '',
      width: 210,
      height: 126,
      color: '#ffffff',
      borderColor: '#334155',
      borderWidth: 1.6,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <line x1="4" y1="14" x2="20" y2="4" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
        <line x1="4" y1="14" x2="20" y2="24" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
        <rect x="20" y="4" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-sq2sq',
    title: 'Zoom Cuadrado a Cuadrado (punteado)',
    preset: {
      kind: 'shape',
      shape: 'callout-zoom-square-square',
      label: '',
      width: 224,
      height: 126,
      color: '#ffffff',
      borderColor: '#334155',
      borderWidth: 1.6,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <line x1="11" y1="13" x2="20" y2="4" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.2 2" />
        <line x1="11" y1="20" x2="20" y2="24" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.2 2" />
        <rect x="4" y="13" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <rect x="20" y="4" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-c2c-sh',
    title: 'Zoom Círculo a Círculo (sombreado)',
    preset: {
      kind: 'shape',
      shape: 'callout-zoom-circle-circle-shaded',
      label: '',
      width: 230,
      height: 136,
      color: '#ffffff',
      borderColor: '#5b84b1',
      borderWidth: 1.7,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <polygon points="8,16 23,6.5 29,23.8 9,24" fill="currentColor" fillOpacity="0.24" />
        <circle cx="8.5" cy="20" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="29.5" cy="14" r="9.8" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-pin-c',
    title: 'Puntero + Círculo',
    preset: {
      kind: 'shape',
      shape: 'callout-pin-circle',
      label: '',
      width: 210,
      height: 128,
      color: '#ffffff',
      borderColor: '#334155',
      borderWidth: 1.6,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <circle cx="6" cy="14" r="2.2" fill="currentColor" />
        <line x1="6" y1="14" x2="19" y2="14" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="29" cy="14" r="10" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-pin-sq',
    title: 'Puntero + Cuadrado',
    preset: {
      kind: 'shape',
      shape: 'callout-pin-square',
      label: '',
      width: 210,
      height: 124,
      color: '#ffffff',
      borderColor: '#334155',
      borderWidth: 1.6,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <circle cx="6" cy="14" r="2.2" fill="currentColor" />
        <line x1="6" y1="14" x2="20" y2="14" stroke="currentColor" strokeWidth="1.6" />
        <rect x="20" y="4" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-pin-bent',
    title: 'Puntero angular + Círculo',
    preset: {
      kind: 'shape',
      shape: 'callout-pin-bent-circle',
      label: '',
      width: 220,
      height: 128,
      color: '#ffffff',
      borderColor: '#334155',
      borderWidth: 1.6,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <circle cx="6" cy="22" r="2.2" fill="currentColor" />
        <polyline points="6,22 13,14 19,14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="29" cy="14" r="10" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'co-pt-rnd',
    title: 'Zoom punteado + Panel redondeado',
    preset: {
      kind: 'shape',
      shape: 'callout-zoom-point-rounded',
      label: '',
      width: 230,
      height: 126,
      color: '#f8fafc',
      borderColor: '#334155',
      borderWidth: 1.6,
      cornerRadius: 12,
    },
    svg: (
      <svg viewBox="0 0 44 28">
        <line x1="4" y1="14" x2="18.5" y2="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
        <line x1="4" y1="14" x2="18.5" y2="22" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
        <rect x="17" y="4.5" width="23" height="19" rx="4.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
];

const BLOCK_ARROW_SHAPES: ShapeFlyoutItem[] = [
  {
    id: 'ba-chev',
    title: 'Flecha Chevrón',
    preset: { kind: 'shape', shape: 'chevron', label: 'Fase 1', width: 128, height: 54, color: '#c7e3f4', borderColor: '#334155' },
    svg: <svg viewBox="0 0 36 24"><polygon points="5,5 24,5 31,12 24,19 5,19 12,12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'ba-dchev',
    title: 'Doble Chevrón (>>)',
    preset: { kind: 'shape', shape: 'double-chevron', label: '', width: 112, height: 58, color: '#dfeafa', borderColor: '#334155' },
    svg: <svg viewBox="0 0 36 24"><polyline points="9,5 17,12 9,19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /><polyline points="18,5 26,12 18,19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'ba-pent',
    title: 'Flecha Pentagonal (Bloque)',
    preset: { kind: 'shape', shape: 'pentagon-arrow', label: 'Paso', width: 128, height: 52, color: '#c7e3bc', borderColor: '#334155' },
    svg: <svg viewBox="0 0 36 24"><polygon points="5,5 24,5 31,12 24,19 5,19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'ba-dpt',
    title: 'Bloque Doble Punta',
    preset: { kind: 'shape', shape: 'double-point', label: 'Bidireccional', width: 138, height: 50, color: '#f5e1b8', borderColor: '#334155' },
    svg: <svg viewBox="0 0 36 24"><polygon points="5,12 11,5 25,5 31,12 25,19 11,19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'ba-block',
    title: 'Flecha Bloque Derecha',
    preset: { kind: 'shape', shape: 'block-arrow', label: 'Flujo', width: 132, height: 52, color: '#c7e3f4', borderColor: '#334155' },
    svg: <svg viewBox="0 0 36 24"><polygon points="5,8 21,8 21,4 31,12 21,20 21,16 5,16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>,
  },
  {
    id: 'ba-double',
    title: 'Flecha Bloque Doble',
    preset: { kind: 'shape', shape: 'double-arrow', label: '', width: 142, height: 52, color: '#dbeafe', borderColor: '#334155' },
    svg: <svg viewBox="0 0 36 24"><polygon points="4,12 12,5 12,9 24,9 24,5 32,12 24,19 24,15 12,15 12,19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" /></svg>,
  },
];

const TEXT_SHAPES: ShapeFlyoutItem[] = [
  {
    id: 'tx-plain',
    title: 'Cuadro de texto libre (sin fondo ni borde)',
    preset: { kind: 'shape', shape: 'textbox', label: 'Texto académico', width: 150, height: 34, color: '#ffffff', fillType: 'none', borderStyle: 'none', fontSize: 13, fontWeight: 'semibold' },
    svg: <svg viewBox="0 0 36 24"><text x="18" y="16" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight="700">Aa</text></svg>,
  },
  {
    id: 'tx-heading',
    title: 'Título de sección (grande)',
    preset: { kind: 'shape', shape: 'textbox', label: 'Título de la Vía', width: 220, height: 42, color: '#ffffff', fillType: 'none', borderStyle: 'none', fontSize: 18, fontWeight: 'bold' },
    svg: <svg viewBox="0 0 36 24"><text x="18" y="17" textAnchor="middle" fill="currentColor" fontSize="15" fontWeight="800">H1</text></svg>,
  },
  {
    id: 'tx-gene',
    title: 'Etiqueta de gen (cursiva)',
    preset: { kind: 'shape', shape: 'textbox', label: 'TP53 / BRCA1', width: 130, height: 32, color: '#ffffff', fillType: 'none', borderStyle: 'none', fontSize: 12.5, fontStyle: 'italic', fontWeight: 'semibold' },
    svg: <svg viewBox="0 0 36 24"><text x="18" y="16" textAnchor="middle" fill="currentColor" fontSize="13" fontStyle="italic" fontWeight="600">Gen</text></svg>,
  },
  {
    id: 'tx-badge',
    title: 'Etiqueta enmarcada',
    preset: { kind: 'shape', shape: 'rounded', label: 'Anotación', width: 124, height: 34, color: '#ffffff', fillType: 'solid', borderStyle: 'solid', borderColor: '#94a3b8', borderWidth: 1.2, cornerRadius: 6 },
    svg: <svg viewBox="0 0 36 24"><rect x="4" y="5" width="28" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" /><text x="18" y="15" textAnchor="middle" fill="currentColor" fontSize="9.5" fontWeight="700">Txt</text></svg>,
  },
];

export const ShapesFlyoutMenu: React.FC<ShapesFlyoutMenuProps> = ({
  onInsertPreset,
  onOpenFullGallery,
  onClose,
}) => {
  const [cat, setCat] = useState<ShapeMenuCat>('shapes');

  const items =
    cat === 'shapes'
      ? BASIC_FLYOUT_SHAPES
      : cat === 'callouts'
      ? CALLOUT_ZOOM_SHAPES
      : cat === 'arrows'
      ? BLOCK_ARROW_SHAPES
      : TEXT_SHAPES;

  return (
    <div className="biorender-flyout" onClick={(e) => e.stopPropagation()}>
      <div className="flyout-cat-col">
        <button
          className={`flyout-cat-row ${cat === 'shapes' ? 'active' : ''}`}
          onMouseEnter={() => setCat('shapes')}
          onClick={() => setCat('shapes')}
        >
          <Square size={15} />
          <span className="flyout-cat-label">Formas</span>
          <ChevronRight size={13} className="flyout-chevron" />
        </button>
        <button
          className={`flyout-cat-row ${cat === 'callouts' ? 'active' : ''}`}
          onMouseEnter={() => setCat('callouts')}
          onClick={() => setCat('callouts')}
        >
          <ZoomIn size={15} />
          <span className="flyout-cat-label">Callouts / Zoom</span>
          <ChevronRight size={13} className="flyout-chevron" />
        </button>
        <button
          className={`flyout-cat-row ${cat === 'arrows' ? 'active' : ''}`}
          onMouseEnter={() => setCat('arrows')}
          onClick={() => setCat('arrows')}
        >
          <ArrowRight size={15} />
          <span className="flyout-cat-label">Flechas bloque</span>
          <ChevronRight size={13} className="flyout-chevron" />
        </button>
        <button
          className={`flyout-cat-row ${cat === 'text' ? 'active' : ''}`}
          onMouseEnter={() => setCat('text')}
          onClick={() => setCat('text')}
        >
          <Type size={15} />
          <span className="flyout-cat-label">Texto</span>
          <ChevronRight size={13} className="flyout-chevron" />
        </button>

        <div className="flyout-cat-sep" />

        <button
          className="flyout-cat-row gallery-jump-row"
          onClick={() => {
            onClose();
            onOpenFullGallery();
          }}
        >
          <Microscope size={15} />
          <span className="flyout-cat-label">Receptores, Células…</span>
          <ChevronRight size={13} className="flyout-chevron" />
        </button>
      </div>

      <div className="flyout-grid-col">
        <div className="flyout-grid-title">
          {cat === 'shapes'
            ? 'Formas geométricas'
            : cat === 'callouts'
            ? 'Callouts y lupa / zoom científico'
            : cat === 'arrows'
            ? 'Flechas y chevrones'
            : 'Formas de texto'}
        </div>
        <div className={`flyout-icon-grid ${cat === 'shapes' ? 'cols-5' : 'cols-4'}`}>
          {items.map((item) => (
            <button
              key={item.id}
              className="flyout-icon-cell"
              title={item.title}
              onClick={() => {
                onInsertPreset(item.preset);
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
