#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const configPath = path.join(root, "projects.config.json");
const outputPath = path.join(root, "src", "data", "projects.json");

const config = JSON.parse(await readFile(configPath, "utf8"));
const excluded = new Set((config.exclude ?? []).map((name) => name.toLowerCase()));
const curatedByRepo = new Map(
  config.curated.map((project) => [project.repo.toLowerCase(), project]),
);

const apiUrl = new URL(`https://api.github.com/users/${config.githubUser}/repos`);
apiUrl.searchParams.set("per_page", "100");
apiUrl.searchParams.set("sort", "pushed");
apiUrl.searchParams.set("direction", "desc");
apiUrl.searchParams.set("type", "public");

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "wert-index",
  "X-GitHub-Api-Version": "2022-11-28",
};

if (process.env.GITHUB_TOKEN) {
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
}

console.log(`Reading public repositories for @${config.githubUser}...`);

const response = await fetch(apiUrl, { headers });

if (!response.ok) {
  const remaining = response.headers.get("x-ratelimit-remaining");
  throw new Error(
    `GitHub returned ${response.status} ${response.statusText}` +
      (remaining ? ` (rate limit remaining: ${remaining})` : ""),
  );
}

const repos = (await response.json())
  .filter((repo) => !repo.private && !repo.fork && !repo.archived)
  .filter((repo) => !excluded.has(repo.name.toLowerCase()));

const repoByName = new Map(repos.map((repo) => [repo.name.toLowerCase(), repo]));
const accents = ["#d7ff64", "#ffb45c", "#8ba6ff", "#9dffd8", "#ff8ea2", "#e2b8ff"];

function accentFor(name) {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return accents[hash % accents.length];
}

function humaniseTopic(topic) {
  return topic
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function shorten(text, limit = 92) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;

  const sentence = clean.match(/^.+?[.!?](?=\s|$)/)?.[0];
  if (sentence && sentence.length >= 40 && sentence.length <= limit) return sentence;

  const cut = clean.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 40 ? lastSpace : limit).replace(/[,.;:!?-]+$/, "")}…`;
}

function categoryFor(repo) {
  const signals = [repo.name, repo.description ?? "", ...(repo.topics ?? [])]
    .join(" ")
    .toLowerCase();

  if (/\b(game|gaming|godot|unity|phaser|pixi|gameplay)\b/.test(signals)) {
    return "Games";
  }

  if (/\b(tool|utility|converter|cli|editor|app|dashboard|library|sdk)\b/.test(signals)) {
    return "Tools";
  }

  return "Experiments";
}

function remoteFor(repo) {
  if (!repo) return null;

  return {
    description: repo.description ?? "",
    homepage: repo.homepage ?? "",
    language: repo.language ?? null,
    topics: repo.topics ?? [],
    stars: repo.stargazers_count ?? 0,
    forks: repo.forks_count ?? 0,
    pushedAt: repo.pushed_at ?? null,
    createdAt: repo.created_at ?? null,
    url: repo.html_url,
  };
}

const projects = config.curated.map((project) => ({
  ...project,
  curated: true,
  remote: remoteFor(repoByName.get(project.repo.toLowerCase())),
}));

const remainingRepos = repos.filter(
  (repo) => !curatedByRepo.has(repo.name.toLowerCase()),
);

remainingRepos.forEach((repo, index) => {
  const topics = (repo.topics ?? []).slice(0, 3).map(humaniseTopic);
  const year = repo.created_at ? String(new Date(repo.created_at).getUTCFullYear()) : "";

  const blurb =
    repo.description ||
    "A public project from the index. The README has the details.";

  projects.push({
    repo: repo.name,
    title: repo.name,
    short: shorten(blurb),
    blurb,
    category: categoryFor(repo),
    tags: topics.length > 0 ? topics : repo.language ? [repo.language] : ["Repository"],
    status: "Public repo",
    statusTone: "repo",
    note: repo.language ?? "Source",
    layout: "list",
    order: 100 + index,
    year,
    accent: accentFor(repo.name),
    image: null,
    imageAlt: "",
    liveUrl: repo.homepage || null,
    sourceUrl: repo.html_url,
    curated: false,
    remote: remoteFor(repo),
  });
});

const output = {
  generatedAt: new Date().toISOString(),
  githubUser: config.githubUser,
  siteName: config.siteName,
  siteUrl: config.siteUrl,
  exclude: config.exclude,
  projects,
};

await writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");

console.log(
  `Wrote ${projects.length} projects (${projects.filter((p) => p.curated).length} curated, ` +
    `${projects.filter((p) => !p.curated).length} auto-discovered) to ${path.relative(root, outputPath)}.`,
);
