import "@fontsource-variable/geist/wght.css";
import "@fontsource-variable/geist-mono/wght.css";
import "./style.css";

import snapshot from "./data/projects.json";

const root = document.documentElement;

const hiddenRepos = new Set(
  (snapshot.exclude ?? []).map((repo) => String(repo).toLowerCase()),
);

const accentPalette = ["#f2b45f", "#57c7d4", "#8ba6ff", "#9dffd8", "#ff8ea2", "#e2b8ff"];
const knownTones = new Set(["live", "build", "proto", "repo"]);
const knownLayouts = new Set(["feature", "portrait", "standard", "banner", "list"]);
const categories = ["Games", "Tools", "Experiments"];

let projects = (snapshot.projects ?? [])
  .filter((project) => !hiddenRepos.has(String(project.repo).toLowerCase()))
  .map((project) => ({
    ...project,
    tags: Array.isArray(project.tags) ? project.tags : [],
    gallery: Array.isArray(project.gallery) ? project.gallery : [],
  }))
  .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

let activeCategory = "All";
let lastSync = snapshot.generatedAt;
let liveRefreshComplete = false;

const projectGrid = document.querySelector("[data-project-grid]");
const filtersEl = document.querySelector("[data-filters]");
const indexRowsEl = document.querySelector("[data-index-rows]");
const indexCountEl = document.querySelector("[data-index-count]");
const syncNoteEl = document.querySelector("[data-sync-note]");
const syncFootnoteEl = document.querySelector("[data-sync]");
const header = document.querySelector("[data-header]");
const themeToggle = document.querySelector("[data-theme-toggle]");
const metaThemeColor = document.querySelector('meta[name="theme-color"]');
const navLinks = [...document.querySelectorAll("[data-nav]")];

const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character],
  );

function safeUrl(value) {
  if (!value) return null;

  try {
    const url = new URL(String(value), window.location.origin);
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    return null;
  }

  return null;
}

function safeAccent(value) {
  return /^#[0-9a-f]{3,8}$/i.test(String(value ?? "")) ? value : "var(--accent)";
}

function toneFor(project) {
  return knownTones.has(project.statusTone) ? project.statusTone : "repo";
}

function layoutFor(project) {
  return knownLayouts.has(project.layout) ? project.layout : "standard";
}

function projectUrl(project) {
  return safeUrl(project.liveUrl) || safeUrl(project.sourceUrl) || null;
}

function externalAttrs(url) {
  if (!url) return "";
  return `href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"`;
}

