(function () {
  var root = document.documentElement;
  root.classList.add("js");

  var nav = document.getElementById("site-nav");
  var navCheck = document.getElementById("nav-check");
  var sectionsRoot = document.getElementById("reel-sections");
  var channels = [];
  var minViews = 1000;
  var drag = { reel: null, pointer: null, x: 0, left: 0, moved: false };
  var suppressClick = false;

  var MONEY = /\$|£|€|\bcpms?\b|\bpayouts?\b|\bearnings\b|\bincome\b|content rewards/i;
  var BRAND_LABEL = {
    superbullet: "Superbullet AI",
    roautomation: "RoAutomation AI",
    both: "Superbullet AI · RoAutomation AI"
  };
  var SECTIONS = [
    { id: "superbullet", title: "Superbullet AI", brand: "superbullet", group: "ugc" },
    { id: "roautomation", title: "RoAutomation AI", brand: "roautomation", group: "ugc" },
    { id: "streamers", title: "Streamers", channelIds: ["daily-stream-cutz", "clipz-masturrz"] },
    { id: "podcasts", title: "Podcasts", channelIds: ["podcast-masters"] },
    { id: "movies", title: "Movies & Gaming", channelIds: ["box-office-clips"] },
    { id: "business", title: "Business", channelIds: ["cashcutz"] },
    { id: "grail", title: "Grail Quest PH", channelIds: ["grail-quest-ph"] }
  ];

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

  function byViews(a, b) {
    if (b.video.views !== a.video.views) return b.video.views - a.video.views;
    return String(b.video.published || "").localeCompare(String(a.video.published || ""));
  }

  function brandMatch(section, video) {
    if (!section.brand) return false;
    if (video.brand === "both") return section.brand === "superbullet" || section.brand === "roautomation";
    return video.brand === section.brand;
  }

  function clipsFor(section) {
    var items = [];
    var seen = {};
    var channelIds = section.channelIds || section.channel_ids || [];
    channels.forEach(function (channel) {
      var inGroup = channelIds.indexOf(channel.id) !== -1;
      (channel.videos || []).forEach(function (video) {
        if (!eligible(video) || seen[video.id]) return;
        if (section.brand) {
          if (!brandMatch(section, video)) return;
        } else if (!inGroup) {
          return;
        }
        seen[video.id] = true;
        items.push({ channel: channel, video: video });
      });
    });
    items.sort(byViews);
    return items;
  }

  function uniqueChannels(items, preferredIds) {
    var found = [];
    var seen = {};
    items.forEach(function (item) {
      if (seen[item.channel.id]) return;
      seen[item.channel.id] = true;
      found.push(item.channel);
    });
    if (!preferredIds) return found;
    found.sort(function (a, b) {
      return preferredIds.indexOf(a.id) - preferredIds.indexOf(b.id);
    });
    return found;
  }

  function externalLink(href, text) {
    var link = document.createElement("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = text;
    return link;
  }

  function fillChannelLinks(container, list) {
    list.forEach(function (channel, index) {
      if (index) container.appendChild(document.createTextNode(" · "));
      container.appendChild(externalLink(channel.url, channel.name));
      (channel.socials || []).forEach(function (social) {
        container.appendChild(document.createTextNode(" · "));
        container.appendChild(externalLink(social.url, social.label + " " + social.handle));
      });
    });
  }

  function arrowButton(direction) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "reel-arrow " + direction;
    button.setAttribute("aria-label", direction === "prev" ? "Previous clips" : "Next clips");
    button.disabled = true;
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "22");
    svg.setAttribute("height", "22");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", direction === "prev" ? "M14.5 5.5 8 12l6.5 6.5" : "M9.5 5.5 16 12l-6.5 6.5");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    button.appendChild(svg);
    return button;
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

  function makeCard(item, eager) {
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
    img.loading = eager ? "eager" : "lazy";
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
    var count = document.createElement("p");
    count.className = "clip-count";
    count.textContent = formatViews(video.views);
    card.appendChild(frame);
    card.appendChild(title);
    card.appendChild(channel);
    card.appendChild(count);
    if (BRAND_LABEL[video.brand]) {
      var brand = document.createElement("span");
      brand.className = "clip-brand";
      brand.textContent = BRAND_LABEL[video.brand];
      card.appendChild(brand);
    }
    return card;
  }

  function cardStep(reel) {
    var card = reel.querySelector(".clip");
    if (!card) return Math.min(reel.clientWidth * 0.7, 240);
    var styles = window.getComputedStyle(reel);
    var gap = parseFloat(styles.columnGap || styles.gap) || 14;
    return card.getBoundingClientRect().width + gap;
  }

  function bindCarousel(wrap) {
    var reel = wrap.querySelector(".reel");
    var prev = wrap.querySelector(".reel-arrow.prev");
    var next = wrap.querySelector(".reel-arrow.next");
    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function sync() {
      var max = reel.scrollWidth - reel.clientWidth;
      var idle = max <= 4;
      prev.disabled = idle || reel.scrollLeft <= 4;
      next.disabled = idle || reel.scrollLeft >= max - 4;
    }

    function scrollByCard(direction) {
      reel.scrollBy({
        left: direction * cardStep(reel),
        behavior: motion.matches ? "auto" : "smooth"
      });
    }

    reel.addEventListener("scroll", sync, { passive: true });
    reel.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      scrollByCard(event.key === "ArrowRight" ? 1 : -1);
    });
    prev.addEventListener("click", function () { scrollByCard(-1); });
    next.addEventListener("click", function () { scrollByCard(1); });
    reel.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "touch" || event.button !== 0) return;
      drag.reel = reel;
      drag.pointer = event.pointerId;
      drag.x = event.clientX;
      drag.left = reel.scrollLeft;
      drag.moved = false;
    });
    reel.addEventListener("pointermove", function (event) {
      if (drag.reel !== reel || drag.pointer !== event.pointerId) return;
      var dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 8) return;
      drag.moved = true;
      reel.classList.add("is-dragging");
      if (!reel.hasPointerCapture(event.pointerId)) reel.setPointerCapture(event.pointerId);
      reel.scrollLeft = drag.left - dx;
    });
    function endDrag(event) {
      if (drag.reel !== reel || drag.pointer !== event.pointerId) return;
      if (drag.moved) suppressClick = true;
      drag.reel = null;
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
    wrap._sync = sync;
    window.requestAnimationFrame(sync);
  }

  function renderSection(section, items, sectionIndex) {
    var block = document.createElement("section");
    block.className = "reel-section" + (section.group === "ugc" ? " is-ugc" : "");
    block.id = "reel-" + section.id;
    var head = document.createElement("div");
    head.className = "reel-head";
    var heading = document.createElement("h3");
    heading.textContent = section.title;
    var links = document.createElement("p");
    links.className = "reel-links";
    var linked = uniqueChannels(items, section.channelIds);
    fillChannelLinks(links, linked);
    var count = document.createElement("span");
    count.textContent = " · " + items.length + (items.length === 1 ? " Short" : " Shorts");
    links.appendChild(count);
    head.appendChild(heading);
    head.appendChild(links);

    var wrap = document.createElement("div");
    wrap.className = "reel-wrap";
    var prev = arrowButton("prev");
    var next = arrowButton("next");
    var reel = document.createElement("div");
    reel.className = "reel";
    reel.tabIndex = 0;
    reel.setAttribute("role", "region");
    reel.setAttribute("aria-roledescription", "carousel");
    reel.setAttribute("aria-label", section.title);
    items.forEach(function (item, index) {
      reel.appendChild(makeCard(item, sectionIndex === 0 && index < 3));
    });
    wrap.appendChild(prev);
    wrap.appendChild(reel);
    wrap.appendChild(next);
    block.appendChild(head);
    block.appendChild(wrap);
    bindCarousel(wrap);
    return block;
  }

  function activeSections(data) {
    var list = (data && Array.isArray(data.sections) && data.sections.length) ? data.sections : SECTIONS;
    return list.filter(function (section) {
      return section && section.id && section.id !== "roblox" && section.title !== "Roblox";
    }).map(function (section) {
      section.channelIds = section.channelIds || section.channel_ids || [];
      return section;
    });
  }

  function renderSections(data) {
    if (!sectionsRoot) return;
    sectionsRoot.textContent = "";
    sectionsRoot.className = "reel-sections";
    var feature = document.createElement("div");
    feature.className = "reel-feature";
    var shown = 0;
    var featureCount = 0;
    activeSections(data).forEach(function (section) {
      var items = clipsFor(section);
      if (!items.length) return;
      var block = renderSection(section, items, shown);
      if (section.group === "ugc") {
        feature.appendChild(block);
        featureCount += 1;
      } else if (featureCount && !feature.parentNode) {
        sectionsRoot.appendChild(feature);
        sectionsRoot.appendChild(block);
      } else {
        sectionsRoot.appendChild(block);
      }
      shown += 1;
    });
    if (featureCount && !feature.parentNode) sectionsRoot.insertBefore(feature, sectionsRoot.firstChild);
    if (!shown) {
      sectionsRoot.textContent = "No Shorts with 1,000 or more views yet.";
    }
  }

  window.addEventListener("resize", function () {
    if (!sectionsRoot) return;
    sectionsRoot.querySelectorAll(".reel-wrap").forEach(function (wrap) {
      if (wrap._sync) wrap._sync();
    });
  });

  if (sectionsRoot) {
    fetch("data/shorts.json")
      .then(function (response) {
        if (!response.ok) throw new Error("missing");
        return response.json();
      })
      .then(function (data) {
        channels = (data && data.channels) || [];
        if (typeof data.min_views === "number") minViews = data.min_views;
        renderSections(data);
      })
      .catch(function () {
        sectionsRoot.textContent = "Shorts could not be loaded from data/shorts.json.";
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
