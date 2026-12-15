import path from 'node:path';
import sharp from 'sharp';
import { buildFontFaceCss } from './font.mjs';
import { renderPixelTextBitmap } from './pixel-font.mjs';
import { esc, getIconPath, getSevenShades, sampleBadge, shortHash, wrapSvg } from './svg.mjs';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

async function readAvatarGrid(avatarPath) {
  const { data } = await sharp(avatarPath)
    .resize(40, 40, { fit: 'cover', position: 'attention' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const corners = [
    data[0],
    data[39],
    data[39 * 40],
    data[39 * 40 + 39],
    data[1],
    data[38],
    data[40],
    data[79]
  ];
  const bgMean = corners.reduce((a, b) => a + b, 0) / corners.length;
  const lightBg = bgMean > 175;

  const grid = [];
  for (let r = 0; r < 40; r += 1) {
    const row = [];
    for (let c = 0; c < 40; c += 1) {
      const v = data[r * 40 + c];
      if (lightBg && v > Math.min(245, bgMean - 18)) {
        row.push(0);
      } else if (!lightBg && v < Math.max(15, bgMean + 12)) {
        row.push(0);
      } else {
        const darkness = 1 - v / 255;
        const level = Math.max(1, Math.min(6, Math.ceil(darkness * 6)));
        row.push(level);
      }
    }
    grid.push(row);
  }
  return grid;
}

export async function renderHeaderCard({ config, avatarPath, mode }) {
  const palette = config.theme[mode];
  const shades = getSevenShades(palette, mode);
  const width = 1280;
  const height = 420;
  const avatarGrid = await readAvatarGrid(avatarPath);

  const cell = 7.5;
  const gap = 1.5;
  const step = cell + gap;
  const avatarX = 36;
  const avatarY = 30;

  let avatarRects = '';
  for (let r = 0; r < 40; r += 1) {
    for (let c = 0; c < 40; c += 1) {
      const level = avatarGrid[r][c];
      const shadeIdx = level === 0 ? 0 : mode === 'dark' ? 7 - level : level;
      const fill = shades[Math.max(0, Math.min(6, shadeIdx))];
      const x = (avatarX + c * step).toFixed(1);
      const y = (avatarY + r * step).toFixed(1);
      const delay = (((r + c) / 78) * 1.4).toFixed(2);
      const opacity = level === 0 ? 0.35 : 1;
      avatarRects += `<rect class="sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${fill}" fill-opacity="${opacity}"/>`;
    }
  }

  const { grid: textGrid, rows: tRows, cols: tCols } = renderPixelTextBitmap(config.shortName);
  const gridCols = Math.max(38, tCols + 6);
  const gridRows = 13;
  const pCell = 15;
  const pGap = 3.5;
  const pStep = pCell + pGap;
  const rightX = 445;
  const rightY = 42;
  const offsetR = Math.floor((gridRows - tRows) / 2);
  const offsetC = Math.floor((gridCols - tCols) / 2);

  const rand = seededRand(42);
  let nameGridRects = '';
  for (let r = 0; r < gridRows; r += 1) {
    for (let c = 0; c < gridCols; c += 1) {
      const tr = r - offsetR;
      const tc = c - offsetC;
      const isLetter =
        tr >= 0 && tr < tRows && tc >= 0 && tc < tCols && textGrid[tr][tc] === 1;
      const x = (rightX + c * pStep).toFixed(1);
      const y = (rightY + r * pStep).toFixed(1);
      const bgLevel = Math.floor(rand() * 2);
      const baseFill = palette.squares[bgLevel];
      if (isLetter) {
        const delay = ((c / gridCols) * 1.5).toFixed(2);
        const sweepDelay = (1.8 + (c / gridCols) * 1.2).toFixed(2);
        nameGridRects += `<rect x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="3" fill="${palette.squares[0]}" fill-opacity="0.5"/>`;
        nameGridRects += `<rect class="name-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="3" fill="${palette.squares[3]}"/>`;
        nameGridRects += `<rect class="sweep-sq" style="animation-delay:${sweepDelay}s" x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="3" fill="${palette.squares[4]}"/>`;
      } else {
        const delay = (((r + c) / (gridRows + gridCols)) * 1.1).toFixed(2);
        nameGridRects += `<rect class="bg-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="3" fill="${baseFill}" fill-opacity="0.55"/>`;
      }
    }
  }

  const textY = rightY + gridRows * pStep + 42;
  const allText = `${config.shortName} ${config.role} ${config.location} @${config.username}`;
  const fontCss = await buildFontFaceCss(allText);

  const styleCss = `
    @keyframes sqBuild {
      0% { opacity: 0; transform: scale(0.4); }
      7% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      92% { opacity: 0; transform: scale(0.5); }
      100% { opacity: 0; transform: scale(0.5); }
    }
    @keyframes nameLight {
      0%, 6% { opacity: 0; transform: scale(0.6); }
      14% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; transform: scale(0.6); }
    }
    @keyframes sweepGlow {
      0%, 100% { opacity: 0; }
      10% { opacity: 0.9; }
      22% { opacity: 0; }
    }
    @keyframes fadeRow {
      0% { opacity: 0; transform: translateY(6px); }
      10% { opacity: 1; transform: translateY(0); }
      85% { opacity: 1; transform: translateY(0); }
      93%, 100% { opacity: 0; transform: translateY(6px); }
    }
    .sq, .bg-sq { transform-box: fill-box; transform-origin: center; animation: sqBuild 12s ease-out infinite backwards; }
    .name-sq { transform-box: fill-box; transform-origin: center; animation: nameLight 12s ease-out infinite backwards; }
    .sweep-sq { opacity: 0; animation: sweepGlow 12s ease-in-out infinite; }
    .meta-row { animation: fadeRow 12s ease-out 0.8s infinite backwards; }
  `;

  const body = `
    ${avatarRects}
    ${nameGridRects}
    <g class="meta-row">
      <text x="${rightX}" y="${textY}" font-size="20" font-weight="700" class="txt">${esc(config.role)}</text>
      <text x="${rightX}" y="${textY + 34}" font-size="15" font-weight="400" class="sec">@${esc(config.username)}  •  ${esc(config.location)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${config.shortName} - ${config.role}`,
    fontCss,
    styleCss,
    palette,
    body
  });
}

