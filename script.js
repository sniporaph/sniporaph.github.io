(function () {
  var root = document.documentElement;
  root.classList.add("js");

  var nav = document.getElementById("site-nav");
  var navCheck = document.getElementById("nav-check");
  var filters = document.getElementById("channel-filters");
  var reel = document.getElementById("reel");
  var meta = document.getElementById("channel-meta");
  var prev = document.getElementById("reel-prev");
  var next = document.getElementById("reel-next");
  var active = "all";
  var channels = [];
  var minViews = 1000;
  var drag = { pointer: null, x: 0, left: 0, moved: false };
  var suppressClick = false;

  var MONEY = /\$|£|€|\bcpms?\b|\bpayouts?\b|\bearnings\b|\bincome\b|content rewards/i;
  var BRAND_LABEL = {
    superbullet: "Superbullet AI",
    roautomation: "RoAutomation AI",
    both: "Superbullet AI · RoAutomation AI"
  };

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

  function formatViews(count) {
    return count.toLocaleString("en-US") + " views";
  }

  function eligible(video) {
    return video
      && typeof video.views === "number"
      && video.views >= minViews
      && typeof video.id === "string"
      && /^[A-Za-z0-9_-]{6,}$/.test(video.id)
      && video.title
      && !MONEY.test(video.title);
  }

  function pool() {
    var items = [];
    var seen = {};
    channels.forEach(function (channel) {
      (channel.videos || []).forEach(function (video) {
        if (!eligible(video) || seen[video.id]) return;
        if (active === "ugc") {
          if (!BRAND_LABEL[video.brand]) return;
        } else if (active !== "all" && channel.id !== active) {
          return;
        }
        seen[video.id] = true;
        items.push({ channel: channel, video: video });
      });
    });
    items.sort(function (a, b) {
      if (b.video.views !== a.video.views) return b.video.views - a.video.views;
      return String(b.video.published || "").localeCompare(String(a.video.published || ""));
    });
    return items;
  }

  function renderMeta(count) {
    if (!meta) return;
    meta.textContent = "";
    var line = document.createElement("span");
    if (active === "ugc") {
      line.textContent = count + (count === 1 ? " Short" : " Shorts") + " made for Superbullet AI and RoAutomation AI, with 1,000 or more views, highest first.";
      meta.appendChild(line);
      return;
    }
    if (active === "all") {
      line.textContent = count + (count === 1 ? " Short" : " Shorts") + " with 1,000 or more views, highest first, across every channel.";
      meta.appendChild(line);
      return;
    }
    var channel = channels.filter(function (item) { return item.id === active; })[0];
    if (!channel) return;
    var bits = [channel.niche, channel.handle].filter(Boolean);
    line.textContent = count + (count === 1 ? " Short" : " Shorts") + " · " + bits.join(" · ") + " · sorted by views · ";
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

  function loadEmbed(frame, autoplay) {
    if (!frame || frame.dataset.loaded === "1") return;
    var id = frame.dataset.id;
    var title = frame.dataset.title || "YouTube Short";
    if (!id) return;
    frame.dataset.loaded = "1";
    var iframe = document.createElement("iframe");
    iframe.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + (autoplay ? "?autoplay=1" : "");
    iframe.title = title;
    iframe.loading = "lazy";
    iframe.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture");
    iframe.setAttribute("allowfullscreen", "");
    var poster = frame.querySelector(".clip-poster");
    if (poster) poster.hidden = true;
    frame.appendChild(iframe);
  }

  function renderReel() {
    if (!reel) return;
    reel.textContent = "";
    var items = pool();
    renderMeta(items.length);
    items.forEach(function (item, index) {
      var video = item.video;
      var card = document.createElement("article");
      card.className = "clip";
      card.dataset.brand = video.brand || "";
      var frame = document.createElement("div");
      frame.className = "clip-frame";
      frame.dataset.id = video.id;
      frame.dataset.title = video.title;

      var poster = document.createElement("button");
      poster.type = "button";
      poster.className = "clip-poster";
      poster.setAttribute("aria-label", "Play " + video.title + ", " + formatViews(video.views));
      var img = document.createElement("img");
      img.alt = "";
      img.width = 405;
      img.height = 720;
      img.decoding = "async";
      img.draggable = false;
      img.loading = index < 3 ? "eager" : "lazy";
      img.src = "https://i.ytimg.com/vi/" + encodeURIComponent(video.id) + "/hqdefault.jpg";
      var play = document.createElement("span");
      play.className = "play";
      play.setAttribute("aria-hidden", "true");
      poster.appendChild(img);
      poster.appendChild(play);
      poster.addEventListener("click", function () {
        if (suppressClick) return;
        loadEmbed(frame, true);
      });

      var ratio = document.createElement("span");
      ratio.className = "ratio";
      ratio.textContent = "9:16";
      var views = document.createElement("p");
      views.className = "clip-views";
      views.textContent = formatViews(video.views);
      frame.appendChild(poster);
      frame.appendChild(ratio);
      frame.appendChild(views);

      var title = document.createElement("span");
      title.className = "clip-title";
      title.textContent = video.title;
      var channel = document.createElement("span");
      channel.className = "clip-channel";
      channel.textContent = item.channel.name;
      card.appendChild(frame);
      card.appendChild(title);
      card.appendChild(channel);
      var count = document.createElement("p");
      count.className = "clip-count";
      count.textContent = formatViews(video.views);
      card.appendChild(count);
      if (BRAND_LABEL[video.brand]) {
        var brand = document.createElement("span");
        brand.className = "clip-brand";
        brand.textContent = BRAND_LABEL[video.brand];
        card.appendChild(brand);
      }
      reel.appendChild(card);
    });
    if (!items.length) {
      reel.textContent = active === "ugc"
        ? "No Superbullet AI or RoAutomation AI Shorts with 1,000 or more views yet."
        : "No Shorts with 1,000 or more views in this view yet.";
    }
    reel.scrollLeft = 0;
    window.requestAnimationFrame(syncArrows);
  }

  function renderFilters() {
    if (!filters) return;
    filters.textContent = "";
    var options = [{ id: "all", name: "All" }, { id: "ugc", name: "Superbullet AI x RoAutomation AI", ugc: true }];
    channels.forEach(function (channel) {
      options.push({ id: channel.id, name: channel.name });
    });
    options.forEach(function (option) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "filter" + (option.ugc ? " filter-ugc" : "") + (option.id === active ? " is-on" : "");
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", option.id === active ? "true" : "false");
      button.textContent = option.name;
      button.addEventListener("click", function () {
        active = option.id;
        renderFilters();
        renderReel();
      });
      filters.appendChild(button);
    });
  }

  function cardStep() {
    var card = reel.querySelector(".clip");
    if (!card) return Math.min(reel.clientWidth * 0.7, 240);
    var styles = window.getComputedStyle(reel);
    var gap = parseFloat(styles.columnGap || styles.gap) || 14;
    return card.getBoundingClientRect().width + gap;
  }

  function syncArrows() {
    if (!reel || !prev || !next) return;
    var max = reel.scrollWidth - reel.clientWidth;
    var idle = max <= 4;
    prev.disabled = idle || reel.scrollLeft <= 4;
    next.disabled = idle || reel.scrollLeft >= max - 4;
  }

  if (reel) {
    reel.addEventListener("scroll", syncArrows, { passive: true });
    window.addEventListener("resize", syncArrows);
    reel.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      reel.scrollBy({
        left: (event.key === "ArrowRight" ? 1 : -1) * cardStep(),
        behavior: reduce ? "auto" : "smooth"
      });
    });
    reel.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "touch" || event.button !== 0) return;
      drag.pointer = event.pointerId;
      drag.x = event.clientX;
      drag.left = reel.scrollLeft;
      drag.moved = false;
    });
    reel.addEventListener("pointermove", function (event) {
      if (drag.pointer !== event.pointerId) return;
      var dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 8) return;
      drag.moved = true;
      reel.classList.add("is-dragging");
      if (!reel.hasPointerCapture(event.pointerId)) reel.setPointerCapture(event.pointerId);
      reel.scrollLeft = drag.left - dx;
    });
    function endDrag(event) {
      if (drag.pointer !== event.pointerId) return;
      if (drag.moved) suppressClick = true;
      drag.pointer = null;
      drag.moved = false;
      reel.classList.remove("is-dragging");
    }
    reel.addEventListener("pointerup", endDrag);
    reel.addEventListener("pointercancel", endDrag);
    reel.addEventListener("click", function (event) {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }, true);
    if (prev) prev.addEventListener("click", function () {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      reel.scrollBy({ left: -cardStep(), behavior: reduce ? "auto" : "smooth" });
    });
    if (next) next.addEventListener("click", function () {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      reel.scrollBy({ left: cardStep(), behavior: reduce ? "auto" : "smooth" });
    });

    fetch("data/shorts.json")
      .then(function (response) {
        if (!response.ok) throw new Error("missing");
        return response.json();
      })
      .then(function (data) {
        channels = (data && data.channels) || [];
        if (typeof data.min_views === "number") minViews = data.min_views;
        renderFilters();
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
