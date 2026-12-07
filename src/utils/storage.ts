import { Note, AppSettings, FolderItem, ToolbarControlId, SavedLayoutPreset } from '../types/note';
import { ORIGINAL_POEM_TEMPLATE } from './templates';

const NOTES_STORAGE_KEY = 'auranotes_v1_notes';
const SETTINGS_STORAGE_KEY = 'auranotes_v1_settings';
const FOLDERS_STORAGE_KEY = 'auranotes_v1_folders';
const RECENT_SEARCHES_KEY = 'auranotes_v1_recent_searches';
const AUTO_BACKUP_KEY = 'auranotes_v1_auto_backup';
const LOCK_PIN_KEY = 'auranotes_v1_pin_hash';

export const DEFAULT_TOOLBAR_ORDER: ToolbarControlId[] = [
  'bold',
  'italic',
  'underline',
  'strikeThrough',
  'textColor',
  'highlight',
  'fontSize',
  'fontFamily',
  'headings',
  'lists',
  'checklist',
  'align',
  'indent',
  'script',
  'blocks',
  'table',
  'findReplace',
  'editActions',
];

export const DEFAULT_SAVED_LAYOUTS: SavedLayoutPreset[] = [
  {
    id: 'layout-minimal-studio',
    name: 'Minimalist Studio',
    plusButtonPosition: 'bottom-right',
    plusButtonShape: 'pill',
    plusButtonSize: 'md',
    navPlacement: 'top',
    ribbonPosition: 'bottom',
    viewMode: 'grid',
    contentMargin: 'normal',
    cardSpacing: 'normal',
    toolbarOrder: DEFAULT_TOOLBAR_ORDER,
    cardFields: {
      excerpt: true,
      checklists: true,
      timestamps: true,
      historyCount: true,
      folder: true,
    },
  },
  {
    id: 'layout-thumb-focus',
    name: 'One-Handed Thumb Focus',
    plusButtonPosition: 'bottom-center',
    plusButtonShape: 'circle',
    plusButtonSize: 'lg',
    navPlacement: 'bottom',
    ribbonPosition: 'bottom',
    viewMode: 'list',
    contentMargin: 'narrow',
    cardSpacing: 'relaxed',
    toolbarOrder: DEFAULT_TOOLBAR_ORDER,
    cardFields: {
      excerpt: true,
      checklists: true,
      timestamps: true,
      historyCount: false,
      folder: true,
    },
  },
  {
    id: 'layout-compact-writer',
    name: 'Compact Power Writer',
    plusButtonPosition: 'top-right',
    plusButtonShape: 'rounded-square',
    plusButtonSize: 'sm',
    navPlacement: 'top',
    ribbonPosition: 'top',
    viewMode: 'compact',
    contentMargin: 'wide',
    cardSpacing: 'compact',
    toolbarOrder: DEFAULT_TOOLBAR_ORDER,
    cardFields: {
      excerpt: false,
      checklists: true,
      timestamps: true,
      historyCount: true,
      folder: true,
    },
  },
];

export const DEFAULT_FOLDERS: FolderItem[] = [
  { id: 'folder-general', name: 'General', color: '#64748b', createdAt: Date.now() - 86400000 * 3 },
  { id: 'folder-tasks', name: 'Tasks', color: '#10b981', createdAt: Date.now() - 86400000 * 3 },
  { id: 'folder-work', name: 'Work & Docs', color: '#3b82f6', createdAt: Date.now() - 86400000 * 2 },
  { id: 'folder-personal', name: 'Personal', color: '#f59e0b', createdAt: Date.now() - 86400000 },
  { id: 'folder-ideas', name: 'Ideas', color: '#8b5cf6', createdAt: Date.now() - 86400000 },
];

