import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Trash2,
  Check,
  ArrowLeftRight,
  CheckCircle2,
  Bell,
  Pencil,
} from 'lucide-react';
import {
  ChecklistItem,
  TickerPosition,
  ScratchDirection,
  ScratchSpeed,
  ScratchStyle,
  ScratchColor,
  ChecklistShape,
  ChecklistSize,
  ChecklistSpacing,
  Reminder,
} from '../types/note';
import { ThemeConfig } from '../utils/theme';
import { playSound, triggerHaptic } from '../utils/sound';
import { cancelReminderInNative } from '../utils/reminders';
import { ReminderMarker } from './ReminderMarker';
import { ReminderPickerModal } from './ReminderPickerModal';
import confetti from 'canvas-confetti';

interface AnimatedChecklistProps {
  noteId?: string;
  noteTitle?: string;
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
  tickerPosition: TickerPosition;
  onToggleTickerPosition?: () => void;
  checklistSpacing?: ChecklistSpacing;
  checklistSize?: ChecklistSize;
  checklistShape?: ChecklistShape;
  checklistCheckedColor?: string;
  checklistUncheckedColor?: string;
  autoMoveCompleted?: boolean;
  scratchDirection?: ScratchDirection;
  scratchSpeed?: ScratchSpeed;
  scratchStyle?: ScratchStyle;
  scratchColor?: ScratchColor;
  animationsEnabled?: boolean;
  theme: ThemeConfig;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  readOnly?: boolean;
}