export async function renderAboutCard({ config, mode }) {
  const palette = config.theme[mode];
  const width = 1280;
  const height = 270;
  const commits = config.aboutCommits.slice(0, 4);

  let rowsXml = '';
  const startY = 82;
  const rowGap = 44;

  commits.forEach((item, idx) => {
    const y = startY + idx * rowGap;
    const hash = shortHash(`${item.message}:${item.date}`);
    const delay = (0.35 + idx * 0.35).toFixed(2);
    const isHead = idx === 0;
    const nodeFill = isHead ? palette.squares[3] : palette.squares[2];

    rowsXml += `
      <g class="commit-row" style="animation-delay:${delay}s">
        <rect x="44" y="${y - 11}" width="14" height="14" rx="3" fill="${nodeFill}"/>
        <text x="76" y="${y}" font-size="15" font-weight="700" fill="${palette.squares[3]}">${esc(hash)}</text>
        ${isHead ? `<text x="154" y="${y}" font-size="14" font-weight="700" fill="${palette.squares[4]}">(HEAD -&gt; main)</text>` : ''}
        <text x="${isHead ? 302 : 154}" y="${y}" font-size="15" font-weight="400" class="txt">${esc(item.message)}</text>
        <text x="1236" y="${y}" text-anchor="end" font-size="14" font-weight="400" class="sec">${esc(item.date)}</text>
      </g>
    `;
  });

  const lineLen = (commits.length - 1) * rowGap;
  const textSample = `git log --graph --oneline (HEAD -> main) ABOUT ${commits.map((c) => `${shortHash(`${c.message}:${c.date}`)} ${c.message} ${c.date}`).join(' ')}`;
  const fontCss = await buildFontFaceCss(textSample);

  const styleCss = `
    @keyframes drawLine {
      0% { stroke-dashoffset: ${lineLen}; opacity: 0; }
      4% { opacity: 1; }
      18% { stroke-dashoffset: 0; opacity: 1; }
      85% { stroke-dashoffset: 0; opacity: 1; }
      93%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
    @keyframes commitIn {
      0% { opacity: 0; transform: translateX(-10px); }
      8% { opacity: 1; transform: translateX(0); }
      84% { opacity: 1; transform: translateX(0); }
      92%, 100% { opacity: 0; transform: translateX(-10px); }
    }
    .graph-line { stroke-dasharray: ${lineLen}; stroke-dashoffset: 0; animation: drawLine 12s ease-out infinite backwards; }
    .commit-row { animation: commitIn 12s ease-out infinite backwards; }
  `;

  const body = `
    <text x="44" y="42" font-size="14" font-weight="700" class="sec">$ git log --graph --oneline</text>
    <line class="graph-line" x1="51" y1="${startY - 4}" x2="51" y2="${startY - 4 + lineLen}" stroke="${palette.squares[2]}" stroke-width="2.5" stroke-linecap="round"/>
    ${rowsXml}
  `;

  return wrapSvg({
    width,
    height,
    title: 'About - Git Log',
    fontCss,
    styleCss,
    palette,
    body
  });
}

