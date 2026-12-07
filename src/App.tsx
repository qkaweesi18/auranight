import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Sliders,
  CheckCircle2,
  GitBranch,
  BookOpen,
  Sparkles,
  ArrowLeftRight,
  Pin,
  Trash2,
  FolderOpen,
  CheckSquare,
  Bell,
  Star,
  Archive,
  Clock,
  ArrowUpDown,
  RotateCcw,
  X,
  Tag,
  Plus,
  Check,
} from 'lucide-react';
import {
  Note,
  AppSettings,
  ChecklistItem,
  NoteHistoryCommit,
  Reminder,
  FolderItem,
  SortOption,
} from './types/note';
import {
  resolveTheme,
  applyThemeToDocument,
  getFontClass,
} from './utils/theme';
import {
  loadNotes,
  saveNotes,
  loadSettings,
  saveSettings,
  loadFolders,
  saveFolders,
  loadRecentSearches,
  saveRecentSearches,
} from './utils/storage';
import {
  dispatchSystemNotification,
  syncReminderToNative,
  cancelReminderInNative,
  consumeNativeReminderActions,
  consumePendingNativeOpenNoteId,
  consumePendingSwNotificationActions,
} from './utils/reminders';
import { NoteCard } from './components/NoteCard';
import { NoteEditor } from './components/NoteEditor';
import { CustomizationModal } from './components/CustomizationModal';
import { FloatingActionButton } from './components/FloatingActionButton';
import { AndroidStatusBar, AndroidGesturePill } from './components/AndroidFrame';
import { AndroidNotificationBar } from './components/AndroidNotificationBar';
import { AndroidNotificationDrawer } from './components/AndroidNotificationDrawer';
import { ReminderMarker } from './components/ReminderMarker';
import { ReminderPickerModal } from './components/ReminderPickerModal';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { GitHubHistoryModal } from './components/GitHubHistoryModal';
import { FolderManagerModal } from './components/FolderManagerModal';
import { NoteLockModal } from './components/NoteLockModal';
import { AndroidAPKBuilderModal, ApkBuilderTab } from './components/AndroidAPKBuilderModal';
import { playSound, triggerHaptic } from './utils/sound';
import { shareNoteText } from './utils/exportShare';
import { ORIGINAL_POEM_TEMPLATE } from './utils/templates';
import {
  formatExactTimestamp,
  formatRelativeTime,
  buildNoteSnapshotText,
  analyzeCommitDiff,
  htmlToPlainText,
} from './utils/diff';

type WorkspaceTab =
  | 'notes'
  | 'recent'
  | 'tasks'
  | 'pinned'
  | 'favourites'
  | 'archived'
  | 'git'
  | 'trash';

