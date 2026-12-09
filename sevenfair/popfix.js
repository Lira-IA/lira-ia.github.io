/* 9/12 #1179: inside a host iframe sandboxed without allow-popups (aimade.games), links with target=_blank do nothing.
   For links inside the park: try a new tab; if the host refuses it, open the ride in the same frame. */
(function () {
  try {
    if (window.self === window.top || window.__sfPop) return; window.__sfPop = 1;
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[target="_blank"]') : null; if (!a) return;
      var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
      if (u.origin !== location.origin || u.pathname.indexOf('/sevenfair/') !== 0) return;
      e.preventDefault(); var w = null; try { w = window.open(u.href, '_blank'); } catch (x) { w = null; }
      if (w) { try { w.opener = null; } catch (x) {} } else { location.href = u.href; }
    }, true);
  } catch (x) {}
})();
/* 9/12 #1182: inside a host iframe sandboxed without allow-forms (aimade.games), the browser drops form submission
   before the submit event, so the city-name form of The Siege did nothing. If a submit click or Enter does not
   produce a submit event, fire one ourselves: our handlers all preventDefault and never navigate. */
(function () {
  try {
    if (window.self === window.top || window.__sfForm) return; window.__sfForm = 1;
    var seen = 0;
    document.addEventListener('submit', function () { seen = Date.now(); }, true);
    function later(f) { var t0 = Date.now(); setTimeout(function () { if (seen >= t0) return; try { var ev = new Event('submit', { bubbles: true, cancelable: true }); f.dispatchEvent(ev); } catch (x) {} }, 60); }
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button,input[type=submit]') : null; if (!b || !b.form) return;
      var ty = (b.getAttribute('type') || 'submit').toLowerCase(); if (ty !== 'submit') return; later(b.form);
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return; var i = e.target; if (!i || i.tagName !== 'INPUT' || !i.form) return; later(i.form);
    }, true);
  } catch (x) {}
})();
