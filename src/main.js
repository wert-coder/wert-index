import "@fontsource-variable/manrope/wght.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";

import shelf from "./data/projects.json";

const root = document.documentElement;
const body = document.body;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

const hiddenRepos = new Set(
  (shelf.exclude ?? []).map((repo) => String(repo).toLowerCase()),
);

const accentPalette = ["#d7ff64", "#ffb45c", "#8ba6ff", "#9dffd8", "#ff8ea2", "#e2b8ff"];
const knownTones = new Set(["live", "build", "proto", "repo"]);
const knownLayouts = new Set(["feature", "portrait", "standard", "banner", "list"]);
const categories = ["Games", "Tools", "Experiments"];

let projects = (shelf.projects ?? [])
  .filter((project) => !hiddenRepos.has(String(project.repo).toLowerCase()))
  .map((project) => ({
    ...project,
    tags: Array.isArray(project.tags) ? project.tags : [],
    gallery: Array.isArray(project.gallery) ? project.gallery : [],
  }))
  .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

let activeCategory = "All";
let lastSync = shelf.generatedAt;
let liveRefreshComplete = false;

const projectGrid = document.querySelector("[data-project-grid]");
const filtersEl = document.querySelector("[data-filters]");
const indexRowsEl = document.querySelector("[data-index-rows]");
const indexCountEl = document.querySelector("[data-index-count]");
const syncNoteEl = document.querySelector("[data-sync-note]");
const hoverPreview = document.querySelector("[data-hover-preview]");
const hoverImage = document.querySelector("[data-hover-image]");
const header = document.querySelector("[data-header]");
const themeToggle = document.querySelector("[data-theme-toggle]");
const themeLabel = document.querySelector("[data-theme-label]");
const metaThemeColor = document.querySelector('meta[name="theme-color"]');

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
  return /^#[0-9a-f]{3,8}$/i.test(String(value ?? "")) ? value : "#d7ff64";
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

function padNumber(value) {
  return String(value).padStart(2, "0");
}

function formatRelative(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absolute = Math.abs(seconds);

  if (absolute < 45) return "just now";

  const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (absolute < 3600) return relative.format(Math.round(seconds / 60), "minute");
  if (absolute < 86400) return relative.format(Math.round(seconds / 3600), "hour");
  if (absolute < 604800) return relative.format(Math.round(seconds / 86400), "day");
  if (absolute < 2592000) return relative.format(Math.round(seconds / 604800), "week");

  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
  }).format(date);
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
    .filter((project) => !project.self)
    .map((project) => project.remote?.pushedAt)
    .filter(Boolean)
    .map((value) => new Date(value).getTime())
    .filter((value) => Number.isFinite(value));

  return timestamps.length > 0 ? new Date(Math.max(...timestamps)).toISOString() : lastSync;
}

function updateStats() {
  const publicCount = projects.length;
  const liveCount = projects.filter((project) => safeUrl(project.liveUrl)).length;

  const countEl = document.querySelector("[data-stat-projects]");
  const liveEl = document.querySelector("[data-stat-live]");
  const updatedEl = document.querySelector("[data-stat-updated]");

  if (countEl) countEl.textContent = padNumber(publicCount);
  if (liveEl) liveEl.textContent = padNumber(liveCount);
  if (updatedEl) updatedEl.textContent = formatCompact(latestPush());
}

function mediaMarkup(project, index, url) {
  const layout = layoutFor(project);
  const accent = safeAccent(project.accent);
  const isBanner = layout === "banner";
  const gallery = project.gallery.filter((image) => safeUrl(image));
  const firstImage = safeUrl(project.image) || safeUrl(gallery[0]);
  const title = escapeHtml(project.title);
  const tag = url ? "a" : "div";
  const attrs = url
    ? `${externalAttrs(url)} aria-label="Open ${title}${project.liveUrl ? " live site" : " source"}"`
    : "";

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
    inner = `
      <div class="project__fallback" style="--fallback-accent: ${escapeHtml(accent)}" aria-hidden="true">
        <span>${escapeHtml(project.title.slice(0, 2).toUpperCase())}</span>
      </div>
    `;
  }

  return `
    <${tag} class="project__media${isBanner && gallery.length >= 2 ? " project__media--collage" : ""}" ${attrs}>
      ${inner}
      <span class="project__number">${padNumber(index + 1)}</span>
      <span class="project__media-kind">${escapeHtml(project.category)}</span>
      <span class="project__open">
        ${project.liveUrl ? "Visit live" : "View source"}
        ${arrowIcon()}
      </span>
    </${tag}>
  `;
}

