export interface Reminder {
  id: string;
  noteId: string;
  noteTitle: string;
  checklistId?: string;
  taskText?: string;
  targetTime: number;
  presetLabel: string;
  status: 'pending' | 'triggered' | 'completed' | 'dismissed';
  createdAt: number;
  triggeredAt?: number;
  completedAt?: number;
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  completedAt?: number;
  reminder?: Reminder;
}

export interface NoteHistoryCommit {
  id: string;
  timestamp: number;
  title: string;
  content: string; // Plain text or HTML depending on recording setting
  htmlContent?: string; // Full formatted snapshot for rich restore
  message: string;
  author: string;
  changeType?: 'create' | 'add' | 'delete' | 'modify' | 'restore';
  diffStats: {
    additions: number;
    deletions: number;
  };
}

export interface FolderItem {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface Note {
  id: string;
  title: string;
  content: string; // Rich HTML content
  plainText: string;
  category: string;
  folderId?: string;
  tags: string[];
  isPinned: boolean;
  isFavourite?: boolean;
  isArchived: boolean;
  isTrash: boolean;
  isLocked?: boolean;
  customOrder?: number;
  historyEnabled?: boolean; // Per-note override
  createdAt: number;
  updatedAt: number;
  color?: string;
  checklists?: ChecklistItem[];
  history: NoteHistoryCommit[];
  reminder?: Reminder;
}

export type ThemeId =
  | 'github-dark'
  | 'github-dimmed'
  | 'github-light'
  | 'amoled-black'
  | 'nord-frost'
  | 'warm-paper'
  | 'cyber-emerald'
  | 'monokai'
  | 'sunset-slate'
  | 'system'
  | string; // Supports user custom theme IDs

export interface CustomThemePalette {
  id: string;
  name: string;
  isDark: boolean;
  bgApp: string;
  bgCard: string;
  bgInput: string;
  bgHover: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  toolbarBg: string;
  navBg: string;
  selectionBg: string;
}

export type TickerPosition = 'left' | 'right';

export type PlusButtonPosition =
  | 'bottom-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'top-right'
  | 'free-drag';

export type PlusButtonShape = 'pill' | 'circle' | 'rounded-square';
export type PlusButtonSize = 'sm' | 'md' | 'lg';

export type FontFamily = 'sans' | 'serif' | 'mono' | 'display';
export type FontSize = 'sm' | 'md' | 'lg' | 'xl';
export type AnimationSpeed = 'ludicrous' | 'snappy' | 'smooth' | 'cinematic';
export type AnimationIntensity = 'subtle' | 'standard' | 'expressive';
export type TransitionStyle = 'spring' | 'ease' | 'instant';
export type ViewMode = 'grid' | 'list' | 'compact' | 'comfortable';
export type SortOption = 'updatedAt' | 'createdAt' | 'title' | 'custom';

export type ScratchDirection = 'left-to-right' | 'right-to-left' | 'follow-ticker' | 'center-out';
export type ScratchSpeed = 'lightning' | 'turbo' | 'snappy' | 'smooth';
export type ScratchStyle = 'solid' | 'double' | 'marker' | 'scribble';
export type ScratchColor = 'crimson' | 'rose' | 'amber' | 'emerald' | 'theme';

export type ChecklistShape = 'rounded' | 'circle' | 'square' | 'minimal';
export type ChecklistSize = 'sm' | 'md' | 'lg';
export type ChecklistSpacing = 'compact' | 'normal' | 'relaxed';

export type TimestampFormat = '12h' | '24h' | 'iso' | 'relative';
export type NavPlacement = 'top' | 'bottom' | 'minimal';
export type ContentMargin = 'narrow' | 'normal' | 'wide';

export type ToolbarControlId =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strikeThrough'
  | 'textColor'
  | 'highlight'
  | 'fontSize'
  | 'fontFamily'
  | 'headings'
  | 'lists'
  | 'checklist'
  | 'align'
  | 'indent'
  | 'script'
  | 'blocks'
  | 'table'
  | 'findReplace'
  | 'editActions';

export interface SavedLayoutPreset {
  id: string;
  name: string;
  plusButtonPosition: PlusButtonPosition;
  plusButtonShape: PlusButtonShape;
  plusButtonSize: PlusButtonSize;
  navPlacement: NavPlacement;
  ribbonPosition: 'bottom' | 'top' | 'floating';
  viewMode: ViewMode;
  contentMargin: ContentMargin;
  cardSpacing: ChecklistSpacing;
  toolbarOrder: ToolbarControlId[];
  cardFields: {
    excerpt: boolean;
    checklists: boolean;
    timestamps: boolean;
    historyCount: boolean;
    folder: boolean;
  };
}

export interface AppSettings {
  // Checklist appearance & physics
  tickerPosition: TickerPosition;
  checklistSpacing: ChecklistSpacing;
  checklistSize: ChecklistSize;
  checklistShape: ChecklistShape;
  checklistCheckedColor: string;
  checklistUncheckedColor: string;
  autoMoveCompleted: boolean;
  scratchDirection: ScratchDirection;
  scratchSpeed: ScratchSpeed;
  scratchStyle: ScratchStyle;
  scratchColor: ScratchColor;

  // Layout & FAB ergonomics
  plusButtonPosition: PlusButtonPosition;
  plusButtonShape: PlusButtonShape;
  plusButtonSize: PlusButtonSize;
  plusButtonColor?: string;
  customButtonCoords?: { x: number; y: number };
  navPlacement: NavPlacement;
  showSearchBar: boolean;
  showFolderStrip: boolean;
  showNavigationBar: boolean;
  viewMode: ViewMode;
  sortBy: SortOption;
  ribbonPosition: 'bottom' | 'top' | 'floating';
  contentMargin: ContentMargin;
  cardSpacing: ChecklistSpacing;
  toolbarOrder: ToolbarControlId[];
  cardFields: {
    excerpt: boolean;
    checklists: boolean;
    timestamps: boolean;
    historyCount: boolean;
    folder: boolean;
  };
  savedLayouts: SavedLayoutPreset[];

  // Themes & Custom Palettes
  theme: ThemeId;
  customThemes: CustomThemePalette[];

  // Typography
  fontFamily: FontFamily;
  fontSize: FontSize;
  titleSizePx: number;
  bodySizePx: number;
  headingSizePx: number;
  lineHeight: number;
  paragraphSpacingEm: number;
  letterSpacingEm: number;
  textWeight: 400 | 500 | 600;

  // Animations
  animationsEnabled: boolean;
  animationSpeed: AnimationSpeed;
  animationIntensity: AnimationIntensity;
  transitionStyle: TransitionStyle;
  reducedMotion: boolean;
  respectSystemReducedMotion: boolean;

  // GitHub Revision History
  enableGitHistory: boolean;
  revisionRetentionLimit: number; // 0 = unlimited
  recordFormattingChanges: boolean;
  timestampFormat: TimestampFormat;

  // Audio, Haptics & Lock
  soundEffects: boolean;
  hapticFeedback: boolean;
  phoneShadeEnabled: boolean;
  hasCompletedLaunchSetup: boolean;
  showAndroidFrame: boolean;
}

export interface DiffLine {
  type: 'addition' | 'deletion' | 'unchanged';
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
  timestamp?: number;
}
