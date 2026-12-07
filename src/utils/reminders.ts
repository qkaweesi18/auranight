import { Reminder } from '../types/note';
import { playSound, triggerHaptic } from './sound';

const REMINDERS_KEY = 'auranotes_v1_reminders';

export interface AuraNotesNativeBridge {
  showImmediateNotification: (
    id: string,
    title: string,
    body: string,
    noteId: string,
    checklistId: string
  ) => void;
  scheduleReminder: (
    id: string,
    title: string,
    body: string,
    triggerAtMillis: number,
    noteId: string,
    checklistId: string
  ) => void;
  cancelReminder: (id: string) => void;
  consumeActionEvents: () => string;
  consumePendingOpenNoteId?: () => string;
  areNotificationsEnabled?: () => boolean;
  requestNotificationPermission?: () => void;
  shareText?: (title: string, text: string) => boolean;
  saveFileWithPicker?: (filename: string, mimeType: string, content: string) => boolean;
}

declare global {
  interface Window {
    AuraNotesAndroid?: AuraNotesNativeBridge;
  }
}

export interface NativeReminderActionEvent {
  type: 'DONE' | 'SNOOZE' | 'FIRED';
  id: string;
  snoozeAt?: number;
  firedAt?: number;
}

export function isNativeAndroidBridgeAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AuraNotesAndroid);
}

export function getSystemNotificationStatus():
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported' {
  if (typeof window === 'undefined') return 'unsupported';
  if (window.AuraNotesAndroid) {
    try {
      if (typeof window.AuraNotesAndroid.areNotificationsEnabled === 'function') {
        return window.AuraNotesAndroid.areNotificationsEnabled() ? 'granted' : 'denied';
      }
      return 'granted';
    } catch {
      return 'granted';
    }
  }
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export function loadStoredReminders(): Reminder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(REMINDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveStoredReminders(reminders: Reminder[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
  } catch (e) {
    console.error('Failed to save reminders', e);
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined') return 'denied';
  if (window.AuraNotesAndroid) {
    try {
      window.AuraNotesAndroid.requestNotificationPermission?.();
      const ok = window.AuraNotesAndroid.areNotificationsEnabled?.() ?? true;
      return ok ? 'granted' : 'default';
    } catch {
      return 'granted';
    }
  }
  if (!('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function buildReminderCopy(reminder: Reminder): { title: string; body: string } {
  const title = reminder.taskText
    ? reminder.taskText
    : reminder.noteTitle || 'AuraNotes Reminder';
  const body = reminder.taskText
    ? reminder.noteTitle || 'To-Do Reminder'
    : 'Scheduled reminder';
  return { title, body };
}

function postToServiceWorker(message: Record<string, unknown>): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage(message);
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => {
        reg.active?.postMessage(message);
      })
      .catch(() => {
        // ignore SW not ready
      });
  } catch {
    // ignore SW messaging errors
  }
}

export function syncReminderToNative(reminder: Reminder): void {
  if (typeof window === 'undefined') return;
  const { title, body } = buildReminderCopy(reminder);

  if (window.AuraNotesAndroid) {
    try {
      if (reminder.status === 'pending') {
        window.AuraNotesAndroid.scheduleReminder(
          reminder.id,
          title,
          body,
          reminder.targetTime,
          reminder.noteId || '',
          reminder.checklistId || ''
        );
      } else if (reminder.status === 'completed' || reminder.status === 'dismissed') {
        window.AuraNotesAndroid.cancelReminder(reminder.id);
      }
    } catch {
      // Ignore bridge call errors in non-Android webviews
    }
    return;
  }

  // Browser / PWA phone shade sync via Service Worker
  if ('Notification' in window && Notification.permission === 'granted') {
    if (reminder.status === 'pending') {
      postToServiceWorker({
        type: 'AURANOTES_SCHEDULE_NOTIFICATION',
        reminder: {
          id: reminder.id,
          title,
          body,
          targetTime: reminder.targetTime,
          noteId: reminder.noteId || '',
        },
      });
    } else if (reminder.status === 'completed' || reminder.status === 'dismissed') {
      postToServiceWorker({
        type: 'AURANOTES_CANCEL_NOTIFICATION',
        id: reminder.id,
      });
    }
  }
}

export function cancelReminderInNative(id: string): void {
  if (typeof window === 'undefined') return;
  if (window.AuraNotesAndroid) {
    try {
      window.AuraNotesAndroid.cancelReminder(id);
    } catch {
      // Ignore bridge call errors
    }
    return;
  }
  postToServiceWorker({
    type: 'AURANOTES_CANCEL_NOTIFICATION',
    id,
  });
}

export function consumeNativeReminderActions(): NativeReminderActionEvent[] {
  if (typeof window === 'undefined' || !window.AuraNotesAndroid) return [];
  try {
    const raw = window.AuraNotesAndroid.consumeActionEvents();
    if (!raw || !raw.trim()) return [];
    const events: NativeReminderActionEvent[] = [];
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parts = trimmed.split('|');
      if (parts[0] === 'DONE' && parts[1]) {
        events.push({ type: 'DONE', id: parts[1] });
      } else if (parts[0] === 'SNOOZE' && parts[1]) {
        const snoozeAt = parts[2] ? Number(parts[2]) : Date.now() + 10 * 60 * 1000;
        events.push({ type: 'SNOOZE', id: parts[1], snoozeAt });
      } else if (parts[0] === 'FIRED' && parts[1]) {
        const firedAt = parts[2] ? Number(parts[2]) : Date.now();
        events.push({ type: 'FIRED', id: parts[1], firedAt });
      }
    }
    return events;
  } catch {
    return [];
  }
}

