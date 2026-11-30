/* SEVENFAIR service worker: the daily "new track" ping the rider asked for, and (28/11) a spare copy of The Comet so the installed app opens without a network. Network first, always: the copy is used only when the network fails. No tracking. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const SPARE = 'sevenfair-comet-spare-v1';
const keep = (u) => u.origin === self.location.origin && (u.pathname.indexOf('/sevenfair/comet/') === 0 || u.pathname === '/sevenfair/carry.js');
self.addEventListener('fetch', (e) => {
  const r = e.request; let u; try { u = new URL(r.url); } catch (err) { return; }
  if (r.method !== 'GET' || !keep(u)) return;
  e.respondWith(fetch(r).then((res) => {
    if (res && res.ok && res.type === 'basic') { const c = res.clone(); caches.open(SPARE).then((k) => k.put(r, c)).catch(() => {}); }
    return res;
  }).catch(() => caches.open(SPARE).then((k) => k.match(r, { ignoreSearch: r.mode === 'navigate' || u.pathname.endsWith('.js') })).then((m) => m || Response.error())));
});
/* 30/11 (#405): remember which ride the rider asked from (the page writes it in a tiny cache), so a Range rider gets a Range ping */
const PREF = 'sevenfair-pref';
const ride = () => caches.open(PREF).then((k) => k.match('/sevenfair/__ride')).then((m) => (m ? m.text() : 'comet')).catch(() => 'comet');
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(ride().then((r) => {
    let title = d.title || '\u2604\ufe0f A new track is out';
    let body = d.body || 'Same track for everyone today. Your points count for 7 days.';
    let url = d.url || '/sevenfair/comet/?from=push';
    if (r === 'range') {
      title = '\ud83c\udfaf New courses at The Range';
      body = 'Same courses for everyone today. Sixty seconds, best round counts.' + (d.title ? ' ' + String(d.title).replace(/^\S+\s*/, '') + ' too.' : '');
      url = '/sevenfair/range/?from=push-range';
    }
    return self.registration.showNotification(title, {
      body, tag: 'sevenfair-track', renotify: true,
      icon: '/sevenfair/queen.jpg', badge: '/sevenfair/queen.jpg',
      data: { url }
    });
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/sevenfair/comet/?from=push';
  const path = url.indexOf('/sevenfair/range/') === 0 ? '/sevenfair/range/' : '/sevenfair/comet/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if (c.url.indexOf(path) >= 0 && 'focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
