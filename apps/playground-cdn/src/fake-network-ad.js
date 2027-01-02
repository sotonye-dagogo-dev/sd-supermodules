(function () {
  "use strict";
  var frames = document.querySelectorAll("iframe[data-sd-ad-network]");
  for (var i = 0; i < frames.length; i += 1) {
    var frame = frames[i];
    try {
      var doc = frame.contentDocument;
      if (doc) {
        doc.open();
        doc.write(
          '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Fake network ad</title></head><body><p>Fake network ad (stand-in for AdSense)</p></body></html>',
        );
        doc.close();
      }
    } catch {
      frame.title = "Fake network ad (stand-in for AdSense)";
    }
  }
  window.dispatchEvent(new CustomEvent("playground:fake-network-loaded"));
})();