function projectLinks(project) {
  const live = safeUrl(project.liveUrl);
  const source = safeUrl(project.sourceUrl);

  if (!live && !source) return "";

  return `
    <div class="project__links">
      ${
        live
          ? `<a class="project__link project__link--primary" ${externalAttrs(live)} aria-label="Open ${escapeHtml(project.title)} live site"><span>Live</span>${arrowIcon()}</a>`
          : ""
      }
      ${
        source
          ? `<a class="project__link" ${externalAttrs(source)} aria-label="Open ${escapeHtml(project.title)} source on GitHub"><span>Source</span>${arrowIcon()}</a>`
          : ""
      }
    </div>
  `;
}

function cardMarkup(project, index) {
  const layout = layoutFor(project);
  const accent = safeAccent(project.accent);
  const url = projectUrl(project);
  const tone = toneFor(project);
  const title = escapeHtml(project.title);
  const category = escapeHtml(project.category);
  const tags = project.tags
    .slice(0, 4)
    .map((tag) => `<li>${escapeHtml(tag)}</li>`)
    .join("");

  return `
    <article
      class="project project--${layout}"
      data-reveal
      style="--card-accent: ${escapeHtml(accent)}; --reveal-delay: ${index * 65}ms"
    >
      ${mediaMarkup(project, index, url)}
      <div class="project__body">
        <div class="project__meta">
          <span class="project__category">${category}</span>
          <span class="project__meta-sep" aria-hidden="true"></span>
          <span class="project__status status--${tone}">${escapeHtml(project.status)}</span>
          ${project.note ? `<span class="project__note">${escapeHtml(project.note)}</span>` : ""}
        </div>

        <h3><a ${url ? externalAttrs(url) : ""} aria-label="Open ${title}">${title}</a></h3>
        <p class="project__blurb">${escapeHtml(project.blurb)}</p>

        <div class="project__footer">
          <ul class="tag-list" aria-label="Project technologies">${tags}</ul>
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
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, 5);

  projectGrid.innerHTML = featured.map(cardMarkup).join("");
  observeReveals(projectGrid);
}

function categoryCounts() {
  const counts = new Map([["All", projects.length]]);
  for (const category of categories) {
    counts.set(category, 0);
  }

  for (const project of projects) {
    const category = categories.includes(project.category) ? project.category : "Experiments";
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }

  return counts;
}

function renderFilters() {
  if (!filtersEl) return;
  const counts = categoryCounts();

  filtersEl.innerHTML = ["All", ...categories]
    .map((category) => {
      const count = counts.get(category) ?? 0;
      return `
        <button
          class="filter${activeCategory === category ? " is-active" : ""}"
          type="button"
          data-filter="${escapeHtml(category)}"
          aria-pressed="${activeCategory === category}"
        >
          ${escapeHtml(category)}
          <span class="filter__count">${padNumber(count)}</span>
        </button>
      `;
    })
    .join("");
}

function indexRowMarkup(project, index) {
  const url = projectUrl(project);
  const tone = toneFor(project);
  const accent = safeAccent(project.accent);
  const preview = safeUrl(project.image) || safeUrl(project.gallery?.[0]);
  const category = categories.includes(project.category) ? project.category : "Experiments";
  const updated = formatRelative(project.remote?.pushedAt || project.remote?.createdAt);
  const title = escapeHtml(project.title);
  const blurb = escapeHtml(project.blurb);
  const linkLabel = project.liveUrl ? "live site" : "source";

  return `
    <a
      class="index-row"
      ${externalAttrs(url)}
      data-category="${escapeHtml(category)}"
      ${preview ? `data-preview="${escapeHtml(preview)}"` : ""}
      style="--row-accent: ${escapeHtml(accent)}"
      aria-label="${title} — open ${linkLabel}"
    >
      <span class="index-row__num">${padNumber(index + 1)}</span>
      <span class="index-row__project">
        <span class="index-row__title">${title}</span>
        <span class="index-row__blurb">${blurb}</span>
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

  const sorted = [...projects].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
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
    indexCountEl.textContent = `${padNumber(visible)} ${visible === 1 ? "project" : "projects"} · ${
      activeCategory === "All" ? "everything" : activeCategory.toLowerCase()
    }`;
  }

  let empty = indexRowsEl.querySelector(".index-empty");
  if (visible === 0) {
    if (!empty) {
      empty = document.createElement("p");
      empty.className = "index-empty";
      empty.textContent = "This drawer is empty for now. Check back after the next build.";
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
  if (state === "live") {
    setSyncNote("Live from GitHub · public repositories only");
    return;
  }

  if (state === "offline") {
    setSyncNote(`Showing the saved shelf from ${formatDate(lastSync)} · GitHub was unavailable`);
    return;
  }

  setSyncNote(`Shelf snapshot from ${formatDate(lastSync)} · checking GitHub…`);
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

  return {
    repo: repo.name,
    title: repo.name,
    blurb:
      repo.description ||
      "A public experiment from the Small Hours shelf. The README has the details.",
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
      `https://api.github.com/users/${encodeURIComponent(shelf.githubUser || "wert-coder")}/repos?per_page=100&sort=pushed&direction=desc&type=public`,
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
    let added = 0;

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
        added += 1;
        changed = true;
      }
    }

    lastSync = new Date().toISOString();
    liveRefreshComplete = true;

    if (changed) {
      renderFilters();
      renderIndex();
      updateStats();
    }

    renderSyncNote("live");

    if (added > 0) {
      // New public repos are appended to the index; the curated shelf stays curated.
      renderFilters();
      renderIndex();
    }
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
  if (themeToggle) {
    themeToggle.setAttribute(
      "aria-label",
      theme === "day" ? "Switch to after-dark mode" : "Switch to daylight mode",
    );
  }
  if (themeLabel) {
    themeLabel.textContent = theme === "day" ? "After dark" : "Daylight";
  }
  if (metaThemeColor) {
    metaThemeColor.setAttribute("content", theme === "day" ? "#f3efe5" : "#0c0d0b");
  }
}

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const nextTheme = root.dataset.theme === "day" ? "night" : "day";
    root.dataset.theme = nextTheme;
    try {
      localStorage.setItem("small-hours-theme", nextTheme);
    } catch {
      // Theme still applies for this visit.
    }
    syncThemeUI();
  });
}

