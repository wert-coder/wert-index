// Apply the saved theme before paint so the page never flashes.
(() => {
  try {
    const saved = localStorage.getItem("small-hours-theme");
    if (saved === "day" || saved === "night") {
      document.documentElement.dataset.theme = saved;
    }
  } catch {
    // Storage can be unavailable in private browsing; the default is fine.
  }
  document.documentElement.classList.add("js");
})();
