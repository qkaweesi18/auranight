import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, CheckSquare, FileText, Feather } from 'lucide-react';
import { PlusButtonPosition, PlusButtonShape, PlusButtonSize } from '../types/note';
import { ThemeConfig } from '../utils/theme';
import { playSound, triggerHaptic } from '../utils/sound';

interface FloatingActionButtonProps {
  position: PlusButtonPosition;
  shape?: PlusButtonShape;
  size?: PlusButtonSize;
  customColor?: string;
  customCoords?: { x: number; y: number };
  onSaveCoords?: (coords: { x: number; y: number }) => void;
  animationsEnabled?: boolean;
  reducedMotion?: boolean;
  onNewNote: () => void;
  onNewChecklist: () => void;
  onNewPoem?: () => void;
  hasBottomNav?: boolean;
  theme: ThemeConfig;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({
  position,
  shape = 'pill',
  size = 'md',
  customColor,
  customCoords,
  onSaveCoords,
  animationsEnabled = true,
  reducedMotion = false,
  onNewNote,
  onNewChecklist,
  onNewPoem,
  hasBottomNav = false,
  theme,
  soundEnabled,
  hapticsEnabled,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const animOn = animationsEnabled && !reducedMotion;

  const getPositionClasses = () => {
    const bottomClass = hasBottomNav
      ? 'bottom-[5.25rem] sm:bottom-20'
      : 'bottom-6 sm:bottom-8';
    switch (position) {
      case 'bottom-left':
        return `${bottomClass} left-4 sm:left-8`;
      case 'bottom-center':
        return `${bottomClass} left-1/2 -translate-x-1/2`;
      case 'top-right':
        return 'top-20 right-4 sm:top-24 sm:right-8';
      case 'free-drag':
      case 'bottom-right':
      default:
        return `${bottomClass} right-4 sm:right-8`;
    }
  };

  const sizeClass =
    size === 'sm'
      ? shape === 'pill'
        ? 'h-12 px-4'
        : 'w-12 h-12'
      : size === 'lg'
      ? shape === 'pill'
        ? 'h-16 px-6'
        : 'w-16 h-16'
      : shape === 'pill'
      ? 'h-14 px-5'
      : 'w-14 h-14';

  const shapeClass =
    shape === 'circle'
      ? 'rounded-full'
      : shape === 'rounded-square'
      ? 'rounded-2xl'
      : 'rounded-full';

  const handleToggle = () => {
    playSound('tap', soundEnabled);
    triggerHaptic(hapticsEnabled, 18);
    setIsOpen(!isOpen);
  };

  return (
    <>
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-20"
          aria-hidden="true"
        />
      )}
      <div
        className={`fixed z-30 ${getPositionClasses()}`}
        style={{ touchAction: 'none' }}
      >
        <motion.div
          drag
          dragConstraints={{ left: -260, right: 260, top: -480, bottom: 80 }}
          dragElastic={0.12}
          initial={position === 'free-drag' && customCoords ? customCoords : undefined}
          onDragEnd={(_, info) => {
            if (onSaveCoords) {
              onSaveCoords({
                x: (customCoords?.x || 0) + info.offset.x,
                y: (customCoords?.y || 0) + info.offset.y,
              });
            }
          }}
          className="relative flex flex-col items-end"
        >
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={animOn ? { opacity: 0, scale: 0.96, y: 4 } : { opacity: 0 }}
                animate={animOn ? { opacity: 1, scale: 1, y: 0 } : { opacity: 1 }}
                exit={animOn ? { opacity: 0, scale: 0.96, y: 4 } : { opacity: 0 }}
                transition={animOn ? { duration: 0.055, ease: [0.22, 1, 0.36, 1] } : { duration: 0.01 }}
                className="mb-3 flex flex-col items-end gap-2"
              >
              {onNewPoem && (
                <motion.button
                  whileTap={animOn ? { scale: 0.94 } : undefined}
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    playSound('tap', soundEnabled);
                    triggerHaptic(hapticsEnabled, 18);
                    onNewPoem();
                  }}
                  className={`min-h-[44px] flex items-center gap-2.5 px-3.5 py-2 rounded-2xl shadow-xl border text-xs font-semibold backdrop-blur-md cursor-pointer ${theme.bgCard} ${theme.border} ${theme.textPrimary}`}
                >
                  <div className="p-1.5 rounded-lg bg-rose-500/20 text-rose-500">
                    <Feather className="w-4 h-4" />
                  </div>
                  <span>Original Poem</span>
                </motion.button>
              )}

              <motion.button
                whileTap={animOn ? { scale: 0.94 } : undefined}
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  playSound('check', soundEnabled);
                  triggerHaptic(hapticsEnabled, 18);
                  onNewChecklist();
                }}
                className={`min-h-[44px] flex items-center gap-2.5 px-3.5 py-2 rounded-2xl shadow-xl border text-xs font-semibold backdrop-blur-md cursor-pointer ${theme.bgCard} ${theme.border} ${theme.textPrimary}`}
              >
                <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-500">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <span>New To-Do List</span>
              </motion.button>

              <motion.button
                whileTap={animOn ? { scale: 0.94 } : undefined}
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  playSound('tap', soundEnabled);
                  triggerHaptic(hapticsEnabled, 18);
                  onNewNote();
                }}
                className={`min-h-[44px] flex items-center gap-2.5 px-3.5 py-2 rounded-2xl shadow-xl border text-xs font-semibold backdrop-blur-md cursor-pointer ${theme.bgCard} ${theme.border} ${theme.textPrimary}`}
              >
                <div className="p-1.5 rounded-lg bg-sky-500/20 text-sky-500">
                  <FileText className="w-4 h-4" />
                </div>
                <span>Rich Document Note</span>
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          onClick={handleToggle}
          whileTap={animOn ? { scale: 0.92 } : undefined}
          whileHover={animOn ? { scale: 1.04 } : undefined}
          style={customColor ? { backgroundColor: customColor } : undefined}
          className={`${sizeClass} ${shapeClass} flex items-center justify-center gap-2 text-white shadow-2xl cursor-pointer ${
            !customColor ? theme.accent : ''
          } focus:outline-none`}
          title="Create new note or checklist (Drag to reposition)"
          aria-label="Create new note or checklist"
        >
          <motion.div
            animate={animOn ? { rotate: isOpen ? 45 : 0 } : undefined}
            transition={animOn ? { duration: 0.07, ease: [0.22, 1, 0.36, 1] } : { duration: 0.01 }}
          >
            <Plus className={size === 'sm' ? 'w-5 h-5 stroke-[2.5]' : size === 'lg' ? 'w-7 h-7 stroke-[2.5]' : 'w-6 h-6 stroke-[2.5]'} />
          </motion.div>
          {shape === 'pill' && (
            <span className="text-xs font-bold tracking-tight pr-0.5">
              {isOpen ? 'Close' : 'New'}
            </span>
          )}
        </motion.button>
      </motion.div>
    </div>
    </>
  );
};