export default function App() {
  const [notes, setNotes] = useState<Note[]>(() => loadNotes());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [folders, setFolders] = useState<FolderItem[]>(() => loadFolders());
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('notes');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchIncludeArchived, setSearchIncludeArchived] = useState(false);
  const [searchIncludeHistory, setSearchIncludeHistory] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('All');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [filterRemindersOnly, setFilterRemindersOnly] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [unlockTargetNote, setUnlockTargetNote] = useState<Note | null>(null);
  const [isCustomizationOpen, setIsCustomizationOpen] = useState(false);
  const [isFolderManagerOpen, setIsFolderManagerOpen] = useState(false);
  const [isApkBuilderOpen, setIsApkBuilderOpen] = useState(false);
  const [apkBuilderTab, setApkBuilderTab] = useState<ApkBuilderTab>('apk');
  const [historyModalNote, setHistoryModalNote] = useState<Note | null>(null);
  const [activeBanner, setActiveBanner] = useState<Reminder | null>(null);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState(false);
  const [quickTestReminder, setQuickTestReminder] = useState<Reminder | null>(null);
  const [undoTrashNoteId, setUndoTrashNoteId] = useState<string | null>(null);
  const [homeToast, setHomeToast] = useState<string | null>(null);
  const [quickTaskText, setQuickTaskText] = useState('');

  const showHomeToast = (msg: string) => {
    setHomeToast(msg);
    setTimeout(() => {
      setHomeToast((cur) => (cur === msg ? null : cur));
    }, 2400);
  };

  const [taskReminderModalItem, setTaskReminderModalItem] = useState<{
    noteId: string;
    noteTitle?: string;
    item: ChecklistItem;
  } | null>(null);

  // System dark & reduced-motion watchers
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );
  const [systemReducedMotion, setSystemReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onDark = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    const onMotion = (e: MediaQueryListEvent) => setSystemReducedMotion(e.matches);
    darkMq.addEventListener('change', onDark);
    motionMq.addEventListener('change', onMotion);
    return () => {
      darkMq.removeEventListener('change', onDark);
      motionMq.removeEventListener('change', onMotion);
    };
  }, []);

  const effectiveSettings = useMemo<AppSettings>(() => {
    const reduced =
      settings.reducedMotion ||
      (settings.respectSystemReducedMotion && systemReducedMotion);
    return {
      ...settings,
      reducedMotion: reduced,
    };
  }, [settings, systemReducedMotion]);

  const currentTheme = useMemo(
    () => resolveTheme(effectiveSettings.theme, effectiveSettings.customThemes, systemPrefersDark),
    [effectiveSettings.theme, effectiveSettings.customThemes, systemPrefersDark]
  );

  useEffect(() => {
    applyThemeToDocument(currentTheme, effectiveSettings);
  }, [currentTheme, effectiveSettings]);

  const fontClass = getFontClass(effectiveSettings.fontFamily);

  // Persistent local storage sync
  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveFolders(folders);
  }, [folders]);

  const editingNote = useMemo(
    () => notes.find((n) => n.id === editingNoteId) || null,
    [notes, editingNoteId]
  );

  const isOverlayOpen = Boolean(
    editingNote ||
      unlockTargetNote ||
      isCustomizationOpen ||
      isFolderManagerOpen ||
      isApkBuilderOpen ||
      historyModalNote ||
      isNotificationDrawerOpen ||
      taskReminderModalItem
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isOverlayOpen) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [isOverlayOpen]);

  const commitRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean || clean.length < 2) return;
    const next = [clean, ...recentSearches.filter((t) => t !== clean)].slice(0, 8);
    setRecentSearches(next);
    saveRecentSearches(next);
  };

  const handleSelectTag = (tag: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedTag((prev) =>
      prev && prev.toLowerCase() === tag.toLowerCase() ? null : tag
    );
    playSound('tap', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 10);
  };

  // All available tags across workspace notes (respecting Trash vs active/archived scope)
  const availableTags = useMemo(() => {
    const counts = new Map<string, { tag: string; count: number }>();
    notes.forEach((n) => {
      if (activeTab === 'trash') {
        if (!n.isTrash) return;
      } else {
        if (n.isTrash) return;
        if (n.isArchived && !searchIncludeArchived && activeTab !== 'archived') return;
      }

      (n.tags || []).forEach((rawTag) => {
        const clean = rawTag.trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        const existing = counts.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          counts.set(key, { tag: clean, count: 1 });
        }
      });
    });

    if (selectedTag && !counts.has(selectedTag.toLowerCase())) {
      counts.set(selectedTag.toLowerCase(), { tag: selectedTag, count: 0 });
    }

    return Array.from(counts.values()).sort(
      (a, b) => b.count - a.count || a.tag.localeCompare(b.tag)
    );
  }, [notes, activeTab, searchIncludeArchived, selectedTag]);

  const searchBarTags = useMemo(() => {
    const raw = searchQuery.trim().toLowerCase();
    const cleanQ = raw.startsWith('#') ? raw.slice(1) : raw;
    if (!cleanQ) return availableTags;
    const matched = availableTags.filter((item) =>
      item.tag.toLowerCase().includes(cleanQ)
    );
    return matched.length > 0 ? matched : availableTags;
  }, [availableTags, searchQuery]);

  // Filtered & sorted notes per active tab
  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tagTerm = q.startsWith('#') ? q.slice(1) : q;

    const list = notes.filter((n) => {
      if (activeTab === 'trash') {
        if (!n.isTrash) return false;
      } else if (activeTab === 'archived') {
        if (n.isTrash || !n.isArchived) return false;
      } else {
        if (n.isTrash) return false;
        // Include archived if searching & scope checked, otherwise only active notes
        if (n.isArchived && !(q && searchIncludeArchived)) return false;
      }

      if (activeTab === 'pinned' && !n.isPinned) return false;
      if (activeTab === 'favourites' && !n.isFavourite) return false;

      if (selectedFolderId !== 'All' && activeTab !== 'trash') {
        const matchesFolder =
          n.folderId === selectedFolderId ||
          folders.find((f) => f.id === selectedFolderId)?.name === n.category;
        if (!matchesFolder) return false;
      }

      if (
        selectedTag &&
        (!n.tags || !n.tags.some((t) => t.toLowerCase() === selectedTag.toLowerCase()))
      ) {
        return false;
      }

      if (filterRemindersOnly) {
        const hasActiveNoteRem =
          n.reminder && (n.reminder.status === 'pending' || n.reminder.status === 'triggered');
        const hasActiveTaskRem = (n.checklists || []).some(
          (c) =>
            c.reminder &&
            (c.reminder.status === 'pending' || c.reminder.status === 'triggered')
        );
        if (!hasActiveNoteRem && !hasActiveTaskRem) return false;
      }

      if (q) {
        const matchesTitle = n.title?.toLowerCase().includes(q);
        const matchesPlain = n.plainText?.toLowerCase().includes(q);
        const matchesFolderName = folders
          .find((f) => f.id === n.folderId)
          ?.name.toLowerCase()
          .includes(q);
        const matchesTags =
          Boolean(tagTerm) && n.tags?.some((t) => t.toLowerCase().includes(tagTerm));
        const matchesTasks = n.checklists?.some((c) => c.text.toLowerCase().includes(q));
        const matchesHistory =
          searchIncludeHistory &&
          n.history?.some(
            (h) =>
              h.content.toLowerCase().includes(q) ||
              h.message.toLowerCase().includes(q)
          );
        return (
          matchesTitle ||
          matchesPlain ||
          matchesFolderName ||
          matchesTags ||
          matchesTasks ||
          matchesHistory
        );
      }

      return true;
    });

    // Sort
    const sorted = [...list];
    if (activeTab === 'recent') {
      sorted.sort((a, b) => b.updatedAt - a.updatedAt);
    } else if (effectiveSettings.sortBy === 'createdAt') {
      sorted.sort((a, b) => b.createdAt - a.createdAt);
    } else if (effectiveSettings.sortBy === 'title') {
      sorted.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else if (effectiveSettings.sortBy === 'custom') {
      sorted.sort((a, b) => (a.customOrder ?? 0) - (b.customOrder ?? 0) || b.updatedAt - a.updatedAt);
    } else {
      sorted.sort((a, b) => b.updatedAt - a.updatedAt);
    }

    return sorted;
  }, [
    notes,
    activeTab,
    selectedFolderId,
    selectedTag,
    searchQuery,
    searchIncludeArchived,
    searchIncludeHistory,
    filterRemindersOnly,
    effectiveSettings.sortBy,
    folders,
  ]);

  const pinnedNotes = useMemo(
    () => (activeTab === 'notes' ? filteredNotes.filter((n) => n.isPinned) : []),
    [filteredNotes, activeTab]
  );

  const regularNotes = useMemo(
    () =>
      activeTab === 'notes'
        ? filteredNotes.filter((n) => !n.isPinned)
        : filteredNotes,
    [filteredNotes, activeTab]
  );

  // All Tasks across active notes (respects selectedTag, selectedFolderId, and searchQuery)
  const allTasks = useMemo(() => {
    const tasks: { noteId: string; noteTitle: string; item: ChecklistItem }[] = [];
    const q = searchQuery.trim().toLowerCase();
    const tagTerm = q.startsWith('#') ? q.slice(1) : q;

    notes
      .filter((n) => !n.isTrash && (!n.isArchived || (q && searchIncludeArchived)))
      .forEach((n) => {
        if (selectedFolderId !== 'All') {
          const matchesFolder =
            n.folderId === selectedFolderId ||
            folders.find((f) => f.id === selectedFolderId)?.name === n.category;
          if (!matchesFolder) return;
        }

        if (
          selectedTag &&
          (!n.tags || !n.tags.some((t) => t.toLowerCase() === selectedTag.toLowerCase()))
        ) {
          return;
        }

        const list = effectiveSettings.autoMoveCompleted
          ? [
              ...(n.checklists || []).filter((c) => !c.completed),
              ...(n.checklists || []).filter((c) => c.completed),
            ]
          : n.checklists || [];
        list.forEach((item) => {
          if (
            !q ||
            item.text.toLowerCase().includes(q) ||
            n.title.toLowerCase().includes(q) ||
            (Boolean(tagTerm) && n.tags?.some((t) => t.toLowerCase().includes(tagTerm)))
          ) {
            tasks.push({ noteId: n.id, noteTitle: n.title, item });
          }
        });
      });
    return tasks;
  }, [
    notes,
    effectiveSettings.autoMoveCompleted,
    searchQuery,
    searchIncludeArchived,
    selectedFolderId,
    selectedTag,
    folders,
  ]);

  // Revision history notes (respects workspace tag, folder, and search filters)
  const filteredHistoryNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tagTerm = q.startsWith('#') ? q.slice(1) : q;

    return notes.filter((n) => {
      if (n.isTrash || !n.history || n.history.length === 0) return false;
      if (n.isArchived && !(q && searchIncludeArchived)) return false;

      if (selectedFolderId !== 'All') {
        const matchesFolder =
          n.folderId === selectedFolderId ||
          folders.find((f) => f.id === selectedFolderId)?.name === n.category;
        if (!matchesFolder) return false;
      }

      if (
        selectedTag &&
        (!n.tags || !n.tags.some((t) => t.toLowerCase() === selectedTag.toLowerCase()))
      ) {
        return false;
      }

      if (q) {
        return (
          n.title?.toLowerCase().includes(q) ||
          n.plainText?.toLowerCase().includes(q) ||
          (Boolean(tagTerm) && n.tags?.some((t) => t.toLowerCase().includes(tagTerm))) ||
          n.history.some(
            (h) =>
              h.message.toLowerCase().includes(q) ||
              h.content.toLowerCase().includes(q)
          )
        );
      }
      return true;
    });
  }, [notes, searchQuery, searchIncludeArchived, selectedFolderId, selectedTag, folders]);

  // All reminders (note-level, task-level, plus optional quick test reminder)
  const allReminders = useMemo(() => {
    const list: Reminder[] = [];
    notes
      .filter((n) => !n.isTrash)
      .forEach((n) => {
        if (n.reminder) list.push(n.reminder);
        n.checklists?.forEach((item) => {
          if (item.reminder) list.push(item.reminder);
        });
      });
    if (quickTestReminder) {
      list.push(quickTestReminder);
    }
    return list.sort((a, b) => a.targetTime - b.targetTime);
  }, [notes, quickTestReminder]);

  const pendingReminders = useMemo(
    () => allReminders.filter((r) => r.status === 'pending' || r.status === 'triggered'),
    [allReminders]
  );

  const triggeredRemindersCount = useMemo(
    () => allReminders.filter((r) => r.status === 'triggered').length,
    [allReminders]
  );

  // Sync reminders to native Android APK AlarmManager & NotificationManager
  const syncedNativeIdsRef = useRef<Map<string, string>>(new Map());
  useEffect(() => {
    if (!settings.phoneShadeEnabled) {
      syncedNativeIdsRef.current.forEach((_sig, oldId) => {
        cancelReminderInNative(oldId);
      });
      syncedNativeIdsRef.current.clear();
      return;
    }

    const nextMap = new Map<string, string>();
    allReminders.forEach((rem) => {
      const signature = `${rem.status}|${rem.targetTime}|${rem.noteTitle}|${rem.taskText || ''}`;
      nextMap.set(rem.id, signature);
      if (syncedNativeIdsRef.current.get(rem.id) !== signature) {
        syncReminderToNative(rem);
      }
    });
    syncedNativeIdsRef.current.forEach((_sig, oldId) => {
      if (!nextMap.has(oldId)) {
        cancelReminderInNative(oldId);
      }
    });
    syncedNativeIdsRef.current = nextMap;
  }, [allReminders, settings.phoneShadeEnabled]);

  const notesRef = useRef(notes);
  notesRef.current = notes;

  const applyShadeReminderAction = (
    type: 'DONE' | 'SNOOZE' | 'FIRED',
    reminderId: string,
    timestampOverride?: number
  ) => {
    if (!reminderId) return;
    const now = Date.now();
    if (type === 'FIRED') {
      const firedAt = timestampOverride || now;
      setQuickTestReminder((cur) =>
        cur && cur.id === reminderId && cur.status === 'pending'
          ? { ...cur, status: 'triggered', triggeredAt: firedAt }
          : cur
      );
      setNotes((prevNotes) =>
        prevNotes.map((n) => {
          let updated = false;
          let nextNoteReminder = n.reminder;
          if (n.reminder?.id === reminderId && n.reminder.status === 'pending') {
            nextNoteReminder = { ...n.reminder, status: 'triggered', triggeredAt: firedAt };
            updated = true;
          }
          const nextChecklists = (n.checklists || []).map((chk) => {
            if (chk.reminder?.id === reminderId && chk.reminder.status === 'pending') {
              updated = true;
              return {
                ...chk,
                reminder: { ...chk.reminder, status: 'triggered' as const, triggeredAt: firedAt },
              };
            }
            return chk;
          });
          return updated ? { ...n, reminder: nextNoteReminder, checklists: nextChecklists } : n;
        })
      );
    } else if (type === 'DONE') {
      cancelReminderInNative(reminderId);
      setQuickTestReminder((cur) =>
        cur && cur.id === reminderId
          ? { ...cur, status: 'completed', completedAt: now }
          : cur
      );
      setNotes((prevNotes) =>
        prevNotes.map((n) => {
          let updated = false;
          let nextNoteReminder = n.reminder;
          if (n.reminder?.id === reminderId) {
            nextNoteReminder = { ...n.reminder, status: 'completed', completedAt: now };
            updated = true;
          }
          const nextChecklists = (n.checklists || []).map((chk) => {
            if (chk.reminder?.id === reminderId) {
              updated = true;
              return {
                ...chk,
                completed: true,
                completedAt: now,
                reminder: { ...chk.reminder, status: 'completed' as const, completedAt: now },
              };
            }
            return chk;
          });
          return updated
            ? { ...n, reminder: nextNoteReminder, checklists: nextChecklists, updatedAt: now }
            : n;
        })
      );
      setActiveBanner((cur) => (cur?.id === reminderId ? null : cur));
    } else if (type === 'SNOOZE') {
      const snoozeAt = timestampOverride || now + 10 * 60 * 1000;
      setQuickTestReminder((cur) =>
        cur && cur.id === reminderId
          ? { ...cur, status: 'pending', targetTime: snoozeAt, presetLabel: 'Snoozed 10m' }
          : cur
      );
      setNotes((prevNotes) =>
        prevNotes.map((n) => ({
          ...n,
          reminder:
            n.reminder?.id === reminderId
              ? { ...n.reminder, status: 'pending', targetTime: snoozeAt, presetLabel: 'Snoozed 10m' }
              : n.reminder,
          checklists: (n.checklists || []).map((c) =>
            c.reminder?.id === reminderId
              ? {
                  ...c,
                  reminder: {
                    ...c.reminder,
                    status: 'pending',
                    targetTime: snoozeAt,
                    presetLabel: 'Snoozed 10m',
                  },
                }
              : c
          ),
        }))
      );
      setActiveBanner((cur) => (cur?.id === reminderId ? null : cur));
    }
  };

  const applyNativeShadeActions = (): Set<string> => {
    const handledIds = new Set<string>();
    const events = consumeNativeReminderActions();
    events.forEach((evt) => {
      handledIds.add(evt.id);
      applyShadeReminderAction(
        evt.type,
        evt.id,
        evt.type === 'FIRED' ? evt.firedAt : evt.snoozeAt
      );
    });

    const openNoteId = consumePendingNativeOpenNoteId();
    if (openNoteId && openNoteId !== 'demo') {
      const target = notesRef.current.find((n) => n.id === openNoteId && !n.isTrash);
      if (target) {
        setActiveBanner(null);
        setIsNotificationDrawerOpen(false);
        if (target.isLocked) {
          setUnlockTargetNote(target);
        } else {
          setEditingNoteId(target.id);
        }
      }
    }

    consumePendingSwNotificationActions().then((swEvents) => {
      swEvents.forEach((evt) => {
        if ((evt.action === 'mark-done' || evt.action === 'done') && evt.reminderId) {
          applyShadeReminderAction('DONE', evt.reminderId);
        } else if (evt.action === 'snooze' && evt.reminderId) {
          applyShadeReminderAction('SNOOZE', evt.reminderId);
        }
      });
    });

    return handledIds;
  };

  // Sync native Android & Service Worker phone notification shade actions
  useEffect(() => {
    applyNativeShadeActions();
    const onNativeSync = () => {
      applyNativeShadeActions();
    };
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        applyNativeShadeActions();
      }
    };
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data) return;
      if (data.type === 'AURANOTES_SW_FIRED' && data.reminderId) {
        applyShadeReminderAction('FIRED', data.reminderId, data.firedAt);
        return;
      }
      if (data.type !== 'AURANOTES_NOTIFICATION_ACTION') return;
      if ((data.action === 'mark-done' || data.action === 'done') && data.reminderId) {
        applyShadeReminderAction('DONE', data.reminderId);
      } else if (data.action === 'snooze' && data.reminderId) {
        applyShadeReminderAction('SNOOZE', data.reminderId);
      } else if (data.action === 'open' && data.noteId && data.noteId !== 'demo') {
        const target = notesRef.current.find((n) => n.id === data.noteId && !n.isTrash);
        if (target) {
          setActiveBanner(null);
          setIsNotificationDrawerOpen(false);
          if (target.isLocked) {
            setUnlockTargetNote(target);
          } else {
            setEditingNoteId(target.id);
          }
        }
      }
    };
    window.addEventListener('auranotes-native-sync', onNativeSync);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }
    return () => {
      window.removeEventListener('auranotes-native-sync', onNativeSync);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, []);

  // Reminder Polling
  useEffect(() => {
    const checkReminders = () => {
      const handledIds = applyNativeShadeActions();
      const now = Date.now();
      allReminders.forEach((rem) => {
        if (handledIds.has(rem.id)) return;
        if (rem.status === 'pending' && now >= rem.targetTime) {
          if (settings.phoneShadeEnabled) {
            dispatchSystemNotification(rem, settings.soundEffects, settings.hapticFeedback);
          } else {
            playSound('bell', settings.soundEffects);
            triggerHaptic(settings.hapticFeedback, [100, 80, 120]);
          }
          setActiveBanner(rem);

          if (quickTestReminder?.id === rem.id) {
            setQuickTestReminder((cur) =>
              cur ? { ...cur, status: 'triggered', triggeredAt: now } : cur
            );
            return;
          }

          setNotes((prevNotes) =>
            prevNotes.map((n) => {
              let updated = false;
              let nextNoteReminder = n.reminder;
              if (n.reminder?.id === rem.id) {
                nextNoteReminder = { ...n.reminder, status: 'triggered', triggeredAt: now };
                updated = true;
              }
              const nextChecklists = (n.checklists || []).map((chk) => {
                if (chk.reminder?.id === rem.id) {
                  updated = true;
                  return {
                    ...chk,
                    reminder: { ...chk.reminder, status: 'triggered' as const, triggeredAt: now },
                  };
                }
                return chk;
              });
              return updated
                ? { ...n, reminder: nextNoteReminder, checklists: nextChecklists }
                : n;
            })
          );
        }
      });
    };

    checkReminders();
    const hasImminent = allReminders.some(
      (r) => r.status === 'pending' && r.targetTime - Date.now() <= 90 * 1000
    );
    const interval = setInterval(checkReminders, hasImminent ? 1000 : 3000);
    return () => clearInterval(interval);
  }, [
    allReminders,
    quickTestReminder,
    settings.soundEffects,
    settings.hapticFeedback,
    settings.phoneShadeEnabled,
  ]);

  const handleMarkDoneReminder = (reminder: Reminder) => {
    playSound('scratch', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, [15, 25]);
    cancelReminderInNative(reminder.id);

    if (quickTestReminder?.id === reminder.id) {
      setQuickTestReminder({
        ...quickTestReminder,
        status: 'completed',
        completedAt: Date.now(),
      });
      setActiveBanner(null);
      return;
    }

    setNotes((prevNotes) =>
      prevNotes.map((n) => {
        let updated = false;
        let nextNoteReminder = n.reminder;
        if (n.reminder?.id === reminder.id) {
          nextNoteReminder = {
            ...n.reminder,
            status: 'completed',
            completedAt: Date.now(),
          };
          updated = true;
        }
        const nextChecklists = (n.checklists || []).map((chk) => {
          if (chk.id === reminder.checklistId || chk.reminder?.id === reminder.id) {
            updated = true;
            return {
              ...chk,
              completed: true,
              completedAt: Date.now(),
              reminder: chk.reminder
                ? { ...chk.reminder, status: 'completed' as const, completedAt: Date.now() }
                : undefined,
            };
          }
          return chk;
        });
        return updated ? { ...n, reminder: nextNoteReminder, checklists: nextChecklists } : n;
      })
    );
    setActiveBanner(null);
  };

  const handleSnoozeReminder = (reminder: Reminder) => {
    const snoozedTarget = Date.now() + 10 * 60 * 1000;
    playSound('tap', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 15);

    if (quickTestReminder?.id === reminder.id) {
      const updated: Reminder = {
        ...quickTestReminder,
        status: 'pending',
        targetTime: snoozedTarget,
        presetLabel: 'Snoozed 10m',
      };
      setQuickTestReminder(updated);
      if (settings.phoneShadeEnabled) {
        syncReminderToNative(updated);
      }
      setActiveBanner(null);
      return;
    }

    setNotes((prev) =>
      prev.map((n) => ({
        ...n,
        reminder:
          n.reminder?.id === reminder.id
            ? { ...n.reminder, status: 'pending', targetTime: snoozedTarget, presetLabel: 'Snoozed 10m' }
            : n.reminder,
        checklists: (n.checklists || []).map((c) =>
          c.reminder?.id === reminder.id
            ? {
                ...c,
                reminder: {
                  ...c.reminder,
                  status: 'pending',
                  targetTime: snoozedTarget,
                  presetLabel: 'Snoozed 10m',
                },
              }
            : c
        ),
      }))
    );
    setActiveBanner(null);
  };

  const handleDeleteReminder = (reminder: Reminder) => {
    playSound('delete', settings.soundEffects);
    cancelReminderInNative(reminder.id);

    if (quickTestReminder?.id === reminder.id) {
      setQuickTestReminder(null);
      if (activeBanner?.id === reminder.id) setActiveBanner(null);
      return;
    }

    setNotes((prev) =>
      prev.map((n) => ({
        ...n,
        reminder: n.reminder?.id === reminder.id ? undefined : n.reminder,
        checklists: (n.checklists || []).map((c) =>
          c.reminder?.id === reminder.id ? { ...c, reminder: undefined } : c
        ),
      }))
    );
    if (activeBanner?.id === reminder.id) setActiveBanner(null);
  };

  const handleOpenNoteFromReminder = (reminder: Reminder) => {
    if (!reminder.noteId || reminder.noteId === 'demo') return;
    const target = notes.find((n) => n.id === reminder.noteId && !n.isTrash);
    if (!target) return;
    setActiveBanner(null);
    setIsNotificationDrawerOpen(false);
    handleOpenNote(target);
  };

  // Open note with optional PIN lock guard
  const handleOpenNote = (note: Note) => {
    if (note.isLocked) {
      setUnlockTargetNote(note);
      return;
    }
    setEditingNoteId(note.id);
  };

  // Create Note or To-Do List
  const handleCreateNewNote = (isChecklistDefault = false) => {
    const now = Date.now();
    const targetFolder =
      selectedFolderId !== 'All'
        ? folders.find((f) => f.id === selectedFolderId)
        : folders.find((f) => f.name === (isChecklistDefault ? 'Tasks' : 'General')) || folders[0];

    const initialTitle = isChecklistDefault ? 'New To-Do List' : 'Untitled Note';
    const initialContent = isChecklistDefault ? '' : '<p></p>';
    const initialChecklists: ChecklistItem[] = isChecklistDefault
      ? [{ id: 'chk-' + now, text: 'First task', completed: false }]
      : [];

    const initialSnapshot = buildNoteSnapshotText(
      initialTitle,
      initialContent,
      initialChecklists,
      settings.recordFormattingChanges
    );

    const minCustomOrder = notes.reduce(
      (min, item) => Math.min(min, item.customOrder ?? 0),
      0
    );

    const newNote: Note = {
      id: 'note-' + now + '-' + Math.random().toString(36).slice(2, 6),
      title: initialTitle,
      content: initialContent,
      plainText: '',
      category: targetFolder?.name || 'General',
      folderId: targetFolder?.id || 'folder-general',
      tags: [],
      isPinned: activeTab === 'pinned',
      isFavourite: activeTab === 'favourites',
      isArchived: false,
      isTrash: false,
      customOrder: minCustomOrder - 1,
      historyEnabled: settings.enableGitHistory,
      createdAt: now,
      updatedAt: now,
      checklists: initialChecklists,
      history: settings.enableGitHistory
        ? [
            {
              id: 'commit-' + now,
              timestamp: now,
              title: initialTitle,
              content: initialSnapshot,
              htmlContent: initialContent,
              message: 'Created note',
              author: 'Offline User',
              changeType: 'create',
              diffStats: { additions: 1, deletions: 0 },
            },
          ]
        : [],
    };

    setNotes((prev) => [newNote, ...prev]);
    setEditingNoteId(newNote.id);
    playSound('tap', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 16);
  };

  const handleCreatePoemNote = () => {
    const now = Date.now();
    const targetFolder =
      folders.find((f) => f.name === ORIGINAL_POEM_TEMPLATE.category) || folders[0];
    const minCustomOrder = notes.reduce(
      (min, item) => Math.min(min, item.customOrder ?? 0),
      0
    );
    const snapshot = `# ${ORIGINAL_POEM_TEMPLATE.title}\n\n${ORIGINAL_POEM_TEMPLATE.plainText}`;

    const newNote: Note = {
      id: 'note-' + now + '-poem',
      title: ORIGINAL_POEM_TEMPLATE.title,
      content: ORIGINAL_POEM_TEMPLATE.htmlContent,
      plainText: ORIGINAL_POEM_TEMPLATE.plainText,
      category: targetFolder?.name || 'Personal',
      folderId: targetFolder?.id || 'folder-personal',
      tags: ORIGINAL_POEM_TEMPLATE.tags,
      color: ORIGINAL_POEM_TEMPLATE.color,
      isPinned: activeTab === 'pinned',
      isFavourite: true,
      isArchived: false,
      isTrash: false,
      customOrder: minCustomOrder - 1,
      historyEnabled: settings.enableGitHistory,
      createdAt: now,
      updatedAt: now,
      checklists: [],
      history: settings.enableGitHistory
        ? [
            {
              id: 'commit-' + now,
              timestamp: now,
              title: ORIGINAL_POEM_TEMPLATE.title,
              content: snapshot,
              htmlContent: ORIGINAL_POEM_TEMPLATE.htmlContent,
              message: 'Composed original poem',
              author: 'Offline User',
              changeType: 'create',
              diffStats: { additions: 16, deletions: 0 },
            },
          ]
        : [],
    };

    setNotes((prev) => [newNote, ...prev]);
    setEditingNoteId(newNote.id);
    playSound('success', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 14);
  };

  // Save Note updates with retention trimming
  const handleSaveNote = (
    updatedNote: Note,
    createCommit = false,
    commitMsg?: string
  ) => {
    const now = Date.now();
    setNotes((prev) =>
      prev.map((existingNote) => {
        if (existingNote.id !== updatedNote.id) return existingNote;

        let updatedHistory = [...(existingNote.history || [])];
        const perNoteHistory =
          updatedNote.historyEnabled !== undefined
            ? updatedNote.historyEnabled
            : settings.enableGitHistory;

        if (createCommit && (perNoteHistory || commitMsg)) {
          const lastCommit = updatedHistory[updatedHistory.length - 1];
          const prevContent = lastCommit ? lastCommit.content : '';
          const nextSnapshot = buildNoteSnapshotText(
            updatedNote.title,
            updatedNote.content,
            updatedNote.checklists || [],
            settings.recordFormattingChanges
          );
          const analysis = analyzeCommitDiff(prevContent, nextSnapshot);

          if (analysis.hasChanges || commitMsg) {
            const newCommit: NoteHistoryCommit = {
              id: 'commit-' + now + '-' + Math.random().toString(36).slice(2, 6),
              timestamp: now,
              title: updatedNote.title,
              content: nextSnapshot || updatedNote.plainText || updatedNote.title,
              htmlContent: updatedNote.content,
              message: commitMsg || analysis.autoMessage,
              author: 'Offline User',
              changeType: analysis.changeType,
              diffStats: {
                additions: analysis.additions,
                deletions: analysis.deletions,
              },
            };
            updatedHistory.push(newCommit);

            if (
              settings.revisionRetentionLimit > 0 &&
              updatedHistory.length > settings.revisionRetentionLimit
            ) {
              updatedHistory = updatedHistory.slice(-settings.revisionRetentionLimit);
            }
          }
        }

        return {
          ...updatedNote,
          history: updatedHistory,
          updatedAt: now,
        };
      })
    );
  };

  const handleTogglePin = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = notes.find((n) => n.id === id);
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n)));
    playSound('tap', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 12);
    if (target) {
      showHomeToast(!target.isPinned ? 'Pinned to top' : 'Unpinned');
    }
  };

  const handleToggleFavourite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = notes.find((n) => n.id === id);
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isFavourite: !n.isFavourite } : n))
    );
    playSound('tap', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 12);
    if (target) {
      showHomeToast(!target.isFavourite ? 'Added to Favourites' : 'Removed from Favourites');
    }
  };

  const handleArchiveNote = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const target = notes.find((n) => n.id === id);
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, isArchived: !n.isArchived, isPinned: false } : n
      )
    );
    playSound('tap', settings.soundEffects);
    if (target) {
      showHomeToast(!target.isArchived ? 'Archived note' : 'Moved back to notes');
    }
  };

  const handleDuplicateNote = (src: Note, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const now = Date.now();
    const copy: Note = {
      ...src,
      id: 'note-' + now + '-' + Math.random().toString(36).slice(2, 6),
      title: `${src.title || 'Untitled'} (Copy)`,
      isPinned: false,
      isTrash: false,
      createdAt: now,
      updatedAt: now,
      history: settings.enableGitHistory
        ? [
            {
              id: 'commit-' + now,
              timestamp: now,
              title: `${src.title || 'Untitled'} (Copy)`,
              content: buildNoteSnapshotText(
                `${src.title || 'Untitled'} (Copy)`,
                src.content,
                src.checklists || [],
                settings.recordFormattingChanges
              ),
              htmlContent: src.content,
              message: `Duplicated from "${src.title || 'Untitled'}"`,
              author: 'Offline User',
              changeType: 'create',
              diffStats: { additions: 1, deletions: 0 },
            },
          ]
        : [],
    };
    setNotes((prev) => [copy, ...prev]);
    playSound('commit', settings.soundEffects);
    showHomeToast('Duplicated note');
  };

  const handleShareNoteFromCard = async (src: Note, e: React.MouseEvent) => {
    e.stopPropagation();
    const body = htmlToPlainText(src.content || '') || src.plainText || '';
    const checklistPart =
      (src.checklists || []).length > 0
        ? `\n\nChecklist:\n${(src.checklists || [])
            .map((c) => `[${c.completed ? 'x' : ' '}] ${c.text}`)
            .join('\n')}`
        : '';
    const fullText = `${src.title || 'Untitled Note'}\n\n${body}${checklistPart}`;
    const res = await shareNoteText(src.title || 'AuraNotes Note', fullText);
    if (res === 'cancelled') return;
    playSound('success', settings.soundEffects);
    showHomeToast(res === 'clipboard' ? 'Copied note to clipboard' : 'Shared note');
  };

  const handleQuickAddTaskToWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTaskText.trim();
    if (!clean) return;
    const now = Date.now();
    const newItem: ChecklistItem = {
      id: 'task-' + now + '-' + Math.random().toString(36).slice(2, 6),
      text: clean,
      completed: false,
    };

    const existingTaskNote = notes.find(
      (n) => !n.isTrash && !n.isArchived && (n.checklists || []).length > 0
    );

    if (existingTaskNote) {
      setNotes((prev) =>
        prev.map((n) => {
          if (n.id !== existingTaskNote.id) return n;
          const nextChecklists = [newItem, ...(n.checklists || [])];
          let nextHistory = n.history || [];
          const perNoteHistory =
            n.historyEnabled !== undefined ? n.historyEnabled : settings.enableGitHistory;
          if (perNoteHistory) {
            const snap = buildNoteSnapshotText(
              n.title,
              n.content,
              nextChecklists,
              settings.recordFormattingChanges
            );
            nextHistory = [
              ...nextHistory,
              {
                id: 'commit-' + now,
                timestamp: now,
                title: n.title,
                content: snap,
                htmlContent: n.content,
                message: `Added task: "${clean.slice(0, 32)}"`,
                author: 'Offline User',
                changeType: 'modify',
                diffStats: { additions: 1, deletions: 0 },
              },
            ];
          }
          return {
            ...n,
            checklists: nextChecklists,
            history: nextHistory,
            updatedAt: now,
          };
        })
      );
    } else {
      const tasksFolder = folders.find((f) => f.name === 'Tasks') || folders[0];
      const newNote: Note = {
        id: 'note-' + now + '-tasks',
        title: 'Quick To-Do List',
        content: '',
        plainText: '',
        category: tasksFolder?.name || 'Tasks',
        folderId: tasksFolder?.id || 'folder-tasks',
        tags: ['To-Do'],
        isPinned: false,
        isArchived: false,
        isTrash: false,
        historyEnabled: settings.enableGitHistory,
        createdAt: now,
        updatedAt: now,
        checklists: [newItem],
        history: settings.enableGitHistory
          ? [
              {
                id: 'commit-' + now,
                timestamp: now,
                title: 'Quick To-Do List',
                content: `[ ] ${clean}`,
                htmlContent: '',
                message: `Created To-Do: "${clean.slice(0, 32)}"`,
                author: 'Offline User',
                changeType: 'create',
                diffStats: { additions: 1, deletions: 0 },
              },
            ]
          : [],
      };
      setNotes((prev) => [newNote, ...prev]);
    }

    setQuickTaskText('');
    playSound('check', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 15);
    showHomeToast('Added to-do task');
  };

  const handleClearCompletedTasks = () => {
    const completedCount = allTasks.filter((t) => t.item.completed).length;
    if (completedCount === 0) return;
    const now = Date.now();
    setNotes((prev) =>
      prev.map((n) => {
        if (n.isTrash || !(n.checklists || []).some((c) => c.completed)) return n;
        const remaining = (n.checklists || []).filter((c) => !c.completed);
        let nextHistory = n.history || [];
        const perNoteHistory =
          n.historyEnabled !== undefined ? n.historyEnabled : settings.enableGitHistory;
        if (perNoteHistory) {
          const snap = buildNoteSnapshotText(
            n.title,
            n.content,
            remaining,
            settings.recordFormattingChanges
          );
          nextHistory = [
            ...nextHistory,
            {
              id: 'commit-' + now + '-' + Math.random().toString(36).slice(2, 5),
              timestamp: now,
              title: n.title,
              content: snap,
              htmlContent: n.content,
              message: 'Cleared completed checklist tasks',
              author: 'Offline User',
              changeType: 'modify',
              diffStats: { additions: 0, deletions: (n.checklists || []).length - remaining.length },
            },
          ];
        }
        return { ...n, checklists: remaining, history: nextHistory, updatedAt: now };
      })
    );
    playSound('delete', settings.soundEffects);
    showHomeToast(`Cleared ${completedCount} done task${completedCount > 1 ? 's' : ''}`);
  };

  const handleDeleteNote = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, isTrash: true } : n)));
    setUndoTrashNoteId(id);
    setTimeout(() => {
      setUndoTrashNoteId((cur) => (cur === id ? null : cur));
    }, 5500);
    playSound('delete', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 20);
  };

  const handleRestoreFromTrash = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, isTrash: false } : n)));
    if (undoTrashNoteId === id) setUndoTrashNoteId(null);
    playSound('tap', settings.soundEffects);
    showHomeToast('Restored note');
  };

  const handlePermanentDelete = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setNotes((prev) => prev.filter((n) => n.id !== id));
    playSound('delete', settings.soundEffects);
    showHomeToast('Permanently deleted');
  };

  const handleEmptyTrash = () => {
    setNotes((prev) => prev.filter((n) => !n.isTrash));
    playSound('delete', settings.soundEffects);
    showHomeToast('Emptied trash');
  };

  const handleMoveOrder = (id: string, dir: 'up' | 'down', e: React.MouseEvent) => {
    e.stopPropagation();
    const list = regularNotes;
    const idx = list.findIndex((n) => n.id === id);
    if (idx === -1) return;
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= list.length) return;

    const normalized = list.map((item, i) => ({ id: item.id, order: i }));
    const temp = normalized[idx].order;
    normalized[idx].order = normalized[swapIdx].order;
    normalized[swapIdx].order = temp;

    const orderMap = new Map(normalized.map((o) => [o.id, o.order]));
    setNotes((prev) =>
      prev.map((n) => (orderMap.has(n.id) ? { ...n, customOrder: orderMap.get(n.id) } : n))
    );
    playSound('tap', settings.soundEffects);
  };

  const handleQuickToggleChecklist = (
    noteId: string,
    checklistId: string,
    e?: React.MouseEvent | React.SyntheticEvent
  ) => {
    if (e) e.stopPropagation();
    const now = Date.now();
    setNotes((prev) =>
      prev.map((note) => {
        if (note.id !== noteId) return note;
        let toggledItemText = '';
        let toggledState = false;
        const nextChecklists = (note.checklists || []).map((item) => {
          if (item.id === checklistId) {
            const nextCompleted = !item.completed;
            toggledItemText = item.text;
            toggledState = nextCompleted;
            if (nextCompleted) {
              playSound('scratch', settings.soundEffects);
              triggerHaptic(settings.hapticFeedback, [15, 20]);
              return {
                ...item,
                completed: true,
                completedAt: now,
                reminder: item.reminder
                  ? { ...item.reminder, status: 'completed' as const, completedAt: now }
                  : undefined,
              };
            } else {
              playSound('uncheck', settings.soundEffects);
              return { ...item, completed: false, completedAt: undefined };
            }
          }
          return item;
        });

        let nextHistory = note.history || [];
        const perNoteHistory =
          note.historyEnabled !== undefined ? note.historyEnabled : settings.enableGitHistory;

        if (perNoteHistory && toggledItemText) {
          const nextSnapshot = buildNoteSnapshotText(
            note.title,
            note.content,
            nextChecklists,
            settings.recordFormattingChanges
          );
          const lastContent =
            nextHistory.length > 0 ? nextHistory[nextHistory.length - 1].content : '';
          const analysis = analyzeCommitDiff(lastContent, nextSnapshot);
          nextHistory = [
            ...nextHistory,
            {
              id: 'commit-' + now + '-' + Math.random().toString(36).slice(2, 6),
              timestamp: now,
              title: note.title,
              content: nextSnapshot,
              htmlContent: note.content,
              message: `${toggledState ? 'Checked off' : 'Unchecked'}: "${toggledItemText.slice(0, 32)}"`,
              author: 'Offline User',
              changeType: 'modify',
              diffStats: {
                additions: Math.max(1, analysis.additions),
                deletions: Math.max(1, analysis.deletions),
              },
            },
          ];
        }

        return {
          ...note,
          checklists: nextChecklists,
          history: nextHistory,
          updatedAt: now,
        };
      })
    );
  };

  const createImportedNote = (rawTitle: string, rawText: string, sourceLabel: string) => {
    const now = Date.now();
    const lines = rawText.split(/\r?\n/);
    const headingMatch = !rawTitle && lines[0]?.match(/^#\s+(.+)/);
    const title = rawTitle.trim() || (headingMatch ? headingMatch[1].trim() : '') || 'Imported Note';
    const bodyLines = headingMatch ? lines.slice(1) : lines;
    const bodyPlain = bodyLines.join('\n').trim();
    const html = bodyLines
      .map((line) => (line.trim() ? `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>` : '<p><br/></p>'))
      .join('');

    const newNote: Note = {
      id: 'note-' + now + '-imp',
      title,
      content: html || '<p></p>',
      plainText: bodyPlain,
      category: 'General',
      folderId: folders[0]?.id || 'folder-general',
      tags: ['Imported'],
      isPinned: false,
      isArchived: false,
      isTrash: false,
      historyEnabled: settings.enableGitHistory,
      createdAt: now,
      updatedAt: now,
      checklists: [],
      history: settings.enableGitHistory
        ? [
            {
              id: 'commit-' + now,
              timestamp: now,
              title,
              content: `# ${title}\n\n${bodyPlain}`,
              htmlContent: html,
              message: sourceLabel,
              author: 'Offline User',
              changeType: 'create',
              diffStats: { additions: Math.max(1, lines.length), deletions: 0 },
            },
          ]
        : [],
    };
    setNotes((prev) => [newNote, ...prev]);
    setEditingNoteId(newNote.id);
    playSound('success', settings.soundEffects);
  };

  // Import .txt or .md file into a note
  const importNoteFromFile = async (file: File) => {
    try {
      const raw = await file.text();
      const titleFromFile = file.name.replace(/\.(txt|md|markdown)$/i, '').replace(/[-_]+/g, ' ');
      createImportedNote(titleFromFile, raw, `Imported from ${file.name}`);
    } catch {
      // ignore read failure
    }
  };

  const handleToggleGlobalTickerPosition = () => {
    const nextPos = settings.tickerPosition === 'left' ? 'right' : 'left';
    setSettings({ ...settings, tickerPosition: nextPos });
    playSound('tap', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 12);
  };

  const handleSaveChecklistReminder = (
    noteId: string,
    checklistId: string,
    reminder: Reminder | undefined
  ) => {
    setNotes((prevNotes) =>
      prevNotes.map((n) => {
        if (n.id !== noteId) return n;
        const nextChecklists = (n.checklists || []).map((chk) =>
          chk.id === checklistId ? { ...chk, reminder } : chk
        );
        return { ...n, checklists: nextChecklists, updatedAt: Date.now() };
      })
    );
  };

  const handleTestTriggerReminder = (reminder: Reminder) => {
    if (settings.phoneShadeEnabled) {
      dispatchSystemNotification(reminder, settings.soundEffects, settings.hapticFeedback);
    } else {
      playSound('bell', settings.soundEffects);
      triggerHaptic(settings.hapticFeedback, [20, 40, 20]);
    }
    setActiveBanner(reminder);
    setIsNotificationDrawerOpen(false);
    setIsCustomizationOpen(false);
  };

  const handleScheduleQuickTestReminder = () => {
    const now = Date.now();
    const targetNote = notes.find((n) => !n.isTrash);
    const rem: Reminder = {
      id: 'rem-test-' + now,
      noteId: targetNote?.id || 'demo',
      noteTitle: targetNote?.title || 'AuraNotes Quick Test',
      taskText: 'Notification Shade 10s Test',
      targetTime: now + 10 * 1000,
      presetLabel: 'In 10 seconds',
      status: 'pending',
      createdAt: now,
    };
    setQuickTestReminder(rem);
    if (settings.phoneShadeEnabled) {
      syncReminderToNative(rem);
    }
    playSound('commit', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 20);
  };

  const handleClearReminders = () => {
    if (quickTestReminder?.status === 'completed') {
      cancelReminderInNative(quickTestReminder.id);
      setQuickTestReminder(null);
    }
    setNotes((prevNotes) =>
      prevNotes.map((n) => {
        if (n.reminder?.status === 'completed') {
          cancelReminderInNative(n.reminder.id);
        }
        return {
          ...n,
          reminder: n.reminder?.status === 'completed' ? undefined : n.reminder,
          checklists: (n.checklists || []).map((c) => {
            if (c.reminder?.status === 'completed') {
              cancelReminderInNative(c.reminder.id);
            }
            return {
              ...c,
              reminder: c.reminder?.status === 'completed' ? undefined : c.reminder,
            };
          }),
        };
      })
    );
  };

  // Layout margin helpers
  const containerMaxWidth =
    effectiveSettings.contentMargin === 'narrow'
      ? 'max-w-2xl'
      : effectiveSettings.contentMargin === 'wide'
      ? 'max-w-6xl'
      : 'max-w-4xl';

  const notesGridClass =
    effectiveSettings.viewMode === 'list' || effectiveSettings.viewMode === 'compact'
      ? 'grid grid-cols-1 gap-2.5'
      : effectiveSettings.viewMode === 'comfortable'
      ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
      : 'grid grid-cols-1 sm:grid-cols-2 gap-3';

  const activeNotesTabCount = useMemo(
    () =>
      notes.filter((n) => {
        if (n.isTrash || n.isArchived) return false;
        if (
          selectedTag &&
          (!n.tags || !n.tags.some((t) => t.toLowerCase() === selectedTag.toLowerCase()))
        ) {
          return false;
        }
        return true;
      }).length,
    [notes, selectedTag]
  );

  const navItems: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'notes', label: 'All Notes', icon: BookOpen, count: activeNotesTabCount },
    { id: 'recent', label: 'Recent', icon: Clock },
    { id: 'tasks', label: 'To-Dos', icon: CheckSquare, count: allTasks.length },
    { id: 'pinned', label: 'Pinned', icon: Pin },
    { id: 'favourites', label: 'Favourites', icon: Star },
    { id: 'archived', label: 'Archive', icon: Archive },
    { id: 'git', label: 'History', icon: GitBranch, count: selectedTag ? filteredHistoryNotes.length : undefined },
    { id: 'trash', label: 'Trash', icon: Trash2, count: notes.filter((n) => n.isTrash).length },
  ];

  const renderNavigationStrip = (isBottom = false) => {
    if (!effectiveSettings.showNavigationBar) return null;
    if (effectiveSettings.navPlacement === 'minimal') return null;

    return (
      <nav
        style={{ backgroundColor: 'var(--an-nav)' }}
        className={`${
          isBottom
            ? `fixed bottom-0 left-0 right-0 z-30 border-t ${currentTheme.border} px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-md shadow-[0_-4px_20px_rgba(0,0,0,0.18)]`
            : `${containerMaxWidth} mx-auto mb-4 pb-2 border-b ${currentTheme.border}`
        }`}
      >
        <div className={`${isBottom ? `${containerMaxWidth} mx-auto` : ''} flex items-center gap-1 overflow-x-auto no-scrollbar`}>
          {navItems.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  playSound('tap', settings.soundEffects);
                }}
                className={`${
                  isBottom
                    ? 'min-h-[46px] min-w-[64px] flex-col sm:flex-row gap-0.5 sm:gap-1.5 px-2.5 sm:px-3 py-1 text-[10px] sm:text-xs'
                    : 'min-h-[40px] flex-row gap-1.5 px-3 py-1.5 text-xs'
                } flex items-center justify-center rounded-xl font-semibold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? `${currentTheme.accent} text-white shadow-sm`
                    : `${currentTheme.textSecondary} ${currentTheme.bgHover}`
                }`}
              >
                <div className="relative flex items-center gap-1">
                  <Icon className={isBottom ? 'w-4 h-4 sm:w-3.5 sm:h-3.5' : 'w-3.5 h-3.5'} />
                  {isBottom && tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={`sm:hidden text-[9px] font-mono leading-none ${
                        isActive ? 'text-white/95' : currentTheme.textMuted
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </div>
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={`${isBottom ? 'hidden sm:inline' : 'inline'} text-[10px] font-mono ${
                      isActive ? 'text-white/90' : currentTheme.textMuted
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    );
  };

  const renderAppContent = () => (
    <div
      className={`${
        isOverlayOpen ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
      } flex flex-col ${currentTheme.bgApp} ${currentTheme.textPrimary} ${fontClass} transition-colors duration-100 ${
        effectiveSettings.navPlacement === 'bottom' ? 'pb-28' : 'pb-24'
      }`}
    >
      {effectiveSettings.showAndroidFrame && (
        <AndroidStatusBar
          theme={currentTheme}
          notificationCount={pendingReminders.length}
          onOpenNotificationShade={() => setIsNotificationDrawerOpen(true)}
        />
      )}

      {/* Clean Minimalist Header */}
      <header
        style={{ backgroundColor: 'var(--an-card)' }}
        className={`px-4 py-2.5 border-b ${currentTheme.border} sticky top-0 z-20`}
      >
        <div className={`${containerMaxWidth} mx-auto flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl ${currentTheme.accent} text-white flex items-center justify-center shadow-sm shrink-0`}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className={`font-extrabold text-base sm:text-lg tracking-tight truncate ${currentTheme.textPrimary}`}>
                AuraNotes
              </h1>
              <p className={`text-[11px] truncate ${currentTheme.textSecondary}`}>
                Offline Notes • Rich Editor &amp; History
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsNotificationDrawerOpen(true);
                playSound('tap', settings.soundEffects);
              }}
              className={`min-h-[40px] px-2.5 flex items-center justify-center gap-1.5 rounded-xl border relative transition-colors cursor-pointer ${
                triggeredRemindersCount > 0
                  ? 'border-amber-500/70 bg-amber-500/15 text-amber-500'
                  : `${currentTheme.border} ${currentTheme.bgApp} ${currentTheme.bgHover} ${currentTheme.textPrimary}`
              }`}
              title="Reminders & Notification Shade"
              aria-label="Reminders Notification Shade"
            >
              <Bell
                className={`w-4 h-4 text-amber-500 ${
                  triggeredRemindersCount > 0 ? 'animate-bounce' : ''
                }`}
              />
              {pendingReminders.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-black text-[10px] font-bold leading-none font-mono">
                  {pendingReminders.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsCustomizationOpen(true);
                playSound('tap', settings.soundEffects);
              }}
              className={`min-h-[40px] px-3 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${currentTheme.border} ${currentTheme.bgApp} ${currentTheme.bgHover} ${currentTheme.textPrimary}`}
              title="Settings, Import, APK & Customization"
              aria-label="Settings"
            >
              <Sliders className="w-4 h-4 text-pink-500" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`${containerMaxWidth} mx-auto w-full px-4 pt-4 flex-1`}>
        {/* Search, Tag Filtering & Sort Row */}
        {effectiveSettings.showSearchBar && (
          <div className="mb-3 space-y-2 relative">
            <div className="flex items-center gap-2">
              <div
                className={`relative flex-1 flex items-center gap-1.5 pl-3 pr-2.5 py-1.5 min-h-[40px] rounded-xl border ${currentTheme.border} ${currentTheme.bgCard} focus-within:ring-1 focus-within:ring-emerald-500/60`}
              >
                <Search className={`w-4 h-4 shrink-0 pointer-events-none ${currentTheme.textMuted}`} />

                {selectedTag && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold shrink-0 ${currentTheme.accent} text-white`}
                  >
                    <span>#{selectedTag}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedTag(null)}
                      className="hover:opacity-80"
                      aria-label={`Clear #${selectedTag} tag filter`}
                      title={`Clear #${selectedTag}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !searchQuery && selectedTag) {
                      setSelectedTag(null);
                      return;
                    }
                    if (e.key === 'Enter') {
                      const trimmed = searchQuery.trim();
                      if (trimmed.startsWith('#') && trimmed.length > 1) {
                        const rawTag = trimmed.slice(1).toLowerCase();
                        const exactOrFirst =
                          availableTags.find((t) => t.tag.toLowerCase() === rawTag) ||
                          searchBarTags[0];
                        if (exactOrFirst) {
                          setSelectedTag(exactOrFirst.tag);
                          setSearchQuery('');
                          playSound('tap', settings.soundEffects);
                          return;
                        }
                      }
                      commitRecentSearch(searchQuery);
                    }
                  }}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    selectedTag
                      ? `Search inside #${selectedTag}...`
                      : 'Search notes, #tags, folders, checklists...'
                  }
                  className={`flex-1 min-w-0 bg-transparent text-xs py-1 ${currentTheme.textPrimary} focus:outline-none`}
                />

                {(searchQuery || selectedTag) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (searchQuery) {
                        setSearchQuery('');
                      } else {
                        setSelectedTag(null);
                      }
                    }}
                    className={`p-1 rounded-md text-xs ${currentTheme.textMuted} ${currentTheme.bgHover} shrink-0`}
                    title={searchQuery ? 'Clear search text' : 'Clear tag filter'}
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Sort Dropdown */}
              <div className={`flex items-center gap-1 px-2.5 py-2 rounded-xl border ${currentTheme.border} ${currentTheme.bgCard}`}>
                <ArrowUpDown className={`w-3.5 h-3.5 ${currentTheme.textMuted}`} />
                <select
                  value={settings.sortBy}
                  onChange={(e) =>
                    setSettings({ ...settings, sortBy: e.target.value as SortOption })
                  }
                  className={`bg-transparent text-xs font-semibold ${currentTheme.textPrimary} focus:outline-none cursor-pointer`}
                  aria-label="Sort notes"
                >
                  <option value="updatedAt">Modified</option>
                  <option value="createdAt">Created</option>
                  <option value="title">Title A–Z</option>
                  <option value="custom">Custom Order</option>
                </select>
              </div>
            </div>

            {/* Interactive Search Bar Tag Filter Strip */}
            {(availableTags.length > 0 || selectedTag || pendingReminders.length > 0 || filterRemindersOnly) && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px] py-0.5">
                <span className={`inline-flex items-center gap-1 font-semibold shrink-0 px-1 ${currentTheme.textMuted}`}>
                  <Tag className="w-3 h-3" />
                  <span>Filter</span>
                </span>

                {(pendingReminders.length > 0 || filterRemindersOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterRemindersOnly((prev) => !prev);
                      playSound('tap', settings.soundEffects);
                    }}
                    className={`px-2.5 py-1 rounded-lg border font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 transition-all cursor-pointer ${
                      filterRemindersOnly
                        ? 'bg-amber-500 text-black border-transparent shadow-sm'
                        : `${currentTheme.border} ${currentTheme.bgCard} ${currentTheme.textSecondary} ${currentTheme.bgHover}`
                    }`}
                    title="Filter notes with active reminders"
                  >
                    <Bell className="w-3 h-3" />
                    <span>Reminders ({pendingReminders.length})</span>
                  </button>
                )}

                {selectedTag && (
                  <button
                    type="button"
                    onClick={() => setSelectedTag(null)}
                    className={`px-2 py-1 rounded-lg border font-medium whitespace-nowrap shrink-0 flex items-center gap-1 ${currentTheme.border} ${currentTheme.bgCard} ${currentTheme.textSecondary} ${currentTheme.bgHover}`}
                    title="Show all tags"
                  >
                    <span>All</span>
                  </button>
                )}

                {searchBarTags.map(({ tag, count }) => {
                  const isActive =
                    selectedTag?.toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={(e) => handleSelectTag(tag, e)}
                      className={`px-2.5 py-1 rounded-lg border font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 transition-all cursor-pointer ${
                        isActive
                          ? `${currentTheme.accent} text-white border-transparent shadow-sm`
                          : `${currentTheme.border} ${currentTheme.bgCard} ${currentTheme.textSecondary} ${currentTheme.bgHover}`
                      }`}
                      title={
                        isActive
                          ? `Remove #${tag} workspace filter`
                          : `Filter entire workspace by #${tag}`
                      }
                    >
                      <span>#{tag}</span>
                      <span
                        className={`text-[10px] font-mono ${
                          isActive ? 'text-white/85' : currentTheme.textMuted
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Search Scope Filters & Recent Searches */}
            {(searchFocused || searchQuery.trim().length > 0) && (
              <div className={`p-2.5 rounded-xl border ${currentTheme.border} ${currentTheme.bgCard} flex flex-wrap items-center justify-between gap-2 text-[11px]`}>
                <div className="flex flex-wrap items-center gap-3">
                  <label className={`flex items-center gap-1.5 cursor-pointer ${currentTheme.textSecondary}`}>
                    <input
                      type="checkbox"
                      checked={searchIncludeArchived}
                      onChange={(e) => setSearchIncludeArchived(e.target.checked)}
                    />
                    <span>Search Archived</span>
                  </label>
                  <label className={`flex items-center gap-1.5 cursor-pointer ${currentTheme.textSecondary}`}>
                    <input
                      type="checkbox"
                      checked={searchIncludeHistory}
                      onChange={(e) => setSearchIncludeHistory(e.target.checked)}
                    />
                    <span>Search Revision History</span>
                  </label>
                </div>

                {recentSearches.length > 0 && !searchQuery && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={currentTheme.textMuted}>Recent:</span>
                    {recentSearches.slice(0, 4).map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setSearchQuery(term)}
                        className={`px-2 py-0.5 rounded-lg border ${currentTheme.border} ${currentTheme.bgApp} ${currentTheme.textPrimary}`}
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Folder Filter Strip */}
        {effectiveSettings.showFolderStrip && activeTab !== 'trash' && (
          <div className="mb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
            <button
              type="button"
              onClick={() => {
                setSelectedFolderId('All');
                setSelectedTag(null);
              }}
              className={`min-h-[34px] px-3 py-1 rounded-xl font-semibold whitespace-nowrap border transition-all ${
                selectedFolderId === 'All' && !selectedTag
                  ? `${currentTheme.accent} text-white border-transparent`
                  : `${currentTheme.border} ${currentTheme.bgCard} ${currentTheme.textSecondary} ${currentTheme.bgHover}`
              }`}
            >
              All Folders
            </button>

            {folders.map((folder) => {
              const isSelected = selectedFolderId === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => {
                    setSelectedFolderId(folder.id);
                    playSound('tap', settings.soundEffects);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-xl font-semibold whitespace-nowrap border flex items-center gap-1.5 transition-all ${
                    isSelected
                      ? `${currentTheme.accent} text-white border-transparent`
                      : `${currentTheme.border} ${currentTheme.bgCard} ${currentTheme.textSecondary} ${currentTheme.bgHover}`
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: isSelected ? '#ffffff' : folder.color }}
                  />
                  <span>{folder.name}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setIsFolderManagerOpen(true)}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl font-medium whitespace-nowrap border ${currentTheme.border} ${currentTheme.bgApp} ${currentTheme.textSecondary} ${currentTheme.bgHover} flex items-center gap-1`}
              title="Create or manage folders"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Manage</span>
            </button>
          </div>
        )}

        {/* Top Navigation Strip (if navPlacement is top) */}
        {effectiveSettings.navPlacement === 'top' && renderNavigationStrip(false)}

        {/* Minimal view quick switcher if navPlacement === 'minimal' */}
        {effectiveSettings.navPlacement === 'minimal' && (
          <div className="mb-3 flex items-center justify-between text-xs">
            <select
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value as WorkspaceTab)}
              className={`px-3 py-1.5 rounded-xl border ${currentTheme.border} ${currentTheme.bgCard} ${currentTheme.textPrimary} font-semibold`}
            >
              {navItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <span className={currentTheme.textMuted}>{filteredNotes.length} items</span>
          </div>
        )}

        {/* Friendly Offline Install Banner */}
        {activeTab === 'notes' && !searchQuery && (
          <PWAInstallBanner
            theme={currentTheme}
            onOpenSettings={() => setIsCustomizationOpen(true)}
          />
        )}

        {/* ==================== NOTES / RECENT / PINNED / FAVOURITES / ARCHIVED ==================== */}
        {['notes', 'recent', 'pinned', 'favourites', 'archived'].includes(activeTab) && (
          <div className="space-y-6">
            {pinnedNotes.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-500 px-1">
                  <Pin className="w-3.5 h-3.5 fill-amber-500" />
                  <span>Pinned</span>
                </div>
                <div className={notesGridClass}>
                  <AnimatePresence>
                    {pinnedNotes.map((note) => (
                      <NoteCard
                        key={note.id}
                        note={note}
                        folder={folders.find((f) => f.id === note.folderId)}
                        settings={effectiveSettings}
                        searchQuery={searchQuery}
                        onClick={() => handleOpenNote(note)}
                        onTogglePin={handleTogglePin}
                        onToggleFavourite={handleToggleFavourite}
                        onArchive={handleArchiveNote}
                        onDuplicate={handleDuplicateNote}
                        onDelete={handleDeleteNote}
                        onShare={handleShareNoteFromCard}
                        onOpenHistory={(targetNote, e) => {
                          e.stopPropagation();
                          setHistoryModalNote(targetNote);
                        }}
                        onQuickToggleChecklist={handleQuickToggleChecklist}
                        selectedTag={selectedTag}
                        onSelectTag={handleSelectTag}
                        theme={currentTheme}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            )}

            <section className="space-y-2.5">
              {pinnedNotes.length > 0 && regularNotes.length > 0 && (
                <div className={`text-xs font-bold px-1 ${currentTheme.textMuted}`}>
                  Notes ({regularNotes.length})
                </div>
              )}

              {filteredNotes.length === 0 ? (
                <div
                  className={`p-10 text-center flex flex-col items-center justify-center rounded-2xl border border-dashed ${currentTheme.border}`}
                >
                  <BookOpen className={`w-9 h-9 mb-2 ${currentTheme.textMuted}`} />
                  <p className={`text-sm font-semibold ${currentTheme.textPrimary}`}>
                    {selectedTag
                      ? `No notes tagged #${selectedTag} in ${navItems.find((i) => i.id === activeTab)?.label}`
                      : `No notes in ${navItems.find((i) => i.id === activeTab)?.label}`}
                  </p>
                  <p className={`text-xs mt-1 ${currentTheme.textSecondary}`}>
                    {selectedTag
                      ? 'Clear the active tag filter or switch tabs to view more notes.'
                      : 'Tap the (+) button to create a new note or checklist offline.'}
                  </p>
                  {selectedTag && (
                    <button
                      type="button"
                      onClick={() => setSelectedTag(null)}
                      className={`mt-3 min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold ${currentTheme.accent} text-white`}
                    >
                      Clear #{selectedTag}
                    </button>
                  )}
                </div>
              ) : (
                <div className={notesGridClass}>
                  <AnimatePresence>
                    {regularNotes.map((note) => (
                      <NoteCard
                        key={note.id}
                        note={note}
                        folder={folders.find((f) => f.id === note.folderId)}
                        settings={effectiveSettings}
                        searchQuery={searchQuery}
                        isCustomSort={effectiveSettings.sortBy === 'custom'}
                        onClick={() => handleOpenNote(note)}
                        onTogglePin={handleTogglePin}
                        onToggleFavourite={handleToggleFavourite}
                        onArchive={handleArchiveNote}
                        onDuplicate={handleDuplicateNote}
                        onDelete={handleDeleteNote}
                        onShare={handleShareNoteFromCard}
                        onOpenHistory={(targetNote, e) => {
                          e.stopPropagation();
                          setHistoryModalNote(targetNote);
                        }}
                        onMoveOrder={handleMoveOrder}
                        onQuickToggleChecklist={handleQuickToggleChecklist}
                        selectedTag={selectedTag}
                        onSelectTag={handleSelectTag}
                        theme={currentTheme}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================== TO-DO LISTS VIEW ==================== */}
        {activeTab === 'tasks' && (
          <div className="space-y-3.5">
            <div className={`flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl border ${currentTheme.border} ${currentTheme.bgCard}`}>
              <div>
                <h3 className={`text-sm font-bold ${currentTheme.textPrimary}`}>
                  All To-Do Items ({allTasks.filter((t) => !t.item.completed).length} open)
                </h3>
                <p className={`text-xs ${currentTheme.textSecondary}`}>
                  Checkbox side: <strong>{settings.tickerPosition}</strong> · Speed: <strong>{settings.scratchSpeed}</strong>
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {allTasks.some((t) => t.item.completed) && (
                  <button
                    type="button"
                    onClick={handleClearCompletedTasks}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-500 bg-rose-500/10 border border-rose-500/25 cursor-pointer"
                  >
                    Clear Done ({allTasks.filter((t) => t.item.completed).length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggleGlobalTickerPosition}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border ${currentTheme.border} ${currentTheme.bgApp} ${currentTheme.textPrimary} flex items-center gap-1.5 cursor-pointer`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    Checkbox: {settings.tickerPosition === 'left' ? 'Left' : 'Right'}
                  </span>
                </button>
              </div>
            </div>

            {/* Mobile Quick-Add To-Do Task Bar */}
            <form onSubmit={handleQuickAddTaskToWorkspace} className="flex items-center gap-2">
              <input
                type="text"
                value={quickTaskText}
                onChange={(e) => setQuickTaskText(e.target.value)}
                placeholder="Quick add to-do task..."
                className={`flex-1 min-h-[44px] text-xs px-3.5 py-2 rounded-xl border ${currentTheme.border} ${currentTheme.bgCard} ${currentTheme.textPrimary} focus:outline-none focus:ring-1 focus:ring-emerald-500/60`}
              />
              <button
                type="submit"
                disabled={!quickTaskText.trim()}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shrink-0 transition-opacity ${
                  quickTaskText.trim()
                    ? `${currentTheme.accent} cursor-pointer`
                    : 'bg-neutral-600 opacity-50 cursor-not-allowed'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </form>

            {allTasks.length === 0 ? (
              <div className={`p-10 text-center rounded-2xl border ${currentTheme.border} ${currentTheme.textMuted} text-xs`}>
                No checklist tasks yet. Tap (+) → New To-Do List!
              </div>
            ) : (
              <div className="space-y-2">
                {allTasks.map(({ noteId, noteTitle, item }) => {
                  const isLeft = settings.tickerPosition === 'left';
                  const colorHex =
                    settings.scratchColor === 'crimson'
                      ? '#ef4444'
                      : settings.scratchColor === 'amber'
                      ? '#f59e0b'
                      : settings.scratchColor === 'emerald'
                      ? '#10b981'
                      : settings.scratchColor === 'theme'
                      ? currentTheme.palette.accent
                      : '#fb7185';

                  return (
                    <motion.div
                      key={item.id}
                      layout={
                        effectiveSettings.animationsEnabled && !effectiveSettings.reducedMotion
                          ? 'position'
                          : false
                      }
                      transition={{
                        layout: { duration: 0.08, ease: [0.22, 1, 0.36, 1] },
                      }}
                      onClick={(e) => handleQuickToggleChecklist(noteId, item.id, e)}
                      className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-colors ${currentTheme.border} ${
                        item.completed ? `${currentTheme.bgApp} opacity-75` : currentTheme.bgCard
                      } ${isLeft ? 'flex-row' : 'flex-row-reverse text-right'}`}
                    >
                      <div
                        style={{
                          backgroundColor: item.completed ? settings.checklistCheckedColor : 'transparent',
                          borderColor: item.completed
                            ? settings.checklistCheckedColor
                            : settings.checklistUncheckedColor,
                        }}
                        className={`w-5 h-5 border-2 flex items-center justify-center shrink-0 text-white ${
                          settings.checklistShape === 'circle'
                            ? 'rounded-full'
                            : settings.checklistShape === 'square'
                            ? 'rounded-none'
                            : 'rounded-lg'
                        }`}
                      >
                        {item.completed && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <span
                          style={
                            item.completed
                              ? {
                                  textDecorationLine: 'line-through',
                                  textDecorationColor: colorHex,
                                  textDecorationThickness:
                                    settings.scratchStyle === 'marker' ? '3px' : '2px',
                                  textDecorationStyle:
                                    settings.scratchStyle === 'double'
                                      ? 'double'
                                      : settings.scratchStyle === 'scribble'
                                      ? 'wavy'
                                      : 'solid',
                                  backgroundColor:
                                    settings.scratchStyle === 'marker'
                                      ? `${colorHex}22`
                                      : undefined,
                                  borderRadius:
                                    settings.scratchStyle === 'marker' ? '4px' : undefined,
                                  padding:
                                    settings.scratchStyle === 'marker' ? '0 3px' : undefined,
                                }
                              : undefined
                          }
                          className={`text-sm break-words transition-all ${
                            item.completed
                              ? `${currentTheme.textMuted} opacity-70`
                              : currentTheme.textPrimary
                          }`}
                        >
                          {item.text}
                        </span>
                        <span className={`block text-[11px] mt-0.5 ${currentTheme.textMuted}`}>
                          from: <strong className={currentTheme.textSecondary}>{noteTitle}</strong>
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {item.reminder ? (
                          <ReminderMarker
                            reminder={item.reminder}
                            isCompleted={item.completed}
                            onOpenReminderModal={() =>
                              setTaskReminderModalItem({ noteId, noteTitle, item })
                            }
                            onMarkDone={() => handleQuickToggleChecklist(noteId, item.id)}
                            theme={currentTheme}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setTaskReminderModalItem({ noteId, noteTitle, item })}
                            className={`p-2 rounded-lg ${currentTheme.textMuted} hover:text-amber-500 ${currentTheme.bgHover}`}
                            title="Set task reminder"
                          >
                            <Bell className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== REVISION HISTORY TIMELINE ==================== */}
        {activeTab === 'git' && (
          <div className="space-y-4">
            <div className={`p-4 rounded-2xl border ${currentTheme.border} ${currentTheme.bgCard}`}>
              <h3 className={`text-sm font-bold flex items-center gap-2 ${currentTheme.textPrimary}`}>
                <GitBranch className="w-4 h-4 text-emerald-500" />
                GitHub-Style Revision Timeline
              </h3>
              <p className={`text-xs mt-0.5 ${currentTheme.textSecondary}`}>
                Automatic offline revision snapshots with green additions, preserved red deletions, and 1-tap restore
              </p>
            </div>

            <div className="space-y-3">
              {filteredHistoryNotes.length === 0 ? (
                <div className={`p-10 text-center rounded-2xl border ${currentTheme.border} ${currentTheme.textMuted} text-xs space-y-2`}>
                  <p>
                    {selectedTag
                      ? `No revision history entries match #${selectedTag}.`
                      : 'No revision history entries match your current filter.'}
                  </p>
                  {selectedTag && (
                    <button
                      type="button"
                      onClick={() => setSelectedTag(null)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${currentTheme.accent} text-white`}
                    >
                      Clear #{selectedTag}
                    </button>
                  )}
                </div>
              ) : (
                filteredHistoryNotes.map((note) => (
                  <div
                    key={note.id}
                    className={`p-4 rounded-2xl border ${currentTheme.border} ${currentTheme.bgCard} space-y-3`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <h4 className={`font-bold text-sm truncate ${currentTheme.textPrimary}`}>
                          {note.title || 'Untitled Note'}
                        </h4>
                        <span className={`text-[11px] font-mono ${currentTheme.textMuted}`}>
                          ({note.history.length} revisions)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setHistoryModalNote(note)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${currentTheme.accent} text-white`}
                      >
                        <GitBranch className="w-3.5 h-3.5" />
                        <span>Compare Diffs</span>
                      </button>
                    </div>

                    <div className={`space-y-1.5 pl-3 border-l-2 ${currentTheme.border}`}>
                      {note.history
                        .slice(-3)
                        .reverse()
                        .map((commit) => (
                          <div
                            key={commit.id}
                            className="text-xs flex items-center justify-between gap-2 py-0.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                              <span className={`truncate ${currentTheme.textPrimary}`}>
                                {commit.message}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] font-mono shrink-0">
                              <span className="text-emerald-500 font-bold">
                                +{commit.diffStats?.additions || 0}
                              </span>
                              <span className="text-rose-500 font-bold">
                                -{commit.diffStats?.deletions || 0}
                              </span>
                              <span className={currentTheme.textMuted}>
                                {formatExactTimestamp(commit.timestamp, settings.timestampFormat)}
                              </span>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ==================== TRASH ==================== */}
        {activeTab === 'trash' && (
          <div className="space-y-4">
            <div className={`p-3.5 rounded-2xl border ${currentTheme.border} ${currentTheme.bgCard} flex flex-wrap items-center justify-between gap-2`}>
              <span className={`text-xs font-medium ${currentTheme.textSecondary}`}>
                Deleted notes can be restored anytime or permanently removed.
              </span>
              {filteredNotes.length > 0 && (
                <button
                  type="button"
                  onClick={handleEmptyTrash}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-500 bg-rose-500/10 border border-rose-500/30"
                >
                  Empty Trash
                </button>
              )}
            </div>

            {filteredNotes.length === 0 ? (
              <div className={`p-10 text-center rounded-2xl border ${currentTheme.border} ${currentTheme.textMuted} text-xs`}>
                Trash is empty.
              </div>
            ) : (
              <div className={notesGridClass}>
                {filteredNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    folder={folders.find((f) => f.id === note.folderId)}
                    settings={effectiveSettings}
                    searchQuery={searchQuery}
                    onClick={() => showHomeToast('Tap Restore or Delete on this trashed note')}
                    onTogglePin={handleTogglePin}
                    onToggleFavourite={handleToggleFavourite}
                    onArchive={handleArchiveNote}
                    onDuplicate={handleDuplicateNote}
                    onDelete={handleDeleteNote}
                    onRestoreFromTrash={handleRestoreFromTrash}
                    onPermanentDelete={handlePermanentDelete}
                    onQuickToggleChecklist={handleQuickToggleChecklist}
                    selectedTag={selectedTag}
                    onSelectTag={handleSelectTag}
                    theme={currentTheme}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Subtle Home Feedback Toast */}
      <AnimatePresence>
        {homeToast && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed ${
              effectiveSettings.navPlacement === 'bottom' && effectiveSettings.showNavigationBar
                ? 'bottom-20'
                : 'bottom-6'
            } left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl border shadow-xl text-xs font-semibold flex items-center gap-2 bg-emerald-600 text-white border-emerald-400/40 whitespace-nowrap max-w-[90vw] truncate`}
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{homeToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Undo Trash Snackbar */}
      <AnimatePresence>
        {undoTrashNoteId && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed ${
              effectiveSettings.navPlacement === 'bottom' && effectiveSettings.showNavigationBar
                ? 'bottom-20'
                : 'bottom-6'
            } left-4 z-50`}
          >
            <div className={`px-4 py-2.5 rounded-xl border shadow-xl flex items-center gap-3 text-xs font-semibold ${currentTheme.bgCard} ${currentTheme.border} ${currentTheme.textPrimary}`}>
              <span>Moved to Trash</span>
              <button
                type="button"
                onClick={() => handleRestoreFromTrash(undoTrashNoteId)}
                className="text-emerald-500 font-bold flex items-center gap-1 min-h-[32px] px-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Navigation Bar (when navPlacement === 'bottom') */}
      {effectiveSettings.navPlacement === 'bottom' && renderNavigationStrip(true)}

      {/* Customizable Floating Action Button (+) */}
      {!editingNote && (
        <FloatingActionButton
          position={effectiveSettings.plusButtonPosition}
          shape={effectiveSettings.plusButtonShape}
          size={effectiveSettings.plusButtonSize}
          customColor={effectiveSettings.plusButtonColor}
          customCoords={effectiveSettings.customButtonCoords}
          onSaveCoords={(coords) =>
            setSettings({
              ...settings,
              plusButtonPosition: 'free-drag',
              customButtonCoords: coords,
            })
          }
          animationsEnabled={effectiveSettings.animationsEnabled}
          reducedMotion={effectiveSettings.reducedMotion}
          hasBottomNav={
            effectiveSettings.navPlacement === 'bottom' && effectiveSettings.showNavigationBar
          }
          onNewNote={() => handleCreateNewNote(false)}
          onNewChecklist={() => handleCreateNewNote(true)}
          onNewPoem={handleCreatePoemNote}
          theme={currentTheme}
          soundEnabled={settings.soundEffects}
          hapticsEnabled={settings.hapticFeedback}
        />
      )}

      {/* Full-Screen Note Editor */}
      {editingNote && (
        <NoteEditor
          note={editingNote}
          folders={folders}
          settings={effectiveSettings}
          onUpdateSettings={(next) => setSettings(next)}
          onSave={handleSaveNote}
          onClose={() => setEditingNoteId(null)}
          onDelete={handleDeleteNote}
          onDuplicate={handleDuplicateNote}
          onArchive={(id) => {
            handleArchiveNote(id);
            setEditingNoteId(null);
          }}
          onFilterByTag={(tag) => {
            setSelectedTag(tag);
            setEditingNoteId(null);
            playSound('tap', settings.soundEffects);
            triggerHaptic(settings.hapticFeedback, 10);
          }}
          theme={currentTheme}
        />
      )}

      {/* Locked Note Unlock Guard */}
      {unlockTargetNote && (
        <NoteLockModal
          isOpen={true}
          mode="unlock"
          noteTitle={unlockTargetNote.title}
          onClose={() => setUnlockTargetNote(null)}
          onSuccess={() => {
            const targetId = unlockTargetNote.id;
            setUnlockTargetNote(null);
            setEditingNoteId(targetId);
          }}
          theme={currentTheme}
          soundEnabled={settings.soundEffects}
          hapticsEnabled={settings.hapticFeedback}
        />
      )}

      {/* Folder Manager Modal */}
      <FolderManagerModal
        isOpen={isFolderManagerOpen}
        onClose={() => setIsFolderManagerOpen(false)}
        folders={folders}
        onSaveFolders={(next) => setFolders(next)}
        theme={currentTheme}
        soundEnabled={settings.soundEffects}
      />

      {/* GitHub Revision History Modal */}
      {historyModalNote && (
        <GitHubHistoryModal
          note={historyModalNote}
          isOpen={true}
          onClose={() => setHistoryModalNote(null)}
          onRestoreCommit={(commit) => {
            const restoredHtml =
              commit.htmlContent || `<p>${commit.content.replace(/\n/g, '</p><p>')}</p>`;
            handleSaveNote(
              {
                ...historyModalNote,
                content: restoredHtml,
                plainText: commit.content,
                title: commit.title,
              },
              true,
              `Restored: ${commit.message}`
            );
            setHistoryModalNote(null);
          }}
          onCreateCommit={(msg) => {
            handleSaveNote(historyModalNote, true, msg);
          }}
          timestampFormat={settings.timestampFormat}
          recordFormattingChanges={settings.recordFormattingChanges}
          theme={currentTheme}
          soundEnabled={settings.soundEffects}
          hapticsEnabled={settings.hapticFeedback}
        />
      )}

      {/* Customization & Layout Studio Modal */}
      <CustomizationModal
        settings={effectiveSettings}
        notes={notes}
        onUpdateSettings={(newSettings) => setSettings(newSettings)}
        onImportBackup={(importedNotes, importedSettings) => {
          setNotes(importedNotes);
          if (importedSettings) {
            setSettings((prev) => ({ ...prev, ...importedSettings }));
          }
        }}
        onImportNoteFile={importNoteFromFile}
        onImportNoteText={(title, body) =>
          createImportedNote(title, body, 'Imported pasted text')
        }
        onTestNotificationPopup={() => {
          const activeTarget = allReminders.find((r) => r.status !== 'completed') || allReminders[0];
          if (activeTarget) {
            handleTestTriggerReminder(activeTarget);
          } else {
            const firstNote = notes.find((n) => !n.isTrash);
            handleTestTriggerReminder({
              id: 'rem-demo-' + Date.now(),
              noteId: firstNote?.id || 'demo',
              noteTitle: firstNote?.title || 'AuraNotes Task',
              taskText: 'Notification Shade Alert Preview',
              targetTime: Date.now(),
              presetLabel: 'Just now',
              status: 'triggered',
              createdAt: Date.now(),
              triggeredAt: Date.now(),
            });
          }
        }}
        onScheduleTestReminder={handleScheduleQuickTestReminder}
        isOpen={isCustomizationOpen}
        onClose={() => setIsCustomizationOpen(false)}
        onOpenApkBuilder={() => {
          setApkBuilderTab('apk');
          setIsApkBuilderOpen(true);
        }}
        theme={currentTheme}
      />

      {/* Android APK Compiler & Export Modal */}
      <AndroidAPKBuilderModal
        isOpen={isApkBuilderOpen}
        onClose={() => setIsApkBuilderOpen(false)}
        initialTab={apkBuilderTab}
        theme={currentTheme}
        soundEnabled={settings.soundEffects}
        hapticsEnabled={settings.hapticFeedback}
      />

      {/* Heads-up Reminder Notification Bar */}
      <AndroidNotificationBar
        activeBanner={activeBanner}
        onDismissBanner={() => setActiveBanner(null)}
        onMarkDoneBanner={handleMarkDoneReminder}
        onSnoozeBanner={handleSnoozeReminder}
        onOpenNoteBanner={handleOpenNoteFromReminder}
        theme={currentTheme}
      />

      {/* Notification Center Shade */}
      <AndroidNotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
        reminders={allReminders}
        onMarkDone={handleMarkDoneReminder}
        onSnooze={handleSnoozeReminder}
        onOpenNote={handleOpenNoteFromReminder}
        onDeleteReminder={handleDeleteReminder}
        onClearAll={handleClearReminders}
        soundEnabled={settings.soundEffects}
        onToggleSound={() => setSettings({ ...settings, soundEffects: !settings.soundEffects })}
        hapticsEnabled={settings.hapticFeedback}
        onToggleHaptics={() => setSettings({ ...settings, hapticFeedback: !settings.hapticFeedback })}
        phoneShadeEnabled={settings.phoneShadeEnabled}
        onTogglePhoneShade={(next) => {
          setSettings((prev) => ({ ...prev, phoneShadeEnabled: next }));
          playSound('tap', settings.soundEffects);
        }}
        theme={currentTheme}
      />

      {/* Task-Level Reminder Picker */}
      <ReminderPickerModal
        isOpen={!!taskReminderModalItem}
        onClose={() => setTaskReminderModalItem(null)}
        onSetReminder={(targetTime, presetLabel) => {
          if (!taskReminderModalItem) return;
          handleSaveChecklistReminder(taskReminderModalItem.noteId, taskReminderModalItem.item.id, {
            id: 'rem-' + Date.now(),
            noteId: taskReminderModalItem.noteId,
            noteTitle: taskReminderModalItem.noteTitle || 'Task',
            checklistId: taskReminderModalItem.item.id,
            taskText: taskReminderModalItem.item.text,
            targetTime,
            presetLabel,
            status: 'pending',
            createdAt: Date.now(),
          });
        }}
        onClearReminder={() => {
          if (!taskReminderModalItem) return;
          if (taskReminderModalItem.item.reminder) {
            cancelReminderInNative(taskReminderModalItem.item.reminder.id);
          }
          handleSaveChecklistReminder(
            taskReminderModalItem.noteId,
            taskReminderModalItem.item.id,
            undefined
          );
        }}
        onMarkDoneReminder={() => {
          if (!taskReminderModalItem) return;
          if (taskReminderModalItem.item.reminder) {
            cancelReminderInNative(taskReminderModalItem.item.reminder.id);
          }
          if (!taskReminderModalItem.item.completed) {
            handleQuickToggleChecklist(taskReminderModalItem.noteId, taskReminderModalItem.item.id);
          }
        }}
        existingReminder={taskReminderModalItem?.item.reminder}
        targetTitle={taskReminderModalItem?.item.text || 'Task'}
        theme={currentTheme}
        soundEnabled={settings.soundEffects}
        hapticsEnabled={settings.hapticFeedback}
      />

      {effectiveSettings.showAndroidFrame && (
        <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
          <AndroidGesturePill theme={currentTheme} />
        </div>
      )}
    </div>
  );

  if (effectiveSettings.showAndroidFrame) {
    return (
      <div className="min-h-screen bg-neutral-950 py-6 px-2 flex flex-col items-center justify-center">
        <div className="mb-3 flex items-center gap-3">
          <span className="text-xs text-neutral-400 font-mono">
            Simulated Android Device Frame
          </span>
          <button
            type="button"
            onClick={() => setSettings({ ...settings, showAndroidFrame: false })}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-neutral-800 text-neutral-300 hover:text-white"
          >
            Switch to Edge-to-Edge View
          </button>
        </div>

        <div className="w-full max-w-[420px] h-[860px] rounded-[48px] border-[10px] border-neutral-800 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] overflow-hidden relative flex flex-col bg-black">
          <div
            className={`flex-1 min-h-0 ${
              isOverlayOpen ? 'overflow-hidden' : 'overflow-y-auto aura-scroll'
            } no-scrollbar`}
          >
            {renderAppContent()}
          </div>
        </div>
      </div>
    );
  }

  return renderAppContent();
}
