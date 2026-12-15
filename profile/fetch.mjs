import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const outDir = path.join(__dirname, 'data');
const outPath = path.join(outDir, 'github.json');

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            contributionCount
            date
            weekday
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

function computeStreaks(days) {
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let run = 0;
  let runStart = null;

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (run === 0) runStart = day.date;
      run += 1;
      if (run > longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      run = 0;
      runStart = null;
    }
  }

  let current = 0;
  let currentStart = null;
  let currentEnd = null;
  const reversed = [...days].reverse();
  let startIdx = 0;
  if (reversed.length > 0 && reversed[0].contributionCount === 0) {
    startIdx = 1;
  }
  for (let i = startIdx; i < reversed.length; i += 1) {
    const day = reversed[i];
    if (day.contributionCount > 0) {
      if (current === 0) currentEnd = day.date;
      currentStart = day.date;
      current += 1;
    } else {
      break;
    }
  }

  return {
    longest,
    longestStart,
    longestEnd,
    current,
    currentStart,
    currentEnd
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('GITHUB_TOKEN not set; skipping fetch and keeping sample/existing data.');
    return;
  }

  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${config.username}-profile-cards`
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: config.username }
    })
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL error: ${response.status} ${response.statusText}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`User ${config.username} not found`);
  }

  const contrib = user.contributionsCollection;
  const weeks = contrib.contributionCalendar.weeks;
  const days = weeks.flatMap((w) => w.contributionDays);
  const streaks = computeStreaks(days);

  const repoNodes = user.repositories.nodes || [];
  const totalStars = repoNodes.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

  const langTotals = new Map();
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node.name;
      const prev = langTotals.get(name) || { name, size: 0, color: edge.node.color || '#888888' };
      prev.size += edge.size;
      langTotals.set(name, prev);
    }
  }

  const totalLangBytes = [...langTotals.values()].reduce((sum, l) => sum + l.size, 0) || 1;
  const languages = [...langTotals.values()]
    .sort((a, b) => b.size - a.size)
    .slice(0, 6)
    .map((l) => ({
      name: l.name,
      size: l.size,
      percent: Math.round((l.size / totalLangBytes) * 1000) / 10,
      color: l.color
    }));

  const data = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits: contrib.totalCommitContributions + (contrib.restrictedContributionsCount || 0),
      prs: contrib.totalPullRequestContributions,
      issues: contrib.totalIssueContributions,
      stars: totalStars,
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount
    },
    languages,
    streak: {
      total: contrib.contributionCalendar.totalContributions,
      ...streaks
    },
    calendar: weeks.map((w) =>
      w.contributionDays.map((d) => ({
        date: d.date,
        count: d.contributionCount,
        weekday: d.weekday
      }))
    )
  };

  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(data, null, 2));
  console.log(`Saved GitHub data to ${path.relative(rootDir, outPath)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
