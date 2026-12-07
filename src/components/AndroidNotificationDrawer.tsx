import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  Check,
  X,
  Clock,
  Volume2,
  VolumeX,
  Vibrate,
  Trash2,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  BellOff,
} from 'lucide-react';
import { Reminder } from '../types/note';
import { ThemeConfig } from '../utils/theme';
import {
  formatReminderTimeRemaining,
  isNativeAndroidBridgeAvailable,
  getSystemNotificationStatus,
  requestNotificationPermission,
} from '../utils/reminders';

interface AndroidNotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  reminders: Reminder[];
  onMarkDone: (reminder: Reminder) => void;
  onSnooze: (reminder: Reminder) => void;
  onOpenNote: (reminder: Reminder) => void;
  onDeleteReminder: (reminder: Reminder) => void;
  onClearAll: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  hapticsEnabled: boolean;
  onToggleHaptics: () => void;
  phoneShadeEnabled: boolean;
  onTogglePhoneShade: (nextEnabled: boolean) => void;
  theme: ThemeConfig;
}

export const AndroidNotificationDrawer: React.FC<AndroidNotificationDrawerProps> = ({
  isOpen,
  onClose,
  reminders,
  onMarkDone,
  onSnooze,
  onOpenNote,
  onDeleteReminder,
  onClearAll,
  soundEnabled,
  onToggleSound,
  hapticsEnabled,
  onToggleHaptics,
  phoneShadeEnabled,
  onTogglePhoneShade,
  theme,
}) => {
  const [, setTick] = useState(0);
  const isNativeAndroid = isNativeAndroidBridgeAvailable();
  const [permissionStatus, setPermissionStatus] = useState<string>(() =>
    getSystemNotificationStatus()
  );

  useEffect(() => {
    if (!isOpen) return;
    setPermissionStatus(getSystemNotificationStatus());
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const activeReminders = reminders.filter(
    (r) =>
      r.status !== 'completed' &&
      r.status !== 'dismissed' &&
      (r.status === 'triggered' || Date.now() >= r.targetTime)
  );
  const upcomingReminders = reminders.filter(
    (r) => r.status === 'pending' && Date.now() < r.targetTime
  );
  const completedReminders = reminders.filter((r) => r.status === 'completed');

  const handlePhoneShadeClick = async () => {
    if (!phoneShadeEnabled) {
      if (getSystemNotificationStatus() !== 'granted') {
        const res = await requestNotificationPermission();
        setPermissionStatus(res);
      }
      onTogglePhoneShade(true);
      return;
    }

    if (permissionStatus !== 'granted') {
      const res = await requestNotificationPermission();
      setPermissionStatus(res);
      return;
    }

    onTogglePhoneShade(false);
  };

  const renderReminderRow = (rem: Reminder, section: 'active' | 'upcoming' | 'done') => {
    const isActive = section === 'active';
    const isDone = section === 'done';
    const headline = rem.taskText || rem.noteTitle || 'Reminder';

    return (
      <div
        key={rem.id}
        className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
          isActive
            ? 'border-amber-500/50 bg-amber-500/10'
            : isDone
            ? `${theme.border} ${theme.bgApp} opacity-65`
            : `${theme.border} ${theme.bgApp}`
        }`}
      >
        <div
          onClick={() => {
            if (rem.noteId && rem.noteId !== 'demo') onOpenNote(rem);
          }}
          className={`min-w-0 flex-1 ${
            rem.noteId && rem.noteId !== 'demo' ? 'cursor-pointer' : ''
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Bell
              className={`w-3 h-3 shrink-0 ${
                isActive ? 'text-amber-500' : isDone ? 'text-emerald-500' : theme.textMuted
              }`}
            />
            <span
              className={`text-xs font-semibold truncate ${
                isDone ? `line-through ${theme.textMuted}` : theme.textPrimary
              }`}
            >
              {headline}
            </span>
          </div>
          <div className={`text-[10px] pl-4.5 truncate ${theme.textMuted}`}>
            {isDone ? 'Completed' : formatReminderTimeRemaining(rem.targetTime)}
            {rem.taskText && rem.noteTitle ? ` · ${rem.noteTitle}` : ''}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isDone && (
            <>
              <button
                type="button"
                onClick={() => onSnooze(rem)}
                className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-medium border ${theme.border} ${theme.bgCard} ${theme.textSecondary} ${theme.bgHover} cursor-pointer`}
                title="Snooze 10m"
              >
                +10m
              </button>
              <button
                type="button"
                onClick={() => onMarkDone(rem)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[10px] font-bold text-white flex items-center gap-1 ${theme.accent} hover:opacity-90 cursor-pointer`}
                title="Mark Done"
              >
                <Check className="w-3 h-3 stroke-[3]" />
                <span>Done</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onDeleteReminder(rem)}
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            aria-label="Delete reminder"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col justify-start bg-black/60 backdrop-blur-sm"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -16, opacity: 0 }}
        transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className={`w-full max-w-md mx-auto rounded-b-2xl border-b border-x shadow-2xl overflow-hidden ${theme.bgCard} ${theme.border}`}
      >
        {/* Minimalist Drawer Header */}
        <div className={`px-3.5 py-2.5 border-b ${theme.border} ${theme.bgApp} flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            <span className={`font-bold text-xs ${theme.textPrimary}`}>Notifications</span>
            <span className={`text-[10px] font-mono ${theme.textMuted}`}>
              ({activeReminders.length + upcomingReminders.length})
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {completedReminders.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-[10px] font-semibold text-rose-500 px-2 py-1 rounded-lg hover:bg-rose-500/10"
              >
                Clear done
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`p-1 rounded-lg ${theme.textSecondary} ${theme.bgHover}`}
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Quick Toggles Row */}
        <div className={`px-3 py-2 ${theme.bgApp} border-b ${theme.border} grid grid-cols-3 gap-1.5`}>
          <button
            type="button"
            onClick={onToggleSound}
            className={`px-2 py-1.5 rounded-xl border flex items-center justify-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              soundEnabled
                ? 'border-purple-500/60 bg-purple-500/15 text-purple-500'
                : `${theme.border} ${theme.bgCard} ${theme.textMuted}`
            }`}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>Sound</span>
          </button>

          <button
            type="button"
            onClick={onToggleHaptics}
            className={`px-2 py-1.5 rounded-xl border flex items-center justify-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              hapticsEnabled
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-500'
                : `${theme.border} ${theme.bgCard} ${theme.textMuted}`
            }`}
          >
            <Vibrate className="w-3.5 h-3.5" />
            <span>Haptics</span>
          </button>

          <button
            type="button"
            onClick={handlePhoneShadeClick}
            className={`px-2 py-1.5 rounded-xl border flex items-center justify-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              !phoneShadeEnabled
                ? `${theme.border} ${theme.bgCard} ${theme.textMuted}`
                : permissionStatus === 'granted'
                ? isNativeAndroid
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-500'
                  : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-500'
                : 'border-amber-500/60 bg-amber-500/15 text-amber-500'
            }`}
          >
            {!phoneShadeEnabled ? (
              <>
                <BellOff className="w-3.5 h-3.5" />
                <span>Shade Off</span>
              </>
            ) : permissionStatus === 'granted' ? (
              <>
                {isNativeAndroid ? (
                  <Smartphone className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Shade On</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Allow</span>
              </>
            )}
          </button>
        </div>

        {/* Compact Notifications List */}
        <div className="p-2.5 max-h-[42dvh] overflow-y-auto aura-scroll space-y-1.5">
          {reminders.length === 0 ? (
            <div className={`py-5 text-center text-xs ${theme.textMuted}`}>
              No active reminders.
            </div>
          ) : (
            <>
              {activeReminders.map((rem) => renderReminderRow(rem, 'active'))}
              {upcomingReminders.map((rem) => renderReminderRow(rem, 'upcoming'))}
              {completedReminders.map((rem) => renderReminderRow(rem, 'done'))}
            </>
          )}
        </div>

        {/* Slim Drawer Handle */}
        <div
          onClick={onClose}
          className={`py-1.5 flex justify-center cursor-pointer border-t ${theme.border} ${theme.bgHover}`}
        >
          <div className="w-12 h-1 rounded-full bg-neutral-500/40" />
        </div>
      </motion.div>
    </div>
  );
};
