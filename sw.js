// FITSTAT price alerts. Shows the push message and opens a page of this site when it is pressed.
// No cache and no network handler: pages load exactly as they do without this file.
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
    for (var i = 0; i < list.length; i++) if (list[i].url === u && 'focus' in list[i]) return list[i].focus();
    return self.clients.openWindow(u);
  }));
});
