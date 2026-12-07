// Service Worker notification shade & interactive action handler for AuraNotes PWA / WebAPK
const scheduledTimers = new Map();
const SW_ACTIONS_CACHE = 'auranotes-sw-actions-v1';

async function queuePendingAction(action, reminderId, noteId) {
  if (!reminderId || !action || action === 'open') return;
  try {
    const cache = await self.caches.open(SW_ACTIONS_CACHE);
    const key = `/__sw_action_${encodeURIComponent(reminderId)}_${Date.now()}`;
    await cache.put(
      key,
      new Response(JSON.stringify({ action, reminderId, noteId: noteId || '' }), {
        headers: { 'Content-Type': 'application/json' },
      })
    );
  } catch {
    // ignore storage limits
  }
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || !data.type) return;

  if (data.type === 'AURANOTES_SCHEDULE_NOTIFICATION' && data.reminder) {
    const rem = data.reminder;
    if (scheduledTimers.has(rem.id)) {
      clearTimeout(scheduledTimers.get(rem.id));
      scheduledTimers.delete(rem.id);
    }

    const delay = Math.max(0, (rem.targetTime || 0) - Date.now());
    if (delay <= 24 * 60 * 60 * 1000) {
      const timerId = setTimeout(() => {
        scheduledTimers.delete(rem.id);
        const now = Date.now();
        self.registration.showNotification(rem.title, {
          body: rem.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: rem.id,
          renotify: true,
          requireInteraction: false,
          vibrate: [120, 60, 120],
          actions: [
            { action: 'mark-done', title: 'Done' },
            { action: 'snooze', title: '+10m' },
          ],
          data: {
            reminderId: rem.id,
            noteId: rem.noteId || '',
          },
        });
        self.clients
          .matchAll({ type: 'window', includeUncontrolled: true })
          .then((clientList) => {
            clientList.forEach((client) => {
              client.postMessage({
                type: 'AURANOTES_SW_FIRED',
                reminderId: rem.id,
                firedAt: now,
              });
            });
          });
      }, delay);
      scheduledTimers.set(rem.id, timerId);
    }
  } else if (data.type === 'AURANOTES_CANCEL_NOTIFICATION' && data.id) {
    if (scheduledTimers.has(data.id)) {
      clearTimeout(scheduledTimers.get(data.id));
      scheduledTimers.delete(data.id);
    }
    self.registration.getNotifications({ tag: data.id }).then((list) => {
      list.forEach((n) => n.close());
    });
  }
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action || 'open';
  const payload = notification && notification.data ? notification.data : {};
  const reminderId = payload.reminderId || notification.tag || '';
  const noteId = payload.noteId || '';

  notification.close();

  event.waitUntil(
    (async () => {
      const normalizedAction = action === 'done' ? 'mark-done' : action;
      if (normalizedAction === 'mark-done' || normalizedAction === 'snooze') {
        await queuePendingAction(normalizedAction, reminderId, noteId);
      }

      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        client.postMessage({
          type: 'AURANOTES_NOTIFICATION_ACTION',
          action: normalizedAction,
          reminderId,
          noteId,
        });
        if ('focus' in client && normalizedAction === 'open') {
          return client.focus();
        }
      }

      if (normalizedAction === 'open' && self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
      return undefined;
    })()
  );
});
