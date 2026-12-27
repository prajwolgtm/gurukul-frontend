const CACHE_NAME = 'gurukul-shell-v8-languages';
const APP_SHELL = [
  '/',
  '/offline.html',
  '/manifest.json',
  '/gurukul-official-logo.png?v=2',
  '/logo192.png',
  '/logo512.png',
  '/maskable-logo192.png',
  '/maskable-logo512.png',
  '/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () => (await caches.match(event.request)) || caches.match('/offline.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request).then((response) => {
        if (response.ok && new URL(event.request.url).origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
      return cached || network;
    })
  );
});

self.addEventListener('push', event => {
  let payload;
  try { payload = event.data?.json(); } catch { payload = null; }
  const id = payload?.id;
  const notice = typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id) ? id : null;
  const richPreview = notice || payload?.test === true;
  const title = richPreview && typeof payload.title === 'string' && payload.title.trim();
  const body = richPreview && typeof payload.body === 'string' && payload.body.trim();
  event.waitUntil(self.registration.showNotification(title || 'Sri Sri Gurukul', {
    body: body || (payload?.test === true
      ? 'This is a test notification from Gurukul.'
      : 'You have a new update. Open Gurukul to view it.'),
    icon: '/logo192.png',
    badge: '/favicon.png',
    ...(notice ? { tag: 'gurukul-' + notice } : {}),
    data: { notice }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const notice = event.notification.data?.notice;
  const url = new URL('/notifications', self.location.origin);
  if (typeof notice === 'string' && /^[a-f0-9]{24}$/i.test(notice)) url.searchParams.set('open', notice);
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const tab of tabs) {
      if (new URL(tab.url).origin !== self.location.origin) continue;
      try {
        const opened = await tab.navigate(url.href);
        if (opened) return await opened.focus();
      } catch { /* Try another client or open the inbox. */ }
    }
    return self.clients.openWindow(url.href);
  })());
});
