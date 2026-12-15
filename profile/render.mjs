import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeaderCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard
} from './lib/cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data/github.json');
const avatarPath = path.join(__dirname, 'avatar.jpg');
const cardsDir = path.join(__dirname, 'cards');

function createSampleData(username) {
  const weeks = [];
  const baseDate = new Date('2026-01-01T00:00:00Z');
  for (let w = 0; w < 53; w += 1) {
    const week = [];
    for (let d = 0; d < 7; d += 1) {
      const dt = new Date(baseDate.getTime() + (w * 7 + d) * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const isStreak = w >= 22 && w <= 25;
      const count = isStreak ? 6 : (w * 3 + d * 5) % 7 === 0 ? 0 : ((w + d) % 5) + 1;
      week.push({ date: iso, count, weekday: d });
    }
    weeks.push(week);
  }

  return {
    username,
    stats: {
      commits: 412,
      prs: 28,
      issues: 14,
      stars: 19,
      repos: 15,
      followers: 12
    },
    languages: [
      { name: 'TypeScript', percent: 44 },
      { name: 'Kotlin', percent: 24 },
      { name: 'Python', percent: 18 },
      { name: 'Dart', percent: 14 }
    ],
    streak: {
      total: 842,
      current: 12,
      currentStart: '2026-12-04',
      currentEnd: '2026-12-15',
      longest: 28,
      longestStart: '2026-06-04',
      longestEnd: '2026-07-01'
    },
    calendar: weeks
  };
}

function pictureTag({ name, alt, width }) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
  <img src="profile/cards/${name}-dark.svg" alt="${alt}" width="${width}" />
</picture>`;
}

function buildReadme(config) {
  const projects = config.projects.slice(0, 4);
  const links = config.links.slice(0, 4);

  const projectPair1 = projects
    .slice(0, 2)
    .map(
      (p, i) =>
        `<a href="${p.url}">\n${pictureTag({ name: `project-${i + 1}`, alt: `${p.name} - ${p.description}`, width: '49%' })}\n</a>`
    )
    .join('\n');

  const projectPair2 = projects
    .slice(2, 4)
    .map(
      (p, i) =>
        `<a href="${p.url}">\n${pictureTag({ name: `project-${i + 3}`, alt: `${p.name} - ${p.description}`, width: '49%' })}\n</a>`
    )
    .join('\n');

  const linksRow = links
    .map(
      (l, i) =>
        `<a href="${l.url}">\n${pictureTag({ name: `link-${i + 1}`, alt: `${l.name} (${l.handle})`, width: '23%' })}\n</a>`
    )
    .join('\n');

  return `<div align="center">

${pictureTag({ name: 'header', alt: `${config.shortName} - ${config.role}`, width: '100%' })}

${pictureTag({ name: 'about', alt: 'About - Git log', width: '100%' })}

${pictureTag({ name: 'stack', alt: 'Tech Stack', width: '100%' })}

${pictureTag({ name: 'stats', alt: 'GitHub Stats', width: '49%' })}
${pictureTag({ name: 'languages', alt: 'Top Languages', width: '49%' })}

${pictureTag({ name: 'streak', alt: 'Contribution Streak', width: '100%' })}

${pictureTag({ name: 'projects-header', alt: 'Featured Projects', width: '100%' })}

${projectPair1}

${projectPair2}

${linksRow}

${pictureTag({ name: 'footer', alt: 'git push origin main - Everything up-to-date', width: '100%' })}

</div>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));

  let data;
  let isSample = false;
  try {
    data = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  } catch {
    data = createSampleData(config.username);
    isSample = true;
  }

  await fs.mkdir(cardsDir, { recursive: true });

  const jobs = [];
  for (const mode of ['light', 'dark']) {
    jobs.push(
      renderHeaderCard({ config, avatarPath, mode }).then((svg) =>
        fs.writeFile(path.join(cardsDir, `header-${mode}.svg`), svg)
      ),
      renderAboutCard({ config, mode }).then((svg) =>
        fs.writeFile(path.join(cardsDir, `about-${mode}.svg`), svg)
      ),
      renderStackCard({ config, mode }).then((svg) =>
        fs.writeFile(path.join(cardsDir, `stack-${mode}.svg`), svg)
      ),
      renderStatsCard({ config, data, isSample, mode }).then((svg) =>
        fs.writeFile(path.join(cardsDir, `stats-${mode}.svg`), svg)
      ),
      renderLanguagesCard({ config, data, isSample, mode }).then((svg) =>
        fs.writeFile(path.join(cardsDir, `languages-${mode}.svg`), svg)
      ),
      renderStreakCard({ config, data, isSample, mode }).then((svg) =>
        fs.writeFile(path.join(cardsDir, `streak-${mode}.svg`), svg)
      ),
      renderProjectsHeaderCard({ config, mode }).then((svg) =>
        fs.writeFile(path.join(cardsDir, `projects-header-${mode}.svg`), svg)
      ),
      renderFooterCard({ config, mode }).then((svg) =>
        fs.writeFile(path.join(cardsDir, `footer-${mode}.svg`), svg)
      )
    );

    config.projects.slice(0, 4).forEach((project, idx) => {
      jobs.push(
        renderProjectCard({ config, project, index: idx, mode }).then((svg) =>
          fs.writeFile(path.join(cardsDir, `project-${idx + 1}-${mode}.svg`), svg)
        )
      );
    });

    config.links.slice(0, 4).forEach((link, idx) => {
      jobs.push(
        renderLinkCard({ config, link, index: idx, mode }).then((svg) =>
          fs.writeFile(path.join(cardsDir, `link-${idx + 1}-${mode}.svg`), svg)
        )
      );
    });
  }

  await Promise.all(jobs);
  await fs.writeFile(path.join(rootDir, 'README.md'), buildReadme(config));
  console.log(`Rendered ${jobs.length} SVG cards (${isSample ? 'sample data' : 'live data'}) and updated README.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
