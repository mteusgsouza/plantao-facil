// Service worker do Meu Plantão. Faz duas coisas:
//  1. Web Push: recebe o aviso e abre o app ao tocar na notificação (A-17). O corpo do push segue `PushPayload`
//     (src/lib/notifications/push.ts): { id, title, body, link }.
//  2. Offline seguro (A-05): só quando registrado com `?offline=1` (produção). Guarda assets estáticos e a página
//     `/offline.html`; sem rede, uma navegação mostra essa página. Nunca guarda dados da pessoa. A política (o que pode
//     ir para o cache) mora em `cache-policy.js`.

importScripts('/cache-policy.js');

const policy = self.MP_CACHE_POLICY;
const offlineEnabled = new URL(self.location.href).searchParams.get('offline') === '1';

self.addEventListener('install', (event) => {
  const precache = offlineEnabled
    ? caches.open(policy.STATIC_CACHE).then((cache) => cache.addAll(policy.PRECACHE))
    : Promise.resolve();
  // Falha ao baixar o precache não pode impedir o push de funcionar.
  event.waitUntil(precache.catch(() => undefined).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter(policy.isStaleCache).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(policy.STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function navigateOrOffline(request) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(policy.STATIC_CACHE);
    return (await cache.match(policy.OFFLINE_URL)) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  if (!offlineEnabled) return;
  const { request } = event;
  const kind = policy.classify({
    url: request.url,
    method: request.method,
    mode: request.mode,
    origin: self.location.origin,
  });
  if (kind === 'static') event.respondWith(cacheFirst(request));
  else if (kind === 'navigate') event.respondWith(navigateOrOffline(request));
});

/** Só caminho interno do app, nunca uma URL externa. */
function safeLink(link) {
  return typeof link === 'string' && link.startsWith('/') && !link.startsWith('//') ? link : '/notificacoes';
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Meu Plantão', {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      // Mesma notificação reenviada não empilha.
      tag: data.id || undefined,
      data: { link: safeLink(data.link) },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(safeLink(event.notification.data && event.notification.data.link), self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((w) => 'focus' in w);
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      if ('navigate' in open) await open.navigate(url);
      return undefined;
    }),
  );
});
