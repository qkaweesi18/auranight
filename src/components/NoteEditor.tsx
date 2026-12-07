import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Pin,
  GitBranch,
  Trash2,
  MoreVertical,
  Download,
  Copy,
  Bell,
  Star,
  Archive,
  Files,
  Lock,
  Unlock,
  Share2,
  Printer,
  FileText,
  X,
  Check,
  Replace,
  Palette,
  Maximize2,
  Minimize2,
  Feather,
  CalendarClock,
} from 'lucide-react';
import {
  Note,
  ChecklistItem,
  NoteHistoryCommit,
  Reminder,
  AppSettings,
  FolderItem,
} from '../types/note';
import { ThemeConfig, getFontClass, getAnimationTransition } from '../utils/theme';
import { NOTE_TEMPLATES, NoteTemplate } from '../utils/templates';
import { OfficeRibbon } from './OfficeRibbon';
import { AnimatedChecklist } from './AnimatedChecklist';
import { GitHubHistoryModal } from './GitHubHistoryModal';
import { ReminderMarker } from './ReminderMarker';
import { ReminderPickerModal } from './ReminderPickerModal';
import { NoteLockModal } from './NoteLockModal';
import { playSound, triggerHaptic } from '../utils/sound';
import { cancelReminderInNative } from '../utils/reminders';
import {
  exportTextFile,
  shareNoteText,
  copyTextReliable,
} from '../utils/exportShare';
import {
  htmlToPlainText,
  formatRelativeTime,
  buildNoteSnapshotText,
  analyzeCommitDiff,
  computeWordDiff,
} from '../utils/diff';

interface NoteEditorProps {
  note: Note;
  folders: FolderItem[];
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onSave: (updatedNote: Note, createCommit?: boolean, commitMsg?: string) => void;
  onClose: () => void;
  onDelete: (id: string) => void;
  onDuplicate: (note: Note) => void;
  onArchive: (id: string) => void;
  onFilterByTag?: (tag: string) => void;
  theme: ThemeConfig;
}

