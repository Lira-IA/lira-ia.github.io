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
