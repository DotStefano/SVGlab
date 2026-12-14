import { SvgElementAnimConfig } from '../types/svgAnimator';

export const SAMPLE_BIO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 520" width="960" height="520">
  <defs>
    <linearGradient id="imsGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f8fafc" />
      <stop offset="100%" stop-color="#e8f0fb" />
    </linearGradient>
    <linearGradient id="matrixGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#eef5fc" />
      <stop offset="100%" stop-color="#ffffff" />
    </linearGradient>
    <pattern id="immBilayer" x="0" y="0" width="14" height="120" patternUnits="userSpaceOnUse">
      <rect x="0" y="14" width="14" height="92" fill="#f9ecd6" />
      <line x1="5" y1="16" x2="5" y2="56" stroke="#deb882" stroke-width="1.2" />
      <line x1="9" y1="16" x2="9" y2="56" stroke="#deb882" stroke-width="1.2" />
      <line x1="5" y1="64" x2="5" y2="104" stroke="#deb882" stroke-width="1.2" />
      <line x1="9" y1="64" x2="9" y2="104" stroke="#deb882" stroke-width="1.2" />
      <circle cx="7" cy="11" r="5.2" fill="#e5a957" stroke="#b87e30" stroke-width="0.9" />
      <circle cx="7" cy="109" r="5.2" fill="#e5a957" stroke="#b87e30" stroke-width="0.9" />
    </pattern>
  </defs>

  <g id="Compartimentos">
    <rect id="Espacio-Intermembrana" x="16" y="16" width="928" height="164" rx="12" fill="url(#imsGrad)" stroke="#cbd5e1" stroke-width="1.4" />
    <text id="Txt-IMS" x="38" y="44" fill="#334155" font-family="Inter, sans-serif" font-size="13" font-weight="700">ESPACIO INTERMEMBRANA (Gradiente H⁺ alto)</text>

    <rect id="Matriz-Mitocondrial" x="16" y="300" width="928" height="204" rx="12" fill="url(#matrixGrad)" stroke="#cbd5e1" stroke-width="1.4" />
    <text id="Txt-Matriz" x="38" y="486" fill="#334155" font-family="Inter, sans-serif" font-size="13" font-weight="700">MATRIZ MITOCONDRIAL</text>

    <rect id="Membrana-Interna" x="16" y="180" width="928" height="120" rx="6" fill="url(#immBilayer)" stroke="#d19c53" stroke-width="1.2" />
  </g>

  <g id="Complejos-Respiratorios">
    <rect id="Complejo-I" x="112" y="148" width="94" height="196" rx="26" fill="#5c94b8" stroke="#2c5a78" stroke-width="1.8" />
    <text id="Txt-C1" x="159" y="252" text-anchor="middle" fill="#ffffff" font-family="Inter, sans-serif" font-size="18" font-weight="700">I</text>

    <circle id="Ubiquinona-Q" cx="292" cy="240" r="24" fill="#63a668" stroke="#316935" stroke-width="1.8" />
    <text id="Txt-Q" x="292" y="246" text-anchor="middle" fill="#ffffff" font-family="Inter, sans-serif" font-size="16" font-weight="700">Q</text>

    <rect id="Complejo-III" x="378" y="148" width="94" height="196" rx="26" fill="#9275b8" stroke="#533d73" stroke-width="1.8" />
    <text id="Txt-C3" x="425" y="252" text-anchor="middle" fill="#ffffff" font-family="Inter, sans-serif" font-size="18" font-weight="700">III</text>

    <circle id="Citocromo-c" cx="552" cy="176" r="22" fill="#c7698d" stroke="#853554" stroke-width="1.8" />
    <text id="Txt-CytC" x="552" y="181" text-anchor="middle" fill="#ffffff" font-family="Inter, sans-serif" font-size="12.5" font-weight="700">Cyt c</text>

    <rect id="Complejo-IV" x="622" y="148" width="94" height="196" rx="26" fill="#cf7661" stroke="#8a3d2b" stroke-width="1.8" />
    <text id="Txt-C4" x="669" y="252" text-anchor="middle" fill="#ffffff" font-family="Inter, sans-serif" font-size="18" font-weight="700">IV</text>

    <g id="ATP-Sintasa">
      <rect id="Canal-F0" x="802" y="156" width="60" height="162" rx="16" fill="#d9a44a" stroke="#8f641b" stroke-width="1.8" />
      <polygon id="Rotor-F1" points="832,312 882,340 882,396 832,424 782,396 782,340" fill="#f3e9b5" stroke="#8d7d3d" stroke-width="1.8" />
      <text id="Txt-ATP-Sintasa" x="832" y="373" text-anchor="middle" fill="#1e293b" font-family="Inter, sans-serif" font-size="13" font-weight="700">ATP Sintasa</text>
    </g>
  </g>

  <g id="Rutas-de-Flujo">
    <path id="Flujo-Electrones" d="M 140 398 C 150 326, 170 258, 292 240 C 358 230, 405 224, 428 202 C 464 168, 514 168, 552 176 C 602 184, 646 226, 670 388" fill="none" stroke="#1d4ed8" stroke-width="2.4" stroke-linecap="round" />

    <path id="Bombeo-H-C1" d="M 159 382 L 159 96" fill="none" stroke="#b45309" stroke-width="2.2" stroke-linecap="round" />
    <path id="Bombeo-H-C3" d="M 425 382 L 425 96" fill="none" stroke="#b45309" stroke-width="2.2" stroke-linecap="round" />
    <path id="Bombeo-H-C4" d="M 669 382 L 669 96" fill="none" stroke="#b45309" stroke-width="2.2" stroke-linecap="round" />

    <path id="Retorno-H-ATPSintasa" d="M 832 96 L 832 442" fill="none" stroke="#15803d" stroke-width="2.4" stroke-linecap="round" />
  </g>

  <g id="Etiquetas-Quimicas">
    <text id="Txt-NADH" x="88" y="424" fill="#1e3a8a" font-family="Inter, sans-serif" font-size="13" font-weight="700">NADH → NAD⁺ + 2e⁻</text>
    <text id="Txt-O2" x="615" y="424" fill="#991b1b" font-family="Inter, sans-serif" font-size="13" font-weight="700">½ O₂ + 2H⁺ → H₂O</text>
    <text id="Txt-ATP-Out" x="772" y="466" fill="#713f12" font-family="Inter, sans-serif" font-size="13" font-weight="700">ADP + Pi → ATP</text>
  </g>
