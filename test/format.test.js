import test from "node:test";
import assert from "node:assert/strict";

import {
  accentFor,
  accentPalette,
  escapeHtml,
  formatCompact,
  formatDate,
  humaniseTopic,
  inferCategory,
  initialsFor,
  layoutFor,
  projectUrl,
  safeAccent,
  safeUrl,
  shorten,
  toneFor,
} from "../src/lib/format.js";

test("escapeHtml escapes markup and quotes", () => {
  assert.equal(
    escapeHtml(`<a href="x">Tom & 'Jerry'</a>`),
    "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#039;Jerry&#039;&lt;/a&gt;",
  );
  assert.equal(escapeHtml(null), "");
  assert.equal(escapeHtml(42), "42");
});

test("safeUrl accepts http(s) and resolves relative paths", () => {
  assert.equal(safeUrl("https://example.com/a?b=1"), "https://example.com/a?b=1");
  assert.equal(
    safeUrl("/media/globehunt.jpg", "https://index.example"),
    "https://index.example/media/globehunt.jpg",
  );
});

test("safeUrl rejects unsafe and empty values", () => {
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(safeUrl("data:text/html,hi"), null);
  assert.equal(safeUrl(""), null);
  assert.equal(safeUrl(null), null);
  assert.equal(safeUrl(undefined), null);
});

test("safeAccent only allows hex colours", () => {
  assert.equal(safeAccent("#ffb45c"), "#ffb45c");
  assert.equal(safeAccent("#abc"), "#abc");
  assert.equal(safeAccent("red"), "var(--accent)");
  assert.equal(safeAccent("url(x)"), "var(--accent)");
  assert.equal(safeAccent(undefined), "var(--accent)");
});

test("toneFor and layoutFor fall back for unknown values", () => {
  assert.equal(toneFor({ statusTone: "live" }), "live");
  assert.equal(toneFor({ statusTone: "shipped" }), "repo");
  assert.equal(toneFor({}), "repo");

  assert.equal(layoutFor({ layout: "banner" }), "banner");
  assert.equal(layoutFor({ layout: "mosaic" }), "standard");
});

test("projectUrl prefers the live url and falls back to the source url", () => {
  assert.equal(
    projectUrl({ liveUrl: "https://live.example", sourceUrl: "https://source.example" }),
    "https://live.example/",
  );
  assert.equal(
    projectUrl({ liveUrl: "javascript:alert(1)", sourceUrl: "https://source.example" }),
    "https://source.example/",
  );
  assert.equal(projectUrl({ liveUrl: "", sourceUrl: "javascript:alert(1)" }), null);
  assert.equal(projectUrl({}), null);
});

test("initialsFor takes up to two words", () => {
  assert.equal(initialsFor("GlobeHunt"), "GL");
  assert.equal(initialsFor("Wert Index"), "WI");
  assert.equal(initialsFor("Memory Mirror App"), "MM");
});

test("shorten keeps short text and picks a complete first sentence", () => {
  assert.equal(shorten("A small project."), "A small project.");
  assert.equal(
    shorten(
      "This is a sentence that is long enough to be kept. And here is another sentence that pushes the total well over the limit.",
    ),
    "This is a sentence that is long enough to be kept.",
  );
});

test("shorten truncates at a word boundary with an ellipsis", () => {
  const text =
    "alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango";
  const result = shorten(text);
  assert.ok(result.endsWith("…"));
  assert.ok(result.length <= 93, `unexpected length: ${result.length}`);
  assert.ok(!result.includes("  "));
  assert.ok(text.startsWith(result.slice(0, -1)));
});

test("formatCompact formats recent timestamps relative to now", () => {
  const now = Date.UTC(2026, 11, 16, 12, 0, 0);
  const ago = (seconds) => now - seconds * 1000;

  assert.equal(formatCompact(ago(10), now), "now");
  assert.equal(formatCompact(ago(5 * 60), now), "5m ago");
  assert.equal(formatCompact(ago(3 * 3600), now), "3h ago");
  assert.equal(formatCompact(ago(2 * 86400), now), "2d ago");
  assert.equal(formatCompact(ago(14 * 86400), now), "2w ago");
  assert.equal(formatCompact(ago(60 * 86400), now), "Oct 2026");
});

test("formatCompact and formatDate reject missing or invalid dates", () => {
  assert.equal(formatCompact(undefined), "—");
  assert.equal(formatCompact("not a date"), "—");
  assert.equal(formatDate(undefined), "a while ago");
  assert.equal(formatDate("not a date"), "a while ago");
  assert.equal(formatDate(Date.UTC(2026, 11, 9, 12, 0, 0)), "Dec 9, 2026");
});

test("inferCategory matches game, tool, and fallback signals", () => {
  assert.equal(
    inferCategory({ name: "sodium", description: "An open-world crime sandbox", topics: ["godot"] }),
    "Games",
  );
  assert.equal(
    inferCategory({ name: "transmute", description: "A file converter", topics: [] }),
    "Tools",
  );
  assert.equal(
    inferCategory({ name: "memorymirror", description: "A calm companion", topics: [] }),
    "Experiments",
  );
});

test("accentFor is stable and stays inside the palette", () => {
  assert.equal(accentFor("globehunt"), accentFor("globehunt"));
  assert.ok(accentPalette.includes(accentFor("globehunt")));
  assert.ok(accentPalette.includes(accentFor("wert-index")));
});

test("humaniseTopic turns slugs into title case", () => {
  assert.equal(humaniseTopic("offline-first"), "Offline First");
  assert.equal(humaniseTopic("on_device_ml"), "On Device Ml");
  assert.equal(humaniseTopic("pwa"), "Pwa");
});
