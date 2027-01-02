(function () {
  "use strict";

  var state = {
    consent: readCookie("cookieConsent") === "true",
    adBlock: false,
    networkMode: "fill",
    pageViewId: window.location ? window.location.pathname : "/",
    events: [],
    impressionKeys: {},
    counter: 0,
  };

  function readCookie(name) {
    var parts = String(document.cookie || "").split(";");
    for (var i = 0; i < parts.length; i += 1) {
      var pair = parts[i].trim().split("=");
      if (pair[0] === name) {
        try {
          return decodeURIComponent(pair.slice(1).join("="));
        } catch {
          return "";
        }
      }
    }
    return "";
  }

  function setConsentCookie(value) {
    if (value) {
      document.cookie = "cookieConsent=true; path=/; SameSite=Lax";
    } else {
      document.cookie = "cookieConsent=; Max-Age=0; path=/; SameSite=Lax";
    }
  }

  function addEvent(event) {
    state.counter += 1;
    var record = {
      id: "event-" + state.counter,
      time: new Date().toISOString(),
      name: event.name || "event",
      source: event.source || "playground-cdn",
      detail: event.detail || "",
      dedupeKey: event.dedupeKey || "",
      pageViewId: event.pageViewId || state.pageViewId,
    };
    state.events.push(record);
    if (state.events.length > 200) {
      state.events.shift();
    }
    window.dispatchEvent(new CustomEvent("playground:event", { detail: record }));
    return record;
  }

  function houseAdFor(slot) {
    var data = window.PLAYGROUND_DATA || { houseAds: [] };
    var record = null;
    for (var i = 0; i < data.houseAds.length; i += 1) {
      if (data.houseAds[i].slotId === slot.placement) {
        record = data.houseAds[i];
        break;
      }
    }
    if (!record && data.houseAds.length > 0) {
      record = data.houseAds[0];
    }
    if (!record) {
      return null;
    }
    return {
      id: record.id,
      provider: "house",
      slotId: slot.id,
      placement: slot.placement,
      label: "Sponsored",
      sponsored: true,
      reservedSize: { minHeight: slot.sizeHints ? slot.sizeHints.minHeight : 250 },
      creative: {
        type: record.creativeType,
        headline: record.headline,
        body: record.body,
        url: record.creativeUrl,
        altText: record.altText,
      },
      targetUrl: record.targetUrl,
    };
  }

  function networkAdFor(slot) {
    return {
      id: "fake-network-" + slot.placement,
      provider: "fake-network",
      slotId: slot.id,
      placement: slot.placement,
      label: "Sponsored",
      sponsored: true,
      reservedSize: { height: 220 },
      creative: {
        type: "text",
        headline: "Fake network ad (stand-in for AdSense)",
        body: "Local fake network creative. No real ad script loads.",
      },
      network: {
        kind: "adsense",
        clientId: "ca-test-fake",
        adUnit: "playground-fake-unit",
        format: "responsive",
      },
      script: { src: "/fake-network-ad.js" },
    };
  }

  function handleFill(body) {
    var slot = body && body.slot ? body.slot : { id: "unknown", placement: "feed_post" };
    var placement = slot.placement || "feed_post";
    var source = "house";
    var reason = "house_fallback";
    var ad = null;
    if (state.adBlock) {
      reason = "ad_block_house_fallback";
    } else if (state.networkMode === "no-fill") {
      reason = "network_no_fill";
    } else if (!readCookie("cookieConsent") || !state.consent) {
      reason = "consent_gate_house_fallback";
    } else {
      source = "fake-network";
      reason = "network_fill";
      ad = networkAdFor(slot);
    }
    if (!ad) {
      ad = houseAdFor(slot);
    }
    addEvent({
      name: "ad.fill",
      source: "playground-cdn",
      detail: placement + " filled by " + source + " (" + reason + ")",
    });
    if (!ad) {
      return { state: "empty", reason: "all_failed", ad: null };
    }
    return { state: "filled", reason: reason, source: source, ad: ad };
  }

  function handleEvents(body) {
    var events = body && Array.isArray(body.events) ? body.events : [];
    for (var i = 0; i < events.length; i += 1) {
      var event = events[i];
      var payload = event.payload || {};
      var key = payload.dedupeKey || event.id || event.name;
      if (event.name === "ad.impression") {
        if (state.impressionKeys[key]) {
          addEvent({
            name: "ad.impression.skipped",
            source: "playground-cdn",
            detail: "Duplicate impression skipped for " + (payload.adId || "unknown"),
            dedupeKey: key,
            pageViewId: payload.pageViewId,
          });
          continue;
        }
        state.impressionKeys[key] = true;
      }
      addEvent({
        name: event.name || "ad.event",
        source: "playground-cdn",
        detail:
          event.name === "ad.impression"
            ? "Impression recorded for " + (payload.adId || "unknown")
            : event.name + " recorded",
        dedupeKey: key,
        pageViewId: payload.pageViewId,
      });
    }
  }

  function jsonResponse(value) {
    return Promise.resolve(
      new Response(JSON.stringify(value), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
  }

  var originalFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var rawUrl = typeof input === "string" ? input : input && input.url ? input.url : "";
    var url;
    try {
      url = new URL(rawUrl, window.location.href);
    } catch {
      return Promise.reject(new TypeError("Blocked invalid playground request."));
    }
    if (url.origin !== window.location.origin) {
      return Promise.reject(new TypeError("Blocked outside origin request: " + rawUrl));
    }
    if (url.pathname === "/api/ads/fill") {
      var fillBody = {};
      try {
        fillBody = init && init.body ? JSON.parse(String(init.body)) : {};
      } catch {
        fillBody = {};
      }
      return jsonResponse(handleFill(fillBody));
    }
    if (url.pathname === "/api/ads/events") {
      var eventBody = {};
      try {
        eventBody = init && init.body ? JSON.parse(String(init.body)) : {};
      } catch {
        eventBody = {};
      }
      handleEvents(eventBody);
      return jsonResponse({ ok: true });
    }
    if (originalFetch) {
      return originalFetch(input, init);
    }
    return Promise.reject(new TypeError("No fetch available."));
  };

  function localSendBeacon(url, data) {
    try {
      var target = new URL(String(url), window.location.href);
      if (target.origin !== window.location.origin) {
        return false;
      }
      if (target.pathname === "/api/ads/events") {
        if (data && typeof data.text === "function") {
          data.text().then(function (text) {
            try {
              handleEvents(JSON.parse(text));
            } catch {
              handleEvents({});
            }
          });
        } else if (typeof data === "string") {
          try {
            handleEvents(JSON.parse(data));
          } catch {
            handleEvents({});
          }
        }
        return true;
      }
      if (target.pathname === "/api/ads/fill") {
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  try {
    Object.defineProperty(window.navigator, "sendBeacon", {
      value: localSendBeacon,
      configurable: true,
    });
  } catch {
    window.navigator.sendBeacon = localSendBeacon;
  }

  window.addEventListener("playground:fake-network-loaded", function () {
    addEvent({
      name: "ad.network.script_loaded",
      source: "playground-cdn",
      detail: "Local same-origin fake network script loaded after consent.",
    });
  });

  window.PlaygroundCdn = {
    state: state,
    addEvent: addEvent,
    getEvents: function () {
      return state.events.slice();
    },
    hasConsent: function () {
      return readCookie("cookieConsent") === "true";
    },
    setConsent: function (value) {
      state.consent = Boolean(value);
      setConsentCookie(Boolean(value));
    },
    resetState: function () {
      state.consent = false;
      state.adBlock = false;
      state.networkMode = "fill";
      state.events = [];
      state.impressionKeys = {};
      state.counter = 0;
      state.pageViewId = window.location ? window.location.pathname : "/";
      setConsentCookie(false);
    },
  };
})();
