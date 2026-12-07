import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  Clock,
  Calendar,
  X,
  Trash2,
  Check,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Reminder } from '../types/note';
import { ThemeConfig } from '../utils/theme';
import {
  calculatePresetTarget,
  requestNotificationPermission,
  formatExactReminderTime,
  isNativeAndroidBridgeAvailable,
  getSystemNotificationStatus,
  ReminderPreset,
} from '../utils/reminders';
import { playSound, triggerHaptic } from '../utils/sound';

interface ReminderPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSetReminder: (targetTime: number, presetLabel: string) => void;
  onClearReminder?: () => void;
  onMarkDoneReminder?: () => void;
  existingReminder?: Reminder;
  targetTitle: string;
  theme: ThemeConfig;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export const ReminderPickerModal: React.FC<ReminderPickerModalProps> = ({
  isOpen,
  onClose,
  onSetReminder,
  onClearReminder,
  onMarkDoneReminder,
  existingReminder,
  targetTitle,
  theme,
  soundEnabled,
  hapticsEnabled,
}) => {
  const [customDateTime, setCustomDateTime] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);
  const isNativeAndroid = isNativeAndroidBridgeAvailable();
  const [permissionStatus, setPermissionStatus] = useState<string>(() =>
    getSystemNotificationStatus()
  );

  if (!isOpen) return null;

  const ensurePermissionOnGesture = async () => {
    const cur = getSystemNotificationStatus();
    if (cur === 'default') {
      const next = await requestNotificationPermission();
      setPermissionStatus(next);
    }
  };

  const handleSelectPreset = async (preset: ReminderPreset) => {
    await ensurePermissionOnGesture();
    const { targetTime, label } = calculatePresetTarget(preset);
    playSound('commit', soundEnabled);
    triggerHaptic(hapticsEnabled, [15, 25]);
    onSetReminder(targetTime, label);
    onClose();
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDateError(null);
    if (!customDateTime) return;
    const timestamp = new Date(customDateTime).getTime();
    if (isNaN(timestamp) || timestamp <= Date.now()) {
      setDateError('Choose a future time.');
      return;
    }
    await ensurePermissionOnGesture();
    const label = formatExactReminderTime(timestamp);
    playSound('commit', soundEnabled);
    triggerHaptic(hapticsEnabled, [15, 25]);
    onSetReminder(timestamp, label);
    onClose();
  };

  const handleRequestPermission = async () => {
    const perm = await requestNotificationPermission();
    setPermissionStatus(perm);
    playSound('tap', soundEnabled);
  };

  const presets: { id: ReminderPreset; label: string; highlight?: boolean }[] = [
    { id: '5m', label: '+5m' },
    { id: '15m', label: '+15m' },
    { id: '30m', label: '+30m' },
    { id: '1h', label: '+1h' },
    { id: '2h', label: '+2h', highlight: true },
    { id: 'tomorrow', label: '9 AM' },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
        className={`w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-0 ${theme.bgCard} ${theme.border}`}
      >
        <div className="w-10 h-1 bg-current opacity-20 rounded-full mx-auto mt-2.5 sm:hidden" />

        {/* Clean Header */}
        <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${theme.border} ${theme.bgApp}`}>
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-amber-500 shrink-0" />
            <div className="min-w-0">
              <h3 className={`font-bold text-sm leading-tight ${theme.textPrimary}`}>
                Reminder
              </h3>
              <p className={`text-[11px] ${theme.textSecondary} truncate`}>{targetTitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl ${theme.bgHover} ${theme.textSecondary}`}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[75dvh] overflow-y-auto aura-scroll">
          {/* Permission Strip */}
          {isNativeAndroid && permissionStatus === 'granted' ? (
            <div className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-1.5 text-[11px] text-emerald-500 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Phone notification shade ready</span>
            </div>
          ) : permissionStatus !== 'granted' && permissionStatus !== 'unsupported' ? (
            <div className="px-2.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2 text-xs">
              <div className={`flex items-center gap-1.5 text-[11px] ${theme.textPrimary}`}>
                <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Enable phone shade alerts</span>
              </div>
              <button
                type="button"
                onClick={handleRequestPermission}
                className="min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-bold bg-amber-500 text-black hover:bg-amber-400 shrink-0"
              >
                Allow
              </button>
            </div>
          ) : null}

          {/* Active Reminder Bar */}
          {existingReminder &&
            (existingReminder.status === 'pending' || existingReminder.status === 'triggered') && (
              <div className="px-3 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className={`text-[11px] font-mono truncate ${theme.textPrimary}`}>
                    {formatExactReminderTime(existingReminder.targetTime)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onMarkDoneReminder && (
                    <button
                      type="button"
                      onClick={() => {
                        onMarkDoneReminder();
                        onClose();
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold text-white flex items-center gap-1 ${theme.accent}`}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                      <span>Done</span>
                    </button>
                  )}
                  {onClearReminder && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearReminder();
                        onClose();
                        playSound('delete', soundEnabled);
                      }}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                      title="Remove reminder"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

          {/* Fast 3x2 Preset Grid */}
          <div className="grid grid-cols-3 gap-2">
            {presets.map((p) => (
              <button
                key={String(p.id)}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`min-h-[44px] py-2.5 px-2 rounded-xl border text-center font-semibold text-xs transition-colors cursor-pointer ${
                  p.highlight
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
                    : `${theme.border} ${theme.bgApp} ${theme.textPrimary} ${theme.bgHover}`
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleSelectPreset('10s')}
            className={`w-full min-h-[42px] py-2 px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-xs font-semibold text-center transition-colors cursor-pointer hover:bg-emerald-500/15`}
          >
            Quick 10s Test Alert
          </button>

          {/* Custom Date & Time */}
          <form onSubmit={handleCustomSubmit} className="space-y-2 pt-2 border-t border-[var(--an-border)]">
            <div className={`text-[11px] font-semibold flex items-center gap-1.5 ${theme.textSecondary}`}>
              <Calendar className="w-3.5 h-3.5 text-sky-400" />
              <span>Custom time</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="datetime-local"
                value={customDateTime}
                onChange={(e) => setCustomDateTime(e.target.value)}
                className={`flex-1 min-w-0 min-h-[42px] text-xs px-3 py-2 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none focus:ring-1 focus:ring-emerald-500`}
                required
              />
              <button
                type="submit"
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold text-white ${theme.accent} hover:opacity-90 shrink-0`}
              >
                Set
              </button>
            </div>
            {dateError && <p className="text-[11px] text-rose-500 font-medium">{dateError}</p>}
          </form>
        </div>
      </motion.div>
    </div>
  );
};
