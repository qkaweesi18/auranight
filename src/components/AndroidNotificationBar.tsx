import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, Check, X } from 'lucide-react';
import { Reminder } from '../types/note';
import { ThemeConfig } from '../utils/theme';

interface AndroidNotificationBarProps {
  activeBanner: Reminder | null;
  onDismissBanner: () => void;
  onMarkDoneBanner: (reminder: Reminder) => void;
  onSnoozeBanner?: (reminder: Reminder) => void;
  onOpenNoteBanner?: (reminder: Reminder) => void;
  theme: ThemeConfig;
}

export const AndroidNotificationBar: React.FC<AndroidNotificationBarProps> = ({
  activeBanner,
  onDismissBanner,
  onMarkDoneBanner,
  theme,
}) => {
  const labelText = activeBanner
    ? activeBanner.taskText || activeBanner.noteTitle || 'Reminder'
    : '';

  return (
    <AnimatePresence>
      {activeBanner && (
        <motion.div
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="fixed top-2 left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-[330px] z-[80] pointer-events-auto"
        >
          <div
            className={`px-3 py-2 rounded-2xl border shadow-xl flex items-center justify-between gap-2 ${
              theme.isDark
                ? 'bg-neutral-900/95 border-emerald-500/40 text-white'
                : 'bg-white/95 border-emerald-500/40 text-neutral-900'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Bell className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-xs font-semibold truncate">{labelText}</span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMarkDoneBanner(activeBanner);
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold text-white flex items-center gap-1 ${theme.accent} hover:opacity-90 cursor-pointer`}
                aria-label="Mark reminder as done"
              >
                <Check className="w-3 h-3 stroke-[3]" />
                <span>Done</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismissBanner();
                }}
                className={`p-1 rounded-lg ${theme.textMuted} ${theme.bgHover} cursor-pointer`}
                aria-label="Dismiss reminder"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