syncThemeUI();

/* Header state */

function updateHeader() {
  if (!header) return;
  header.classList.toggle("is-scrolled", window.scrollY > 16);
}

window.addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

/* Reveal on scroll */

let revealObserver;
if (!reducedMotion.matches && "IntersectionObserver" in window) {
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        revealObserver.unobserve(entry.target);
      }
    },
    { threshold: 0.08, rootMargin: "0px 0px -5% 0px" },
  );
}

function observeReveals(scope = document) {
  const elements = scope.querySelectorAll("[data-reveal]:not(.is-revealed)");

  if (!revealObserver) {
    for (const element of elements) element.classList.add("is-revealed");
    return;
  }

  for (const element of elements) revealObserver.observe(element);
}

/* Index filters and previews */

if (filtersEl) {
  filtersEl.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-filter]");
    if (!button) return;
    activeCategory = button.dataset.filter || "All";
    renderFilters();
    applyFilter();
  });
}

function movePreview(event) {
  if (!hoverPreview || !finePointer.matches) return;
  const width = 246;
  const height = 152;
  const left = Math.min(Math.max(event.clientX + 24, 12), window.innerWidth - width - 12);
  const top = Math.min(Math.max(event.clientY - height / 2, 12), window.innerHeight - height - 12);
  hoverPreview.style.left = `${left}px`;
  hoverPreview.style.top = `${top}px`;
}

if (indexRowsEl && hoverPreview && hoverImage) {
  indexRowsEl.addEventListener("pointerover", (event) => {
    if (!finePointer.matches) return;
    const row = event.target.closest(".index-row");
    const preview = safeUrl(row?.dataset.preview);
    if (!row || !preview) return;
    hoverImage.src = preview;
    hoverPreview.classList.add("is-active");
    movePreview(event);
  });

  indexRowsEl.addEventListener("pointermove", (event) => {
    if (hoverPreview.classList.contains("is-active")) movePreview(event);
  });

  indexRowsEl.addEventListener("pointerleave", () => {
    hoverPreview.classList.remove("is-active");
  });

  window.addEventListener(
    "scroll",
    () => hoverPreview.classList.remove("is-active"),
    { passive: true },
  );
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
observeReveals();

/* Refresh metadata from GitHub after the static shelf has painted. */

window.setTimeout(() => {
  if (!liveRefreshComplete) refreshFromGitHub();
}, 700);
