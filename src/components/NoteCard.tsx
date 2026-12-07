import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Pin,
  Trash2,
  Archive,
  Check,
  Star,
  Lock,
  Files,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Share2,
  GitBranch,
  X,
} from 'lucide-react';
import { Note, AppSettings, FolderItem } from '../types/note';
import { ThemeConfig, getFontClass, getAnimationTransition } from '../utils/theme';
import { formatRelativeTime } from '../utils/diff';
import { playSound } from '../utils/sound';

interface NoteCardProps {
  note: Note;
  folder?: FolderItem;
  settings: AppSettings;
  searchQuery?: string;
  isCustomSort?: boolean;
  onClick: () => void;
  onTogglePin: (id: string, e: React.MouseEvent) => void;
  onToggleFavourite: (id: string, e: React.MouseEvent) => void;
  onArchive: (id: string, e: React.MouseEvent) => void;
  onDuplicate: (note: Note, e: React.MouseEvent) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  onShare?: (note: Note, e: React.MouseEvent) => void;
  onOpenHistory?: (note: Note, e: React.MouseEvent) => void;
  onRestoreFromTrash?: (id: string, e: React.MouseEvent) => void;
  onPermanentDelete?: (id: string, e: React.MouseEvent) => void;
  onMoveOrder?: (id: string, dir: 'up' | 'down', e: React.MouseEvent) => void;
  onQuickToggleChecklist: (noteId: string, checklistId: string, e: React.MouseEvent) => void;
  selectedTag?: string | null;
  onSelectTag?: (tag: string, e: React.MouseEvent) => void;
  theme: ThemeConfig;
}

function highlightMatch(text: string, query?: string) {
  if (!query || !query.trim()) return text;
  const q = query.trim();
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            style={{ backgroundColor: 'var(--an-selection)' }}
            className="text-inherit rounded px-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
}