export const DEFAULT_SETTINGS: AppSettings = {
  // Checklists
  tickerPosition: 'left',
  checklistSpacing: 'normal',
  checklistSize: 'md',
  checklistShape: 'rounded',
  checklistCheckedColor: '#238636',
  checklistUncheckedColor: '#6e7681',
  autoMoveCompleted: false,
  scratchDirection: 'left-to-right',
  scratchSpeed: 'turbo',
  scratchStyle: 'solid',
  scratchColor: 'rose',

  // Layout & Navigation
  plusButtonPosition: 'bottom-right',
  plusButtonShape: 'pill',
  plusButtonSize: 'md',
  navPlacement: 'bottom',
  showSearchBar: true,
  showFolderStrip: true,
  showNavigationBar: true,
  viewMode: 'grid',
  sortBy: 'updatedAt',
  ribbonPosition: 'bottom',
  contentMargin: 'normal',
  cardSpacing: 'normal',
  toolbarOrder: DEFAULT_TOOLBAR_ORDER,
  cardFields: {
    excerpt: true,
    checklists: true,
    timestamps: true,
    historyCount: true,
    folder: true,
  },
  savedLayouts: DEFAULT_SAVED_LAYOUTS,

  // Theme
  theme: 'github-dark',
  customThemes: [],

  // Typography
  fontFamily: 'sans',
  fontSize: 'md',
  titleSizePx: 26,
  bodySizePx: 16,
  headingSizePx: 22,
  lineHeight: 1.6,
  paragraphSpacingEm: 0.75,
  letterSpacingEm: 0,
  textWeight: 400,

  // Animations
  animationsEnabled: true,
  animationSpeed: 'snappy',
  animationIntensity: 'standard',
  transitionStyle: 'spring',
  reducedMotion: false,
  respectSystemReducedMotion: true,

  // GitHub Revision History
  enableGitHistory: true,
  revisionRetentionLimit: 50,
  recordFormattingChanges: false,
  timestampFormat: '12h',

  // Feedback
  soundEffects: true,
  hapticFeedback: true,
  phoneShadeEnabled: true,
  hasCompletedLaunchSetup: true,
  showAndroidFrame: false,
};

