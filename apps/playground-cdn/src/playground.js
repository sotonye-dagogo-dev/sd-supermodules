(function () {
  "use strict";

  var api = window.PlaygroundCdn;
  var data = window.PLAYGROUND_DATA || {
    houseAds: [],
    feedPosts: [],
    comments: [],
    products: [],
  };

  function element(id) {
    return document.getElementById(id);
  }

  function renderEvents() {
    var list = element("event-log");
    var count = element("event-count");
    if (!list) return;
    var events = api ? api.getEvents() : [];
    if (count) {
      count.textContent = "Local event log entries: " + events.length;
    }
    list.textContent = "";
    if (events.length === 0) {
      var empty = document.createElement("li");
      empty.textContent = "No events yet.";
      list.appendChild(empty);
      return;
    }
    for (var i = events.length - 1; i >= 0; i -= 1) {
      var event = events[i];
      var item = document.createElement("li");
      item.setAttribute("data-event-name", event.name);
      var title = document.createElement("strong");
      title.textContent = event.name;
      item.appendChild(title);
      item.appendChild(document.createTextNode(" " + event.source + " " + event.time));
      var detail = document.createElement("div");
      detail.textContent = event.detail;
      item.appendChild(detail);
      if (event.dedupeKey) {
        var key = document.createElement("div");
        key.textContent = "Key: " + event.dedupeKey;
        item.appendChild(key);
      }
      if (event.pageViewId) {
        var pageView = document.createElement("div");
        pageView.textContent = "Page view: " + event.pageViewId;
        item.appendChild(pageView);
      }
      list.appendChild(item);
    }
  }

  function updateStatus() {
    var state = api ? api.state : { consent: false, adBlock: false, networkMode: "fill" };
    var consentState = element("consent-state");
    if (consentState) {
      consentState.textContent = "Consent gate: " + (state.consent ? "open" : "closed");
    }
    var networkStatus = element("network-status");
    if (networkStatus) {
      var source = state.adBlock
        ? "ad-block house fallback"
        : state.networkMode === "no-fill"
          ? "network no fill, house fallback"
          : state.consent
            ? "local fake network unit"
            : "consent off, house fallback";
      networkStatus.textContent =
        "Local fake network unit. No real AdSense or Ad Manager script loads. Source: " +
        source +
        ".";
    }
    var pageView = element("current-page-view");
    if (pageView) {
      pageView.textContent = "Page view: " + window.location.pathname;
    }
  }

  function applyTheme() {
    var select = element("theme-select");
    var modeButton = element("mode-toggle");
    var theme = select ? select.value : "default";
    var mode = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.playgroundTheme = theme;
    document.documentElement.dataset.theme = mode;
    var summary = element("theme-status");
    if (summary) {
      summary.textContent = "Theme: " + theme + ", mode: " + mode + ".";
    }
    if (modeButton) {
      modeButton.textContent = mode === "light" ? "Switch to dark" : "Switch to light";
      modeButton.setAttribute("aria-pressed", String(mode === "dark"));
    }
  }

  function runAdsScript() {
    var slots = document.querySelectorAll("[data-sd-ad-slot]");
    for (var i = 0; i < slots.length; i += 1) {
      slots[i].textContent = "";
      slots[i].setAttribute("data-sd-ad-state", "loading");
    }
    var old = element("sd-ads-cdn-runtime");
    if (old && old.parentNode) {
      old.parentNode.removeChild(old);
    }
    var script = document.createElement("script");
    script.id = "sd-ads-cdn-runtime";
    script.src = "/sd-ads-cdn.js";
    script.async = false;
    document.body.appendChild(script);
  }

  function resetAll() {
    if (api) {
      api.resetState();
    }
    var consent = element("consent-toggle");
    if (consent) consent.checked = false;
    var adBlock = element("adblock-toggle");
    if (adBlock) adBlock.checked = false;
    var mode = element("network-mode");
    if (mode) mode.value = "fill";
    var themeSelect = element("theme-select");
    if (themeSelect) themeSelect.value = "default";
    document.documentElement.dataset.theme = "light";
    applyTheme();
    updateStatus();
    renderEvents();
    runAdsScript();
  }

  function wireControls() {
    var consent = element("consent-toggle");
    if (consent) {
      consent.checked = api ? api.state.consent : false;
      consent.addEventListener("change", function () {
        if (api) api.setConsent(consent.checked);
        updateStatus();
        runAdsScript();
      });
    }
    var adBlock = element("adblock-toggle");
    if (adBlock) {
      adBlock.checked = api ? api.state.adBlock : false;
      adBlock.addEventListener("change", function () {
        if (api) api.state.adBlock = adBlock.checked;
        updateStatus();
        runAdsScript();
      });
    }
    var networkMode = element("network-mode");
    if (networkMode) {
      networkMode.addEventListener("change", function () {
        if (api) api.state.networkMode = networkMode.value;
        updateStatus();
        runAdsScript();
      });
    }
    var themeSelect = element("theme-select");
    if (themeSelect) {
      themeSelect.addEventListener("change", applyTheme);
    }
    var modeButton = element("mode-toggle");
    if (modeButton) {
      modeButton.addEventListener("click", function () {
        document.documentElement.dataset.theme =
          document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        applyTheme();
      });
    }
    var runButton = element("run-fill-button");
    if (runButton) {
      runButton.addEventListener("click", function () {
        if (api) {
          api.addEvent({
            name: "playground.run_fill",
            source: "playground-cdn",
            detail: "Manual fill run requested for " + window.location.pathname,
          });
        }
        runAdsScript();
      });
    }
    var resetButton = element("reset-button");
    if (resetButton) {
      resetButton.addEventListener("click", resetAll);
    }
  }

  function renderSampleContent() {
    var blog = element("sample-blog");
    if (blog && data.feedPosts.length > 0) {
      var post = data.feedPosts[0];
      var heading = document.createElement("h2");
      heading.textContent = post.title;
      blog.appendChild(heading);
      var meta = document.createElement("p");
      meta.className = "pg-meta";
      meta.textContent = post.author + " " + post.authorHandle + " " + post.createdAt.slice(0, 10);
      blog.appendChild(meta);
      var body = document.createElement("p");
      body.textContent = post.body;
      blog.appendChild(body);
      var img = document.createElement("img");
      img.className = "pg-image";
      img.src = post.imagePath;
      img.alt = "Fake sample post illustration";
      blog.appendChild(img);
    }
    var feed = element("sample-feed");
    if (feed) {
      var total = Math.min(data.feedPosts.length, 2);
      for (var i = 0; i < total; i += 1) {
        var postItem = data.feedPosts[i];
        var article = document.createElement("article");
        article.className = "pg-card";
        var title = document.createElement("h2");
        title.textContent = postItem.title;
        article.appendChild(title);
        var postMeta = document.createElement("p");
        postMeta.className = "pg-meta";
        postMeta.textContent = postItem.author + " " + postItem.authorHandle;
        article.appendChild(postMeta);
        var postBody = document.createElement("p");
        postBody.textContent = postItem.body;
        article.appendChild(postBody);
        var postImage = document.createElement("img");
        postImage.className = "pg-image";
        postImage.src = postItem.imagePath;
        postImage.alt = "Fake sample post illustration";
        article.appendChild(postImage);
        if (i === 0) {
          var comments = data.comments.filter(function (comment) {
            return comment.postId === postItem.id;
          });
          if (comments.length > 0) {
            var comment = comments[0];
            var commentBox = document.createElement("div");
            commentBox.className = "pg-comment";
            var commentAuthor = document.createElement("p");
            commentAuthor.className = "pg-meta";
            commentAuthor.textContent = comment.author;
            commentBox.appendChild(commentAuthor);
            var commentBody = document.createElement("p");
            commentBody.textContent = comment.body;
            commentBox.appendChild(commentBody);
            article.appendChild(commentBox);
          }
        }
        feed.appendChild(article);
      }
    }
    var gallery = element("sample-gallery");
    if (gallery) {
      for (var j = 0; j < data.products.length; j += 1) {
        var product = data.products[j];
        var card = document.createElement("article");
        card.className = "pg-card";
        var image = document.createElement("img");
        image.className = "pg-image";
        image.src = product.imagePath;
        image.alt = "Fake product illustration for " + product.name;
        card.appendChild(image);
        var name = document.createElement("h2");
        name.textContent = product.name;
        card.appendChild(name);
        var description = document.createElement("p");
        description.textContent = product.description;
        card.appendChild(description);
        var price = document.createElement("p");
        price.className = "pg-meta";
        price.textContent = product.currency + " " + (product.priceMinor / 100).toFixed(2);
        card.appendChild(price);
        gallery.appendChild(card);
      }
    }
  }

  function startLayoutShiftMeter() {
    var meter = element("layout-shift-meter");
    if (!meter) return;
    if (typeof PerformanceObserver === "undefined") {
      meter.textContent = "Layout shift: unavailable (target under 0.1)";
      return;
    }
    var total = 0;
    meter.textContent = "Layout shift: 0.0000 (target under 0.1)";
    try {
      var observer = new PerformanceObserver(function (list) {
        var entries = list.getEntries();
        for (var i = 0; i < entries.length; i += 1) {
          var entry = entries[i];
          if (entry.hadRecentInput) continue;
          total += entry.value || 0;
          meter.textContent = "Layout shift: " + total.toFixed(4) + " (target under 0.1)";
        }
      });
      observer.observe({ type: "layout-shift", buffered: true });
    } catch {
      meter.textContent = "Layout shift: unavailable (target under 0.1)";
    }
  }

  document.addEventListener("click", function (event) {
    var target = event.target && event.target.closest ? event.target.closest(".pg-slot a") : null;
    if (!target) return;
    event.preventDefault();
    var slotElement = target.closest("[data-sd-ad-slot]");
    var slotId = slotElement ? slotElement.getAttribute("data-sd-ad-slot") : "unknown";
    if (api) {
      api.addEvent({
        name: "ad.click",
        source: "playground-cdn",
        detail: "Click recorded for slot " + slotId + " on " + window.location.pathname,
      });
    }
  });

  window.addEventListener("playground:event", renderEvents);
  wireControls();
  applyTheme();
  updateStatus();
  renderSampleContent();
  renderEvents();
  startLayoutShiftMeter();
})();
