/// <reference lib="webworker" />
declare const self: ServiceWorkerGlobalScope;

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  badge?: string;
  bookingId?: string;
  tenantId?: string;
  requireInteraction?: boolean;
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle real background Web Push notifications (delivers OS notification even when the site/app is closed)
self.addEventListener('push', (event) => {
  let payload: PushNotificationPayload = {
    title: 'حجز جديد',
    body: 'تم تسجيل حجز جديد على موقعك.',
    url: '/dashboard?tab=bookings',
    tag: `booking-${Date.now()}`,
  };

  if (event.data) {
    try {
      const parsed = event.data.json() as Partial<PushNotificationPayload>;
      payload = {
        ...payload,
        ...parsed,
      };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const bookingId = typeof payload.bookingId === 'string' ? payload.bookingId.trim() : '';
  const defaultUrl = bookingId
    ? `/dashboard?tab=bookings&bookingId=${encodeURIComponent(bookingId)}`
    : '/dashboard?tab=bookings';

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: payload.body,
    icon: payload.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    tag: payload.tag || (bookingId ? `booking-${bookingId}` : 'booking-alert'),
    renotify: false,
    requireInteraction: payload.requireInteraction ?? true,
    vibrate: [180, 90, 180],
    dir: 'rtl',
    lang: 'ar',
    data: {
      url: payload.url || defaultUrl,
      bookingId,
      tenantId: payload.tenantId || '',
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// Open or focus the exact booking URL (/dashboard?tab=bookings&bookingId=...) when the user taps the notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = (event.notification.data || {}) as {
    url?: string;
    bookingId?: string;
    tenantId?: string;
  };
  const fallbackUrl = data.bookingId
    ? `/dashboard?tab=bookings&bookingId=${encodeURIComponent(data.bookingId)}`
    : '/dashboard?tab=bookings';
  const targetUrl = data.url || fallbackUrl;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clientList) => {
      const resolvedTarget = new URL(targetUrl, self.location.origin);

      for (const client of clientList) {
        if (!('focus' in client)) continue;
        const winClient = client as WindowClient;
        const clientUrl = new URL(winClient.url);
        if (clientUrl.origin !== resolvedTarget.origin) continue;

        // Always update query params (e.g. ?tab=bookings&bookingId=...) even if already on /dashboard
        const sameFullPath =
          clientUrl.pathname === resolvedTarget.pathname &&
          clientUrl.search === resolvedTarget.search;

        if (!sameFullPath && 'navigate' in winClient) {
          try {
            const navigated = await winClient.navigate(resolvedTarget.href);
            if (navigated) {
              navigated.postMessage({
                type: 'NOTIFICATION_OPEN_BOOKING',
                url: resolvedTarget.pathname + resolvedTarget.search,
                bookingId: data.bookingId || resolvedTarget.searchParams.get('bookingId') || '',
                tenantId: data.tenantId || '',
              });
              return navigated.focus();
            }
          } catch {
            // Fall through to postMessage + focus
          }
        }

        winClient.postMessage({
          type: 'NOTIFICATION_OPEN_BOOKING',
          url: resolvedTarget.pathname + resolvedTarget.search,
          bookingId: data.bookingId || resolvedTarget.searchParams.get('bookingId') || '',
          tenantId: data.tenantId || '',
        });
        return winClient.focus();
      }

      return self.clients.openWindow(resolvedTarget.href);
    })
  );
});
