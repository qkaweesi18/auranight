import React from 'react';
import { motion } from 'motion/react';
import { Bell, Clock, Check, BellRing } from 'lucide-react';
import { Reminder } from '../types/note';
import { ThemeConfig } from '../utils/theme';
import { formatReminderTimeRemaining, formatExactReminderTime } from '../utils/reminders';

interface ReminderMarkerProps {
  reminder: Reminder;
  onOpenReminderModal: (e: React.MouseEvent) => void;
  onMarkDone: (e: React.MouseEvent) => void;
  theme: ThemeConfig;
  isCompleted?: boolean;
}

export const ReminderMarker: React.FC<ReminderMarkerProps> = ({
  reminder,
  onOpenReminderModal,
  onMarkDone,
  theme,
  isCompleted = false,
}) => {
  const isTriggered = reminder.status === 'triggered' || (Date.now() >= reminder.targetTime && !isCompleted);
  const isDone = isCompleted || reminder.status === 'completed';

  if (isDone) {
    return (
      <span
        onClick={onOpenReminderModal}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono ${theme.bgApp} ${theme.textSecondary} border ${theme.border} cursor-pointer transition-colors`}
        title="Reminder completed. Tap to edit."
      >
        <Check className="w-2.5 h-2.5 text-emerald-500 stroke-[3]" />
        <span>Done • {reminder.presetLabel || 'Completed'}</span>
      </span>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 align-middle select-none">
      {/* Interactive Reminder Marker */}
      <span
        onClick={onOpenReminderModal}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono border cursor-pointer transition-all ${
          isTriggered
            ? 'bg-amber-500/15 text-amber-500 border-amber-500/60 shadow-sm animate-pulse'
            : `${theme.bgApp} ${theme.textSecondary} ${theme.border} hover:border-amber-500/60`
        }`}
        title={`Alarm set for ${formatExactReminderTime(reminder.targetTime)}. Tap to change.`}
      >
        {isTriggered ? (
          <BellRing className="w-3 h-3 text-amber-500 animate-bounce" />
        ) : (
          <Clock className="w-3 h-3 text-amber-500" />
        )}
        <span className="font-semibold">{reminder.presetLabel || formatReminderTimeRemaining(reminder.targetTime)}</span>
      </span>

      {/* Interactive "Mark Done" Action */}
      <motion.button
        whileTap={{ scale: 0.9 }}
        type="button"
        onClick={onMarkDone}
        className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 border border-emerald-500/40 flex items-center gap-1 cursor-pointer transition-colors"
        title="Mark this reminder and task as Done"
      >
        <Check className="w-2.5 h-2.5 stroke-[3]" />
        <span>Done</span>
      </motion.button>
    </div>
  );
};
