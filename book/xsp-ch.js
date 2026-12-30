// 想三拍 channel code and page counts, R-132. Production copy: served as /book/xsp-ch.js, built from scripts/xsp-ch.js.
// scripts/inject-book-counts.mjs adds one <script> line to each built page; the packages in book/ are not edited.
//   1. Channel code: ?ch= in the address, else this tab's sessionStorage. Bad format -> "other", none -> "none".
//      Pages read it with window.xspCh() (the buy page sends it with the checkout request).
//   2. Count: one request per page open with only {path, ch}. Not sent from inside an iframe (animation pop-ups),
//      nor when the browser's time zone is in mainland China or unknown. Failures never affect the page.
//   3. Links: at click time, ch is added to links under /book/ (not beta) and to /p1/ ... /p7/, because new tabs opened with noopener
//      do not share sessionStorage.
// Nothing but `ch` is read from the address: after payment it also holds a Stripe session id.
(function () {
  "use strict";
  var BASE = "/book/", BETA = "/book/beta/", API = "https://tactics-book-live-production.up.railway.app", P = /^\/p[1-7]\/(index\.html)?$/, KEY = "xsp-ch-live", ch = "none";

  function read(name) { try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; } }
  var raw = read("ch");
  if (raw) {
    ch = /^[a-z0-9-]{1,32}$/.test(raw) ? raw : "other";
    try { sessionStorage.setItem(KEY, ch); } catch (e) {}
  } else {
    try {
      var kept = sessionStorage.getItem(KEY);
      if (kept && /^[a-z0-9-]{1,32}$/.test(kept)) ch = kept;
    } catch (e) {}
  }
  window.xspCh = function () { return ch; };

  // Edits the raw href, so relative links stay relative for page code that matches on them.
  function carry(ev) {
    if (ch === "none" || !ev.target || !ev.target.closest) return;
    var a = ev.target.closest("a[href]");
    if (!a || a.hasAttribute("download")) return;
    var href = a.getAttribute("href"), u;
    try { u = new URL(href, document.baseURI); } catch (e) { return; }
    if (u.origin !== location.origin || (u.pathname.indexOf(BASE) !== 0 && !P.test(u.pathname)) || u.pathname.indexOf(BETA) === 0 || u.searchParams.has("ch")) return;
    if (u.pathname === location.pathname && u.search === location.search) return; // "#..." on this page
    var i = href.indexOf("#"), hash = i < 0 ? "" : href.slice(i), rest = i < 0 ? href : href.slice(0, i);
    a.setAttribute("href", rest + (rest.indexOf("?") < 0 ? "?" : "&") + "ch=" + ch + hash);
  }
  ["click", "auxclick", "contextmenu"].forEach(function (t) { document.addEventListener(t, carry, true); });

  function mainlandOrUnknown() {
    try {
      var z = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return !z || /^(Asia\/(Shanghai|Urumqi|Chongqing|Chungking|Harbin|Kashgar)|PRC)$/.test(z);
    } catch (e) { return true; }
  }

  function count() {
    // No headers, so no preflight. mode "cors" always sends Origin (the bare domain); no-referrer drops the address.
    fetch(API + "/book/count", {
      method: "POST", mode: "cors", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
      body: JSON.stringify({ path: location.pathname.replace(/index\.html$/, ""), ch: ch })
    }).catch(function () {});
  }

  var embedded = true;
  try { embedded = window.top !== window.self; } catch (e) {}
  // Only the real site counts here: not a local preview, and never a beta page.
  if (location.hostname !== "posecap.com" || (location.pathname.indexOf(BASE) !== 0 && !P.test(location.pathname)) || location.pathname.indexOf(BETA) === 0) return;
  if (embedded || !window.fetch || mainlandOrUnknown()) return;
  if (document.prerendering) document.addEventListener("prerenderingchange", count, { once: true });
  else count();
})();
