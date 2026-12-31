// FITSTAT price alerts. Shows the push message and opens a page of this site when it is pressed.
// No cache and no network handler: pages load exactly as they do without this file. Nothing is stored and nothing is sent from here.
// For the visit statistics (counted by the page, and only in a browser that allowed them): this file remembers in memory
// for one minute that an alert was pressed, and confirms it once to the page that the press opened.
var pressed = [];   // { u: the address that was opened, t: when the alert was pressed }
var bare = function (u) { return String(u || '').split('#')[0]; };
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  var d = null, home = self.location.origin + '/';
  try { d = e.data.json(); } catch (x) { d = null; }
  if (!d || typeof d.t !== 'string' || typeof d.b !== 'string') d = { t: 'FITSTAT 가격 알림', b: '알림 기준 아래로 내려간 상품이 있습니다.', u: home };
  // Only an address of this site is ever opened.
  var u = typeof d.u === 'string' && d.u.indexOf(home) === 0 ? d.u : home;
  e.waitUntil(self.registration.showNotification(d.t.slice(0, 80), { body: d.b.slice(0, 240), tag: 'fitstat-price', renotify: true, data: { u: u } }));
});
self.addEventListener('notificationclick', function (e) {
  var u = (e.notification.data && e.notification.data.u) || self.location.origin + '/';
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) if (list[i].url === u && 'focus' in list[i]) {
      try { list[i].postMessage({ fitstat: 'opened', ok: true, front: 1 }); } catch (x) {}
      return list[i].focus();
    }
    var now = Date.now();
    pressed = pressed.filter(function (p) { return now - p.t < 60000; });
    pressed.push({ u: bare(u), t: now });
    return self.clients.openWindow(u);
  }));
});
// A page asks: "was I opened by pressing an alert?" Yes only once, only within a minute, only for the address that was opened.
self.addEventListener('message', function (e) {
  var m = e.data, port = e.ports && e.ports[0];
  if (!m || m.fitstat !== 'opened?' || !port) return;
  var now = Date.now(), url = bare(e.source && e.source.url), hit = -1;
  pressed = pressed.filter(function (p) { return now - p.t < 60000; });
  for (var i = 0; i < pressed.length; i++) if (pressed[i].u === url) { hit = i; break; }
  if (hit >= 0) pressed.splice(hit, 1);
  port.postMessage({ fitstat: 'opened', ok: hit >= 0 });
});