export async function renderStackCard({ config, mode }) {
  const palette = config.theme[mode];
  const width = 1280;
  const height = 310;
  const items = config.stack.slice(0, 16);

  const cols = 8;
  const tileW = 138;
  const tileH = 104;
  const gapX = 14;
  const gapY = 14;
  const startX = 40;
  const startY = 66;

  let tilesXml = '';
  items.forEach((tool, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = startX + c * (tileW + gapX);
    const y = startY + r * (tileH + gapY);
    const delay = (0.12 * idx).toFixed(2);
    const iconPath = getIconPath(tool.icon);

    tilesXml += `
      <g class="tile" style="animation-delay:${delay}s" transform="translate(${x}, ${y})">
        <rect width="${tileW}" height="${tileH}" rx="12" fill="${palette.squares[0]}" fill-opacity="0.55" stroke="${palette.border}" stroke-width="1.2"/>
        <g transform="translate(${tileW / 2 - 16}, 20) scale(1.33)">
          <path d="${iconPath}" fill="${palette.squares[3]}"/>
        </g>
        <text x="${tileW / 2}" y="82" text-anchor="middle" font-size="13" font-weight="700" class="txt">${esc(tool.name)}</text>
      </g>
    `;
  });

  const textSample = `STACK ${items.map((i) => i.name).join(' ')}`;
  const fontCss = await buildFontFaceCss(textSample);

  const styleCss = `
    @keyframes tileFlip {
      0% { opacity: 0; transform: scale(0.7) rotateX(45deg); }
      8% { opacity: 1; transform: scale(1) rotateX(0deg); }
      84% { opacity: 1; transform: scale(1) rotateX(0deg); }
      92%, 100% { opacity: 0; transform: scale(0.7); }
    }
    .tile { transform-box: fill-box; transform-origin: center; animation: tileFlip 12s cubic-bezier(0.22, 1, 0.36, 1) infinite backwards; }
  `;

  const body = `
    <text x="40" y="42" font-size="14" font-weight="700" class="sec">STACK</text>
    ${tilesXml}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Tech Stack',
    fontCss,
    styleCss,
    palette,
    body
  });
}

export async function renderStatsCard({ config, data, isSample, mode }) {
  const palette = config.theme[mode];
  const width = 630;
  const height = 330;

  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos }
  ];

  const maxLog = Math.max(...metrics.map((m) => Math.log10(m.value + 1)), 1);
  const maxBlocks = 8;
  const colW = 86;
  const gap = 28;
  const startX = 48;
  const baseY = 264;
  const blockW = 54;
  const blockH = 18;
  const blockGap = 5;

  let towersXml = '';
  metrics.forEach((m, idx) => {
    const cx = startX + idx * (colW + gap) + colW / 2;
    const bx = cx - blockW / 2;
    const ratio = Math.log10(m.value + 1) / maxLog;
    const blocks = Math.max(1, Math.min(maxBlocks, Math.round(ratio * maxBlocks)));

    for (let b = 0; b < blocks; b += 1) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const shade = palette.squares[Math.min(4, 1 + Math.floor((b / maxBlocks) * 4))];
      const delay = (idx * 0.16 + b * 0.08).toFixed(2);
      towersXml += `<rect class="blk" style="animation-delay:${delay}s" x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${shade}"/>`;
    }

    const numY = baseY - blocks * (blockH + blockGap) - 10;
    const numDelay = (idx * 0.16 + blocks * 0.08 + 0.1).toFixed(2);
    towersXml += `
      <text class="num txt" style="animation-delay:${numDelay}s" x="${cx}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${palette.text}">${esc(m.value)}</text>
      <text x="${cx}" y="292" text-anchor="middle" font-size="13" font-weight="400" class="sec">${esc(m.label)}</text>
    `;
  });

  const textSample = `STATS Sample data ${metrics.map((m) => `${m.label} ${m.value}`).join(' ')}`;
  const fontCss = await buildFontFaceCss(textSample);

  const styleCss = `
    @keyframes dropBlock {
      0% { opacity: 0; transform: translateY(-18px) scale(0.8); }
      7% { opacity: 1; transform: translateY(0) scale(1); }
      84% { opacity: 1; transform: translateY(0) scale(1); }
      92%, 100% { opacity: 0; transform: translateY(6px) scale(0.8); }
    }
    @keyframes numPop {
      0% { opacity: 0; transform: translateY(-6px); }
      8% { opacity: 1; transform: translateY(0); }
      84% { opacity: 1; transform: translateY(0); }
      92%, 100% { opacity: 0; }
    }
    .blk { transform-box: fill-box; transform-origin: center; animation: dropBlock 12s cubic-bezier(0.22, 1, 0.36, 1) infinite backwards; }
    .num { animation: numPop 12s ease-out infinite backwards; }
  `;

  const body = `
    <text x="34" y="40" font-size="14" font-weight="700" class="sec">STATS</text>
    ${isSample ? sampleBadge(palette, width - 122, 22) : ''}
    ${towersXml}
  `;

  return wrapSvg({
    width,
    height,
    title: 'GitHub Stats',
    fontCss,
    styleCss,
    palette,
    body
  });
}

