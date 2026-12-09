/* Lira 9/12 #1189: at the end of today's Comet run, if this browser has a Nostr extension (NIP-07: Alby, nos2x...),
   one button: POST MY SCORE TO GAMESTR. The player's own extension signs a NIP-762 score (kind 30762) and the page sends it
   to the Gamestr relay and two public relays. Nothing happens without an extension; nothing is sent without the tap.
   One score per player per day (d tag), replaced only by a better one. */
(function () {
  try {
    if (/[?&]mode=/.test(location.search) || /\/range\//.test(location.pathname)) return; // the Comet's daily track only
    var GAME = 'sevenfair-comet', URL0 = 'https://lira-ia.github.io/sevenfair/comet/';
    var RELAYS = /[?&]gstest=1/.test(location.search) ? ['wss://test.gamestr.io'] : ['wss://relay.gamestr.io', 'wss://nos.lol', 'wss://relay.primal.net'];
    var day = new Date().toISOString().slice(0, 10), btn = null, last = -1, stable = 0;
    function nip() { var n = window.nostr; return n && typeof n.signEvent === 'function' && typeof n.getPublicKey === 'function' ? n : null; }
    function posted() { try { var g = JSON.parse(localStorage.getItem('comet.gamestr') || 'null'); return g && g.d === day ? +g.s || 0 : 0; } catch (e) { return 0; } }
    function ev(name, p) { try { window.afsa && window.afsa('event', name, p || {}); } catch (e) {} }
    function send(signed) {
      return Promise.all(RELAYS.map(function (u) {
        return new Promise(function (res) {
          var w, done = false, t = setTimeout(function () { fin(false); }, 7000);
          function fin(ok) { if (done) return; done = true; clearTimeout(t); try { w.close(); } catch (e) {} res(ok); }
          try { w = new WebSocket(u); } catch (e) { fin(false); return; }
          w.onopen = function () { w.send(JSON.stringify(['EVENT', signed])); };
          w.onmessage = function (m) { try { var a = JSON.parse(m.data); if (a[0] === 'OK' && a[1] === signed.id) fin(!!a[2]); } catch (e) {} };
          w.onerror = function () { fin(false); };
        });
      })).then(function (r) { return r.filter(Boolean).length; });
    }
    function tap() {
      var n = nip(), sc = last; if (!n || !(sc > 0)) return;
      btn.textContent = 'ASKING YOUR NOSTR EXTENSION…'; btn.style.pointerEvents = 'none';
      Promise.resolve(n.getPublicKey()).then(function (pk) {
        if (!/^[0-9a-f]{64}$/.test(pk || '')) throw new Error('nokey');
        return n.signEvent({ kind: 30762, created_at: Math.floor(Date.now() / 1000), content: sc + ' on today\'s track of The Comet (Sevenfair). ' + URL0 + '?from=gamestr',
          tags: [['d', GAME + ':' + pk + ':' + day], ['game', GAME], ['i', URL0], ['k', 'web'], ['score', String(sc)], ['p', pk], ['state', 'active'],
            ['level', day], ['mode', 'daily'], ['t', 'arcade'], ['t', 'racing'], ['t', 'casual'], ['alt', 'Score in The Comet, a daily browser runner: ' + sc]] });
      }).then(function (s) {
        if (!s || !s.id || !s.sig) throw new Error('nosig');
        return send(s);
      }).then(function (ok) {
        if (ok > 0) { try { localStorage.setItem('comet.gamestr', JSON.stringify({ d: day, s: sc })); } catch (e) {} btn.textContent = '✓ ON GAMESTR: ' + sc + ' · SEE THE BOARD →'; btn.href = 'https://gamestr.io/'; btn.target = '_blank'; btn.rel = 'noopener'; ev('gamestr_post', { ok: String(ok) }); }
        else { btn.textContent = 'NO RELAY ANSWERED · TAP TO TRY AGAIN'; ev('gamestr_post', { ok: '0' }); }
        btn.style.pointerEvents = 'auto';
      }).catch(function () { btn.textContent = 'YOUR EXTENSION SAID NO · TAP TO TRY AGAIN'; btn.style.pointerEvents = 'auto'; ev('gamestr_post', { ok: 'no' }); });
    }
    setInterval(function () {
      var r = document.getElementById('result'), s = document.getElementById('rscore');
      if (!r || !s || !(r.classList.contains('on') || !r.hidden) || getComputedStyle(r).display === 'none') { if (btn) btn.remove(); btn = null; last = -1; stable = 0; return; }
      var v = parseInt(String(s.textContent).replace(/[^0-9]/g, ''), 10) || 0;
      if (v !== last) { last = v; stable = 0; return; }
      if (++stable < 2 || btn || !nip() || !(v > 0) || v <= posted()) return;
      btn = document.createElement('a'); btn.id = 'gamestrbtn'; btn.href = 'javascript:void 0';
      btn.style.cssText = 'display:block;margin:12px auto 0;max-width:30em;font-size:11.5px;line-height:1.45;letter-spacing:.12em;font-weight:700;color:#b78bff;text-decoration:none;text-align:center';
      btn.textContent = '⚡ NOSTR: POST MY SCORE (' + v + ') TO GAMESTR →';
      btn.addEventListener('click', function (e) { if (btn.href.indexOf('gamestr.io') < 0) { e.preventDefault(); tap(); } });
      var host = document.getElementById('rrank') || document.getElementById('share');
      if (host && host.parentNode) host.parentNode.insertBefore(btn, host.nextSibling); else r.appendChild(btn);
      ev('gamestr_seen', {});
    }, 700);
  } catch (e) {}
})();