export const NoteCard: React.FC<NoteCardProps> = ({
  note,
  folder,
  settings,
  searchQuery,
  isCustomSort = false,
  onClick,
  onTogglePin,
  onToggleFavourite,
  onArchive,
  onDuplicate,
  onDelete,
  onShare,
  onOpenHistory,
  onRestoreFromTrash,
  onPermanentDelete,
  onMoveOrder,
  onQuickToggleChecklist,
  selectedTag,
  onSelectTag,
  theme,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const checklists = note.checklists || [];
  const completedTasks = checklists.filter((c) => c.completed).length;
  const animationsOn = settings.animationsEnabled && !settings.reducedMotion;

  const isCompact = settings.viewMode === 'compact';
  const paddingClass =
    settings.cardSpacing === 'compact' || isCompact
      ? 'p-3'
      : settings.cardSpacing === 'relaxed'
      ? 'p-5'
      : 'p-4';

  const scratchColorHex = (() => {
    switch (settings.scratchColor) {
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
  })();

  const visibleChecklists = settings.autoMoveCompleted
    ? [...checklists.filter((c) => !c.completed), ...checklists.filter((c) => c.completed)]
    : checklists;

  return (
    <>
      <motion.article
        initial={animationsOn ? { opacity: 0, y: 3 } : false}
        animate={{ opacity: 1, y: 0 }}
        exit={animationsOn ? { opacity: 0, transition: { duration: 0.04 } } : undefined}
        transition={getAnimationTransition(
          settings.animationSpeed,
          settings.animationsEnabled,
          settings.reducedMotion,
          settings.transitionStyle,
          settings.animationIntensity
        )}
        onClick={() => {
          playSound('tap', settings.soundEffects);
          onClick();
        }}
        style={
          note.color
            ? {
                borderColor: `${note.color}55`,
                backgroundImage: `radial-gradient(circle at top right, ${note.color}12, transparent 55%)`,
              }
            : undefined
        }
        className={`group relative rounded-2xl border transition-shadow cursor-pointer shadow-sm hover:shadow-md active:scale-[0.995] ${paddingClass} ${theme.bgCard} ${theme.border} ${getFontClass(
          settings.fontFamily
        )}`}
      >
        {/* Quiet Unboxed Top Metadata + Touch-Accessible Actions Row */}
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className={`flex items-center gap-1.5 text-[11px] min-w-0 truncate ${theme.textMuted}`}>
            {(note.color || folder?.color) && (
              <span
                style={{ backgroundColor: note.color || folder?.color }}
                className="w-2 h-2 rounded-full shrink-0"
                aria-hidden="true"
              />
            )}
            {settings.cardFields.folder && (
              <span className={`font-medium truncate ${theme.textSecondary}`}>
                {folder?.name || note.category || 'General'}
              </span>
            )}
            {settings.cardFields.historyCount && (note.history?.length || 0) > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {note.history.length} rev{note.history.length === 1 ? '' : 's'}
                </span>
              </>
            )}
            {note.isLocked && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 text-amber-500">
                  <Lock className="w-3 h-3" />
                  Locked
                </span>
              </>
            )}
          </div>

          {/* Mobile-Friendly Visible Touch Action Controls */}
          <div className="flex items-center gap-0.5 shrink-0 -mr-1">
            {isCustomSort && onMoveOrder && !note.isTrash && (
              <>
                <button
                  type="button"
                  onClick={(e) => onMoveOrder(note.id, 'up', e)}
                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl ${theme.textMuted} ${theme.bgHover}`}
                  title="Move up"
                  aria-label="Move note up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => onMoveOrder(note.id, 'down', e)}
                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl ${theme.textMuted} ${theme.bgHover}`}
                  title="Move down"
                  aria-label="Move note down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {note.isTrash ? (
              <div className="flex items-center gap-1">
                {onRestoreFromTrash && (
                  <button
                    type="button"
                    onClick={(e) => onRestoreFromTrash(note.id, e)}
                    className="min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/20 flex items-center gap-1"
                    title="Restore note"
                    aria-label="Restore note"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                )}
                {onPermanentDelete && (
                  <button
                    type="button"
                    onClick={(e) => onPermanentDelete(note.id, e)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-rose-500 bg-rose-500/10 hover:bg-rose-500/20"
                    title="Delete permanently"
                    aria-label="Delete permanently"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <>
                {note.isFavourite && (
                  <button
                    type="button"
                    onClick={(e) => onToggleFavourite(note.id, e)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-amber-400"
                    title="Remove favourite"
                    aria-label="Toggle favourite"
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => onTogglePin(note.id, e)}
                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl transition-colors ${
                    note.isPinned
                      ? `${theme.accentText} bg-emerald-500/10`
                      : `${theme.textMuted} ${theme.bgHover}`
                  }`}
                  title={note.isPinned ? 'Unpin' : 'Pin'}
                  aria-label="Toggle pin"
                >
                  <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-current' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playSound('tap', settings.soundEffects);
                    setMenuOpen(true);
                  }}
                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl ${theme.textMuted} ${theme.bgHover}`}
                  title="Note options"
                  aria-label="More note options"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className={`font-bold text-base line-clamp-1 mb-1 ${theme.textPrimary}`}>
          {highlightMatch(note.title || 'Untitled Note', searchQuery)}
        </h3>

        {/* Excerpt or Locked Message */}
        {note.isLocked ? (
          <p className={`text-xs py-2 flex items-center gap-1.5 ${theme.textMuted}`}>
            <Lock className="w-3.5 h-3.5 text-amber-500" />
            <span>Protected by offline PIN · Tap to unlock</span>
          </p>
        ) : (
          <>
            {settings.cardFields.excerpt && note.plainText && !isCompact && (
              <p className={`text-xs line-clamp-3 mb-2.5 leading-relaxed ${theme.textSecondary}`}>
                {highlightMatch(note.plainText, searchQuery)}
              </p>
            )}

            {/* Checklist Preview with Touch-Friendly Tap Rows */}
            {settings.cardFields.checklists && checklists.length > 0 && !isCompact && (
              <div className={`mt-2 pt-2 border-t ${theme.border} space-y-1`}>
                <div className={`flex items-center justify-between text-[11px] pb-0.5 ${theme.textMuted}`}>
                  <span>Checklist</span>
                  <span className="font-mono tabular-nums">
                    {completedTasks}/{checklists.length}
                  </span>
                </div>

                {visibleChecklists.slice(0, 3).map((item) => {
                  const isLeft = settings.tickerPosition === 'left';
                  const radiusClass =
                    settings.checklistShape === 'circle'
                      ? 'rounded-full'
                      : settings.checklistShape === 'square'
                      ? 'rounded-none'
                      : 'rounded';
                  return (
                    <div
                      key={item.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickToggleChecklist(note.id, item.id, e);
                      }}
                      className={`flex items-center gap-2.5 text-xs min-h-[34px] py-1 px-1.5 -mx-1.5 rounded-lg ${theme.bgHover} select-none ${
                        isLeft ? 'flex-row' : 'flex-row-reverse text-right'
                      }`}
                    >
                      <span
                        style={{
                          backgroundColor: item.completed ? settings.checklistCheckedColor : 'transparent',
                          borderColor: item.completed
                            ? settings.checklistCheckedColor
                            : settings.checklistUncheckedColor,
                        }}
                        className={`w-4 h-4 border-[1.75px] flex items-center justify-center shrink-0 ${radiusClass} text-white`}
                      >
                        {item.completed && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>

                      <span
                        style={
                          item.completed
                            ? {
                                textDecorationLine: 'line-through',
                                textDecorationColor: scratchColorHex,
                                textDecorationThickness: '2px',
                              }
                            : undefined
                        }
                        className={`flex-1 truncate text-xs transition-opacity ${
                          item.completed ? `${theme.textMuted} opacity-65` : theme.textPrimary
                        }`}
                      >
                        {item.text}
                      </span>
                    </div>
                  );
                })}

                {checklists.length > 3 && (
                  <span className={`text-[10px] block pt-0.5 ${theme.textMuted}`}>
                    +{checklists.length - 3} more items
                  </span>
                )}
              </div>
            )}
          </>
        )}

        {/* Footer Tags + Timestamp */}
        {(note.tags?.length > 0 || settings.cardFields.timestamps) && (
          <div className={`mt-2.5 pt-2 flex items-center justify-between gap-2 text-[11px] ${theme.textMuted}`}>
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              {note.tags?.slice(0, 4).map((tag) => {
                const isTagActive = selectedTag?.toLowerCase() === tag.toLowerCase();
                return onSelectTag ? (
                  <button
                    key={tag}
                    type="button"
                    onClick={(e) => onSelectTag(tag, e)}
                    title={isTagActive ? `Clear #${tag} filter` : `Filter workspace by #${tag}`}
                    className={`min-h-[26px] px-2 py-0.5 rounded-lg font-medium transition-all truncate max-w-[120px] cursor-pointer ${
                      isTagActive
                        ? `${theme.accent} text-white shadow-sm`
                        : `${theme.bgApp} ${theme.textSecondary} hover:text-sky-400 border ${theme.border}`
                    }`}
                  >
                    #{highlightMatch(tag, searchQuery?.replace(/^#/, ''))}
                  </button>
                ) : (
                  <span key={tag} className="truncate">
                    #{tag}
                  </span>
                );
              })}
              {(note.tags?.length || 0) > 4 && (
                <span className="text-[10px] opacity-75">+{note.tags.length - 4}</span>
              )}
            </div>

            {settings.cardFields.timestamps && (
              <span className="font-mono tabular-nums shrink-0">
                {formatRelativeTime(note.updatedAt)}
              </span>
            )}
          </div>
        )}
      </motion.article>

      {/* Mobile Bottom-Sheet / Card Quick-Actions Sheet */}
      <AnimatePresence>
        {menuOpen && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
            }}
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className={`w-full sm:max-w-xs rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-2 ${theme.bgCard} ${theme.border}`}
            >
              <div className="w-10 h-1 bg-current opacity-20 rounded-full mx-auto mt-2.5 mb-1 sm:hidden" />

              <div className={`px-4 py-2.5 border-b flex items-center justify-between gap-2 ${theme.border}`}>
                <div className="min-w-0">
                  <p className={`text-xs font-bold truncate ${theme.textPrimary}`}>
                    {note.title || 'Untitled Note'}
                  </p>
                  <p className={`text-[11px] truncate ${theme.textMuted}`}>
                    {folder?.name || note.category || 'General'} · {formatRelativeTime(note.updatedAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl ${theme.bgHover} ${theme.textSecondary}`}
                  aria-label="Close options"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-2 space-y-1">
                <button
                  type="button"
                  onClick={(e) => {
                    onTogglePin(note.id, e);
                    setMenuOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-3 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <Pin className={`w-4 h-4 ${note.isPinned ? 'text-emerald-400 fill-emerald-400' : theme.textSecondary}`} />
                  <span>{note.isPinned ? 'Unpin Note' : 'Pin Note to Top'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    onToggleFavourite(note.id, e);
                    setMenuOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-3 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <Star className={`w-4 h-4 ${note.isFavourite ? 'text-amber-400 fill-amber-400' : 'text-amber-400'}`} />
                  <span>{note.isFavourite ? 'Remove from Favourites' : 'Add to Favourites'}</span>
                </button>

                {onShare && !note.isLocked && (
                  <button
                    type="button"
                    onClick={(e) => {
                      onShare(note, e);
                      setMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-3 ${theme.bgHover} ${theme.textPrimary}`}
                  >
                    <Share2 className="w-4 h-4 text-sky-400" />
                    <span>Share / Copy Note</span>
                  </button>
                )}

                {onOpenHistory && !note.isLocked && (
                  <button
                    type="button"
                    onClick={(e) => {
                      onOpenHistory(note, e);
                      setMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-3 ${theme.bgHover} ${theme.textPrimary}`}
                  >
                    <GitBranch className="w-4 h-4 text-emerald-400" />
                    <span>Revision History ({note.history?.length || 0})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    onDuplicate(note, e);
                    setMenuOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-3 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <Files className="w-4 h-4 text-violet-400" />
                  <span>Duplicate Note</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    onArchive(note.id, e);
                    setMenuOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-3 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <Archive className="w-4 h-4 text-sky-400" />
                  <span>{note.isArchived ? 'Unarchive Note' : 'Archive Note'}</span>
                </button>

                <div className={`my-1 border-t ${theme.border}`} />

                <button
                  type="button"
                  onClick={(e) => {
                    onDelete(note.id, e);
                    setMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold flex items-center gap-3 text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Move to Trash</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
