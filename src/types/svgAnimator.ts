export type SvgAnimEffect =
  | 'none'
  | 'draw'
  | 'dash-flow'
  | 'particles'
  | 'pulse'
  | 'glow'
  | 'spin'
  | 'float'
  | 'fade-step';

export interface SvgElementAnimConfig {
  effect: SvgAnimEffect;
  duration: number;
  delay: number;
  reverse: boolean;
  color: string;
  particleCount: number;
  particleSize: number;
  dashLength: number;
  step: number;
}

export interface ParsedSvgElement {
  uid: string;
  tag: string;
  displayName: string;
  isPathLike: boolean;
  depth: number;
  fill: string;
  stroke: string;
  pathD?: string;
  transform?: string;
}

export const DEFAULT_SVG_ANIM_CONFIG: SvgElementAnimConfig = {
  effect: 'none',
  duration: 2.4,
  delay: 0,
  reverse: false,
  color: '#38bdf8',
  particleCount: 3,
  particleSize: 4,
  dashLength: 10,
  step: 1,
};
