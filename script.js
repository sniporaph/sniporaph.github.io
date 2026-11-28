(function () {
  var root = document.documentElement;
  root.classList.add("js");

  var nav = document.getElementById("site-nav");
  var navCheck = document.getElementById("nav-check");
  var filters = document.getElementById("channel-filters");
  var reel = document.getElementById("reel");
  var meta = document.getElementById("channel-meta");
  var active = "all";
  var channels = [];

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

  function visibleVideos(channel) {
    var videos = channel.videos || [];
    if (active === "all") {
      return videos.slice(0, 2);
    }
    return videos.slice(0, 4);
  }

  function renderMeta() {
    if (!meta) return;
    if (active === "all") {
      meta.textContent = "Two latest Shorts from each channel. Pick a channel for a closer set.";
      return;
    }
    var channel = channels.filter(function (item) { return item.id === active; })[0];
    if (!channel) {
      meta.textContent = "";
      return;
    }
    var bits = [channel.niche, channel.handle].filter(Boolean);
    meta.textContent = "";
    var line = document.createElement("span");
    line.textContent = bits.join(" · ") + " · ";
    meta.appendChild(line);
    var link = document.createElement("a");
    link.href = channel.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "YouTube channel";
    meta.appendChild(link);
    (channel.socials || []).forEach(function (social) {
      meta.appendChild(document.createTextNode(" · "));
      var socialLink = document.createElement("a");
      socialLink.href = social.url;
      socialLink.target = "_blank";
      socialLink.rel = "noopener noreferrer";
      socialLink.textContent = social.label + " " + social.handle;
      meta.appendChild(socialLink);
    });
  }

  function renderReel() {
    if (!reel) return;
    reel.textContent = "";
    var chosen = active === "all" ? channels : channels.filter(function (item) { return item.id === active; });
    chosen.forEach(function (channel) {
      visibleVideos(channel).forEach(function (video) {
        var card = document.createElement("article");
        card.className = "clip";
        var frame = document.createElement("div");
        frame.className = "clip-frame";
        var iframe = document.createElement("iframe");
        iframe.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(video.id);
        iframe.title = video.title;
        iframe.loading = "lazy";
        iframe.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share");
        iframe.setAttribute("allowfullscreen", "");
        frame.appendChild(iframe);
        var title = document.createElement("span");
        title.className = "clip-title";
        title.textContent = channel.name + " — " + video.title;
        card.appendChild(frame);
        card.appendChild(title);
        reel.appendChild(card);
      });
    });
    if (!reel.children.length) {
      reel.textContent = "No Shorts in this view yet.";
    }
  }

  function renderFilters() {
    if (!filters) return;
    filters.textContent = "";
    var options = [{ id: "all", name: "All" }].concat(channels.map(function (channel) {
      return { id: channel.id, name: channel.name };
    }));
    options.forEach(function (option) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "filter" + (option.id === active ? " is-on" : "");
      button.textContent = option.name;
      button.setAttribute("aria-pressed", option.id === active ? "true" : "false");
      button.addEventListener("click", function () {
        active = option.id;
        renderFilters();
        renderMeta();
        renderReel();
      });
      filters.appendChild(button);
    });
  }

  if (reel) {
    fetch("data/shorts.json")
      .then(function (response) {
        if (!response.ok) throw new Error("missing");
        return response.json();
      })
      .then(function (data) {
        channels = (data && data.channels) || [];
        renderFilters();
        renderMeta();
        renderReel();
      })
      .catch(function () {
        reel.textContent = "Shorts could not be loaded from data/shorts.json.";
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
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

  nodes.forEach(function (node) { watcher.observe(node); });
})();
