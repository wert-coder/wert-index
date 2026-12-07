// Apply the saved theme before paint so the page never flashes.
(() => {
  try {
    const saved = localStorage.getItem("wert-index-theme");
    if (saved === "day" || saved === "night") {
      document.documentElement.dataset.theme = saved;
    }
  } catch {
    // Storage can be unavailable in private browsing; the dark default is fine.
  }
})();