function arrowIcon() {
  return `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function initialsFor(title) {
  const words = String(title).trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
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

function formatCompact(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absolute = Math.abs(seconds);

  if (absolute < 45) return "now";
  if (absolute < 3600) return `${Math.round(absolute / 60)}m ago`;
  if (absolute < 86400) return `${Math.round(absolute / 3600)}h ago`;
  if (absolute < 604800) return `${Math.round(absolute / 86400)}d ago`;
  if (absolute < 2592000) return `${Math.round(absolute / 604800)}w ago`;

  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDate(value) {
  if (!value) return "a while ago";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "a while ago";

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function latestPush() {
  const timestamps = projects
    .map((project) => project.remote?.pushedAt)
    .filter(Boolean)
    .map((value) => new Date(value).getTime())
    .filter((value) => Number.isFinite(value));

  return timestamps.length > 0
    ? new Date(Math.max(...timestamps)).toISOString()
    : lastSync;
}

function updateStats() {
  const countEl = document.querySelector("[data-stat-projects]");
  const liveEl = document.querySelector("[data-stat-live]");
  const updatedEl = document.querySelector("[data-stat-updated]");

  const liveCount = projects.filter((project) => toneFor(project) === "live").length;

  if (countEl) countEl.textContent = String(projects.length);
  if (liveEl) liveEl.textContent = String(liveCount);
  if (updatedEl) updatedEl.textContent = formatCompact(latestPush());
}

function mediaMarkup(project, index) {
  const layout = layoutFor(project);
  const isBanner = layout === "banner";
  const gallery = project.gallery.filter((image) => safeUrl(image));
  const firstImage = safeUrl(project.image) || safeUrl(gallery[0]);
  const title = escapeHtml(project.title);

  let inner = "";

  if (isBanner && gallery.length >= 2) {
    const phoneImages = gallery.slice(0, 3);
    inner = `<div class="phone phone--one"><img src="${escapeHtml(safeUrl(phoneImages[0]))}" alt="${escapeHtml(project.imageAlt || `${project.title} preview`)}" loading="lazy" decoding="async" /></div>`;
    if (phoneImages[1]) {
      inner += `<div class="phone phone--two"><img src="${escapeHtml(safeUrl(phoneImages[1]))}" alt="" loading="lazy" decoding="async" /></div>`;
    }
    if (phoneImages[2]) {
      inner += `<div class="phone phone--three"><img src="${escapeHtml(safeUrl(phoneImages[2]))}" alt="" loading="lazy" decoding="async" /></div>`;
    }
  } else if (firstImage) {
    inner = `<img src="${escapeHtml(firstImage)}" alt="${escapeHtml(project.imageAlt || `${project.title} preview`)}" ${index === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />`;
  } else {
    const accent = safeAccent(project.accent);
    inner = `
      <div class="project__fallback" style="--fallback-accent: ${escapeHtml(accent)}" aria-hidden="true">
        <span>${escapeHtml(initialsFor(title))}</span>
      </div>
    `;
  }

  return `
    <div class="project__media${isBanner && gallery.length >= 2 ? " project__media--collage" : ""}">
      ${inner}
    </div>
  `;
}

function projectLinks(project) {
  const live = safeUrl(project.liveUrl);
  const source = safeUrl(project.sourceUrl);

  if (!source) return "";

  return `
    <div class="project__links">
      ${
        live
          ? `<a class="project__link" ${externalAttrs(live)} aria-label="Open ${escapeHtml(project.title)} live site"><span>Live</span>${arrowIcon()}</a>`
          : ""
      }
      <a class="project__link project__link--source" ${externalAttrs(source)} aria-label="Open ${escapeHtml(project.title)} source on GitHub"><span>Source</span>${arrowIcon()}</a>
    </div>
  `;
}

function cardMarkup(project, index) {
  const layout = layoutFor(project);
  const url = projectUrl(project);
  const tone = toneFor(project);
  const title = escapeHtml(project.title);
  const category = escapeHtml(project.category);
  const tags = project.tags
    .slice(0, 4)
    .map((tag) => `<li>${escapeHtml(tag)}</li>`)
    .join("");

  const heading = url
    ? `<h3><a class="project__card-link" ${externalAttrs(url)} aria-label="Open ${title} ${project.liveUrl ? "live site" : "source on GitHub"}">${title}</a></h3>`
    : `<h3>${title}</h3>`;

  return `
    <article class="project project--${layout}">
      ${mediaMarkup(project, index)}
      <div class="project__body">
        <div class="project__meta">
          <span class="project__category">${category}</span>
          <span class="project__status status--${tone}">${escapeHtml(project.status)}</span>
          ${project.note ? `<span class="project__note">${escapeHtml(project.note)}</span>` : ""}
        </div>

        ${heading}
        <p class="project__blurb">${escapeHtml(project.blurb)}</p>

        <div class="project__footer">
          <ul class="tag-list" aria-label="Technologies">${tags}</ul>
          ${projectLinks(project)}
        </div>
      </div>
    </article>
  `;
}

function renderGallery() {
  if (!projectGrid) return;

  const featured = projects
    .filter((project) => project.curated && layoutFor(project) !== "list")
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  projectGrid.innerHTML = featured.map(cardMarkup).join("");
}

function renderFilters() {
  if (!filtersEl) return;

  filtersEl.innerHTML = ["All", ...categories]
    .map(
      (category) => `
        <button
          class="filter${activeCategory === category ? " is-active" : ""}"
          type="button"
          data-filter="${escapeHtml(category)}"
          aria-pressed="${activeCategory === category}"
          aria-controls="project-index"
        >
          ${escapeHtml(category)}
        </button>
      `,
    )
    .join("");
}

function syncFilterState() {
  if (!filtersEl) return;

  for (const button of filtersEl.querySelectorAll("button[data-filter]")) {
    const active = button.dataset.filter === activeCategory;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

function indexThumbMarkup(project) {
  const preview = safeUrl(project.image) || safeUrl(project.gallery?.[0]);

  if (preview) {
    return `<span class="index-row__thumb"><img src="${escapeHtml(preview)}" alt="" loading="lazy" decoding="async" /></span>`;
  }

  return `
    <span class="index-row__thumb index-row__thumb--fallback" style="--thumb-accent: ${escapeHtml(safeAccent(project.accent))}" aria-hidden="true">
      ${escapeHtml(initialsFor(project.title))}
    </span>
  `;
}

function indexRowMarkup(project) {
  const url = projectUrl(project);
  const tone = toneFor(project);
  const category = categories.includes(project.category) ? project.category : "Experiments";
  const updated = formatCompact(project.remote?.pushedAt || project.remote?.createdAt);
  const title = escapeHtml(project.title);
  const summary = escapeHtml(project.short || shorten(project.blurb, 88));
  const linkLabel = project.liveUrl ? "live site" : "source on GitHub";
  const label = `${title}, ${category}, ${project.status}, updated ${updated}, opens ${linkLabel}`;

  return `
    <a
      class="index-row"
      ${externalAttrs(url)}
      data-category="${escapeHtml(category)}"
      aria-label="${escapeHtml(label)}"
    >
      <span class="index-row__project">
        ${indexThumbMarkup(project)}
        <span class="index-row__text">
          <span class="index-row__title">${title}</span>
          <span class="index-row__blurb">${summary}</span>
          <span class="index-row__mobile-meta">${escapeHtml(category)} · ${escapeHtml(updated)}</span>
        </span>
      </span>
      <span class="index-row__kind">${escapeHtml(category)}</span>
      <span class="index-row__status status--${tone}">${escapeHtml(project.status)}</span>
      <span class="index-row__updated">${escapeHtml(updated)}</span>
      <span class="index-row__arrow">${arrowIcon()}</span>
    </a>
  `;
}

function renderIndex() {
  if (!indexRowsEl) return;

  const timeFor = (project) => {
    const stamp = Date.parse(project.remote?.pushedAt || project.remote?.createdAt || "");
    return Number.isFinite(stamp) ? stamp : 0;
  };

  const sorted = [...projects].sort(
    (a, b) => timeFor(b) - timeFor(a) || (a.order ?? 999) - (b.order ?? 999),
  );

  indexRowsEl.innerHTML = sorted.map(indexRowMarkup).join("");
  applyFilter();
}

function applyFilter() {
  if (!indexRowsEl) return;

  const rows = [...indexRowsEl.querySelectorAll(".index-row")];
  let visible = 0;

  for (const row of rows) {
    const show = activeCategory === "All" || row.dataset.category === activeCategory;
    row.hidden = !show;
    if (show) visible += 1;
  }

  if (indexCountEl) {
    const noun = visible === 1 ? "project" : "projects";
    indexCountEl.textContent =
      activeCategory === "All"
        ? `${visible} ${noun}`
        : `${visible} ${noun} in ${activeCategory}`;
  }

  let empty = indexRowsEl.querySelector(".index-empty");
  if (visible === 0) {
    if (!empty) {
      empty = document.createElement("p");
      empty.className = "index-empty";
      empty.textContent = "No projects in this category yet.";
      indexRowsEl.append(empty);
    }
  } else if (empty) {
    empty.remove();
  }
}

function setSyncNote(text) {
  if (syncNoteEl) syncNoteEl.textContent = text;
}

function renderSyncNote(state = "static") {
  if (syncFootnoteEl) syncFootnoteEl.dataset.syncState = state;

  if (state === "live") {
    setSyncNote("Live from GitHub. Public repositories only.");
    return;
  }

  if (state === "offline") {
    setSyncNote(`GitHub is unavailable right now. Showing the saved copy from ${formatDate(lastSync)}.`);
    return;
  }

  setSyncNote(`Saved copy from ${formatDate(lastSync)}. Checking GitHub…`);
}

function remoteFor(repo) {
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

function inferCategory(repo) {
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

function accentFor(name) {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return accentPalette[hash % accentPalette.length];
}

function humaniseTopic(topic) {
  return String(topic)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function autoProject(repo, index) {
  const topics = (repo.topics ?? []).slice(0, 3).map(humaniseTopic);
  const year = repo.created_at ? String(new Date(repo.created_at).getUTCFullYear()) : "";
  const blurb =
    repo.description ||
    "A public project from the index. The README has the details.";

  return {
    repo: repo.name,
    title: repo.name,
    short: shorten(blurb),
    blurb,
    category: inferCategory(repo),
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
  };
}

async function refreshFromGitHub() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(
      `https://api.github.com/users/${encodeURIComponent(snapshot.githubUser || "wert-coder")}/repos?per_page=100&sort=pushed&direction=desc&type=public`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: controller.signal,
      },
    );

    if (!response.ok) throw new Error(`GitHub responded with ${response.status}`);

    const repos = await response.json();
    let changed = false;

    for (const repo of repos) {
      if (repo.private || repo.fork || repo.archived) continue;
      if (hiddenRepos.has(String(repo.name).toLowerCase())) continue;

      const existing = projects.find(
        (project) => String(project.repo).toLowerCase() === String(repo.name).toLowerCase(),
      );

      if (existing) {
        existing.remote = remoteFor(repo);
        if (!existing.liveUrl && repo.homepage) existing.liveUrl = repo.homepage;
        if (!existing.sourceUrl && repo.html_url) existing.sourceUrl = repo.html_url;
        changed = true;
      } else {
        projects.push(autoProject(repo, projects.length));
        changed = true;
      }
    }

    lastSync = new Date().toISOString();
    liveRefreshComplete = true;

    if (changed) {
      renderIndex();
      updateStats();
    }

    renderSyncNote("live");
  } catch {
    liveRefreshComplete = true;
    renderSyncNote("offline");
  } finally {
    window.clearTimeout(timeout);
    updateStats();
  }
}