const SEED_NOTES: Note[] = [
  {
    id: 'seed-todo-demo',
    title: 'Launch Tasks & Animated Checklist',
    plainText: 'Tap the left-hand checkboxes to test the fast animated strikethrough and smooth state transitions.',
    content: `<p>Tap any checkbox below to watch the smooth checkmark draw, strikethrough animation, and automatic local persistence. Customize checkbox placement (Left or Right), size, shape, and colors anytime in <strong>Appearance &amp; Layout</strong>.</p>`,
    category: 'Tasks',
    folderId: 'folder-tasks',
    tags: ['Checklist', 'Android', 'Offline'],
    isPinned: true,
    isFavourite: true,
    isArchived: false,
    isTrash: false,
    historyEnabled: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 2,
    updatedAt: Date.now() - 1000 * 60 * 15,
    color: '#10b981',
    checklists: [
      {
        id: 'chk-1',
        text: 'Tap left-side ticker box to animate strikethrough smoothly',
        completed: true,
        completedAt: Date.now() - 1000 * 60 * 10,
      },
      {
        id: 'chk-2',
        text: 'Customize checkbox position (Left or Right), shape, and colors',
        completed: false,
      },
      {
        id: 'chk-3',
        text: 'Set a task reminder alarm in 2 hours',
        completed: false,
        reminder: {
          id: 'rem-seed-chk3',
          noteId: 'seed-todo-demo',
          noteTitle: 'Launch Tasks & Animated Checklist',
          checklistId: 'chk-3',
          taskText: 'Set a task reminder alarm in 2 hours',
          targetTime: Date.now() + 1000 * 60 * 120,
          presetLabel: 'In 2 hours',
          status: 'pending',
          createdAt: Date.now(),
        },
      },
      {
        id: 'chk-4',
        text: 'Test Office ribbon formatting: Bold, Color, Font Size, and Tables',
        completed: false,
      },
    ],
    history: [
      {
        id: 'commit-seed-1',
        timestamp: Date.now() - 1000 * 60 * 60 * 2,
        title: 'Launch Tasks & Animated Checklist',
        content: '# Launch Tasks & Animated Checklist\n\nInitial task list created.',
        message: 'Initial checklist created',
        author: 'Offline User',
        changeType: 'create',
        diffStats: { additions: 4, deletions: 0 },
      },
    ],
  },
  {
    id: 'seed-git-diff-demo',
    title: 'Meeting Schedule & GitHub Revision Comparison',
    plainText: 'The meeting is scheduled for Tuesday. Every edit records accurate timestamps with green additions and red deletions.',
    content: `<p>The meeting is scheduled for <strong>Tuesday</strong>.</p><p>Open <strong>Git Diff</strong> above to compare revisions side-by-side: replaced words like <del>Monday</del> remain visible in red while new text like <strong>Tuesday</strong> appears in green, and you can restore any previous version with one tap.</p>`,
    category: 'Work & Docs',
    folderId: 'folder-work',
    tags: ['Revisions', 'Diff'],
    isPinned: true,
    isFavourite: false,
    isArchived: false,
    isTrash: false,
    historyEnabled: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 24,
    updatedAt: Date.now() - 1000 * 60 * 35,
    color: '#3b82f6',
    history: [
      {
        id: 'commit-meeting-1',
        timestamp: Date.now() - 1000 * 60 * 60 * 24,
        title: 'Meeting Schedule Draft',
        content: '# Meeting Schedule Draft\n\nThe meeting is scheduled for Monday.',
        htmlContent: '<p>The meeting is scheduled for Monday.</p>',
        message: 'Created meeting schedule note',
        author: 'Offline User',
        changeType: 'create',
        diffStats: { additions: 2, deletions: 0 },
      },
      {
        id: 'commit-meeting-2',
        timestamp: Date.now() - 1000 * 60 * 35,
        title: 'Meeting Schedule & GitHub Revision Comparison',
        content:
          '# Meeting Schedule & GitHub Revision Comparison\n\nThe meeting is scheduled for Tuesday.\nOpen Git Diff above to compare revisions side-by-side.',
        htmlContent:
          '<p>The meeting is scheduled for <strong>Tuesday</strong>.</p><p>Open <strong>Git Diff</strong> above to compare revisions side-by-side.</p>',
        message: 'Replaced "Monday" → "Tuesday"',
        author: 'Offline User',
        changeType: 'modify',
        diffStats: { additions: 2, deletions: 1 },
      },
    ],
  },
  {
    id: 'seed-office-docs',
    title: 'Rich Document Editor & Office Toolbar Guide',
    plainText: 'Full offline formatting: Bold, Italic, Underline, Strikethrough, Text Colors, Font Sizes, Subscript, Superscript, Tables, and Find & Replace.',
    content: `<h2>Offline Document Formatting</h2><p>Use the customizable editing toolbar to style notes cleanly with <strong>Bold</strong>, <em>Italic</em>, <u>Underline</u>, <del>Strikethrough</del>, <mark style="background-color:#fef08a;color:#713f12;">Highlights</mark>, superscripts like E=mc<sup>2</sup>, nested lists, code blocks, and structured tables:</p><table><thead><tr><th>Feature</th><th>Status</th><th>Offline</th></tr></thead><tbody><tr><td>Rich Text &amp; Tables</td><td>Active</td><td>100% Local</td></tr><tr><td>GitHub Diff History</td><td>Auto-Session</td><td>100% Local</td></tr></tbody></table>`,
    category: 'General',
    folderId: 'folder-general',
    tags: ['Editor', 'Tables'],
    isPinned: false,
    isFavourite: false,
    isArchived: false,
    isTrash: false,
    historyEnabled: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 6,
    updatedAt: Date.now() - 1000 * 60 * 48,
    color: '#8b5cf6',
    history: [
      {
        id: 'commit-office-init',
        timestamp: Date.now() - 1000 * 60 * 60 * 6,
        title: 'Rich Document Editor & Office Toolbar Guide',
        content: '# Rich Document Editor & Office Toolbar Guide\n\nOffline formatting reference.',
        message: 'Initial document created',
        author: 'Offline User',
        changeType: 'create',
        diffStats: { additions: 2, deletions: 0 },
      },
    ],
  },
  {
    id: 'seed-original-poem',
    title: ORIGINAL_POEM_TEMPLATE.title,
    plainText: ORIGINAL_POEM_TEMPLATE.plainText,
    content: ORIGINAL_POEM_TEMPLATE.htmlContent,
    category: ORIGINAL_POEM_TEMPLATE.category,
    folderId: 'folder-personal',
    tags: ORIGINAL_POEM_TEMPLATE.tags,
    isPinned: false,
    isFavourite: true,
    isArchived: false,
    isTrash: false,
    historyEnabled: true,
    createdAt: Date.now() - 1000 * 60 * 90,
    updatedAt: Date.now() - 1000 * 60 * 25,
    color: ORIGINAL_POEM_TEMPLATE.color,
    checklists: [],
    history: [
      {
        id: 'commit-poem-init',
        timestamp: Date.now() - 1000 * 60 * 90,
        title: ORIGINAL_POEM_TEMPLATE.title,
        content: `# ${ORIGINAL_POEM_TEMPLATE.title}\n\n${ORIGINAL_POEM_TEMPLATE.plainText}`,
        htmlContent: ORIGINAL_POEM_TEMPLATE.htmlContent,
        message: 'Composed original poem',
        author: 'Offline User',
        changeType: 'create',
        diffStats: { additions: 16, deletions: 0 },
      },
    ],
  },
];