export async function renderLanguagesCard({ config, data, isSample, mode }) {
  const palette = config.theme[mode];
  const width = 630;
  const height = 330;

  const langs = data.languages.slice(0, 4);
  const totalPct = langs.reduce((s, l) => s + l.percent, 0) || 100;
  const counts = langs.map((l) => Math.max(1, Math.round((l.percent / totalPct) * 100)));
  let diff = 100 - counts.reduce((a, b) => a + b, 0);
  if (counts.length > 0) counts[0] += diff;

  const langShades = [
    palette.squares[4],
    palette.squares[3],
    palette.squares[2],
    palette.squares[1]
  ];

  const cells = [];
  counts.forEach((cnt, lIdx) => {
    for (let i = 0; i < cnt; i += 1) {
      cells.push(langShades[lIdx] || palette.squares[1]);
    }
  });

  const gridX = 36;
  const gridY = 72;
  const cell = 19;
  const gap = 4;
  const step = cell + gap;

  let gridXml = '';
  for (let idx = 0; idx < 100; idx += 1) {
    const r = Math.floor(idx / 10);
    const c = idx % 10;
    const x = gridX + c * step;
    const y = gridY + r * step;
    const delay = (idx * 0.022).toFixed(2);
    gridXml += `<rect class="lcell" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${cells[idx] || palette.squares[0]}"/>`;
  }

  let legendXml = '';
  langs.forEach((l, idx) => {
    const ly = 96 + idx * 48;
    const lx = 304;
    const delay = (0.3 + idx * 0.2).toFixed(2);
    legendXml += `
      <g class="leg" style="animation-delay:${delay}s" transform="translate(${lx}, ${ly})">
        <rect x="0" y="-13" width="16" height="16" rx="4" fill="${langShades[idx]}"/>
        <text x="28" y="0" font-size="15" font-weight="700" class="txt">${esc(l.name)}</text>
        <text x="288" y="0" text-anchor="end" font-size="14" font-weight="400" class="sec">${esc(l.percent)}%</text>
      </g>
    `;
  });

  const textSample = `LANGUAGES Sample data ${langs.map((l) => `${l.name} ${l.percent}%`).join(' ')}`;
  const fontCss = await buildFontFaceCss(textSample);

  const styleCss = `
    @keyframes cellIn {
      0% { opacity: 0; transform: scale(0.4); }
      6% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes legIn {
      0% { opacity: 0; transform: translateX(8px); }
      8% { opacity: 1; transform: translateX(0); }
      84% { opacity: 1; transform: translateX(0); }
      92%, 100% { opacity: 0; }
    }
    .lcell { transform-box: fill-box; transform-origin: center; animation: cellIn 12s ease-out infinite backwards; }
    .leg { animation: legIn 12s ease-out infinite backwards; }
  `;

  const body = `
    <text x="36" y="40" font-size="14" font-weight="700" class="sec">LANGUAGES</text>
    ${isSample ? sampleBadge(palette, width - 122, 22) : ''}
    ${gridXml}
    ${legendXml}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Top Languages',
    fontCss,
    styleCss,
    palette,
    body
  });
}

export async function renderStreakCard({ config, data, isSample, mode }) {
  const palette = config.theme[mode];
  const width = 1280;
  const height = 310;

  const weeks = data.calendar.slice(-53);
  const sq = 13;
  const gap = 3;
  const step = sq + gap;
  const calX = 40;
  const calY = 78;

  const longestStart = data.streak.longestStart;
  const longestEnd = data.streak.longestEnd;

  let calXml = '';
  let streakIdx = 0;
  weeks.forEach((week, wIdx) => {
    week.forEach((day, dIdx) => {
      const x = calX + wIdx * step;
      const y = calY + dIdx * step;
      const lvl =
        day.count === 0 ? 0 : day.count <= 2 ? 1 : day.count <= 5 ? 2 : day.count <= 9 ? 3 : 4;
      const isLongest =
        longestStart && longestEnd && day.date >= longestStart && day.date <= longestEnd;

      const baseDelay = ((wIdx / 53) * 0.9).toFixed(2);
      calXml += `<rect class="cal-sq" style="animation-delay:${baseDelay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${palette.squares[lvl]}"/>`;

      if (isLongest) {
        const sDelay = (1.1 + streakIdx * 0.045).toFixed(2);
        streakIdx += 1;
        calXml += `<rect class="streak-sq" style="animation-delay:${sDelay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${palette.squares[4]}"/>`;
      }
    });
  });

  const panelX = 918;
  const metrics = [
    {
      label: 'Total Contributions',
      value: `${data.streak.total}`,
      sub: 'past year'
    },
    {
      label: 'Current Streak',
      value: `${data.streak.current} days`,
      sub: data.streak.currentStart ? `${data.streak.currentStart} → ${data.streak.currentEnd}` : '—'
    },
    {
      label: 'Longest Streak',
      value: `${data.streak.longest} days`,
      sub: data.streak.longestStart ? `${data.streak.longestStart} → ${data.streak.longestEnd}` : '—'
    }
  ];

  let metricsXml = '';
  metrics.forEach((m, idx) => {
    const my = 86 + idx * 72;
    const delay = (0.4 + idx * 0.25).toFixed(2);
    metricsXml += `
      <g class="s-metric" style="animation-delay:${delay}s" transform="translate(${panelX}, ${my})">
        <text x="0" y="0" font-size="13" font-weight="400" class="sec">${esc(m.label)}</text>
        <text x="0" y="26" font-size="22" font-weight="700" class="txt">${esc(m.value)}</text>
        <text x="0" y="44" font-size="12" font-weight="400" class="sec">${esc(m.sub)}</text>
      </g>
    `;
  });

  const textSample = `STREAK Sample data ${metrics.map((m) => `${m.label} ${m.value} ${m.sub}`).join(' ')}`;
  const fontCss = await buildFontFaceCss(textSample);

  const styleCss = `
    @keyframes calIn {
      0% { opacity: 0; transform: scale(0.5); }
      7% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; transform: scale(0.5); }
    }
    @keyframes streakLit {
      0%, 8% { opacity: 0; transform: scale(0.7); }
      14% { opacity: 1; transform: scale(1.08); }
      20% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; }
    }
    @keyframes metricIn {
      0% { opacity: 0; transform: translateX(8px); }
      8% { opacity: 1; transform: translateX(0); }
      84% { opacity: 1; transform: translateX(0); }
      92%, 100% { opacity: 0; }
    }
    .cal-sq, .streak-sq { transform-box: fill-box; transform-origin: center; }
    .cal-sq { animation: calIn 12s ease-out infinite backwards; }
    .streak-sq { animation: streakLit 12s ease-out infinite backwards; }
    .s-metric { animation: metricIn 12s ease-out infinite backwards; }
  `;

  const body = `
    <text x="40" y="42" font-size="14" font-weight="700" class="sec">STREAK &amp; CONTRIBUTIONS</text>
    ${isSample ? sampleBadge(palette, width - 134, 22) : ''}
    ${calXml}
    <line x1="896" y1="68" x2="896" y2="278" stroke="${palette.border}" stroke-width="1.5"/>
    ${metricsXml}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Contribution Streak',
    fontCss,
    styleCss,
    palette,
    body
  });
}

