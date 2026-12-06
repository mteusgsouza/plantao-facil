// Service worker do Meu Plantão: só recebe Web Push e abre o app ao tocar na notificação (A-17). Não guarda nada em
// cache e não intercepta requisições (offline continua fora de escopo, A-05). O corpo do push segue `PushPayload`
// (src/lib/notifications/push.ts): { id, title, body, link }.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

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
