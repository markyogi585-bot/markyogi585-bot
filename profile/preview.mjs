import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const port = Number(process.env.PORT || 4173);

function renderColumn(mode, config) {
  const bg = mode === 'dark' ? '#0d1117' : '#ffffff';
  const border = mode === 'dark' ? '#30363d' : '#d0d7de';
  const text = mode === 'dark' ? '#e6edf3' : '#1f2328';
  const label = mode === 'dark' ? 'Dark Mode' : 'Light Mode';
  const card = (name, w = '100%') =>
    `<img src="/profile/cards/${name}-${mode}.svg" alt="${name}" style="width:${w};height:auto;display:block;" />`;

  return `
    <section style="background:${bg};color:${text};border:1px solid ${border};border-radius:12px;padding:24px;width:896px;max-width:100%;box-sizing:border-box;">
      <div style="font-family:monospace;font-size:13px;font-weight:700;margin-bottom:16px;opacity:0.75;">${label} — GitHub README Width (896px)</div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${card('header')}
        ${card('about')}
        ${card('stack')}
        <div style="display:flex;gap:2%;justify-content:space-between;">
          ${card('stats', '49%')}
          ${card('languages', '49%')}
        </div>
        ${card('streak')}
        ${card('projects-header')}
        <div style="display:flex;gap:2%;justify-content:space-between;">
          <a href="${config.projects[0]?.url || '#'}" style="width:49%;display:block;">${card('project-1')}</a>
          <a href="${config.projects[1]?.url || '#'}" style="width:49%;display:block;">${card('project-2')}</a>
        </div>
        <div style="display:flex;gap:2%;justify-content:space-between;">
          <a href="${config.projects[2]?.url || '#'}" style="width:49%;display:block;">${card('project-3')}</a>
          <a href="${config.projects[3]?.url || '#'}" style="width:49%;display:block;">${card('project-4')}</a>
        </div>
        <div style="display:flex;gap:2.6%;justify-content:space-between;">
          ${[0, 1, 2, 3].map((i) => `<a href="${config.links[i]?.url || '#'}" style="width:23%;display:block;">${card(`link-${i + 1}`)}</a>`).join('')}
        </div>
        ${card('footer')}
      </div>
    </section>
  `;
}

const config = JSON.parse(await fs.readFile(path.join(__dirname, 'config.json'), 'utf8'));
const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${config.shortName} — GitHub README Preview</title>
  <style>
    body { margin: 0; padding: 32px 16px; background: #161b22; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; gap: 32px; }
  </style>
</head>
<body>
  ${renderColumn('dark', config)}
  ${renderColumn('light', config)}
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  const reqPath = (req.url || '/').split('?')[0];
  if (reqPath === '/' || reqPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  if (reqPath.startsWith('/profile/cards/') && reqPath.endsWith('.svg')) {
    const filePath = path.join(rootDir, reqPath.slice(1));
    try {
      const svg = await fs.readFile(filePath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
      res.end(svg);
      return;
    } catch {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
  }
  res.writeHead(404);
  res.end('Not found');
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Preview running at http://localhost:${port}`);
});