export async function renderProjectsHeaderCard({ config, mode }) {
  const palette = config.theme[mode];
  const width = 1280;
  const height = 74;

  const fontCss = await buildFontFaceCss('PROJECTS Featured repositories');
  const styleCss = `
    @keyframes sqPulse {
      0% { opacity: 0; transform: scale(0.4); }
      8% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; }
    }
    .p-sq { transform-box: fill-box; transform-origin: center; animation: sqPulse 12s ease-out infinite backwards; }
  `;

  const squares = [0, 1, 2, 3, 4]
    .map(
      (i) =>
        `<rect class="p-sq" style="animation-delay:${(i * 0.1).toFixed(2)}s" x="${40 + i * 18}" y="29" width="13" height="13" rx="3" fill="${palette.squares[i]}"/>`
    )
    .join('');

  const body = `
    ${squares}
    <text x="142" y="42" font-size="15" font-weight="700" class="txt">PROJECTS</text>
    <text x="1240" y="42" text-anchor="end" font-size="13" font-weight="400" class="sec">Featured repositories</text>
  `;

  return wrapSvg({
    width,
    height,
    title: 'Projects Heading',
    fontCss,
    styleCss,
    palette,
    body
  });
}

export async function renderProjectCard({ config, project, index, mode }) {
  const palette = config.theme[mode];
  const width = 630;
  const height = 216;

  const desc = project.description || '';
  const line1 = desc.length > 54 ? desc.slice(0, 54).trimEnd() : desc;
  const line2 = desc.length > 54 ? desc.slice(54).trimStart().slice(0, 54) : '';

  let tagsXml = '';
  let tagX = 32;
  (project.tags || []).slice(0, 3).forEach((tag, tIdx) => {
    const tagW = tag.length * 8.5 + 22;
    const delay = (0.35 + index * 0.12 + tIdx * 0.1).toFixed(2);
    tagsXml += `
      <g class="tag" style="animation-delay:${delay}s" transform="translate(${tagX}, 158)">
        <rect width="${tagW}" height="26" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
        <text x="${tagW / 2}" y="17" text-anchor="middle" font-size="12" font-weight="700" class="sec">${esc(tag)}</text>
      </g>
    `;
    tagX += tagW + 10;
  });

  const textSample = `${project.name} ${project.description} ${project.language} ${(project.tags || []).join(' ')}`;
  const fontCss = await buildFontFaceCss(textSample);

  const styleCss = `
    @keyframes projIn {
      0% { opacity: 0; transform: translateY(8px); }
      8% { opacity: 1; transform: translateY(0); }
      84% { opacity: 1; transform: translateY(0); }
      92%, 100% { opacity: 0; }
    }
    .proj-body { animation: projIn 12s ease-out ${(index * 0.15).toFixed(2)}s infinite backwards; }
    .tag { animation: projIn 12s ease-out infinite backwards; }
  `;

  const body = `
    <g class="proj-body">
      <rect x="32" y="34" width="14" height="14" rx="3" fill="${palette.squares[3]}"/>
      <text x="58" y="47" font-size="20" font-weight="700" class="txt">${esc(project.name)}</text>
      <text x="32" y="88" font-size="14" font-weight="400" class="sec">${esc(line1)}</text>
      ${line2 ? `<text x="32" y="110" font-size="14" font-weight="400" class="sec">${esc(line2)}</text>` : ''}
      <rect x="506" y="34" width="10" height="10" rx="3" fill="${palette.squares[3]}"/>
      <text x="524" y="44" font-size="13" font-weight="700" class="sec">${esc(project.language)}</text>
    </g>
    ${tagsXml}
  `;

  return wrapSvg({
    width,
    height,
    title: project.name,
    fontCss,
    styleCss,
    palette,
    body
  });
}

