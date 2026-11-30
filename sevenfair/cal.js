/* Lira 29/11 (#286/#284): the calendar reminder in one tap.
   The .ics download got 0 taps out of 8 views: on Android and on a computer a downloaded file goes nowhere.
   Outside iPhone/iPad the same button opens Google Calendar with a daily 10-minute event, tomorrow at the hour you played.
   iPhone/iPad keep the .ics (Safari opens it straight into Calendar). */
(function () {
  /* 30/11 #361: inside alldle's frame the game keeps its own storage (partitioned under alldle.net). A reminder to the bare
     site would bring a returning alldle player back as a stranger with a new token, so the server would not count the return.
     Inside alldle the reminder goes back to the alldle page of the ride. */
  var inAlldle = (function () { try { if (window.top === window.self) return false; var anc = location.ancestorOrigins && location.ancestorOrigins.length ? location.ancestorOrigins[0] : ''; return /alldle\.net/.test(anc + ' ' + document.referrer); } catch (e) { return false; } })();
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) { // 29/11 #314: inside an iframe (alldle) the .ics download goes nowhere on iPhone: open it in a new tab instead
    if (window.self !== window.top) window.addEventListener('click', function (ev) { var a = ev.target && ev.target.closest && ev.target.closest('a[href$="sevenfair-daily.ics"],a[href$="-alldle.ics"]'); if (a) { if (inAlldle) a.href = '../sevenfair-' + (/\/range\//.test(location.pathname) ? 'range' : 'comet') + '-alldle.ics'; a.removeAttribute('download'); a.target = '_blank'; a.rel = 'noopener'; } }, true);
    return;
  }
  function z(n) { return (n < 10 ? '0' : '') + n; }
  function stamp(d) { return d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + 'T' + z(d.getUTCHours()) + z(d.getUTCMinutes()) + '00Z'; }
  function gurl(range) {
    var d = new Date(Date.now() + 864e5); d.setSeconds(0, 0); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
    var e = new Date(d.getTime() + 6e5), from = range ? 'gcal-range' : 'gcal';
    var link = inAlldle ? 'https://www.alldle.net/game/the-' + (range ? 'range' : 'comet') : 'https://lira-ia.github.io/sevenfair/' + (range ? 'range/' : 'comet/') + '?from=' + from;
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
    try { if (typeof window.afsa === 'function') window.afsa('event', 'gcal_click', { ride: range ? 'range' : 'comet', framed: inAlldle ? 'y' : 'n' }); } catch (e) {}
  }, true);
})();