export const AnimatedChecklist: React.FC<AnimatedChecklistProps> = ({
  noteId = '',
  noteTitle = 'Checklist Task',
  items,
  onChange,
  tickerPosition,
  onToggleTickerPosition,
  checklistSpacing = 'normal',
  checklistSize = 'md',
  checklistShape = 'rounded',
  checklistCheckedColor = '#238636',
  checklistUncheckedColor = '#6e7681',
  autoMoveCompleted = false,
  scratchDirection = 'left-to-right',
  scratchSpeed = 'turbo',
  scratchStyle = 'solid',
  scratchColor = 'rose',
  animationsEnabled = true,
  theme,
  soundEnabled,
  hapticsEnabled,
  readOnly = false,
}) => {
  const [newText, setNewText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [reminderItem, setReminderItem] = useState<ChecklistItem | null>(null);

  const completedCount = items.filter((i) => i.completed).length;
  const progressPercent = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  // Optionally sort completed items to bottom while preserving original array order on uncheck
  const displayedItems = useMemo(() => {
    if (!autoMoveCompleted) return items;
    const pending = items.filter((i) => !i.completed);
    const done = items.filter((i) => i.completed);
    return [...pending, ...done];
  }, [items, autoMoveCompleted]);

  const getScratchDuration = () => {
    if (!animationsEnabled) return 0.01;
    switch (scratchSpeed) {
      case 'lightning':
        return 0.06;
      case 'turbo':
        return 0.1;
      case 'snappy':
        return 0.15;
      case 'smooth':
        return 0.24;
      default:
        return 0.1;
    }
  };

  const getEffectiveDirection = () => {
    if (scratchDirection === 'follow-ticker') {
      return tickerPosition === 'left' ? 'left-to-right' : 'right-to-left';
    }
    return scratchDirection;
  };

  const getTransformOrigin = () => {
    const dir = getEffectiveDirection();
    switch (dir) {
      case 'right-to-left':
        return 'right center';
      case 'center-out':
        return 'center center';
      case 'left-to-right':
      default:
        return 'left center';
    }
  };

  const getLineColorHex = () => {
    switch (scratchColor) {
      case 'crimson':
        return '#ef4444';
      case 'amber':
        return '#f59e0b';
      case 'emerald':
        return '#10b981';
      case 'theme':
        return theme.palette.accent;
      case 'rose':
      default:
        return '#fb7185';
    }
  };

  const spacingGapClass =
    checklistSpacing === 'compact'
      ? 'gap-2 py-1.5 px-2'
      : checklistSpacing === 'relaxed'
      ? 'gap-4 py-3 px-3.5'
      : 'gap-3 py-2 px-2.5';

  const boxSizeClass =
    checklistSize === 'sm' ? 'w-4 h-4' : checklistSize === 'lg' ? 'w-6 h-6' : 'w-5 h-5';

  const checkIconSize =
    checklistSize === 'sm' ? 'w-3 h-3' : checklistSize === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  const shapeRadiusClass =
    checklistShape === 'circle'
      ? 'rounded-full'
      : checklistShape === 'square'
      ? 'rounded-none'
      : checklistShape === 'minimal'
      ? 'rounded-md border-2'
      : 'rounded-lg';

  const handleToggle = (id: string) => {
    const nextItems = items.map((item) => {
      if (item.id === id) {
        const nextCompleted = !item.completed;
        if (nextCompleted) {
          if (item.reminder) cancelReminderInNative(item.reminder.id);
          playSound('scratch', soundEnabled);
          triggerHaptic(hapticsEnabled, [15, 20]);
          return {
            ...item,
            completed: true,
            completedAt: Date.now(),
            reminder: item.reminder
              ? { ...item.reminder, status: 'completed' as const, completedAt: Date.now() }
              : undefined,
          };
        } else {
          playSound('uncheck', soundEnabled);
          triggerHaptic(hapticsEnabled, 10);
          return {
            ...item,
            completed: false,
            completedAt: undefined,
          };
        }
      }
      return item;
    });

    onChange(nextItems);

    const newlyCompleted = nextItems.every((i) => i.completed) && nextItems.length > 0;
    if (newlyCompleted && items.some((i) => !i.completed)) {
      playSound('success', soundEnabled);
      if (animationsEnabled) {
        try {
          confetti({
            particleCount: 36,
            spread: 55,
            origin: { y: 0.7 },
            colors: ['#10b981', '#3b82f6', '#f59e0b'],
          });
        } catch {
          // ignore
        }
      }
    }
  };

  const handleSaveEdit = (id: string) => {
    const trimmed = editingValue.trim();
    if (trimmed) {
      onChange(items.map((item) => (item.id === id ? { ...item, text: trimmed } : item)));
    }
    setEditingId(null);
    setEditingValue('');
  };

  const handleSetItemReminder = (targetTime: number, presetLabel: string) => {
    if (!reminderItem) return;
    const newReminder: Reminder = {
      id: 'rem-' + Date.now(),
      noteId,
      noteTitle: noteTitle || 'Checklist Task',
      checklistId: reminderItem.id,
      taskText: reminderItem.text,
      targetTime,
      presetLabel,
      status: 'pending',
      createdAt: Date.now(),
    };
    onChange(items.map((i) => (i.id === reminderItem.id ? { ...i, reminder: newReminder } : i)));
    setReminderItem(null);
  };

  const handleClearItemReminder = () => {
    if (!reminderItem) return;
    if (reminderItem.reminder) cancelReminderInNative(reminderItem.reminder.id);
    onChange(items.map((i) => (i.id === reminderItem.id ? { ...i, reminder: undefined } : i)));
    setReminderItem(null);
  };

  const handleAddItem = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newText.trim()) return;
    const newItem: ChecklistItem = {
      id: 'task-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      text: newText.trim(),
      completed: false,
    };
    onChange([...items, newItem]);
    setNewText('');
    playSound('tap', soundEnabled);
    triggerHaptic(hapticsEnabled, 10);
  };

  const handleDeleteItem = (id: string) => {
    onChange(items.filter((i) => i.id !== id));
    playSound('delete', soundEnabled);
    triggerHaptic(hapticsEnabled, 20);
  };

  const handleToggleAllComplete = () => {
    if (items.length === 0) return;
    const allDone = items.every((i) => i.completed);
    const now = Date.now();
    const nextItems = items.map((item) => {
      if (allDone) {
        return { ...item, completed: false, completedAt: undefined };
      }
      if (item.reminder) cancelReminderInNative(item.reminder.id);
      return {
        ...item,
        completed: true,
        completedAt: item.completedAt || now,
        reminder: item.reminder
          ? { ...item.reminder, status: 'completed' as const, completedAt: now }
          : undefined,
      };
    });
    onChange(nextItems);
    playSound(allDone ? 'uncheck' : 'success', soundEnabled);
    triggerHaptic(hapticsEnabled, 16);
  };

  const handleClearCompleted = () => {
    const remaining = items.filter((i) => !i.completed);
    if (remaining.length === items.length) return;
    items
      .filter((i) => i.completed && i.reminder)
      .forEach((i) => i.reminder && cancelReminderInNative(i.reminder.id));
    onChange(remaining);
    playSound('delete', soundEnabled);
    triggerHaptic(hapticsEnabled, 16);
  };

  const scratchDuration = getScratchDuration();
  const lineColorHex = getLineColorHex();

  return (
    <div className="w-full space-y-2.5 select-none">
      {/* Checklist Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-0.5">
        <div className="flex items-center gap-2">
          <CheckCircle2 className={`w-3.5 h-3.5 ${theme.accentText}`} />
          <span className={`font-semibold ${theme.textPrimary}`}>Checklist</span>
          <span className={`font-mono tabular-nums ${theme.textMuted}`}>
            · {completedCount}/{items.length} ({progressPercent}%)
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {!readOnly && items.length > 1 && (
            <button
              type="button"
              onClick={handleToggleAllComplete}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${theme.border} ${theme.bgHover} ${theme.textSecondary}`}
              title={completedCount === items.length ? 'Reopen all items' : 'Complete all items'}
            >
              {completedCount === items.length ? 'Reopen All' : 'Check All'}
            </button>
          )}

          {!readOnly && completedCount > 0 && (
            <button
              type="button"
              onClick={handleClearCompleted}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-500 bg-rose-500/10 border border-rose-500/25 cursor-pointer"
              title="Remove completed items from this checklist"
            >
              Clear Done ({completedCount})
            </button>
          )}

          {onToggleTickerPosition && (
            <button
              type="button"
              onClick={() => {
                onToggleTickerPosition();
                playSound('tap', soundEnabled);
                triggerHaptic(hapticsEnabled, 12);
              }}
              className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${theme.border} ${theme.bgHover} ${theme.textSecondary}`}
              title="Switch checkbox side"
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>Checkbox: {tickerPosition === 'left' ? 'Left' : 'Right'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {items.length > 0 && (
        <div className={`h-1.5 w-full rounded-full overflow-hidden ${theme.bgInput} border ${theme.border}`}>
          <motion.div
            className={`h-full ${theme.accent}`}
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={
              animationsEnabled
                ? { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                : { duration: 0.01 }
            }
          />
        </div>
      )}

      {/* Items List */}
      <div className="space-y-1.5">
        <AnimatePresence initial={false}>
          {displayedItems.map((item) => {
            const isLeft = tickerPosition === 'left';
            const isEditing = editingId === item.id;

            return (
              <motion.div
                key={item.id}
                layout={animationsEnabled ? 'position' : false}
                initial={animationsEnabled ? { opacity: 0, y: 4 } : false}
                animate={{ opacity: 1, y: 0 }}
                exit={animationsEnabled ? { opacity: 0, y: -3 } : undefined}
                transition={
                  animationsEnabled
                    ? {
                        duration: 0.1,
                        ease: [0.22, 1, 0.36, 1],
                        layout: { duration: 0.12, ease: [0.22, 1, 0.36, 1] },
                      }
                    : { duration: 0.01 }
                }
                className={`group flex items-center rounded-xl border transition-colors ${spacingGapClass} ${
                  item.completed
                    ? `${theme.border} opacity-80`
                    : `${theme.border} ${theme.bgCard}`
                } ${isLeft ? 'flex-row' : 'flex-row-reverse'}`}
              >
                {/* Interactive Custom Checkbox Button (44px accessible hit target wrapper) */}
                <button
                  type="button"
                  onClick={() => handleToggle(item.id)}
                  aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                  className="min-h-[36px] min-w-[36px] -m-1.5 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <motion.span
                    whileTap={animationsEnabled ? { scale: 0.8 } : undefined}
                    style={{
                      backgroundColor: item.completed
                        ? checklistCheckedColor
                        : checklistShape === 'minimal'
                        ? 'transparent'
                        : 'transparent',
                      borderColor: item.completed ? checklistCheckedColor : checklistUncheckedColor,
                    }}
                    className={`flex items-center justify-center border-2 transition-colors ${boxSizeClass} ${shapeRadiusClass} text-white`}
                  >
                    <AnimatePresence>
                      {item.completed && (
                        <motion.span
                          initial={animationsEnabled ? { scale: 0.4, opacity: 0 } : false}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={animationsEnabled ? { scale: 0.4, opacity: 0 } : undefined}
                          transition={{ duration: animationsEnabled ? 0.12 : 0.01, ease: [0.22, 1, 0.36, 1] }}
                          className="flex items-center justify-center"
                        >
                          <Check className={`${checkIconSize} stroke-[3.2]`} />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.span>
                </button>

                {/* Task Text or Inline Editor */}
                <div
                  className={`flex-1 min-w-0 relative ${
                    isLeft ? 'text-left' : 'text-right'
                  }`}
                >
                  {isEditing ? (
                    <input
                      type="text"
                      value={editingValue}
                      onChange={(e) => setEditingValue(e.target.value)}
                      onBlur={() => handleSaveEdit(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveEdit(item.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      className={`w-full text-sm px-2 py-1 rounded-lg border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none`}
                    />
                  ) : (
                    <div
                      onClick={() => handleToggle(item.id)}
                      className={`cursor-pointer py-0.5 text-sm transition-colors ${
                        item.completed ? theme.textMuted : theme.textPrimary
                      }`}
                    >
                      <motion.span
                        animate={{
                          opacity: item.completed ? 0.65 : 1,
                        }}
                        transition={{ duration: scratchDuration, ease: [0.22, 1, 0.36, 1] }}
                        style={
                          item.completed
                            ? {
                                textDecorationLine: 'line-through',
                                textDecorationColor: lineColorHex,
                                textDecorationThickness: scratchStyle === 'marker' ? '3px' : '2px',
                                textDecorationStyle:
                                  scratchStyle === 'double'
                                    ? 'double'
                                    : scratchStyle === 'scribble'
                                    ? 'wavy'
                                    : 'solid',
                                backgroundColor:
                                  scratchStyle === 'marker' ? `${lineColorHex}22` : undefined,
                                borderRadius: scratchStyle === 'marker' ? '4px' : undefined,
                                padding: scratchStyle === 'marker' ? '0 3px' : undefined,
                              }
                            : undefined
                        }
                        className="break-words transition-all"
                      >
                        {item.text}
                      </motion.span>
                    </div>
                  )}

                  {item.reminder && (
                    <div className="mt-1">
                      <ReminderMarker
                        reminder={item.reminder}
                        isCompleted={item.completed}
                        onOpenReminderModal={(e) => {
                          e.stopPropagation();
                          setReminderItem(item);
                        }}
                        onMarkDone={(e) => {
                          e.stopPropagation();
                          handleToggle(item.id);
                        }}
                        theme={theme}
                      />
                    </div>
                  )}
                </div>

                {/* Task Action Controls (Always visible & comfortably sized for touchscreens) */}
                {!readOnly && !isEditing && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingId(item.id);
                        setEditingValue(item.text);
                      }}
                      className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl opacity-80 sm:opacity-60 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity ${theme.textMuted} ${theme.bgHover}`}
                      title="Edit item text"
                      aria-label="Edit checklist item"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setReminderItem(item);
                      }}
                      className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl transition-opacity ${
                        item.reminder
                          ? 'opacity-100 text-amber-400'
                          : `opacity-80 sm:opacity-60 sm:group-hover:opacity-100 focus:opacity-100 ${theme.textMuted}`
                      } ${theme.bgHover}`}
                      title="Set task reminder"
                      aria-label="Set reminder"
                    >
                      <Bell className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteItem(item.id);
                      }}
                      className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl opacity-80 sm:opacity-60 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity hover:text-rose-400 ${theme.textMuted} ${theme.bgHover}`}
                      title="Delete item"
                      aria-label="Delete checklist item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Quick Add Input */}
      {!readOnly && (
        <form onSubmit={handleAddItem} className="pt-1 flex items-center gap-2">
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Add checklist item..."
            className={`flex-1 min-h-[40px] text-xs px-3 py-2 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none`}
          />
          <button
            type="submit"
            disabled={!newText.trim()}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-opacity ${
              newText.trim()
                ? `${theme.accent} text-white cursor-pointer`
                : `border ${theme.border} ${theme.textMuted} opacity-50 cursor-not-allowed`
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>
      )}

      {reminderItem && (
        <ReminderPickerModal
          isOpen={true}
          onClose={() => setReminderItem(null)}
          onSetReminder={handleSetItemReminder}
          onClearReminder={handleClearItemReminder}
          onMarkDoneReminder={() => {
            if (!reminderItem.completed) {
              handleToggle(reminderItem.id);
            }
          }}
          existingReminder={reminderItem.reminder}
          targetTitle={reminderItem.text}
          theme={theme}
          soundEnabled={soundEnabled}
          hapticsEnabled={hapticsEnabled}
        />
      )}
    </div>
  );
};