export function consumePendingNativeOpenNoteId(): string | null {
  if (typeof window === 'undefined' || !window.AuraNotesAndroid) return null;
  try {
    const noteId = window.AuraNotesAndroid.consumePendingOpenNoteId?.() || '';
    return noteId.trim() ? noteId.trim() : null;
  } catch {
    return null;
  }
}

export async function consumePendingSwNotificationActions(): Promise<
  Array<{ action: string; reminderId: string; noteId?: string }>
> {
  if (typeof window === 'undefined' || !('caches' in window)) return [];
  try {
    const cache = await window.caches.open('auranotes-sw-actions-v1');
    const keys = await cache.keys();
    if (keys.length === 0) return [];
    const results: Array<{ action: string; reminderId: string; noteId?: string }> = [];
    for (const req of keys) {
      const res = await cache.match(req);
      if (res) {
        try {
          const item = await res.json();
          if (item && item.reminderId && item.action) {
            results.push(item);
          }
        } catch {
          // ignore malformed entry
        }
      }
      await cache.delete(req);
    }
    return results;
  } catch {
    return [];
  }
}

export function dispatchSystemNotification(
  reminder: Reminder,
  soundEnabled = true,
  hapticsEnabled = true
): void {
  if (typeof window === 'undefined') return;

  const { title, body } = buildReminderCopy(reminder);

  // 1. Native Android APK NotificationManager shade notification (when installed via APK)
  if (window.AuraNotesAndroid) {
    try {
      window.AuraNotesAndroid.showImmediateNotification(
        reminder.id,
        title,
        body,
        reminder.noteId || '',
        reminder.checklistId || ''
      );
    } catch {
      // Fallback to web notifications below
    }
  } else if ('Notification' in window && Notification.permission === 'granted') {
    // 2. Service Worker notification with interactive phone shade action buttons (PWA / mobile Chrome)
    const showFallbackNotification = () => {
      try {
        new Notification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: reminder.id,
          requireInteraction: true,
        });
      } catch {
        // In sandboxed iframes, Notification constructor might be blocked; in-app bar handles it
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((reg) => {
          if (reg && typeof reg.showNotification === 'function') {
            return reg.showNotification(title, {
              body,
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: reminder.id,
              requireInteraction: false,
              actions: [
                { action: 'mark-done', title: 'Done' },
                { action: 'snooze', title: '+10m' },
              ],
              data: { reminderId: reminder.id, noteId: reminder.noteId },
            } as NotificationOptions);
          }
          showFallbackNotification();
          return undefined;
        })
        .catch(() => showFallbackNotification());
    } else {
      showFallbackNotification();
    }
  }

  // 3. Play reminder alert chime and haptic vibration
  playSound('bell', soundEnabled);
  triggerHaptic(hapticsEnabled, [100, 80, 120]);
}

export type ReminderPreset = '10s' | '5m' | '15m' | '30m' | '1h' | '2h' | 'tomorrow' | number;

export function calculatePresetTarget(preset: ReminderPreset): {
  targetTime: number;
  label: string;
} {
  const now = Date.now();
  if (typeof preset === 'number') {
    const date = new Date(preset);
    return {
      targetTime: preset,
      label: date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    };
  }

  switch (preset) {
    case '10s':
      return {
        targetTime: now + 10 * 1000,
        label: 'In 10 seconds',
      };
    case '5m':
      return {
        targetTime: now + 5 * 60 * 1000,
        label: 'In 5 minutes',
      };
    case '15m':
      return {
        targetTime: now + 15 * 60 * 1000,
        label: 'In 15 minutes',
      };
    case '30m':
      return {
        targetTime: now + 30 * 60 * 1000,
        label: 'In 30 minutes',
      };
    case '1h':
      return {
        targetTime: now + 60 * 60 * 1000,
        label: 'In 1 hour',
      };
    case '2h':
      return {
        targetTime: now + 120 * 60 * 1000,
        label: 'In 2 hours',
      };
    case 'tomorrow': {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      return {
        targetTime: tomorrow.getTime(),
        label: 'Tomorrow 9:00 AM',
      };
    }
  }
}

export function formatReminderTimeRemaining(targetTime: number): string {
  const diff = targetTime - Date.now();
  if (diff <= 0) return 'Due now';

  const secs = Math.ceil(diff / 1000);
  if (secs < 60) return `in ${secs}s`;

  const mins = Math.floor(diff / (60 * 1000));
  if (mins < 60) return `in ${mins}m`;

  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) {
    return remMins > 0 ? `in ${hours}h ${remMins}m` : `in ${hours}h`;
  }

  const days = Math.floor(hours / 24);
  return `in ${days}d`;
}

export function formatExactReminderTime(targetTime: number): string {
  const date = new Date(targetTime);
  const isToday = new Date().toDateString() === date.toDateString();
  const timeStr = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return isToday
    ? timeStr
    : `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${timeStr}`;
}
