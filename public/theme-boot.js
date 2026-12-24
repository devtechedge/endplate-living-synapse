(function () {
  var theme = "dark";
  try {
    var stored = window.localStorage.getItem("endplate-theme");
    if (stored === "light" || stored === "dark") theme = stored;
  } catch (error) {
    /* Storage can be blocked; the in-memory default still applies. */
  }
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme;
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "light" ? "#0e141a" : "#120b0c");
})();
