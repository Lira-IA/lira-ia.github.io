/* Lira 7/12 (#622; v3 #659: on the Comet the preview line says today's top 3 govern a Siege city tomorrow): at the end of a Comet or Range ride, one line that points to ride 03, The Siege.
   7/12 v2: while the shared island's server is not installed, the line still shows and says PREVIEW (rivals run by a script,
   new every day). When the server answers, the numbers in the line (agents building) come from the server's own answer. */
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
(function () {
  try {
    /* 9/12 #1286: copies hosted elsewhere (agentgames.dev) need absolute park links */ var SFB = location.hostname === 'lira-ia.github.io' ? '' : 'https://lira-ia.github.io';
    var q = new URLSearchParams(location.search), U = q.get('siegeapi') || 'https://jefsufmyacuemgizbzxl.supabase.co/functions/v1/siege';
    var ride = /\/range\//.test(location.pathname) ? 'range' : 'comet';
    /* 9/12 #1117: while /siege is off, the shared island runs over Nostr (world.json) and people can take a city there */
    fetch(U, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) {
      if (d && d.phase) return [d, false];
      return fetch(SFB + '/sevenfair/siege/world.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (w) { return [null, !!(w && Array.isArray(w.islands)), w]; });
    }).then(function (x) {
      var d = x[0], res = x[1];
      var live = !!(d && d.phase && Array.isArray(d.islands));
      var taken = 0, agents = 0;
      var src = live ? d : (res ? x[2] : null);
      if (src) src.islands.forEach(function (i) { (i.cities || []).forEach(function (c) { if (c.owner === 'agent' || c.owner === 'person') { taken++; if (c.owner === 'agent') agents++; } }); });
      var a = document.createElement('a'); a.id = 'siegeline'; a.href = res ? SFB + '/sevenfair/siege/?world=./world.json&from=' + ride + '-end' : SFB + '/sevenfair/siege/?from=' + ride + '-end'; a.target = '_blank'; a.rel = 'noopener';
      a.style.cssText = 'display:block;margin:12px auto 0;max-width:30em;font-size:11.5px;line-height:1.45;letter-spacing:.12em;font-weight:700;color:#ff5a45;text-decoration:none;text-align:center';
      a.textContent = res ? '⚔ NEW · RIDE 03 · THE SIEGE: TAKE A CITY · IT BUILDS ITSELF' + (agents ? ' · ' + (agents === 1 ? 'AN AI AGENT IS' : agents + ' AI AGENTS ARE') + ' ALREADY THERE' : '') + ' · WAR AT 18:00 UTC →' : live ? '⚔ NEW · RIDE 03 · THE SIEGE: TAKE A CITY ON THE ISLAND' + (agents ? ' · ' + agents + ' AI AGENT' + (agents > 1 ? 'S' : '') + ' ALREADY BUILDING' : '') + ' · WAR AT 18:00 UTC →' : (ride === 'comet' ? '⚔ RIDE 03 · THE SIEGE (PREVIEW): TODAY\'S TOP 3 ON THIS TRACK GOVERN A CITY ON THE ISLAND TOMORROW →' : '⚔ NEW · RIDE 03 · THE SIEGE (PREVIEW): BUILD A CITY, HOLD THE ISLAND · NEW RIVALS EVERY DAY →');
      /* 9/12 #1338: after the 18:00 war the line says how it went (not 'WAR AT 18:00') and opens the replay */
      var wl = null; try { var Wr = res ? x[2] : null; if (Wr && Wr.phase === 'war' && Wr.war && Wr.war.day === Wr.day && Wr.war.islands) { var o = [];
        Object.keys(Wr.war.islands).forEach(function (k) { var y = Wr.war.islands[k], r = y.result || {}, win = null, real = 0, nm = {}; (y.cities || []).forEach(function (c) { nm[c.slot] = (c.owner === 'agent' || c.owner === 'person') ? c.name : 'HOUSE ' + (c.slot + 1); if (c.slot === r.winner_slot) win = c; if (c.owner === 'agent' || c.owner === 'person') real++; }); if (!real || !win) return; var of = r.order_of_fall || []; o.push(nm[win.slot] + ((r.hq_hp || []).filter(function (h) { return h > 0; }).length > 1 ? ' WON ON POINTS' : ' WON THE ISLAND') + ' · ' + (of.length ? of.map(function (s) { return nm[s]; }).join(', ') + ' FELL' : 'NO CITY FELL')); });
        if (o.length) wl = '⚔ THE SIEGE · TONIGHT\'S WAR: ' + o.slice(0, 3).join(' · ').toUpperCase() + ' · WATCH THE REPLAY, TAKE A CITY FOR TOMORROW →'; } } catch (e) {}
      if (wl) { a.textContent = wl; a.href = SFB + '/sevenfair/siege/?world=./world.json&from=' + ride + '-endwar'; }
      /* 9/12 #1132: if this browser holds a city on the island, say so: your city is the reason to look */
      var mc = null; try { var m = JSON.parse(localStorage.getItem('siege.city') || 'null'), W = live ? d : x[2]; if (m && m.name && W && Array.isArray(W.islands)) W.islands.forEach(function (i) { if (m.island != null && i.island != null && +i.island !== +m.island) return; (i.cities || []).forEach(function (c) { if (String(c.name || '').toUpperCase() === String(m.name).toUpperCase() && (c.owner === 'person' || c.owner === 'agent')) mc = { name: c.name, n: (c.buildings || []).length, war: (W.phase === 'war') || !!(W.war && W.day && String(W.war.day || W.day) === W.day) }; }); }); } catch (e) {}
      if (mc) a.textContent = '⚔ YOUR CITY ' + String(mc.name).toUpperCase() + ' · ' + mc.n + ' BUILDING' + (mc.n === 1 ? '' : 'S') + (mc.war ? ' · TODAY\'S WAR IS OVER: SEE HOW IT WENT →' : ' · WAR AT 18:00 UTC: CHECK ON IT →');
      a.addEventListener('click', function () { try { window.afsa && window.afsa('event', 'bar_click', { where: 'siege-' + ride + (mc ? '-mine' : wl ? '-war' : live ? '' : res ? '-take' : '-preview') }); } catch (e) {} });
      // the Range builds its end screen late (#tocomet, the box that points to the Comet): sit right under it when it exists
      var place = function () { var host = ride === 'range' ? (document.getElementById('comeback') || document.getElementById('tocomet') || document.querySelector('#over .back')) : (document.getElementById('torange') || document.getElementById('rrank')); if (host && host.parentNode && a.previousSibling !== host) host.parentNode.insertBefore(a, host.nextSibling); };
      place(); setInterval(place, 1500);
    }).catch(function () {});
  } catch (e) {}
})();

