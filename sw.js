const SITE_HOSTS = ['mrkronick.ru', 'www.mrkronick.ru', 'mrkronick.site', 'www.mrkronick.site'];
const EXTERNAL_HOSTS = ['twitch.tv', 'www.twitch.tv'];

function resolveTarget(raw) {
  const root = self.location.origin + '/';
  if (typeof raw !== 'string' || !raw || raw.length > 2000) return root;
  let parsed;
  try {
    parsed = new URL(raw, self.location.origin);
  } catch (e) {
    return root;
  }
  if (parsed.origin === self.location.origin || SITE_HOSTS.indexOf(parsed.hostname) !== -1) {
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return root;
    return self.location.origin + parsed.pathname + parsed.search + parsed.hash;
  }
  if (EXTERNAL_HOSTS.indexOf(parsed.hostname) !== -1 && parsed.protocol === 'https:') return parsed.href;
  return root;
}

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', function (event) {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { body: event.data.text() };
    }
  }
  if (!data || typeof data !== 'object') data = {};
  const title = typeof data.title === 'string' && data.title ? data.title.slice(0, 120) : 'MrKronick';
  const body = typeof data.body === 'string' && data.body ? data.body.slice(0, 400) : 'Новое уведомление!';
  event.waitUntil(self.registration.showNotification(title, {
    body: body,
    icon: '/images/avatar.webp',
    badge: '/images/avatar.webp',
    data: { url: resolveTarget(data.url) }
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const target = resolveTarget(event.notification.data && event.notification.data.url);
  const internal = new URL(target).origin === self.location.origin;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      if (internal) {
        for (let i = 0; i < list.length; i++) {
          const client = list[i];
          if (new URL(client.url).origin !== self.location.origin) continue;
          return client.focus().then(function (focused) {
            const win = focused || client;
            win.postMessage({ type: 'OPEN_POST', url: target });
            if (typeof win.navigate === 'function') {
              return win.navigate(target).catch(function () {
                return self.clients.openWindow(target);
              });
            }
            return self.clients.openWindow(target);
          }).catch(function () {
            return self.clients.openWindow(target);
          });
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