const NOTE_COLORS = [
  { name: 'Default', hex: '' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Violet', hex: '#8b5cf6' },
  { name: 'Rose', hex: '#f43f5e' },
];

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  folders,
  settings,
  onUpdateSettings,
  onSave,
  onClose,
  onDelete,
  onDuplicate,
  onArchive,
  onFilterByTag,
  theme,
}) => {
  const [title, setTitle] = useState(note.title);
  const [category, setCategory] = useState(note.category || 'General');
  const [folderId, setFolderId] = useState(note.folderId || folders[0]?.id || 'folder-general');
  const [tags, setTags] = useState<string[]>(note.tags || []);
  const [newTagInput, setNewTagInput] = useState('');
  const [isPinned, setIsPinned] = useState(note.isPinned);
  const [isFavourite, setIsFavourite] = useState(Boolean(note.isFavourite));
  const [isLocked, setIsLocked] = useState(Boolean(note.isLocked));
  const [noteColor, setNoteColor] = useState(note.color || '');
  const [historyEnabled, setHistoryEnabled] = useState(
    note.historyEnabled !== undefined ? note.historyEnabled : settings.enableGitHistory
  );
  const [checklists, setChecklists] = useState<ChecklistItem[]>(note.checklists || []);
  const [noteReminder, setNoteReminder] = useState<Reminder | undefined>(note.reminder);

  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [showLiveDiff, setShowLiveDiff] = useState(false);
  const [liveDiffBaseMode, setLiveDiffBaseMode] = useState<'previous' | 'initial'>('previous');
  const [liveSnapshotPreview, setLiveSnapshotPreview] = useState(() =>
    buildNoteSnapshotText(
      note.title,
      note.content,
      note.checklists || [],
      settings.recordFormattingChanges
    )
  );
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isZenFocus, setIsZenFocus] = useState(false);
  const [isFindReplaceOpen, setIsFindReplaceOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [findStatus, setFindStatus] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<number>(note.updatedAt || Date.now());
  const [activeFormats, setActiveFormats] = useState<Record<string, boolean>>({});
  const [liveStats, setLiveStats] = useState(() => {
    const plain = htmlToPlainText(note.content);
    const words = plain ? plain.trim().split(/\s+/).filter(Boolean).length : 0;
    return {
      words,
      chars: plain.length,
    };
  });

  const editorRef = useRef<HTMLDivElement>(null);

  // Refs to ensure debounced timers/unmount always capture the freshest draft
  const noteRef = useRef(note);
  noteRef.current = note;
  const titleRef = useRef(title);
  titleRef.current = title;
  const categoryRef = useRef(category);
  categoryRef.current = category;
  const folderIdRef = useRef(folderId);
  folderIdRef.current = folderId;
  const tagsRef = useRef(tags);
  tagsRef.current = tags;
  const isPinnedRef = useRef(isPinned);
  isPinnedRef.current = isPinned;
  const isFavouriteRef = useRef(isFavourite);
  isFavouriteRef.current = isFavourite;
  const isLockedRef = useRef(isLocked);
  isLockedRef.current = isLocked;
  const noteColorRef = useRef(noteColor);
  noteColorRef.current = noteColor;
  const checklistsRef = useRef(checklists);
  checklistsRef.current = checklists;
  const reminderRef = useRef(noteReminder);
  reminderRef.current = noteReminder;
  const historyEnabledRef = useRef(historyEnabled);
  historyEnabledRef.current = historyEnabled;
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const recordFormattingRef = useRef(settings.recordFormattingChanges);
  recordFormattingRef.current = settings.recordFormattingChanges;

  const initialSnapshot =
    note.history && note.history.length > 0
      ? note.history[note.history.length - 1].content
      : buildNoteSnapshotText(
          note.title,
          note.content,
          note.checklists || [],
          settings.recordFormattingChanges
        );

  const lastCommittedSnapshotRef = useRef<string>(initialSnapshot);
  const prevLiveSnapshotRef = useRef<{
    title: string;
    content: string;
    checklists: ChecklistItem[];
    snapshot: string;
  }>({
    title: note.title,
    content: note.content,
    checklists: note.checklists || [],
    snapshot: buildNoteSnapshotText(
      note.title,
      note.content,
      note.checklists || [],
      settings.recordFormattingChanges
    ),
  });
  const lastEditDirectionRef = useRef<'add' | 'delete' | null>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revisionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDeletingNoteRef = useRef(false);

  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = note.content || '';
    }
  }, [note.id]);

  // Sync external updates (e.g., "Mark Done" clicked from phone notification shade while editing)
  useEffect(() => {
    const extRem = note.reminder;
    const curRem = reminderRef.current;
    if (
      extRem?.id !== curRem?.id ||
      extRem?.status !== curRem?.status ||
      extRem?.targetTime !== curRem?.targetTime
    ) {
      setNoteReminder(extRem);
      reminderRef.current = extRem;
    }

    const extList = note.checklists || [];
    const curList = checklistsRef.current;
    const hasExternalChecklistSync =
      extList.length === curList.length &&
      extList.some((extItem, idx) => {
        const curItem = curList[idx];
        return (
          curItem &&
          extItem.id === curItem.id &&
          (extItem.completed !== curItem.completed ||
            extItem.reminder?.status !== curItem.reminder?.status ||
            extItem.reminder?.targetTime !== curItem.reminder?.targetTime)
        );
      });
    if (hasExternalChecklistSync) {
      setChecklists(extList);
      checklistsRef.current = extList;
    }
  }, [note.reminder, note.checklists]);

  const updateWordStats = useCallback((html: string) => {
    const plain = htmlToPlainText(html);
    const words = plain ? plain.trim().split(/\s+/).filter(Boolean).length : 0;
    setLiveStats({
      words,
      chars: plain.length,
    });
  }, []);

  const refreshActiveFormats = useCallback(() => {
    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strikeThrough: document.queryCommandState('strikeThrough'),
        insertUnorderedList: document.queryCommandState('insertUnorderedList'),
        insertOrderedList: document.queryCommandState('insertOrderedList'),
        superscript: document.queryCommandState('superscript'),
        subscript: document.queryCommandState('subscript'),
      });
    } catch {
      // ignore selection edge cases
    }
  }, []);

  const buildUpdatedNoteObject = useCallback(
    (snapTitle: string, snapHtml: string, snapChecklists: ChecklistItem[]): Note => {
      const plain = htmlToPlainText(snapHtml);
      return {
        ...noteRef.current,
        title: snapTitle.trim() || 'Untitled Note',
        content: snapHtml,
        plainText: plain,
        category: categoryRef.current,
        folderId: folderIdRef.current,
        tags: tagsRef.current,
        isPinned: isPinnedRef.current,
        isFavourite: isFavouriteRef.current,
        isLocked: isLockedRef.current,
        historyEnabled: historyEnabledRef.current,
        color: noteColorRef.current || undefined,
        checklists: snapChecklists,
        reminder: reminderRef.current,
        updatedAt: Date.now(),
      };
    },
    []
  );

  // Instant silent autosave (no excessive revision spam!)
  const persistSilently = useCallback(
    (snapTitle: string, snapHtml: string, snapChecklists: ChecklistItem[]) => {
      if (isDeletingNoteRef.current) return;
      const updated = buildUpdatedNoteObject(snapTitle, snapHtml, snapChecklists);
      onSaveRef.current(updated, false);
      setSaveState('saved');
      setLastSavedAt(Date.now());
    },
    [buildUpdatedNoteObject]
  );

  // Grouped revision snapshot commit
  const commitSnapshot = useCallback(
    (
      snapTitle: string,
      snapHtml: string,
      snapChecklists: ChecklistItem[],
      customMsg?: string,
      forceNoCommit = false
    ) => {
      if (isDeletingNoteRef.current) return;

      const snapshotText = buildNoteSnapshotText(
        snapTitle,
        snapHtml,
        snapChecklists,
        recordFormattingRef.current
      );
      const analysis = analyzeCommitDiff(lastCommittedSnapshotRef.current, snapshotText);

      const shouldCommit =
        !forceNoCommit &&
        historyEnabledRef.current &&
        (analysis.hasChanges || Boolean(customMsg));

      const updatedNote = buildUpdatedNoteObject(snapTitle, snapHtml, snapChecklists);

      if (shouldCommit) {
        lastCommittedSnapshotRef.current = snapshotText;
        onSaveRef.current(updatedNote, true, customMsg || analysis.autoMessage);
      } else {
        onSaveRef.current(updatedNote, false);
      }
      setSaveState('saved');
      setLastSavedAt(Date.now());
    },
    [buildUpdatedNoteObject]
  );

  const flushCurrentDraft = useCallback(
    (forceNoCommit = false, customMsg?: string) => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      if (revisionTimerRef.current) clearTimeout(revisionTimerRef.current);
      const liveHtml = editorRef.current ? editorRef.current.innerHTML : noteRef.current.content;
      commitSnapshot(
        titleRef.current,
        liveHtml,
        checklistsRef.current,
        customMsg,
        forceNoCommit
      );
      lastEditDirectionRef.current = null;
    },
    [commitSnapshot]
  );

  // Handles typing: fast 220ms silent autosave + sensible 1100ms editing-session revision batching
  const handleLiveDraftChange = useCallback(
    (
      nextTitle: string,
      nextHtml: string,
      nextChecklists: ChecklistItem[],
      immediateRevision = false
    ) => {
      setSaveState('saving');
      updateWordStats(nextHtml);

      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = setTimeout(() => {
        persistSilently(
          titleRef.current,
          editorRef.current ? editorRef.current.innerHTML : nextHtml,
          checklistsRef.current
        );
      }, 220);

      const nextSnapshot = buildNoteSnapshotText(
        nextTitle,
        nextHtml,
        nextChecklists,
        recordFormattingRef.current
      );
      setLiveSnapshotPreview(nextSnapshot);

      if (!historyEnabledRef.current) {
        return;
      }

      const prevSnap = prevLiveSnapshotRef.current;
      const delta = nextSnapshot.length - prevSnap.snapshot.length;
      const currentDirection: 'add' | 'delete' | null =
        delta > 0 ? 'add' : delta < 0 ? 'delete' : null;

      // Capture addition batch cleanly before deletion begins (so deleted words don't erase added words!)
      if (
        lastEditDirectionRef.current &&
        currentDirection &&
        lastEditDirectionRef.current !== currentDirection &&
        Math.abs(delta) >= 1 &&
        prevSnap.snapshot !== lastCommittedSnapshotRef.current
      ) {
        commitSnapshot(prevSnap.title, prevSnap.content, prevSnap.checklists);
      }

      if (currentDirection) {
        lastEditDirectionRef.current = currentDirection;
      }

      prevLiveSnapshotRef.current = {
        title: nextTitle,
        content: nextHtml,
        checklists: nextChecklists,
        snapshot: nextSnapshot,
      };

      if (revisionTimerRef.current) clearTimeout(revisionTimerRef.current);
      if (immediateRevision) {
        commitSnapshot(nextTitle, nextHtml, nextChecklists);
        lastEditDirectionRef.current = null;
      } else {
        revisionTimerRef.current = setTimeout(() => {
          commitSnapshot(
            titleRef.current,
            editorRef.current ? editorRef.current.innerHTML : nextHtml,
            checklistsRef.current
          );
          lastEditDirectionRef.current = null;
        }, 1100);
      }
    },
    [commitSnapshot, persistSilently, updateWordStats]
  );

  // Always save cleanly on close / refresh
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (!isDeletingNoteRef.current) {
        flushCurrentDraft(!historyEnabledRef.current);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (!isDeletingNoteRef.current) {
        flushCurrentDraft(!historyEnabledRef.current);
      }
    };
  }, [flushCurrentDraft]);

  // Execute real formatting commands on selection/cursor
  const handleRibbonCommand = async (command: string, value?: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();

    if (command === 'customFontSize' && value) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        const range = sel.getRangeAt(0);
        const span = document.createElement('span');
        span.style.fontSize = value;
        try {
          range.surroundContents(span);
        } catch {
          document.execCommand('fontSize', false, '4');
          const fonts = editorRef.current.querySelectorAll('font[size="4"]');
          fonts.forEach((el) => {
            const s = document.createElement('span');
            s.style.fontSize = value;
            s.innerHTML = el.innerHTML;
            el.replaceWith(s);
          });
        }
      } else {
        document.execCommand('fontSize', false, '4');
        const fonts = editorRef.current.querySelectorAll('font[size="4"]');
        fonts.forEach((el) => {
          const s = document.createElement('span');
          s.style.fontSize = value;
          s.innerHTML = el.innerHTML || '\u200B';
          el.replaceWith(s);
        });
      }
    } else if (command === 'pastePlain') {
      try {
        const text = await navigator.clipboard.readText();
        document.execCommand('insertText', false, text);
      } catch {
        const ok = document.execCommand('paste');
        if (!ok) {
          showToast('Use your keyboard Paste option to paste');
        }
      }
    } else if (command === 'cut' || command === 'copy') {
      const ok = document.execCommand(command);
      if (!ok) {
        const selected = window.getSelection()?.toString() || '';
        if (selected) {
          await copyTextReliable(selected);
          showToast('Copied selection');
        }
      }
    } else if (command === 'insertTimestamp') {
      const stamp = new Date().toLocaleString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      document.execCommand('insertText', false, `${stamp} `);
    } else {
      document.execCommand(command, false, value);
    }

    refreshActiveFormats();
    const updatedHtml = editorRef.current.innerHTML;
    handleLiveDraftChange(titleRef.current, updatedHtml, checklistsRef.current);
  };

  const handleInsertTable = (rows: number, cols: number) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    const headerCells = Array.from({ length: cols }, (_, i) => `<th>Header ${i + 1}</th>`).join('');
    const bodyRows = Array.from(
      { length: Math.max(1, rows - 1) },
      () => `<tr>${Array.from({ length: cols }, () => '<td>Cell</td>').join('')}</tr>`
    ).join('');
    const tableHtml = `<table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table><p><br/></p>`;
    document.execCommand('insertHTML', false, tableHtml);
    handleLiveDraftChange(titleRef.current, editorRef.current.innerHTML, checklistsRef.current, true);
  };

  // Find & Replace inside active note HTML/text
  const getMatchCount = () => {
    if (!findQuery.trim() || !editorRef.current) return 0;
    const plain = editorRef.current.innerText || '';
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = plain.match(new RegExp(escaped, 'gi'));
    return matches ? matches.length : 0;
  };

  const handleReplaceAll = () => {
    if (!findQuery.trim() || !editorRef.current) return;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    const walker = document.createTreeWalker(editorRef.current, NodeFilter.SHOW_TEXT);
    let count = 0;
    const nodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      nodes.push(current as Text);
      current = walker.nextNode();
    }
    for (const textNode of nodes) {
      const val = textNode.nodeValue || '';
      const localMatches = val.match(regex);
      if (localMatches) {
        count += localMatches.length;
        textNode.nodeValue = val.replace(regex, replaceQuery);
      }
    }
    if (count > 0) {
      handleLiveDraftChange(
        titleRef.current,
        editorRef.current.innerHTML,
        checklistsRef.current,
        true
      );
      setFindStatus(`Replaced ${count} occurrence${count > 1 ? 's' : ''}`);
      playSound('success', settings.soundEffects);
    } else {
      setFindStatus('No matches found');
    }
    setTimeout(() => setFindStatus(null), 2500);
  };

  const handleAddChecklist = () => {
    const newItem: ChecklistItem = {
      id: 'task-' + Date.now(),
      text: 'New task item',
      completed: false,
    };
    const nextList = [...checklists, newItem];
    setChecklists(nextList);
    handleLiveDraftChange(
      titleRef.current,
      editorRef.current ? editorRef.current.innerHTML : note.content,
      nextList,
      true
    );
    playSound('tap', settings.soundEffects);
  };

  const handleApplyTemplate = (tpl: NoteTemplate) => {
    const now = Date.now();
    setTitle(tpl.title);
    titleRef.current = tpl.title;
    if (editorRef.current) {
      editorRef.current.innerHTML = tpl.htmlContent;
    }
    updateWordStats(tpl.htmlContent);

    const nextTags = Array.from(new Set([...tagsRef.current, ...tpl.tags]));
    setTags(nextTags);
    tagsRef.current = nextTags;

    if (tpl.color) {
      setNoteColor(tpl.color);
      noteColorRef.current = tpl.color;
    }

    const nextItems: ChecklistItem[] = tpl.checklists.map((item, idx) => ({
      ...item,
      id: `task-${now}-${idx}`,
    }));
    setChecklists(nextItems);
    checklistsRef.current = nextItems;

    commitSnapshot(
      tpl.title,
      tpl.htmlContent,
      nextItems,
      `Applied ${tpl.label} template`
    );
    playSound('success', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 12);
    showToast(`Applied "${tpl.label}"`);
  };

  const handleRestoreCommit = (commit: NoteHistoryCommit) => {
    const restoredHtml = commit.htmlContent || `<p>${commit.content.replace(/\n/g, '</p><p>')}</p>`;
    if (editorRef.current) {
      editorRef.current.innerHTML = restoredHtml;
      updateWordStats(restoredHtml);
    }
    setTitle(commit.title);
    titleRef.current = commit.title;
    commitSnapshot(
      commit.title,
      restoredHtml,
      checklistsRef.current,
      `Restored revision: ${commit.message}`
    );
  };

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && newTagInput.trim()) {
      e.preventDefault();
      const clean = newTagInput.trim().replace(/^#/, '');
      if (!tags.includes(clean)) {
        const nextTags = [...tags, clean];
        setTags(nextTags);
        tagsRef.current = nextTags;
        persistSilently(
          titleRef.current,
          editorRef.current ? editorRef.current.innerHTML : note.content,
          checklistsRef.current
        );
      }
      setNewTagInput('');
      playSound('tap', settings.soundEffects);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const nextTags = tags.filter((t) => t !== tagToRemove);
    setTags(nextTags);
    tagsRef.current = nextTags;
    persistSilently(
      titleRef.current,
      editorRef.current ? editorRef.current.innerHTML : note.content,
      checklistsRef.current
    );
    playSound('delete', settings.soundEffects);
  };

  const showToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => {
      setActionToast((cur) => (cur === msg ? null : cur));
    }, 2600);
  };

  // Exports
  const getPlainSnapshot = () => {
    const currentPlain = htmlToPlainText(
      editorRef.current ? editorRef.current.innerHTML : note.content
    );
    const checklistPart =
      checklists.length > 0
        ? `\n\nChecklist:\n${checklists.map((c) => `[${c.completed ? 'x' : ' '}] ${c.text}`).join('\n')}`
        : '';
    return `${title || 'Untitled Note'}\n\n${currentPlain}${checklistPart}`;
  };

  const handleCopyText = async () => {
    const ok = await copyTextReliable(getPlainSnapshot());
    playSound('success', settings.soundEffects);
    showToast(ok ? 'Copied note text to clipboard' : 'Ready to copy');
  };

  const handleShareNote = async () => {
    const text = getPlainSnapshot();
    const res = await shareNoteText(title || 'AuraNotes Note', text);
    if (res === 'cancelled') return;
    playSound('success', settings.soundEffects);
    if (res === 'clipboard') {
      showToast('Copied note to clipboard for sharing');
    } else if (res === 'native' || res === 'webshare') {
      showToast('Opened share sheet');
    }
  };

  const handleDownloadTxt = () => {
    const base = (title || 'note').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'note';
    const filename = `${base}.txt`;
    const mode = exportTextFile(filename, 'text/plain', getPlainSnapshot());
    playSound('success', settings.soundEffects);
    showToast(mode === 'native' ? `Choose save location for ${filename}` : `Exported ${filename}`);
  };

  const handleDownloadMarkdown = () => {
    const base = (title || 'note').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'note';
    const filename = `${base}.md`;
    const plain = htmlToPlainText(editorRef.current ? editorRef.current.innerHTML : note.content);
    const md = `# ${title || 'Untitled Note'}\n\nFolder: ${category}\nTags: ${tags.join(', ')}\nUpdated: ${new Date(
      lastSavedAt
    ).toISOString()}\n\n${plain}\n\n${
      checklists.length > 0
        ? `## Checklist\n${checklists.map((c) => `- [${c.completed ? 'x' : ' '}] ${c.text}`).join('\n')}`
        : ''
    }`;
    const mode = exportTextFile(filename, 'text/markdown', md);
    playSound('success', settings.soundEffects);
    showToast(mode === 'native' ? `Choose save location for ${filename}` : `Exported ${filename}`);
  };

  const handleExportPdf = () => {
    flushCurrentDraft(true);
    try {
      window.print();
    } catch {
      handleDownloadTxt();
    }
  };

  const marginWidthClass =
    settings.contentMargin === 'narrow'
      ? 'max-w-2xl px-4 sm:px-6'
      : settings.contentMargin === 'wide'
      ? 'max-w-5xl px-4 sm:px-10'
      : 'max-w-3xl px-4 sm:px-8';

  const ribbonElement = (
    <div className={`no-print w-full ${marginWidthClass} mx-auto py-2`}>
      <OfficeRibbon
        onCommand={handleRibbonCommand}
        onInsertChecklist={handleAddChecklist}
        onInsertTable={handleInsertTable}
        onToggleFindReplace={() => setIsFindReplaceOpen(!isFindReplaceOpen)}
        isFindReplaceOpen={isFindReplaceOpen}
        activeFormats={activeFormats}
        toolbarOrder={settings.toolbarOrder}
        theme={theme}
        soundEnabled={settings.soundEffects}
        hapticsEnabled={settings.hapticFeedback}
        position={settings.ribbonPosition}
      />
    </div>
  );

  const animOn = settings.animationsEnabled && !settings.reducedMotion;
  const isFreshBlankNote =
    liveStats.words === 0 &&
    checklists.length === 0 &&
    (!title.trim() || title.trim() === 'Untitled Note');
  const readMinutes = liveStats.words > 0 ? Math.max(1, Math.ceil(liveStats.words / 200)) : 0;

  return (
    <motion.div
      initial={animOn ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={getAnimationTransition(
        settings.animationSpeed,
        settings.animationsEnabled,
        settings.reducedMotion,
        settings.transitionStyle,
        settings.animationIntensity
      )}
      className={`fixed inset-0 z-40 h-[100dvh] flex flex-col overflow-hidden ${theme.bgApp} ${theme.textPrimary}`}
    >
      {/* Editor Top Bar — Clean, Non-Overlapping Mobile Layout with Pin Always Visible */}
      <header
        style={{ backgroundColor: 'var(--an-nav)' }}
        className={`no-print px-2.5 sm:px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0 ${theme.border} z-30`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              flushCurrentDraft(!historyEnabled);
              onClose();
            }}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border ${theme.border} ${theme.bgHover} ${theme.textPrimary} shrink-0 cursor-pointer`}
            title="Back to notes (auto-saved)"
            aria-label="Back to notes"
          >
            <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Compact Folder Selector */}
          <select
            value={folderId}
            onChange={(e) => {
              const selected = folders.find((f) => f.id === e.target.value);
              setFolderId(e.target.value);
              folderIdRef.current = e.target.value;
              if (selected) {
                setCategory(selected.name);
                categoryRef.current = selected.name;
              }
              persistSilently(
                titleRef.current,
                editorRef.current ? editorRef.current.innerHTML : note.content,
                checklistsRef.current
              );
            }}
            className={`min-h-[36px] text-xs px-2 py-1 rounded-xl border font-medium cursor-pointer ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none max-w-[96px] sm:max-w-[140px] truncate`}
            aria-label="Move note to folder"
          >
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          {/* Save Status Indicator */}
          <span
            className={`inline-flex items-center gap-1 text-[11px] shrink-0 font-medium ${
              saveState === 'saving' ? 'text-amber-400' : theme.textMuted
            }`}
            title={
              saveState === 'saving'
                ? 'Saving offline...'
                : `Saved offline at ${new Date(lastSavedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
            }
          >
            {saveState === 'saved' && <Check className="w-3.5 h-3.5 text-emerald-500" />}
            <span className="sm:hidden">
              {saveState === 'saving' ? 'Saving' : 'Saved'}
            </span>
            <span className="hidden sm:inline">
              {saveState === 'saving'
                ? 'Saving...'
                : `Saved · ${new Date(lastSavedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`}
            </span>
          </span>
        </div>

        {/* Right Controls — Well Spaced & Always Fitting 360px+ Screens */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !isZenFocus;
              setIsZenFocus(next);
              playSound('tap', settings.soundEffects);
              showToast(next ? 'Focus mode ON' : 'Focus mode OFF');
            }}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              isZenFocus
                ? 'border-sky-500/70 bg-sky-500/15 text-sky-400'
                : `${theme.border} ${theme.textSecondary} ${theme.bgHover}`
            }`}
            title={isZenFocus ? 'Exit Focus Mode' : 'Distraction-Free Focus Mode'}
            aria-label="Toggle focus mode"
          >
            {isZenFocus ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              const nextPin = !isPinned;
              setIsPinned(nextPin);
              isPinnedRef.current = nextPin;
              persistSilently(
                titleRef.current,
                editorRef.current ? editorRef.current.innerHTML : note.content,
                checklistsRef.current
              );
              playSound('tap', settings.soundEffects);
              showToast(nextPin ? 'Pinned note to top' : 'Unpinned note');
            }}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              isPinned
                ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-400'
                : `${theme.border} ${theme.textSecondary} ${theme.bgHover}`
            }`}
            title={isPinned ? 'Unpin note' : 'Pin note'}
            aria-label="Toggle pin"
          >
            <Pin className={`w-4 h-4 ${isPinned ? 'fill-emerald-400' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsReminderModalOpen(true);
              playSound('tap', settings.soundEffects);
            }}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              noteReminder?.status === 'pending'
                ? 'border-amber-500/70 bg-amber-500/15 text-amber-400'
                : `${theme.border} ${theme.textSecondary} ${theme.bgHover}`
            }`}
            title="Set note reminder"
            aria-label="Set reminder"
          >
            <Bell className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (historyEnabled) flushCurrentDraft(false);
              setIsHistoryOpen(true);
              playSound('tap', settings.soundEffects);
            }}
            className={`min-h-[38px] px-2.5 py-1 rounded-xl border flex items-center gap-1 text-xs font-semibold cursor-pointer ${theme.border} ${theme.bgHover}`}
            title="View GitHub-style Revision History"
          >
            <GitBranch className={`w-3.5 h-3.5 ${theme.accentText}`} />
            <span className="hidden sm:inline">History</span>
            <span className={`font-mono tabular-nums ${theme.accentText}`}>
              {note.history?.length || 1}
            </span>
          </button>

          {/* Overflow Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border cursor-pointer ${theme.border} ${theme.textSecondary} ${theme.bgHover}`}
              aria-label="More note actions"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showMoreMenu && (
              <>
                <div
                  onClick={() => setShowMoreMenu(false)}
                  className="fixed inset-0 z-40 bg-black/50 sm:bg-transparent backdrop-blur-xs sm:backdrop-blur-none"
                  aria-hidden="true"
                />
                <div
                  className={`fixed inset-x-3 bottom-3 sm:inset-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-64 max-h-[75dvh] overflow-y-auto aura-scroll rounded-3xl sm:rounded-2xl border shadow-2xl p-2 sm:p-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-1.5 z-50 ${theme.bgCard} ${theme.border}`}
                >
                  <div className="w-10 h-1 bg-current opacity-20 rounded-full mx-auto mb-2 sm:hidden" />
                {/* Note Color Swatches */}
                <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                  <span className={`flex items-center gap-1.5 text-xs ${theme.textSecondary}`}>
                    <Palette className="w-3.5 h-3.5" />
                    <span>Color</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {NOTE_COLORS.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => {
                          setNoteColor(c.hex);
                          noteColorRef.current = c.hex;
                          persistSilently(
                            titleRef.current,
                            editorRef.current ? editorRef.current.innerHTML : note.content,
                            checklistsRef.current
                          );
                          playSound('tap', settings.soundEffects);
                        }}
                        style={{ backgroundColor: c.hex || 'var(--an-card)' }}
                        className={`w-5 h-5 rounded-full border ${theme.border} cursor-pointer ${
                          noteColor === c.hex ? 'ring-2 ring-[var(--an-accent)] scale-110' : ''
                        }`}
                        title={c.name}
                        aria-label={`Set color ${c.name}`}
                      />
                    ))}
                  </div>
                </div>

                <div className={`my-1 border-t ${theme.border}`} />

                <button
                  type="button"
                  onClick={() => {
                    const nextFav = !isFavourite;
                    setIsFavourite(nextFav);
                    isFavouriteRef.current = nextFav;
                    persistSilently(
                      titleRef.current,
                      editorRef.current ? editorRef.current.innerHTML : note.content,
                      checklistsRef.current
                    );
                    playSound('tap', settings.soundEffects);
                    setShowMoreMenu(false);
                    showToast(nextFav ? 'Added to Favourites' : 'Removed from Favourites');
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center justify-between ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <span className="flex items-center gap-2">
                    <Star className={`w-3.5 h-3.5 ${isFavourite ? 'text-amber-400 fill-amber-400' : 'text-amber-400'}`} />
                    <span>{isFavourite ? 'Remove Favourite' : 'Add to Favourites'}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowLiveDiff(!showLiveDiff);
                    playSound('tap', settings.soundEffects);
                    setShowMoreMenu(false);
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center justify-between ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <span className="flex items-center gap-2">
                    <GitBranch className="w-3.5 h-3.5 text-sky-400" />
                    <span>Live Inline Diff</span>
                  </span>
                  <span className="font-mono text-[10px] font-bold">
                    {showLiveDiff ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !historyEnabled;
                    setHistoryEnabled(nextVal);
                    historyEnabledRef.current = nextVal;
                    persistSilently(
                      titleRef.current,
                      editorRef.current ? editorRef.current.innerHTML : note.content,
                      checklistsRef.current
                    );
                    setShowMoreMenu(false);
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center justify-between ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <span className="flex items-center gap-2">
                    <GitBranch className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Note History Tracking</span>
                  </span>
                  <span className="font-mono text-[10px] font-bold">
                    {historyEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    if (isLocked) {
                      setIsLocked(false);
                      isLockedRef.current = false;
                      persistSilently(
                        titleRef.current,
                        editorRef.current ? editorRef.current.innerHTML : note.content,
                        checklistsRef.current
                      );
                      showToast('Removed PIN lock');
                    } else {
                      setIsLockModalOpen(true);
                    }
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  {isLocked ? (
                    <>
                      <Unlock className="w-3.5 h-3.5 text-amber-400" />
                      <span>Remove PIN Lock</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                      <span>Lock Note with PIN</span>
                    </>
                  )}
                </button>

                <div className={`my-1 border-t ${theme.border}`} />

                <button
                  type="button"
                  onClick={() => {
                    handleShareNote();
                    setShowMoreMenu(false);
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <Share2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Share Note</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleCopyText();
                    setShowMoreMenu(false);
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <Copy className="w-3.5 h-3.5 text-sky-400" />
                  <span>Copy Entire Note</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleRibbonCommand('insertTimestamp');
                    setShowMoreMenu(false);
                    showToast('Inserted date & time');
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <CalendarClock className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Insert Date &amp; Time</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    flushCurrentDraft(!historyEnabled);
                    onDuplicate(
                      buildUpdatedNoteObject(
                        titleRef.current,
                        editorRef.current ? editorRef.current.innerHTML : note.content,
                        checklistsRef.current
                      )
                    );
                    setShowMoreMenu(false);
                    showToast('Duplicated note');
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <Files className="w-3.5 h-3.5 text-violet-400" />
                  <span>Duplicate Note</span>
                </button>

                <div className={`my-1 border-t ${theme.border}`} />

                <button
                  type="button"
                  onClick={() => {
                    handleDownloadTxt();
                    setShowMoreMenu(false);
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <FileText className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Export TXT</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleDownloadMarkdown();
                    setShowMoreMenu(false);
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Export Markdown (.md)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    handleExportPdf();
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 ${theme.bgHover} ${theme.textPrimary}`}
                >
                  <Printer className="w-3.5 h-3.5 text-amber-400" />
                  <span>Export Formatted PDF</span>
                </button>

                <div className={`my-1 border-t ${theme.border}`} />

                <button
                  type="button"
                  onClick={() => {
                    flushCurrentDraft(!historyEnabled);
                    onArchive(note.id);
                    onClose();
                  }}
                  className={`w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 ${theme.bgHover} ${theme.textSecondary}`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>{note.isArchived ? 'Unarchive Note' : 'Archive Note'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    isDeletingNoteRef.current = true;
                    onDelete(note.id);
                    onClose();
                  }}
                  className="w-full p-2.5 text-left text-xs rounded-xl flex items-center gap-2 text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Move to Trash</span>
                </button>
              </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Non-blocking Export / Share / Pin Toast */}
      <AnimatePresence>
        {actionToast && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="no-print fixed top-16 left-1/2 -translate-x-1/2 max-w-[90vw] z-50 px-3.5 py-2 rounded-xl border shadow-xl text-xs font-semibold flex items-center gap-2 bg-emerald-600 text-white border-emerald-400/40 whitespace-nowrap truncate"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{actionToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Toolbar Placement */}
      {!isZenFocus && settings.ribbonPosition === 'top' && ribbonElement}

      {/* Find & Replace Drawer */}
      <AnimatePresence>
        {isFindReplaceOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className={`no-print border-b shrink-0 ${theme.border} ${theme.bgCard} px-3 py-2`}
          >
            <div className={`${marginWidthClass} mx-auto flex flex-wrap items-center gap-2`}>
              <input
                type="text"
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                placeholder="Find text..."
                className={`flex-1 min-w-[120px] min-h-[36px] text-xs px-3 rounded-lg border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none`}
              />
              <input
                type="text"
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                placeholder="Replace with..."
                className={`flex-1 min-w-[120px] min-h-[36px] text-xs px-3 rounded-lg border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none`}
              />
              <span className={`text-xs font-mono tabular-nums ${theme.textMuted}`}>
                {findQuery.trim() ? `${getMatchCount()} matches` : ''}
              </span>
              <button
                type="button"
                onClick={handleReplaceAll}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold text-white flex items-center gap-1 ${theme.accent}`}
              >
                <Replace className="w-3.5 h-3.5" />
                <span>Replace All</span>
              </button>
              {findStatus && <span className="text-xs text-emerald-500 font-medium">{findStatus}</span>}
              <button
                type="button"
                onClick={() => setIsFindReplaceOpen(false)}
                className={`p-1.5 rounded-lg ${theme.textMuted} ${theme.bgHover}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Scrollable Document Surface */}
      <div className="flex-1 min-h-0 overflow-y-auto aura-scroll py-5">
        <div className={`${marginWidthClass} mx-auto w-full space-y-4`}>
          {/* Title Input */}
          <input
            type="text"
            value={title}
            onChange={(e) => {
              const nextTitle = e.target.value;
              setTitle(nextTitle);
              handleLiveDraftChange(
                nextTitle,
                editorRef.current ? editorRef.current.innerHTML : note.content,
                checklistsRef.current
              );
            }}
            style={{
              fontSize: `${settings.titleSizePx}px`,
              letterSpacing: `${settings.letterSpacingEm}em`,
            }}
            placeholder="Note title..."
            className={`w-full font-bold bg-transparent border-0 outline-none ${getFontClass(
              settings.fontFamily
            )} ${theme.textPrimary}`}
          />

          {/* Quiet Unboxed Metadata (Hidden in Zen Focus Mode) */}
          {!isZenFocus && (
            <>
              <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs pb-2.5 border-b ${theme.border} ${theme.textMuted}`}>
                <span>Created {formatRelativeTime(note.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span>Updated {formatRelativeTime(lastSavedAt)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{liveStats.words} words</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{liveStats.chars} chars</span>
                {readMinutes > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">~{readMinutes} min read</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = !historyEnabled;
                    setHistoryEnabled(next);
                    historyEnabledRef.current = next;
                    const liveHtml = editorRef.current ? editorRef.current.innerHTML : note.content;
                    if (next) {
                      commitSnapshot(titleRef.current, liveHtml, checklistsRef.current, 'Enabled history tracking');
                    } else {
                      persistSilently(titleRef.current, liveHtml, checklistsRef.current);
                    }
                    playSound('tap', settings.soundEffects);
                  }}
                  className={`font-medium cursor-pointer ${
                    historyEnabled ? theme.accentText : 'text-amber-500'
                  }`}
                  title="Tap to toggle automatic GitHub-style history recording"
                >
                  History: {historyEnabled ? 'On' : 'Off (Tap to enable)'}
                </button>

                <span aria-hidden="true">·</span>

                <button
                  type="button"
                  onClick={() => {
                    setShowLiveDiff(!showLiveDiff);
                    playSound('tap', settings.soundEffects);
                  }}
                  className={`font-semibold cursor-pointer ${
                    showLiveDiff ? 'text-emerald-500 underline' : theme.accentText
                  }`}
                >
                  {showLiveDiff ? 'Hide Inline Diff' : 'Show Live Diff'}
                </button>

                {noteReminder && (
                  <>
                    <span aria-hidden="true">·</span>
                    <ReminderMarker
                      reminder={noteReminder}
                      isCompleted={noteReminder.status === 'completed'}
                      onOpenReminderModal={() => setIsReminderModalOpen(true)}
                      onMarkDone={() => {
                        cancelReminderInNative(noteReminder.id);
                        const updated: Reminder = {
                          ...noteReminder,
                          status: 'completed',
                          completedAt: Date.now(),
                        };
                        setNoteReminder(updated);
                        reminderRef.current = updated;
                        persistSilently(
                          titleRef.current,
                          editorRef.current ? editorRef.current.innerHTML : note.content,
                          checklistsRef.current
                        );
                        playSound('success', settings.soundEffects);
                      }}
                      theme={theme}
                    />
                  </>
                )}
              </div>

              {/* Minimalist Tags Input */}
              <div className="no-print flex flex-wrap items-center gap-2 text-xs">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border ${theme.border} ${theme.bgCard} ${theme.accentText}`}
                  >
                    {onFilterByTag ? (
                      <button
                        type="button"
                        onClick={() => onFilterByTag(tag)}
                        className="hover:underline cursor-pointer"
                        title={`Filter workspace by #${tag}`}
                      >
                        #{tag}
                      </button>
                    ) : (
                      <span>#{tag}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className={`${theme.textMuted} hover:text-rose-500`}
                      aria-label={`Remove tag ${tag}`}
                    >
                      ×
                    </button>
                  </span>
                ))}

                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={handleAddTag}
                  placeholder="+ tag"
                  className={`text-xs px-2 py-1 rounded-lg border ${theme.border} ${theme.bgInput} ${theme.textSecondary} focus:outline-none w-20 focus:w-28 transition-all`}
                />
              </div>

              {/* Optional Starter Templates for Fresh Blank Notes */}
              {isFreshBlankNote && (
                <div className="no-print flex flex-wrap items-center gap-1.5 pt-1">
                  <span className={`text-[11px] font-medium flex items-center gap-1 mr-1 ${theme.textMuted}`}>
                    <Feather className="w-3 h-3 text-rose-400" />
                    <span>Templates:</span>
                  </span>
                  {NOTE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover}`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Live Inline GitHub Diff Viewer Panel (Toggleable right inside the note) */}
          <AnimatePresence>
            {showLiveDiff && (() => {
              const sortedHistory = [...(note.history || [])].sort((a, b) => a.timestamp - b.timestamp);
              const baseCommit =
                liveDiffBaseMode === 'initial'
                  ? sortedHistory[0]
                  : sortedHistory.length >= 2
                  ? sortedHistory[sortedHistory.length - 2]
                  : sortedHistory[0];
              const baseText = baseCommit ? baseCommit.content : '';
              const wordSegments = computeWordDiff(baseText, liveSnapshotPreview);
              const adds = wordSegments.filter((s) => s.type === 'addition' && s.text.trim()).length;
              const dels = wordSegments.filter((s) => s.type === 'deletion' && s.text.trim()).length;

              return (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className={`no-print rounded-2xl border ${theme.border} ${theme.bgCard} p-3.5 space-y-2.5 overflow-hidden`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-emerald-500" />
                      <span className={`font-bold ${theme.textPrimary}`}>
                        Live GitHub Diff Viewer
                      </span>
                      <span className="font-mono text-emerald-500 font-semibold">+{adds}</span>
                      <span className="font-mono text-rose-500 font-semibold">-{dels}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={liveDiffBaseMode}
                        onChange={(e) =>
                          setLiveDiffBaseMode(e.target.value as 'previous' | 'initial')
                        }
                        className={`px-2 py-1 rounded-lg text-[11px] border ${theme.border} ${theme.bgInput} ${theme.textPrimary}`}
                      >
                        <option value="previous">Vs Previous Revision</option>
                        <option value="initial">Vs Initial Creation</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          if (historyEnabled) flushCurrentDraft(false);
                          setIsHistoryOpen(true);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white ${theme.accent}`}
                      >
                        Full Timeline ({note.history?.length || 1})
                      </button>
                    </div>
                  </div>

                  <div className={`p-3 rounded-xl border ${theme.border} ${theme.bgApp} text-sm leading-relaxed whitespace-pre-wrap break-words select-text`}>
                    {wordSegments.length === 0 ? (
                      <span className={theme.textMuted}>
                        Type or delete words below to see live green additions and red deletions here.
                      </span>
                    ) : (
                      wordSegments.map((seg, idx) =>
                        seg.type === 'addition' ? (
                          <span
                            key={idx}
                            className={`${theme.diffAdditionBg} ${theme.diffAdditionText} px-1 py-0.5 rounded font-medium`}
                          >
                            {seg.text}
                          </span>
                        ) : seg.type === 'deletion' ? (
                          <span
                            key={idx}
                            className={`${theme.diffDeletionBg} ${theme.diffDeletionText} line-through px-1 py-0.5 rounded`}
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <span key={idx}>{seg.text}</span>
                        )
                      )
                    )}
                  </div>
                </motion.div>
              );
            })()}
          </AnimatePresence>

          {/* Rich ContentEditable Workspace */}
          <div
            ref={editorRef}
            contentEditable
            onKeyUp={refreshActiveFormats}
            onMouseUp={refreshActiveFormats}
            data-placeholder="Start writing your note... Use the toolbar for formatting, colors, headings, tables, or checklists."
            style={{
              fontSize: `${settings.bodySizePx}px`,
              lineHeight: settings.lineHeight,
              letterSpacing: `${settings.letterSpacingEm}em`,
              fontWeight: settings.textWeight,
            }}
            className={`aura-prose min-h-[240px] outline-none ${getFontClass(
              settings.fontFamily
            )} ${theme.textPrimary}`}
            onInput={(e) => {
              const currentHtml = (e.currentTarget as HTMLDivElement).innerHTML;
              handleLiveDraftChange(titleRef.current, currentHtml, checklistsRef.current);
            }}
          />

          {/* Interactive To-Do Checklist Section */}
          <div className={`pt-4 border-t ${theme.border}`}>
            <AnimatedChecklist
              noteId={note.id}
              noteTitle={title || 'Untitled Note'}
              items={checklists}
              onChange={(items) => {
                const prev = checklistsRef.current;
                const countChanged = items.length !== prev.length;
                const reminderOrCompletionChanged = items.some((it, idx) => {
                  const p = prev[idx];
                  return (
                    !p ||
                    p.completed !== it.completed ||
                    p.reminder?.id !== it.reminder?.id ||
                    p.reminder?.status !== it.reminder?.status ||
                    p.reminder?.targetTime !== it.reminder?.targetTime
                  );
                });
                setChecklists(items);
                handleLiveDraftChange(
                  titleRef.current,
                  editorRef.current ? editorRef.current.innerHTML : note.content,
                  items,
                  countChanged || reminderOrCompletionChanged
                );
              }}
              tickerPosition={settings.tickerPosition}
              onToggleTickerPosition={() =>
                onUpdateSettings({
                  ...settings,
                  tickerPosition: settings.tickerPosition === 'left' ? 'right' : 'left',
                })
              }
              checklistSpacing={settings.checklistSpacing}
              checklistSize={settings.checklistSize}
              checklistShape={settings.checklistShape}
              checklistCheckedColor={settings.checklistCheckedColor}
              checklistUncheckedColor={settings.checklistUncheckedColor}
              autoMoveCompleted={settings.autoMoveCompleted}
              scratchDirection={settings.scratchDirection}
              scratchSpeed={settings.scratchSpeed}
              scratchStyle={settings.scratchStyle}
              scratchColor={settings.scratchColor}
              animationsEnabled={settings.animationsEnabled && !settings.reducedMotion}
              theme={theme}
              soundEnabled={settings.soundEffects}
              hapticsEnabled={settings.hapticFeedback}
            />
          </div>
        </div>
      </div>

      {/* Bottom or Floating Ribbon Placement */}
      {!isZenFocus && (settings.ribbonPosition === 'bottom' || settings.ribbonPosition === 'floating') && ribbonElement}

      {isReminderModalOpen && (
        <ReminderPickerModal
          isOpen={true}
          onClose={() => setIsReminderModalOpen(false)}
          onSetReminder={(targetTime, presetLabel) => {
            const newReminder: Reminder = {
              id: 'rem-' + Date.now(),
              noteId: note.id,
              noteTitle: title || 'Untitled Note',
              targetTime,
              presetLabel,
              status: 'pending',
              createdAt: Date.now(),
            };
            setNoteReminder(newReminder);
            reminderRef.current = newReminder;
            persistSilently(
              titleRef.current,
              editorRef.current ? editorRef.current.innerHTML : note.content,
              checklistsRef.current
            );
            setIsReminderModalOpen(false);
          }}
          onClearReminder={() => {
            if (noteReminder) cancelReminderInNative(noteReminder.id);
            setNoteReminder(undefined);
            reminderRef.current = undefined;
            persistSilently(
              titleRef.current,
              editorRef.current ? editorRef.current.innerHTML : note.content,
              checklistsRef.current
            );
            setIsReminderModalOpen(false);
          }}
          onMarkDoneReminder={() => {
            if (!noteReminder) return;
            cancelReminderInNative(noteReminder.id);
            const updated: Reminder = {
              ...noteReminder,
              status: 'completed',
              completedAt: Date.now(),
            };
            setNoteReminder(updated);
            reminderRef.current = updated;
            persistSilently(
              titleRef.current,
              editorRef.current ? editorRef.current.innerHTML : note.content,
              checklistsRef.current
            );
            playSound('success', settings.soundEffects);
          }}
          existingReminder={noteReminder}
          targetTitle={title || 'Untitled Note'}
          theme={theme}
          soundEnabled={settings.soundEffects}
          hapticsEnabled={settings.hapticFeedback}
        />
      )}

      <GitHubHistoryModal
        note={note}
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onRestoreCommit={handleRestoreCommit}
        onCreateCommit={(msg) =>
          commitSnapshot(
            titleRef.current,
            editorRef.current ? editorRef.current.innerHTML : note.content,
            checklistsRef.current,
            msg
          )
        }
        timestampFormat={settings.timestampFormat}
        recordFormattingChanges={settings.recordFormattingChanges}
        historyEnabled={historyEnabled}
        onToggleHistoryEnabled={() => {
          const next = !historyEnabled;
          setHistoryEnabled(next);
          historyEnabledRef.current = next;
          const liveHtml = editorRef.current ? editorRef.current.innerHTML : note.content;
          if (next) {
            commitSnapshot(titleRef.current, liveHtml, checklistsRef.current, 'Enabled history tracking');
          } else {
            persistSilently(titleRef.current, liveHtml, checklistsRef.current);
          }
          playSound('tap', settings.soundEffects);
        }}
        theme={theme}
        soundEnabled={settings.soundEffects}
        hapticsEnabled={settings.hapticFeedback}
      />

      <NoteLockModal
        isOpen={isLockModalOpen}
        mode="set-pin"
        noteTitle={title}
        onClose={() => setIsLockModalOpen(false)}
        onSuccess={() => {
          setIsLocked(true);
          isLockedRef.current = true;
          setIsLockModalOpen(false);
          persistSilently(
            titleRef.current,
            editorRef.current ? editorRef.current.innerHTML : note.content,
            checklistsRef.current
          );
        }}
        theme={theme}
        soundEnabled={settings.soundEffects}
        hapticsEnabled={settings.hapticFeedback}
      />
    </motion.div>
  );
};
