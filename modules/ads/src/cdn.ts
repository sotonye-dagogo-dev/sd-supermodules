/**
 * Small CDN script builder. It mounts ad slots from a config object on the
 * page. Only public ad settings enter the script. Third-party scripts wait
 * for the configured consent cookie.
 */

export interface AdCdnConfig {
  readonly fillEndpoint: string;
  readonly eventsEndpoint?: string;
  readonly label?: string;
  readonly consentCookieName?: string;
  readonly consentCategory?: string;
  readonly defaultMinHeight?: string;
  readonly configObjectName?: string;
}

function safeInlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

/**
 * Build the CDN script text. The script reads `window.SD_ADS_CONFIG` and
 * merges it over the baked config. It finds `[data-sd-ad-slot]` elements,
 * reserves space, fetches fill results, and mounts house or network ads.
 */
export function createAdCdnScript(config: AdCdnConfig): string {
  if (config.fillEndpoint.trim().length === 0) {
    throw new Error("fillEndpoint is required for the ads CDN script.");
  }
  const defaults = {
    label: config.label ?? "Sponsored",
    consentCookieName: config.consentCookieName ?? "cookieConsent",
    consentCategory: config.consentCategory ?? "advertising",
    defaultMinHeight: config.defaultMinHeight ?? "250px",
    ...(config.eventsEndpoint === undefined ? {} : { eventsEndpoint: config.eventsEndpoint }),
  };
  const configObjectName = config.configObjectName ?? "SD_ADS_CONFIG";
  return `(function () {
  "use strict";
  var defaults = ${safeInlineJson({ ...defaults, fillEndpoint: config.fillEndpoint })};
  var override = window[${JSON.stringify(configObjectName)}] || {};
  var config = Object.assign({}, defaults, override);
  function hasConsent() {
    var cookies = String(document.cookie || "").split(";");
    for (var i = 0; i < cookies.length; i += 1) {
      var parts = cookies[i].trim().split("=");
      if (parts[0] === config.consentCookieName) {
        try { return decodeURIComponent(parts.slice(1).join("=")) === "true"; } catch (e) { return false; }
      }
    }
    return false;
  }
  function postEvent(event) {
    if (!config.eventsEndpoint) return;
    var body = JSON.stringify({ events: [event] });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(config.eventsEndpoint, new Blob([body], { type: "application/json" }));
      return;
    }
    fetch(config.eventsEndpoint, { method: "POST", headers: { "content-type": "application/json" }, body: body }).catch(function () {});
  }
  function whenNearViewport(element, callback) {
    if (typeof IntersectionObserver !== "function") {
      callback();
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i += 1) {
        if (entries[i].isIntersecting) {
          observer.disconnect();
          callback();
          return;
        }
      }
    }, { rootMargin: "200px 0px" });
    observer.observe(element);
  }
  function mountNetwork(container, ad) {
    if (!hasConsent()) return;
    if (!ad.script || !ad.script.src) return;
    var iframe = document.createElement("iframe");
    iframe.title = config.label;
    iframe.setAttribute("data-sd-ad-network", "true");
    iframe.style.width = "100%";
    iframe.style.border = "0";
    var height = Number(ad.reservedSize && ad.reservedSize.height) || 250;
    iframe.style.height = height + "px";
    iframe.src = "about:blank";
    container.appendChild(iframe);
    var script = document.createElement("script");
    script.src = ad.script.src;
    script.async = true;
    if (ad.script.crossOrigin) script.crossOrigin = ad.script.crossOrigin;
    document.body.appendChild(script);
    if (ad.script.inline) {
      var inline = document.createElement("script");
      inline.text = ad.script.inline;
      document.body.appendChild(inline);
    }
  }
  function mountHouse(container, ad) {
    var wrapper = document.createElement("div");
    wrapper.setAttribute("data-sd-ad-provider", ad.provider);
    var label = document.createElement("span");
    label.textContent = ad.label || config.label;
    wrapper.appendChild(label);
    if (ad.targetUrl) {
      var link = document.createElement("a");
      link.href = ad.targetUrl;
      link.rel = "sponsored noopener noreferrer";
      if (ad.creative && ad.creative.headline) link.textContent = ad.creative.headline;
      if (ad.creative && ad.creative.body) {
        var body = document.createElement("span");
        body.textContent = ad.creative.body;
        link.appendChild(body);
      }
      if (ad.creative && ad.creative.type === "image" && ad.creative.url) {
        var img = document.createElement("img");
        img.src = ad.creative.url;
        img.alt = ad.creative.altText || ad.creative.headline || "";
        link.appendChild(img);
      }
      wrapper.appendChild(link);
    } else if (ad.creative && ad.creative.headline) {
      var title = document.createElement("p");
      title.textContent = ad.creative.headline;
      wrapper.appendChild(title);
    }
    container.appendChild(wrapper);
  }
  function mountSlot(element) {
    var slotId = element.getAttribute("data-sd-ad-slot");
    if (!slotId) return;
    var placement = element.getAttribute("data-sd-ad-placement") || "feed_post";
    var minHeight = element.getAttribute("data-sd-ad-min-height") || config.defaultMinHeight;
    element.style.minHeight = minHeight;
    element.setAttribute("data-sd-ad-state", "loading");
    var slot = {
      id: slotId,
      placement: placement,
      label: config.label,
      sizeHints: { minHeight: Number(element.getAttribute("data-sd-ad-min-height-number")) || 250 },
      targetingContext: {
        page: window.location ? window.location.pathname : undefined,
        locale: document.documentElement ? document.documentElement.lang : undefined
      },
      state: "loading"
    };
    fetch(config.fillEndpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slot: slot })
    })
      .then(function (response) { return response.json(); })
      .then(function (result) {
        if (!result || !result.ad) {
          element.setAttribute("data-sd-ad-state", result && result.state ? result.state : "empty");
          return;
        }
        element.setAttribute("data-sd-ad-state", "filled");
        if (result.ad.network || result.ad.script) {
          whenNearViewport(element, function () { mountNetwork(element, result.ad); });
        } else {
          mountHouse(element, result.ad);
        }
        if (config.eventsEndpoint && result.ad.id) {
          postEvent({
            id: "evt_" + slotId + "_" + result.ad.id + "_" + Date.now(),
            name: "ad.impression",
            version: 1,
            occurredAt: new Date().toISOString(),
            source: "ads-cdn",
            payload: {
              adId: result.ad.id,
              slotId: slotId,
              placement: placement,
              provider: result.ad.provider,
              dedupeKey: "impression:" + String(window.location ? window.location.pathname : "page") + ":" + result.ad.id,
              pageViewId: String(window.location ? window.location.pathname : "page")
            }
          });
        }
      })
      .catch(function () { element.setAttribute("data-sd-ad-state", "failed"); });
  }
  function start() {
    var elements = document.querySelectorAll("[data-sd-ad-slot]");
    for (var i = 0; i < elements.length; i += 1) mountSlot(elements[i]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();`;
}