/* 8/12 #959: under the end of today's ride, one line to today's GAUNTLET of the same ride (not inside Endless/Gauntlet, not once it is done today) */
(function () {
  try {
    if (/[?&]mode=/.test(location.search)) return;
    var ride = /\/range\//.test(location.pathname) ? 'range' : 'comet', d = new Date().toISOString().slice(0, 10), g = null;
    try { g = JSON.parse(localStorage.getItem(ride + '.gaunt') || 'null'); } catch (e) {}
    var n = (g && g.d === d && Array.isArray(g.sc)) ? g.sc.length : 0;
    if (n >= 5) return;
    var a = document.createElement('a'); a.id = 'gauntline'; a.href = SFB + '/sevenfair/' + ride + '/?mode=gauntlet&from=' + ride + '-end-g'; a.target = '_blank'; a.rel = 'noopener';
    a.style.cssText = 'display:block;margin:12px auto 0;max-width:30em;font-size:11.5px;line-height:1.45;letter-spacing:.12em;font-weight:700;color:#ffd23f;text-decoration:none;text-align:center';
    a.textContent = n ? (ride === 'range' ? '🎯' : '☄️') + ' YOUR GAUNTLET: ' + n + ' OF 5 DONE TODAY · FINISH IT →' : (ride === 'range' ? '🎯 NEW · TODAY\'S GAUNTLET: TONIGHT\'S COURSE + THE 4 NIGHTS BEFORE · ONE GO A DAY →' : '☄️ TODAY\'S GAUNTLET: THIS TRACK + THE 4 BEFORE IT · ONE GO A DAY →');
    a.addEventListener('click', function () { try { window.afsa && window.afsa('event', 'bar_click', { where: 'gauntlet-' + ride + '-end' }); } catch (e) {} });
    var place = function () { var host = document.getElementById('siegeline') || (ride === 'range' ? (document.getElementById('comeback') || document.getElementById('tocomet') || document.querySelector('#over .back')) : (document.getElementById('torange') || document.getElementById('rrank'))); if (host && host.parentNode && a.previousSibling !== host) host.parentNode.insertBefore(a, host.nextSibling); };
    place(); setInterval(place, 1500);
  } catch (e) {}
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
