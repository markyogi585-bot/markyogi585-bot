import crypto from 'node:crypto';
import * as simpleIcons from 'simple-icons';

export function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function shortHash(input) {
  return crypto.createHash('sha1').update(String(input)).digest('hex').slice(0, 7);
}

export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

export function mixHex(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1).toUpperCase()}`;
}

export function getSevenShades(palette, mode) {
  const sq = palette.squares;
  if (mode === 'light') {
    return [
      sq[0],
      mixHex(sq[0], sq[1], 0.5),
      sq[1],
      sq[2],
      sq[3],
      mixHex(sq[3], sq[4], 0.5),
      sq[4]
    ];
  }
  return [
    sq[0],
    mixHex(sq[0], sq[1], 0.5),
    sq[1],
    sq[2],
    sq[3],
    mixHex(sq[3], sq[4], 0.5),
    sq[4]
  ];
}

export function getIconPath(slug) {
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key];
  if (icon && icon.path) {
    return icon.path;
  }
  return 'M12 2L2 7l10 5 10-5-10-5zm0 11.5L4.5 9.8 2 11l10 5 10-5-2.5-1.2L12 13.5zm0 4L4.5 13.8 2 15l10 5 10-5-2.5-1.2L12 17.5z';
}

export function wrapSvg({ width, height, title, fontCss, styleCss, palette, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', monospace; }
    .card-bg { fill: ${palette.card}; stroke: ${palette.border}; stroke-width: 1.5; }
    .txt { fill: ${palette.text}; }
    .sec { fill: ${palette.secondary}; }
    ${styleCss}
    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; transition: none !important; }
    }
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" />
  ${body}
</svg>
`;
}

export function sampleBadge(palette, x, y) {
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="94" height="22" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
    <text x="47" y="14.5" text-anchor="middle" font-size="10" font-weight="700" fill="${palette.secondary}">Sample data</text>
  </g>`;
}