export function loadNotes(): Note[] {
  if (typeof window === 'undefined') return SEED_NOTES;
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) {
      saveNotes(SEED_NOTES);
      return SEED_NOTES;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SEED_NOTES;
  } catch {
    return SEED_NOTES;
  }
}

export function saveNotes(notes: Note[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const serialized = JSON.stringify(notes);
    localStorage.setItem(NOTES_STORAGE_KEY, serialized);
    // Keep rolling automatic local recovery snapshot
    localStorage.setItem(
      AUTO_BACKUP_KEY,
      JSON.stringify({ savedAt: Date.now(), notesCount: notes.length, notes })
    );
    return true;
  } catch (e) {
    console.error('Failed to save notes to localStorage', e);
    return false;
  }
}

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      cardFields: {
        ...DEFAULT_SETTINGS.cardFields,
        ...(parsed.cardFields || {}),
      },
      toolbarOrder:
        Array.isArray(parsed.toolbarOrder) && parsed.toolbarOrder.length > 0
          ? parsed.toolbarOrder
          : DEFAULT_SETTINGS.toolbarOrder,
      savedLayouts:
        Array.isArray(parsed.savedLayouts) && parsed.savedLayouts.length > 0
          ? parsed.savedLayouts
          : DEFAULT_SETTINGS.savedLayouts,
      customThemes: Array.isArray(parsed.customThemes) ? parsed.customThemes : [],
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save settings to localStorage', e);
  }
}

export function loadFolders(): FolderItem[] {
  if (typeof window === 'undefined') return DEFAULT_FOLDERS;
  try {
    const raw = localStorage.getItem(FOLDERS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(DEFAULT_FOLDERS));
      return DEFAULT_FOLDERS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_FOLDERS;
  } catch {
    return DEFAULT_FOLDERS;
  }
}

export function saveFolders(folders: FolderItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(folders));
  } catch {
    // ignore
  }
}

export function loadRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentSearches(terms: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(terms.slice(0, 8)));
  } catch {
    // ignore
  }
}

export function getAutoBackupInfo(): { savedAt: number; notesCount: number; notes: Note[] } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTO_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.notes)) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function getStorageStats(notes: Note[]): {
  totalBytes: number;
  notesContentBytes: number;
  historyBytes: number;
  totalCommits: number;
} {
  let historyBytes = 0;
  let totalCommits = 0;
  for (const n of notes) {
    const h = n.history || [];
    totalCommits += h.length;
    historyBytes += JSON.stringify(h).length * 2;
  }
  const allNotesBytes = JSON.stringify(notes).length * 2;
  const notesContentBytes = Math.max(0, allNotesBytes - historyBytes);
  return {
    totalBytes: allNotesBytes,
    notesContentBytes,
    historyBytes,
    totalCommits,
  };
}

export function hashPinSimple(pin: string): string {
  let h = 2166136261;
  for (let i = 0; i < pin.length; i++) {
    h ^= pin.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `pin_${(h >>> 0).toString(16)}`;
}

export function getSavedPinHash(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(LOCK_PIN_KEY);
}

export function savePinHash(pin: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LOCK_PIN_KEY, hashPinSimple(pin));
}
