(function () {
  try {
    localStorage.removeItem("portfolio-theme");
  } catch (e) {}
  document.documentElement.setAttribute("data-theme", "light");
})();
