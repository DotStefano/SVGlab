export type GeneticFeatureKind =
  | 'gene'
  | 'promoter'
  | 'ori'
  | 'resistance'
  | 'terminator'
  | 'site';

export interface GeneticFeature {
  id: string;
  name: string;
  kind: GeneticFeatureKind;
  start: number; // bp
  end: number; // bp
  strand: 1 | -1;
  color: string;
}

export interface GeneticMapModel {
  title: string;
  totalBp: number;
  topology: 'circular' | 'linear';
  features: GeneticFeature[];
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getDemoGeneticMap(
  preset: 'puc19' | 'lac-operon' | 'crispr'
): GeneticMapModel {
  if (preset === 'puc19') {
    return {
      title: 'pUC19 (Plásmido de clonación)',
      totalBp: 2686,
      topology: 'circular',
      features: [
        { id: 'f1', name: 'ori (pMB1)', kind: 'ori', start: 780, end: 1380, strand: 1, color: '#f59e0b' },
        { id: 'f2', name: 'AmpR (bla)', kind: 'resistance', start: 1550, end: 2410, strand: -1, color: '#22c55e' },
        { id: 'f3', name: 'P_lac', kind: 'promoter', start: 180, end: 310, strand: 1, color: '#3b82f6' },
        { id: 'f4', name: 'lacZα + MCS', kind: 'gene', start: 330, end: 680, strand: 1, color: '#6366f1' },
        { id: 'f5', name: 'EcoRI', kind: 'site', start: 396, end: 402, strand: 1, color: '#dc2626' },
        { id: 'f6', name: 'BamHI', kind: 'site', start: 420, end: 426, strand: 1, color: '#dc2626' },
      ],
    };
  }
  if (preset === 'crispr') {
    return {
      title: 'Vector CRISPR-Cas9 (pSpCas9)',
      totalBp: 8500,
      topology: 'circular',
      features: [
        { id: 'c1', name: 'U6', kind: 'promoter', start: 250, end: 520, strand: 1, color: '#0ea5e9' },
        { id: 'c2', name: 'sgRNA', kind: 'gene', start: 560, end: 980, strand: 1, color: '#ec4899' },
        { id: 'c3', name: 'CBh', kind: 'promoter', start: 1200, end: 1750, strand: 1, color: '#3b82f6' },
        { id: 'c4', name: 'SpCas9-NLS', kind: 'gene', start: 1820, end: 5920, strand: 1, color: '#7c3aed' },
        { id: 'c5', name: 'ori', kind: 'ori', start: 6300, end: 7000, strand: 1, color: '#f59e0b' },
        { id: 'c6', name: 'AmpR', kind: 'resistance', start: 7250, end: 8150, strand: -1, color: '#16a34a' },
      ],
    };
  }
  return {
    title: 'Operón lac (Escherichia coli)',
    totalBp: 5400,
    topology: 'linear',
    features: [
      { id: 'l1', name: 'lacI', kind: 'gene', start: 150, end: 1100, strand: 1, color: '#64748b' },
      { id: 'l2', name: 'P_lac', kind: 'promoter', start: 1280, end: 1460, strand: 1, color: '#2563eb' },
      { id: 'l3', name: 'O (Operador)', kind: 'site', start: 1490, end: 1620, strand: 1, color: '#dc2626' },
      { id: 'l4', name: 'lacZ (β-gal)', kind: 'gene', start: 1700, end: 3350, strand: 1, color: '#0e7490' },
      { id: 'l5', name: 'lacY (Permeasa)', kind: 'gene', start: 3450, end: 4450, strand: 1, color: '#15803d' },
      { id: 'l6', name: 'lacA', kind: 'gene', start: 4520, end: 5120, strand: 1, color: '#b45309' },
      { id: 'l7', name: 'Term', kind: 'terminator', start: 5180, end: 5300, strand: 1, color: '#991b1b' },
    ],
  };
}

function polarToCart(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function renderCircularPlasmidSvg(map: GeneticMapModel): string {
  const W = 500;
  const H = 480;
  const cx = 250;
  const cy = 240;
  const R = 148;
  const total = Math.max(100, map.totalBp);
  const bpToAngle = (bp: number) => (bp / total) * Math.PI * 2 - Math.PI / 2;

  // Ticks around inner ring
  const ticks: string[] = [];
  const tickCount = 8;
  for (let i = 0; i < tickCount; i++) {
    const bp = Math.round((total * i) / tickCount);
    const a = bpToAngle(bp);
    const p1 = polarToCart(cx, cy, R - 16, a);
    const p2 = polarToCart(cx, cy, R - 23, a);
    const pt = polarToCart(cx, cy, R - 35, a);
    ticks.push(
      `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="#94a3b8" stroke-width="1.2" />`,
      `<text x="${pt.x.toFixed(1)}" y="${(pt.y + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-family="Inter, Arial, sans-serif" fill="#64748b">${bp}</text>`
    );
  }

  const featureEls: string[] = [];
  for (const f of map.features) {
    const a1 = bpToAngle(Math.max(0, f.start));
    const a2 = bpToAngle(Math.min(total, Math.max(f.start + 15, f.end)));
    const midA = (a1 + a2) / 2;

    if (f.kind === 'site') {
      const p1 = polarToCart(cx, cy, R - 10, a1);
      const p2 = polarToCart(cx, cy, R + 22, a1);
      const pt = polarToCart(cx, cy, R + 36, a1);
      const anchor = Math.cos(a1) > 0.25 ? 'start' : Math.cos(a1) < -0.25 ? 'end' : 'middle';
      featureEls.push(
        `<g>
          <line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${f.color}" stroke-width="2" />
          <text x="${pt.x.toFixed(1)}" y="${(pt.y + 3).toFixed(1)}" text-anchor="${anchor}" font-size="10.5" font-weight="700" font-family="Inter, Arial, sans-serif" fill="${f.color}">${escapeXml(f.name)}</text>
        </g>`
      );
      continue;
    }

    const rOut = R + 12;
    const rIn = R - 12;
    const span = Math.max(0.08, a2 - a1);
    const largeArc = span > Math.PI ? 1 : 0;
    const arrowTip = Math.min(0.14, span * 0.35);

    let d: string;
    if (f.strand >= 0) {
      const bodyEnd = a2 - arrowTip;
      const o1 = polarToCart(cx, cy, rOut, a1);
      const o2 = polarToCart(cx, cy, rOut, bodyEnd);
      const tip = polarToCart(cx, cy, R, a2);
      const i2 = polarToCart(cx, cy, rIn, bodyEnd);
      const i1 = polarToCart(cx, cy, rIn, a1);
      d = `M ${o1.x.toFixed(1)} ${o1.y.toFixed(1)} A ${rOut} ${rOut} 0 ${largeArc} 1 ${o2.x.toFixed(1)} ${o2.y.toFixed(1)} L ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} L ${i2.x.toFixed(1)} ${i2.y.toFixed(1)} A ${rIn} ${rIn} 0 ${largeArc} 0 ${i1.x.toFixed(1)} ${i1.y.toFixed(1)} Z`;
    } else {
      const bodyStart = a1 + arrowTip;
      const tip = polarToCart(cx, cy, R, a1);
      const o1 = polarToCart(cx, cy, rOut, bodyStart);
      const o2 = polarToCart(cx, cy, rOut, a2);
      const i2 = polarToCart(cx, cy, rIn, a2);
      const i1 = polarToCart(cx, cy, rIn, bodyStart);
      d = `M ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} L ${o1.x.toFixed(1)} ${o1.y.toFixed(1)} A ${rOut} ${rOut} 0 ${largeArc} 1 ${o2.x.toFixed(1)} ${o2.y.toFixed(1)} L ${i2.x.toFixed(1)} ${i2.y.toFixed(1)} A ${rIn} ${rIn} 0 ${largeArc} 0 ${i1.x.toFixed(1)} ${i1.y.toFixed(1)} Z`;
    }

    const lp = polarToCart(cx, cy, R + 32, midA);
    const anchor = Math.cos(midA) > 0.25 ? 'start' : Math.cos(midA) < -0.25 ? 'end' : 'middle';
    featureEls.push(
      `<g>
        <path d="${d}" fill="${f.color}" fill-opacity="0.88" stroke="#1e293b" stroke-width="1.3" stroke-linejoin="round" />
        <text x="${lp.x.toFixed(1)}" y="${(lp.y + 4).toFixed(1)}" text-anchor="${anchor}" font-size="11.5" font-weight="700" font-family="Inter, Arial, sans-serif" fill="#0f172a">${escapeXml(f.name)}</text>
      </g>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="#ffffff" stroke="#e2e8f0" stroke-width="1" />
  <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#334155" stroke-width="3.2" />
  <circle cx="${cx}" cy="${cy}" r="${R - 16}" fill="none" stroke="#cbd5e1" stroke-width="1" />
  <g id="plasmid-ticks">${ticks.join('\n  ')}</g>
  <g id="plasmid-features">${featureEls.join('\n  ')}</g>
  <text x="${cx}" y="${cy - 6}" text-anchor="middle" font-size="14" font-weight="700" font-family="Inter, Arial, sans-serif" fill="#0f172a">${escapeXml(map.title)}</text>
  <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="11.5" font-weight="600" font-family="Inter, Arial, sans-serif" fill="#64748b">${total.toLocaleString()} pb</text>
</svg>`;
}

function renderLinearOperonSvg(map: GeneticMapModel): string {
  const W = 720;
  const H = 210;
  const padL = 44;
  const padR = 44;
  const axisY = 114;
  const trackW = W - padL - padR;
  const total = Math.max(100, map.totalBp);
  const bpToX = (bp: number) => padL + (Math.max(0, Math.min(total, bp)) / total) * trackW;

  const els: string[] = [];
  for (const f of map.features) {
    const x1 = bpToX(f.start);
    const x2 = bpToX(Math.max(f.start + 40, f.end));
    const midX = (x1 + x2) / 2;

    if (f.kind === 'promoter') {
      els.push(
        `<g>
          <path d="M ${x1.toFixed(1)} ${axisY} L ${x1.toFixed(1)} ${axisY - 34} L ${(x1 + 26).toFixed(1)} ${axisY - 34}" fill="none" stroke="${f.color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
          <polygon points="${(x1 + 32).toFixed(1)},${axisY - 34} ${(x1 + 22).toFixed(1)},${axisY - 40} ${(x1 + 22).toFixed(1)},${axisY - 28}" fill="${f.color}" />
          <text x="${(x1 + 14).toFixed(1)}" y="${axisY - 45}" text-anchor="middle" font-size="11" font-weight="700" font-family="Inter, Arial, sans-serif" fill="${f.color}">${escapeXml(f.name)}</text>
        </g>`
      );
      continue;
    }

    if (f.kind === 'terminator') {
      els.push(
        `<g>
          <line x1="${midX.toFixed(1)}" y1="${axisY}" x2="${midX.toFixed(1)}" y2="${axisY - 30}" stroke="${f.color}" stroke-width="3" />
          <line x1="${(midX - 12).toFixed(1)}" y1="${axisY - 30}" x2="${(midX + 12).toFixed(1)}" y2="${axisY - 30}" stroke="${f.color}" stroke-width="3.5" stroke-linecap="round" />
          <text x="${midX.toFixed(1)}" y="${axisY - 38}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="Inter, Arial, sans-serif" fill="${f.color}">${escapeXml(f.name)}</text>
        </g>`
      );
      continue;
    }

    if (f.kind === 'site') {
      els.push(
        `<g>
          <rect x="${x1.toFixed(1)}" y="${axisY - 12}" width="${Math.max(12, x2 - x1).toFixed(1)}" height="24" rx="4" fill="${f.color}" fill-opacity="0.22" stroke="${f.color}" stroke-width="1.6" />
          <text x="${midX.toFixed(1)}" y="${axisY + 34}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="Inter, Arial, sans-serif" fill="${f.color}">${escapeXml(f.name)}</text>
        </g>`
      );
      continue;
    }

    // Directional gene/resistance/ori block arrow
    const w = Math.max(24, x2 - x1);
    const tipW = Math.min(18, w * 0.35);
    const h = 30;
    const pts =
      f.strand >= 0
        ? `${x1},${axisY - h / 2} ${x2 - tipW},${axisY - h / 2} ${x2},${axisY} ${x2 - tipW},${axisY + h / 2} ${x1},${axisY + h / 2}`
        : `${x1 + tipW},${axisY - h / 2} ${x2},${axisY - h / 2} ${x2},${axisY + h / 2} ${x1 + tipW},${axisY + h / 2} ${x1},${axisY}`;
    els.push(
      `<g>
        <polygon points="${pts}" fill="${f.color}" fill-opacity="0.9" stroke="#1e293b" stroke-width="1.4" stroke-linejoin="round" />
        <text x="${midX.toFixed(1)}" y="${axisY + 4}" text-anchor="middle" font-size="11" font-weight="700" font-family="Inter, Arial, sans-serif" fill="#ffffff">${escapeXml(f.name)}</text>
      </g>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1" />
  <text x="${W / 2}" y="28" text-anchor="middle" font-size="13.5" font-weight="700" font-family="Inter, Arial, sans-serif" fill="#0f172a">${escapeXml(map.title)} · ${total.toLocaleString()} pb</text>
  <line id="dna-backbone" x1="${padL - 12}" y1="${axisY}" x2="${W - padR + 12}" y2="${axisY}" stroke="#334155" stroke-width="3.6" stroke-linecap="round" />
  <text x="${padL - 22}" y="${axisY + 4}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="Inter, Arial, sans-serif" fill="#64748b">5'</text>
  <text x="${W - padR + 22}" y="${axisY + 4}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="Inter, Arial, sans-serif" fill="#64748b">3'</text>
  <g id="operon-features">${els.join('\n  ')}</g>
</svg>`;
}

export function renderGeneticMapToSvg(map: GeneticMapModel): string {
  return map.topology === 'circular'
    ? renderCircularPlasmidSvg(map)
    : renderLinearOperonSvg(map);
}