export async function renderLinkCard({ config, link, index, mode }) {
  const palette = config.theme[mode];
  const width = 305;
  const height = 104;
  const iconPath = getIconPath(link.icon);

  const textSample = `${link.name} ${link.handle}`;
  const fontCss = await buildFontFaceCss(textSample);

  const styleCss = `
    @keyframes linkIn {
      0% { opacity: 0; transform: scale(0.85); }
      8% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; transform: scale(0.85); }
    }
    .lnk { transform-box: fill-box; transform-origin: center; animation: linkIn 12s ease-out ${(index * 0.15).toFixed(2)}s infinite backwards; }
  `;

  const body = `
    <g class="lnk">
      <rect x="24" y="24" width="56" height="56" rx="12" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
      <g transform="translate(40, 40) scale(1)">
        <path d="${iconPath}" fill="${palette.squares[3]}"/>
      </g>
      <text x="96" y="46" font-size="16" font-weight="700" class="txt">${esc(link.name)}</text>
      <text x="96" y="70" font-size="12" font-weight="400" class="sec">${esc(link.handle)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${link.name} - ${link.handle}`,
    fontCss,
    styleCss,
    palette,
    body
  });
}

export async function renderFooterCard({ config, mode }) {
  const palette = config.theme[mode];
  const width = 1280;
  const height = 110;

  const barCount = 34;
  const sq = 13;
  const gap = 4;
  const startX = 286;
  let barXml = '';
  for (let i = 0; i < barCount; i += 1) {
    const x = startX + i * (sq + gap);
    const delay = (0.3 + i * 0.04).toFixed(2);
    const shade = palette.squares[Math.min(4, 1 + Math.floor((i / barCount) * 4))];
    barXml += `<rect class="f-sq" style="animation-delay:${delay}s" x="${x}" y="48" width="${sq}" height="${sq}" rx="3" fill="${shade}"/>`;
  }

  const fontCss = await buildFontFaceCss('$ git push origin main Everything up-to-date');

  const styleCss = `
    @keyframes barFill {
      0% { opacity: 0.15; transform: scale(0.6); }
      6% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0.15; transform: scale(0.6); }
    }
    @keyframes doneText {
      0%, 14% { opacity: 0; }
      20% { opacity: 1; }
      84% { opacity: 1; }
      92%, 100% { opacity: 0; }
    }
    .f-sq { transform-box: fill-box; transform-origin: center; animation: barFill 12s ease-out infinite backwards; }
    .done-txt { animation: doneText 12s ease-out infinite backwards; }
  `;

  const body = `
    <text x="40" y="60" font-size="15" font-weight="700" class="txt">$ git push origin main</text>
    ${barXml}
    <text class="done-txt" x="1240" y="60" text-anchor="end" font-size="15" font-weight="700" fill="${palette.squares[3]}">Everything up-to-date</text>
  `;

  return wrapSvg({
    width,
    height,
    title: 'Footer - git push origin main',
    fontCss,
    styleCss,
    palette,
    body
  });
}
