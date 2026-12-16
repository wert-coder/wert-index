export const accentPalette = [
  "#f2b45f",
  "#57c7d4",
  "#8ba6ff",
  "#9dffd8",
  "#ff8ea2",
  "#e2b8ff",
];

const knownTones = new Set(["live", "build", "proto", "repo"]);
const knownLayouts = new Set(["feature", "portrait", "standard", "banner", "list"]);

export const escapeHtml = (value) =>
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

export function safeUrl(value, base) {
  if (!value) return null;

  try {
    const origin = base ?? globalThis.location?.origin ?? "http://localhost";
    const url = new URL(String(value), origin);
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    return null;
  }

  return null;
}

export function safeAccent(value) {
  return /^#[0-9a-f]{3,8}$/i.test(String(value ?? "")) ? value : "var(--accent)";
}

export function toneFor(project) {
  return knownTones.has(project.statusTone) ? project.statusTone : "repo";
}

export function layoutFor(project) {
  return knownLayouts.has(project.layout) ? project.layout : "standard";
}

export function projectUrl(project) {
  return safeUrl(project.liveUrl) || safeUrl(project.sourceUrl) || null;
}

export function initialsFor(title) {
  const words = String(title).trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

export function shorten(text, limit = 92) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;

  const sentence = clean.match(/^.+?[.!?](?=\s|$)/)?.[0];
  if (sentence && sentence.length >= 40 && sentence.length <= limit) return sentence;

  const cut = clean.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 40 ? lastSpace : limit).replace(/[,.;:!?-]+$/, "")}…`;
}

export function formatCompact(value, now = Date.now()) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const seconds = Math.round((date.getTime() - now) / 1000);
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

export function formatDate(value) {
  if (!value) return "a while ago";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "a while ago";

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function inferCategory(repo) {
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

export function accentFor(name) {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return accentPalette[hash % accentPalette.length];
}

export function humaniseTopic(topic) {
  return String(topic)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