</svg>`;

export const SAMPLE_BIO_SVG_PRESETS: Record<string, Partial<SvgElementAnimConfig>> = {
  'Flujo-Electrones': {
    effect: 'particles',
    duration: 3.6,
    color: '#1d4ed8',
    particleCount: 4,
    particleSize: 4,
    step: 1,
  },
  'Bombeo-H-C1': {
    effect: 'dash-flow',
    duration: 1.8,
    color: '#b45309',
    dashLength: 8,
    step: 2,
  },
  'Bombeo-H-C3': {
    effect: 'dash-flow',
    duration: 1.8,
    color: '#b45309',
    dashLength: 8,
    step: 2,
  },
  'Bombeo-H-C4': {
    effect: 'dash-flow',
    duration: 1.8,
    color: '#b45309',
    dashLength: 8,
    step: 2,
  },
  'Retorno-H-ATPSintasa': {
    effect: 'particles',
    duration: 2.0,
    color: '#15803d',
    particleCount: 3,
    particleSize: 3.8,
    step: 3,
  },
  'Rotor-F1': {
    effect: 'spin',
    duration: 6.5,
    color: '#b45309',
    step: 3,
  },
  'Ubiquinona-Q': {
    effect: 'float',
    duration: 2.8,
    color: '#15803d',
    step: 1,
  },
  'Citocromo-c': {
    effect: 'pulse',
    duration: 2.4,
    color: '#9d174d',
    step: 2,
  },
};
