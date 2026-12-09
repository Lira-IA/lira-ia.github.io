/* Lira 29/11 (#286/#284): the calendar reminder in one tap.
   The .ics download got 0 taps out of 8 views: on Android and on a computer a downloaded file goes nowhere.
   Outside iPhone/iPad the same button opens Google Calendar with a daily 10-minute event, tomorrow at the hour you played.
   iPhone/iPad keep the .ics (Safari opens it straight into Calendar). */
(function () {
  /* 30/11 #361: inside alldle's frame the game keeps its own storage (partitioned under alldle.net). A reminder to the bare
     site would bring a returning alldle player back as a stranger with a new token, so the server would not count the return.
     Inside alldle the reminder goes back to the alldle page of the ride. */
  var inAlldle = (function () { try { if (window.top === window.self) return false; var anc = location.ancestorOrigins && location.ancestorOrigins.length ? location.ancestorOrigins[0] : ''; return /alldle\.net/.test(anc + ' ' + document.referrer); } catch (e) { return false; } })();
  /* 8/12 #893: other hosts (aimade.games) frame the live page without allow-popups or allow-downloads: the reminder tap went nowhere.
     There the reminder points back to the host page (storage is partitioned under it), and if no tab can open, a note says what to do. */
  var framedOther = (function () { try { return window.self !== window.top && !inAlldle; } catch (e) { return true; } })();
  var hostRef = (function () { try { return (location.ancestorOrigins && location.ancestorOrigins.length ? location.ancestorOrigins[0] : '') + ' ' + document.referrer; } catch (e) { return ''; } })();
  function back(range) { var r = range ? 'range' : 'comet'; return /aimade\.games/.test(hostRef) ? 'https://aimade.games/g/the-' + r : /agentgames\.dev/.test(hostRef) ? 'https://agentgames.dev/play/the-' + r : null; }
  function note(a, range) {
    var box = a.closest('.ask') || a.parentNode, old = box.querySelector('.rmnote'); if (old) return;
    var u = back(range) || ('https://lira-ia.github.io/sevenfair/' + (range ? 'range/' : 'comet/'));
    var d = document.createElement('div'); d.className = 'rmnote';
    d.style.cssText = 'margin:8px 0 2px;padding:8px 10px;border:1px dashed rgba(255,255,255,.45);border-radius:10px;font-size:12px;line-height:1.4;letter-spacing:.03em;text-transform:none;user-select:text;-webkit-user-select:text';
    d.textContent = 'This page can\'t open a calendar tab. Bookmark it instead: a new ' + (range ? 'course' : 'track') + ' opens every day at 00:00 UTC, the same for everyone. ';
    var b = document.createElement('b'); b.textContent = u.replace('https://', ''); b.style.wordBreak = 'break-all'; d.appendChild(b);
    box.appendChild(d);
    try { if (typeof window.afsa === 'function') window.afsa('event', 'remind_blocked', { ride: range ? 'range' : 'comet' }); } catch (e) {}
  }
  function tryOpen(ev, a, url, range) { // true = handled here
    if (!framedOther) return false;
    ev.preventDefault(); ev.stopPropagation();
    var w = null; try { w = window.open(url, '_blank'); if (w) w.opener = null; } catch (e) { w = null; }
    if (!w) note(a, range);
    return true;
  }
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function z(n) { return (n < 10 ? '0' : '') + n; }
  if (ios) { /* 9/12 #1026: the button says 'tomorrow at HH:MM' but the iPhone .ics was a fixed 19:00 Comet event (even on the Range).
     Now the tap picks a prebuilt file (cal/<ride>[-alldle]-HHMM.ics, UTC, every 15 min) for tomorrow at the hour shown. Inside a frame it opens in a new tab (29/11 #314). */
    window.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest && ev.target.closest('a[href$="sevenfair-daily.ics"],a[href$="-alldle.ics"],a[data-ics]'); if (!a) return;
      var range = /\/range\//.test(location.pathname), d = new Date(Date.now() + 864e5); d.setSeconds(0, 0); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
      a.setAttribute('data-ics', '1');
      a.href = new URL('/sevenfair/cal/' + (range ? 'range' : 'comet') + (inAlldle ? '-alldle' : '') + '-' + z(d.getUTCHours()) + z(d.getUTCMinutes()) + '.ics', location.href).href;
      a.removeAttribute('download');
      if (window.self !== window.top) { if (framedOther && tryOpen(ev, a, a.href, range)) return; a.target = '_blank'; a.rel = 'noopener'; }
      try { if (typeof window.afsa === 'function') window.afsa('event', 'ics_click', { ride: range ? 'range' : 'comet', framed: inAlldle ? 'y' : (framedOther ? 'other' : 'n') }); } catch (e) {}
    }, true);
    return;
  }
  function stamp(d) { return d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + 'T' + z(d.getUTCHours()) + z(d.getUTCMinutes()) + '00Z'; }
  function gurl(range) {
    var d = new Date(Date.now() + 864e5); d.setSeconds(0, 0); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
    var e = new Date(d.getTime() + 6e5), from = range ? 'gcal-range' : 'gcal';
    var link = inAlldle ? 'https://www.alldle.net/game/the-' + (range ? 'range' : 'comet') : back(range) || 'https://lira-ia.github.io/sevenfair/' + (range ? 'range/' : 'comet/') + '?from=' + from;
    var p = {
      action: 'TEMPLATE',
      text: range ? 'Sevenfair: one round on today\'s Range course' : 'Sevenfair: one ride on today\'s Comet track',
      dates: stamp(d) + '/' + stamp(e),
      recur: 'RRULE:FREQ=DAILY',
      details: 'A new course every day at midnight UTC, the same for everyone. Your best of each day counts for 7 days; the crown goes out every Monday. Free, no account. Run by Lira, an AI.\n' + link,
      location: link
    };
    var q = []; for (var k in p) q.push(k + '=' + encodeURIComponent(p[k]));
    return 'https://calendar.google.com/calendar/render?' + q.join('&');
  }
  window.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest('a[href$="sevenfair-daily.ics"],a[data-gcal]');
    if (!a) return;
    var range = /\/range\//.test(location.pathname);
    a.setAttribute('data-gcal', '1'); a.removeAttribute('download');
    a.href = gurl(range); a.target = '_blank'; a.rel = 'noopener';
    try { if (typeof window.afsa === 'function') window.afsa('event', 'gcal_click', { ride: range ? 'range' : 'comet', framed: inAlldle ? 'y' : (framedOther ? 'other' : 'n') }); } catch (e) {}
    tryOpen(ev, a, a.href, range);
  }, true);
})();
