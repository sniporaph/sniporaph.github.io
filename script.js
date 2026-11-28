(function () {
  var root = document.documentElement;
  root.classList.add("js");

  var nav = document.getElementById("site-nav");
  var navCheck = document.getElementById("nav-check");

  function onScroll() {
    if (!nav) return;
    nav.classList.toggle("is-scrolled", window.scrollY > 6);
  }

  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  if (navCheck) {
    document.querySelectorAll("#site-links a").forEach(function (link) {
      link.addEventListener("click", function () {
        navCheck.checked = false;
      });
    });
  }

  var nodes = document.querySelectorAll(".reveal");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) {
    nodes.forEach(function (node) { node.classList.add("in"); });
    return;
  }

  var watcher = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      watcher.unobserve(entry.target);
    });
  }, { threshold: 0.16, rootMargin: "0px 0px -8% 0px" });

  nodes.forEach(function (node) { watcher.observe(node); });
})();