/* Theme */

function syncThemeUI() {
  const theme = root.dataset.theme === "day" ? "day" : "night";
  const label = theme === "day" ? "Switch to dark mode" : "Switch to light mode";

  if (themeToggle) {
    themeToggle.setAttribute("aria-label", label);
    themeToggle.setAttribute("title", label);
  }

  if (metaThemeColor) {
    metaThemeColor.setAttribute("content", theme === "day" ? "#f2ede2" : "#0b0c0a");
  }
}

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const nextTheme = root.dataset.theme === "day" ? "night" : "day";
    root.dataset.theme = nextTheme;
    try {
      localStorage.setItem("wert-index-theme", nextTheme);
    } catch {
      // The theme still applies for this visit.
    }
    syncThemeUI();
  });
}

syncThemeUI();

/* Header state */

function updateHeader() {
  if (!header) return;
  header.classList.toggle("is-scrolled", window.scrollY > 8);
}

window.addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

/* Section navigation */

if (navLinks.length > 0 && "IntersectionObserver" in window) {
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);
  const visibleSections = new Set();

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visibleSections.add(entry.target.id);
        else visibleSections.delete(entry.target.id);
      }

      const current = ["work", "index", "about"].find((id) => visibleSections.has(id));

      for (const link of navLinks) {
        const active = link.dataset.nav === current;
        link.classList.toggle("is-current", active);
        if (active) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      }
    },
    { rootMargin: "-28% 0px -62% 0px", threshold: 0 },
  );

  for (const section of sections) sectionObserver.observe(section);
}

/* Index filters */

if (filtersEl) {
  filtersEl.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-filter]");
    if (!button) return;
    activeCategory = button.dataset.filter || "All";
    syncFilterState();
    applyFilter();
  });
}

/* Footer */

const yearEl = document.querySelector("[data-year]");
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

/* Initial paint */

renderGallery();
renderFilters();
renderIndex();
updateStats();
renderSyncNote();

/* Refresh metadata from GitHub after the static index has painted. */

window.setTimeout(() => {
  if (!liveRefreshComplete) refreshFromGitHub();
}, 700);
