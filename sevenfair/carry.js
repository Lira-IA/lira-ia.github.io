/* Lira 28/11 (#136): the same rider inside and outside a frame (alldle).
   A game inside someone else's frame has its own storage, so a link that opens Sevenfair in a new tab
   used to make a brand-new rider. Links leaving a frame now carry the rider's token (?k=); the page that
   opens adopts it only if it has no rides of its own, then removes it from the address bar at once. */
(function () {
  var V = /^[a-z0-9]{16,32}$/;
  function g(k) { try { return JSON.parse(localStorage.getItem('comet.' + k)); } catch (e) { return null; } }
  try {
    var u0 = new URL(location.href), u = new URL(location.href), k = u.searchParams.get('k');
    if (k !== null) {
      var n = u.searchParams.get('kn');
      u.searchParams.delete('k'); u.searchParams.delete('kn'); u.searchParams.delete('kp');
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
      if (V.test(k)) {
        var t = g('token'), played = g('played'), rd = [];
        try { rd = JSON.parse(localStorage.getItem('range.days') || '[]') || []; } catch (e) {}
        var mine = (played && played.length) || (rd && rd.length);
        if (t !== k && (!V.test(t || '') || !mine)) {
          localStorage.setItem('comet.token', JSON.stringify(k));
          if (n && /^[A-Za-z0-9 _.\-]{1,16}$/.test(n) && !g('name')) localStorage.setItem('comet.name', JSON.stringify(n.toUpperCase()));
          var kp = (u0.searchParams.get('kp') || '').split(',').filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); });
          if (kp.length) { var pl = Array.isArray(played) ? played : []; kp.forEach(function (d) { if (pl.indexOf(d) < 0) pl.push(d); }); pl.sort(); localStorage.setItem('comet.played', JSON.stringify(pl.slice(-60))); }
          window.addEventListener('load', function () { setTimeout(function () { try { window.afsa && window.afsa('token_carried', { to: location.pathname }); } catch (e) {} }, 1500); });
        }
      }
    }
  } catch (e) {}
  var framed = false; try { framed = window.top !== window.self; } catch (e) { framed = true; }
  if (!framed) return;
  function carry(e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a || a.target !== '_blank') return;
    try {
      var h = new URL(a.href, location.href);
      if (h.origin !== location.origin || h.pathname.indexOf('/sevenfair/') !== 0) return;
      var t = g('token'); if (!V.test(t || '')) return;
      h.searchParams.set('k', t);
      var nm = g('name'); if (nm && /^[A-Za-z0-9 _.\-]{1,16}$/.test(nm)) h.searchParams.set('kn', nm); else h.searchParams.delete('kn');
      var ds = [], cp = g('played'), rd = [];
      try { rd = JSON.parse(localStorage.getItem('range.days') || '[]') || []; } catch (x) {}
      (Array.isArray(cp) ? cp : []).concat(Array.isArray(rd) ? rd : []).forEach(function (d) { d = typeof d === 'string' ? d : (d && d.d); if (/^\d{4}-\d{2}-\d{2}$/.test(d || '') && ds.indexOf(d) < 0) ds.push(d); });
      ds.sort(); if (ds.length) h.searchParams.set('kp', ds.slice(-14).join(',')); else h.searchParams.delete('kp');
      a.href = h.toString();
    } catch (x) {}
  }
  document.addEventListener('pointerdown', carry, true);
  document.addEventListener('click', carry, true);
})();
/* Lira 9/12 (#1298): inside a frame (alldle) Safari keeps the frame's localStorage only until the tab closes,
   so every visit from an iPhone made a brand-new rider and nobody could ever "come back". The rider's token,
   name and days are also kept in a partitioned cookie (CHIPS) of this site only, and put back if storage is empty. */
(function () {
  try { if (window.self === window.top) return; } catch (e) {}
  var C = 'sf_keep', K = ['comet.token', 'comet.name', 'comet.played', 'range.days'], V = /^[a-z0-9]{16,32}$/;
  function rd() { try { var m = document.cookie.match(/(?:^|;\s*)sf_keep=([^;]*)/); return m ? JSON.parse(decodeURIComponent(m[1])) : null; } catch (e) { return null; } }
  try {
    var c = rd(), had = localStorage.getItem('comet.token');
    if (c && V.test(c['comet.token'] || '') && !had) {
      K.forEach(function (k) { if (c[k] != null && localStorage.getItem(k) == null) localStorage.setItem(k, JSON.stringify(c[k])); });
      window.sfKeepRestored = true;
      addEventListener('load', function () { setTimeout(function () { try { if (typeof window.afsa === 'function') window.afsa('event', 'keep_restored', { where: location.pathname.indexOf('/range/') >= 0 ? 'range' : 'comet' }); } catch (e) {} }, 4000); });
    }
  } catch (e) {}
  function wr() {
    try {
      var o = {};
      K.forEach(function (k) { try { var v = JSON.parse(localStorage.getItem(k)); if (v == null) return; if (Array.isArray(v)) v = v.slice(-8); o[k] = v; } catch (e) {} });
      if (!V.test(o['comet.token'] || '')) return;
      var s = encodeURIComponent(JSON.stringify(o));
      if (s.length > 3000) { delete o['comet.played']; delete o['range.days']; s = encodeURIComponent(JSON.stringify(o)); }
      document.cookie = C + '=' + s + '; Max-Age=31536000; Path=/sevenfair/; Secure; SameSite=None; Partitioned';
    } catch (e) {}
  }
  setTimeout(wr, 2500); setTimeout(wr, 20000);
  addEventListener('pagehide', wr);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') wr(); });
})();
