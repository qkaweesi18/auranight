import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Palette,
  Move,
  CheckCircle2,
  Volume2,
  VolumeX,
  Vibrate,
  Smartphone,
  Zap,
  Type,
  LayoutGrid,
  RotateCcw,
  Check,
  GitBranch,
  Package,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Copy,
  Download,
  Upload,
  HardDrive,
  ShieldCheck,
  Sparkles,
  FileUp,
  Bell,
  Timer,
  ArrowLeftRight,
} from 'lucide-react';
import {
  AppSettings,
  CustomThemePalette,
  Note,
  PlusButtonPosition,
  PlusButtonShape,
  PlusButtonSize,
  FontFamily,
  AnimationSpeed,
  AnimationIntensity,
  TransitionStyle,
  ViewMode,
  ScratchDirection,
  ScratchSpeed,
  ScratchStyle,
  ScratchColor,
  ChecklistShape,
  ChecklistSize,
  ChecklistSpacing,
  NavPlacement,
  ContentMargin,
  TimestampFormat,
  ToolbarControlId,
  SavedLayoutPreset,
} from '../types/note';
import { PRESET_PALETTES, ThemeConfig, getFontClass } from '../utils/theme';
import {
  DEFAULT_SETTINGS,
  DEFAULT_TOOLBAR_ORDER,
  getAutoBackupInfo,
  getStorageStats,
} from '../utils/storage';
import { exportTextFile } from '../utils/exportShare';
import { htmlToPlainText } from '../utils/diff';
import { requestNotificationPermission, getSystemNotificationStatus } from '../utils/reminders';
import { playSound, triggerHaptic } from '../utils/sound';

interface CustomizationModalProps {
  settings: AppSettings;
  notes: Note[];
  onUpdateSettings: (newSettings: AppSettings) => void;
  onImportBackup: (notes: Note[], importedSettings?: Partial<AppSettings>) => void;
  onImportNoteFile?: (file: File) => Promise<void> | void;
  onImportNoteText?: (title: string, text: string) => void;
  onTestNotificationPopup?: () => void;
  onScheduleTestReminder?: () => void;
  isOpen: boolean;
  onClose: () => void;
  onOpenApkBuilder?: () => void;
  theme: ThemeConfig;
}

const TOOLBAR_LABELS: Record<ToolbarControlId, string> = {
  bold: 'Bold',
  italic: 'Italic',
  underline: 'Underline',
  strikeThrough: 'Strikethrough',
  textColor: 'Text Color',
  highlight: 'Highlight Marker',
  fontSize: 'Font Size',
  fontFamily: 'Font Family',
  headings: 'Headings (H1–H3)',
  lists: 'Bullet & Number Lists',
  checklist: 'Insert Checklist',
  align: 'Text Alignment',
  indent: 'Indent & Outdent',
  script: 'Superscript / Subscript',
  blocks: 'Quote, Code & Divider',
  table: 'Insert Table',
  findReplace: 'Find & Replace',
  editActions: 'Select, Copy, Paste, Clear',
};

type StudioTab = 'themes' | 'typography' | 'layout' | 'checklists' | 'history';

export const CustomizationModal: React.FC<CustomizationModalProps> = ({
  settings,
  notes,
  onUpdateSettings,
  onImportBackup,
  onImportNoteFile,
  onImportNoteText,
  onTestNotificationPopup,
  onScheduleTestReminder,
  isOpen,
  onClose,
  onOpenApkBuilder,
  theme,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('themes');
  const [themeFilter, setThemeFilter] = useState<'all' | 'dark' | 'light'>('all');
  const [demoChecked, setDemoChecked] = useState(false);

  // Custom theme builder state
  const [editingCustomTheme, setEditingCustomTheme] = useState<CustomThemePalette | null>(null);
  const [newLayoutName, setNewLayoutName] = useState('');
  const [backupFeedback, setBackupFeedback] = useState<string | null>(null);
  const [showPasteImport, setShowPasteImport] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const update = (patch: Partial<AppSettings>) => {
    playSound('tap', settings.soundEffects);
    triggerHaptic(settings.hapticFeedback, 8);
    onUpdateSettings({ ...settings, ...patch });
  };

  const presetList = Object.values(PRESET_PALETTES);
  const filteredPresets = presetList.filter((p) =>
    themeFilter === 'all' ? true : themeFilter === 'dark' ? p.isDark : !p.isDark
  );
  const darkCount = presetList.filter((p) => p.isDark).length;
  const lightCount = presetList.length - darkCount;
  const storageStats = getStorageStats(notes);
  const autoBackup = getAutoBackupInfo();

  const handleStartNewCustomTheme = () => {
    const base = theme.palette;
    setEditingCustomTheme({
      ...base,
      id: 'custom-' + Date.now(),
      name: `${base.name} Custom`,
    });
    playSound('tap', settings.soundEffects);
  };

  const handleDuplicateCustomTheme = (src: CustomThemePalette) => {
    const copy: CustomThemePalette = {
      ...src,
      id: 'custom-' + Date.now(),
      name: `${src.name} Copy`,
    };
    update({
      customThemes: [...settings.customThemes, copy],
      theme: copy.id,
    });
  };

  const handleSaveCustomTheme = () => {
    if (!editingCustomTheme) return;
    const cleanName = editingCustomTheme.name.trim() || 'My Theme';
    const nextPalette = { ...editingCustomTheme, name: cleanName };
    const exists = settings.customThemes.some((t) => t.id === nextPalette.id);
    const nextList = exists
      ? settings.customThemes.map((t) => (t.id === nextPalette.id ? nextPalette : t))
      : [...settings.customThemes, nextPalette];

    update({
      customThemes: nextList,
      theme: nextPalette.id,
    });
    setEditingCustomTheme(null);
    playSound('success', settings.soundEffects);
  };

  const handleDeleteCustomTheme = (id: string) => {
    const nextList = settings.customThemes.filter((t) => t.id !== id);
    update({
      customThemes: nextList,
      theme: settings.theme === id ? 'github-dark' : settings.theme,
    });
    playSound('delete', settings.soundEffects);
  };

  const handleSaveLayoutPreset = () => {
    const clean = newLayoutName.trim();
    if (!clean) return;
    const preset: SavedLayoutPreset = {
      id: 'layout-' + Date.now(),
      name: clean,
      plusButtonPosition: settings.plusButtonPosition,
      plusButtonShape: settings.plusButtonShape,
      plusButtonSize: settings.plusButtonSize,
      navPlacement: settings.navPlacement,
      ribbonPosition: settings.ribbonPosition,
      viewMode: settings.viewMode,
      contentMargin: settings.contentMargin,
      cardSpacing: settings.cardSpacing,
      toolbarOrder: settings.toolbarOrder,
      cardFields: { ...settings.cardFields },
    };
    update({ savedLayouts: [...settings.savedLayouts, preset] });
    setNewLayoutName('');
    playSound('success', settings.soundEffects);
  };

  const handleApplyLayoutPreset = (preset: SavedLayoutPreset) => {
    update({
      plusButtonPosition: preset.plusButtonPosition,
      plusButtonShape: preset.plusButtonShape,
      plusButtonSize: preset.plusButtonSize,
      navPlacement: preset.navPlacement,
      ribbonPosition: preset.ribbonPosition,
      viewMode: preset.viewMode,
      contentMargin: preset.contentMargin,
      cardSpacing: preset.cardSpacing,
      toolbarOrder: preset.toolbarOrder,
      cardFields: { ...preset.cardFields },
    });
    playSound('commit', settings.soundEffects);
  };

  const handleExportFullBackup = () => {
    const payload = {
      exportedAt: Date.now(),
      app: 'AuraNotes',
      version: 2,
      notes,
      settings,
    };
    const filename = `auranotes-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const mode = exportTextFile(
      filename,
      'application/json',
      JSON.stringify(payload, null, 2)
    );
    setBackupFeedback(
      mode === 'native'
        ? `Choose save location for ${filename} (${notes.length} notes).`
        : `Exported ${notes.length} notes + settings backup (.json).`
    );
    playSound('success', settings.soundEffects);
  };

  const handleExportAllMarkdown = () => {
    const activeNotes = notes.filter((n) => !n.isTrash);
    const mdContent = activeNotes
      .map((n) => {
        const body = htmlToPlainText(n.content || '') || n.plainText || '';
        const tasks = (n.checklists || []).length
          ? `\n\n### Checklist\n${(n.checklists || [])
              .map((c) => `- [${c.completed ? 'x' : ' '}] ${c.text}`)
              .join('\n')}`
          : '';
        const tags = n.tags?.length ? `\nTags: ${n.tags.map((t) => `#${t}`).join(' ')}` : '';
        return `# ${n.title || 'Untitled Note'}\nFolder: ${n.category || 'General'}${tags}\n\n${body}${tasks}`;
      })
      .join('\n\n---\n\n');
    const filename = `auranotes-all-notes-${new Date().toISOString().slice(0, 10)}.md`;
    const mode = exportTextFile(
      filename,
      'text/markdown',
      mdContent || '# AuraNotes\n\nNo active notes.'
    );
    setBackupFeedback(
      mode === 'native'
        ? `Choose save location for ${filename}.`
        : `Exported ${activeNotes.length} notes as Markdown (.md).`
    );
    playSound('success', settings.soundEffects);
  };

  const handleImportJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        onImportBackup(parsed);
        setBackupFeedback(`Imported ${parsed.length} notes successfully.`);
      } else if (parsed && Array.isArray(parsed.notes)) {
        onImportBackup(parsed.notes, parsed.settings);
        setBackupFeedback(`Restored ${parsed.notes.length} notes & workspace preferences.`);
      } else {
        setBackupFeedback('Unrecognized backup JSON format.');
      }
      playSound('success', settings.soundEffects);
    } catch {
      setBackupFeedback('Invalid JSON file.');
    }
    e.target.value = '';
  };

  const handleRestoreAutoBackup = () => {
    if (!autoBackup) return;
    onImportBackup(autoBackup.notes);
    setBackupFeedback(`Restored ${autoBackup.notesCount} notes from automatic local snapshot.`);
    playSound('success', settings.soundEffects);
  };

  // Scratch live sandbox preview helpers
  const demoDuration =
    settings.scratchSpeed === 'lightning'
      ? 0.06
      : settings.scratchSpeed === 'turbo'
      ? 0.1
      : settings.scratchSpeed === 'snappy'
      ? 0.15
      : 0.24;

  const demoOrigin = (() => {
    const eff =
      settings.scratchDirection === 'follow-ticker'
        ? settings.tickerPosition === 'left'
          ? 'left-to-right'
          : 'right-to-left'
        : settings.scratchDirection;
    return eff === 'right-to-left'
      ? 'right center'
      : eff === 'center-out'
      ? 'center center'
      : 'left center';
  })();

  const demoLineColor =
    settings.scratchColor === 'crimson'
      ? '#ef4444'
      : settings.scratchColor === 'amber'
      ? '#f59e0b'
      : settings.scratchColor === 'emerald'
      ? '#10b981'
      : settings.scratchColor === 'theme'
      ? theme.palette.accent
      : '#fb7185';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-md"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 14 }}
        transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className={`w-full max-w-4xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:pb-0 ${theme.bgCard} ${theme.border}`}
      >
        <div className="w-10 h-1 bg-current opacity-20 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
        {/* Header */}
        <div className={`px-4 py-3.5 border-b flex items-center justify-between shrink-0 ${theme.border} ${theme.bgApp}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-9 h-9 rounded-xl ${theme.accent} text-white flex items-center justify-center shadow-sm shrink-0`}>
              <Palette className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className={`font-bold text-base truncate ${theme.textPrimary}`}>
                Settings &amp; Customization Studio
              </h2>
              <p className={`text-[11px] truncate ${theme.textSecondary}`}>
                Themes, typography, checklist side, import, APK compiler &amp; backups
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl shrink-0 ${theme.bgHover} ${theme.textSecondary}`}
            aria-label="Close customization studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className={`px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 ${theme.border} ${theme.bgApp}`}>
          {[
            { id: 'themes', label: 'Themes', icon: Palette },
            { id: 'typography', label: 'Typography', icon: Type },
            { id: 'layout', label: 'Layout & Toolbar', icon: Move },
            { id: 'checklists', label: 'Checklist & Motion', icon: Zap },
            { id: 'history', label: 'Tools & Backup', icon: HardDrive },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as StudioTab);
                  playSound('tap', settings.soundEffects);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? `${theme.accent} text-white shadow-sm`
                    : `${theme.textSecondary} ${theme.bgHover}`
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto aura-scroll p-4 sm:p-6 space-y-6">
          {/* ==================== TAB 1: THEMES ==================== */}
          {activeTab === 'themes' && (
            <div className="space-y-6">
              {/* Mode Quick Switch (Light / Dark / System) */}
              <section className="space-y-2.5">
                <span className={`text-xs font-bold uppercase tracking-wider ${theme.textMuted}`}>
                  Theme Mode
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'github-light', label: 'Light Mode' },
                    { id: 'github-dark', label: 'Dark Mode' },
                    { id: 'system', label: 'Follow System' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => update({ theme: m.id })}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                        settings.theme === m.id
                          ? `${theme.accent} text-white border-transparent`
                          : `${theme.border} ${theme.bgApp} ${theme.textPrimary} ${theme.bgHover}`
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* Preset Color Themes */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ['all', `All (${presetList.length})`],
                        ['dark', `Dark (${darkCount})`],
                        ['light', `Light (${lightCount})`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setThemeFilter(key);
                          playSound('tap', settings.soundEffects);
                        }}
                        className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          themeFilter === key
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgApp} ${theme.textSecondary} ${theme.bgHover}`
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleStartNewCustomTheme}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${theme.accent} text-white`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Custom Theme</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {filteredPresets.map((p) => {
                    const selected = settings.theme === p.id;
                    return (
                      <div
                        key={p.id}
                        style={{
                          backgroundColor: p.bgCard,
                          borderColor: selected ? p.accent : p.border,
                          color: p.textPrimary,
                        }}
                        className={`rounded-xl border-2 overflow-hidden transition-all flex flex-col ${
                          selected ? 'ring-2 ring-offset-1 ring-emerald-500/40' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => update({ theme: p.id })}
                          className="p-2.5 text-left flex-1 cursor-pointer"
                        >
                          {/* Mini preview bar */}
                          <div
                            style={{ backgroundColor: p.bgApp, borderColor: p.border }}
                            className="h-7 rounded-lg border px-2 flex items-center justify-between mb-2"
                          >
                            <span
                              style={{ backgroundColor: p.accent }}
                              className="w-8 h-1.5 rounded-full"
                            />
                            <div className="flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.textSecondary }} />
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.accent }} />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold truncate">{p.name}</span>
                            {selected && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: p.accent }} />}
                          </div>
                        </button>

                        <div
                          style={{ borderColor: p.border, color: p.textSecondary }}
                          className="px-2.5 py-1 border-t flex items-center justify-between text-[10px]"
                        >
                          <span>{p.isDark ? 'Dark' : 'Light'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCustomTheme({
                                ...p,
                                id: 'custom-' + Date.now(),
                                name: `${p.name} Remix`,
                              });
                              playSound('tap', settings.soundEffects);
                            }}
                            className="font-semibold hover:underline cursor-pointer"
                            title={`Remix ${p.name} as a custom theme`}
                          >
                            Remix
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Saved Custom Themes */}
              {settings.customThemes.length > 0 && (
                <section className="space-y-2.5">
                  <span className={`text-xs font-bold uppercase tracking-wider ${theme.textMuted}`}>
                    Your Custom Themes
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {settings.customThemes.map((ct) => {
                      const active = settings.theme === ct.id;
                      return (
                        <div
                          key={ct.id}
                          style={{
                            backgroundColor: ct.bgCard,
                            borderColor: active ? ct.accent : ct.border,
                            color: ct.textPrimary,
                          }}
                          className="p-3 rounded-xl border-2 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => update({ theme: ct.id })}
                            className="flex-1 text-left flex items-center gap-2 min-w-0"
                          >
                            <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: ct.accent }} />
                            <span className="text-xs font-bold truncate">{ct.name}</span>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingCustomTheme(ct)}
                              className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-black/15 hover:bg-black/25"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateCustomTheme(ct)}
                              className="p-1.5 rounded-lg hover:bg-black/20"
                              title="Duplicate theme"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomTheme(ct.id)}
                              className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                              title="Delete theme"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Custom Theme Palette Editor */}
              {editingCustomTheme && (
                <section className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`text-xs font-bold ${theme.textPrimary}`}>
                      Custom Theme Editor
                    </span>
                    <label className={`flex items-center gap-2 text-xs ${theme.textSecondary}`}>
                      <input
                        type="checkbox"
                        checked={editingCustomTheme.isDark}
                        onChange={(e) =>
                          setEditingCustomTheme({ ...editingCustomTheme, isDark: e.target.checked })
                        }
                      />
                      <span>Dark base polarity</span>
                    </label>
                  </div>

                  <input
                    type="text"
                    value={editingCustomTheme.name}
                    onChange={(e) =>
                      setEditingCustomTheme({ ...editingCustomTheme, name: e.target.value })
                    }
                    placeholder="Custom theme name..."
                    className={`w-full text-xs font-semibold px-3 py-2 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary}`}
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {(
                      [
                        ['bgApp', 'App Background'],
                        ['bgCard', 'Card Surface'],
                        ['textPrimary', 'Primary Text'],
                        ['textSecondary', 'Secondary Text'],
                        ['accent', 'Accent Color'],
                        ['toolbarBg', 'Toolbar Surface'],
                        ['navBg', 'Navigation Bar'],
                        ['border', 'Border Tint'],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className={`p-2 rounded-xl border ${theme.border} ${theme.bgCard} flex items-center justify-between gap-2 text-[11px]`}
                      >
                        <span className={theme.textSecondary}>{label}</span>
                        <input
                          type="color"
                          value={
                            editingCustomTheme[key].startsWith('#')
                              ? editingCustomTheme[key].slice(0, 7)
                              : '#238636'
                          }
                          onChange={(e) =>
                            setEditingCustomTheme({
                              ...editingCustomTheme,
                              [key]: e.target.value,
                            })
                          }
                          className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingCustomTheme(null)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${theme.border} ${theme.textSecondary}`}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveCustomTheme}
                      className={`px-4 py-1.5 rounded-xl text-xs font-bold text-white ${theme.accent}`}
                    >
                      Save &amp; Apply Theme
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ==================== TAB 2: TYPOGRAPHY ==================== */}
          {activeTab === 'typography' && (
            <div className="space-y-6">
              {/* Live Typography Preview */}
              <div className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} ${getFontClass(settings.fontFamily)}`}>
                <span className={`text-[10px] font-bold uppercase tracking-wider block mb-2 ${theme.textMuted}`}>
                  Live Reading &amp; Editor Preview
                </span>
                <h3
                  style={{
                    fontSize: `${settings.titleSizePx}px`,
                    lineHeight: 1.25,
                    letterSpacing: `${settings.letterSpacingEm}em`,
                  }}
                  className={`font-bold mb-1.5 ${theme.textPrimary}`}
                >
                  Offline Engineering Architecture
                </h3>
                <h4
                  style={{
                    fontSize: `${settings.headingSizePx}px`,
                    lineHeight: 1.35,
                  }}
                  className={`font-semibold mb-1.5 ${theme.textPrimary}`}
                >
                  Section Heading Preview
                </h4>
                <p
                  style={{
                    fontSize: `${settings.bodySizePx}px`,
                    lineHeight: settings.lineHeight,
                    letterSpacing: `${settings.letterSpacingEm}em`,
                    fontWeight: settings.textWeight,
                  }}
                  className={theme.textSecondary}
                >
                  Every paragraph, checklist item, and heading scales smoothly in real time. Crisp legibility offline on Android screens of every size.
                </p>
              </div>

              {/* Font Family */}
              <section className="space-y-2">
                <span className={`text-xs font-bold uppercase tracking-wider ${theme.textMuted}`}>
                  Font Family
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'sans', label: 'Clean Sans', cls: 'font-sans' },
                    { id: 'serif', label: 'Editorial Serif', cls: 'font-serif' },
                    { id: 'mono', label: 'Developer Mono', cls: 'font-mono' },
                    { id: 'display', label: 'Geometric Display', cls: 'font-display' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => update({ fontFamily: f.id as FontFamily })}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold ${f.cls} ${
                        settings.fontFamily === f.id
                          ? `${theme.accent} text-white border-transparent`
                          : `${theme.border} ${theme.bgApp} ${theme.textPrimary} ${theme.bgHover}`
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* Sliders */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className={theme.textPrimary}>Note Title Size</span>
                    <span className="font-mono text-emerald-500">{settings.titleSizePx}px</span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={36}
                    value={settings.titleSizePx}
                    onChange={(e) => update({ titleSizePx: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className={theme.textPrimary}>Body Text Size</span>
                    <span className="font-mono text-emerald-500">{settings.bodySizePx}px</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={24}
                    value={settings.bodySizePx}
                    onChange={(e) => update({ bodySizePx: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className={theme.textPrimary}>Heading Size</span>
                    <span className="font-mono text-emerald-500">{settings.headingSizePx}px</span>
                  </div>
                  <input
                    type="range"
                    min={16}
                    max={32}
                    value={settings.headingSizePx}
                    onChange={(e) => update({ headingSizePx: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className={theme.textPrimary}>Line Spacing</span>
                    <span className="font-mono text-emerald-500">{settings.lineHeight.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.2}
                    max={2.2}
                    step={0.05}
                    value={settings.lineHeight}
                    onChange={(e) => update({ lineHeight: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className={theme.textPrimary}>Paragraph Spacing</span>
                    <span className="font-mono text-emerald-500">{settings.paragraphSpacingEm.toFixed(2)}em</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={1.5}
                    step={0.05}
                    value={settings.paragraphSpacingEm}
                    onChange={(e) => update({ paragraphSpacingEm: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className={theme.textPrimary}>Letter Spacing</span>
                    <span className="font-mono text-emerald-500">{settings.letterSpacingEm.toFixed(3)}em</span>
                  </div>
                  <input
                    type="range"
                    min={-0.02}
                    max={0.1}
                    step={0.005}
                    value={settings.letterSpacingEm}
                    onChange={(e) => update({ letterSpacingEm: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>
              </section>

              {/* Font Weight */}
              <section className="space-y-2">
                <span className={`text-xs font-bold uppercase tracking-wider ${theme.textMuted}`}>
                  Body Text Weight
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: 400 as const, label: 'Regular (400)' },
                    { val: 500 as const, label: 'Medium (500)' },
                    { val: 600 as const, label: 'SemiBold (600)' },
                  ].map((w) => (
                    <button
                      key={w.val}
                      type="button"
                      onClick={() => update({ textWeight: w.val })}
                      className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                        settings.textWeight === w.val
                          ? `${theme.accent} text-white border-transparent`
                          : `${theme.border} ${theme.bgApp} ${theme.textPrimary}`
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ==================== TAB 3: LAYOUT & DRAG-AND-DROP ==================== */}
          {activeTab === 'layout' && (
            <div className="space-y-6">
              {/* Plus Button Studio */}
              <section className="space-y-3">
                <span className={`text-xs font-bold uppercase tracking-wider ${theme.textMuted}`}>
                  Floating (+) Add Button Ergonomics
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(
                    [
                      ['bottom-right', 'Bottom Right'],
                      ['bottom-left', 'Bottom Left'],
                      ['bottom-center', 'Bottom Center'],
                      ['top-right', 'Top Right'],
                      ['free-drag', 'Free Drag'],
                    ] as [PlusButtonPosition, string][]
                  ).map(([pos, label]) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => update({ plusButtonPosition: pos })}
                      className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-semibold ${
                        settings.plusButtonPosition === pos
                          ? `${theme.accent} text-white border-transparent`
                          : `${theme.border} ${theme.bgApp} ${theme.textPrimary}`
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Shape */}
                  <div className={`p-3 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                    <span className={`text-[11px] font-semibold ${theme.textSecondary}`}>Button Shape</span>
                    <div className="flex gap-1.5">
                      {(['pill', 'circle', 'rounded-square'] as PlusButtonShape[]).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => update({ plusButtonShape: s })}
                          className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold border capitalize ${
                            settings.plusButtonShape === s
                              ? `${theme.accent} text-white border-transparent`
                              : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                          }`}
                        >
                          {s.replace('-', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Size */}
                  <div className={`p-3 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                    <span className={`text-[11px] font-semibold ${theme.textSecondary}`}>Button Size</span>
                    <div className="flex gap-1.5">
                      {(['sm', 'md', 'lg'] as PlusButtonSize[]).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => update({ plusButtonSize: sz })}
                          className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold border uppercase ${
                            settings.plusButtonSize === sz
                              ? `${theme.accent} text-white border-transparent`
                              : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom color */}
                  <div className={`p-3 rounded-xl border ${theme.border} ${theme.bgApp} flex items-center justify-between`}>
                    <div>
                      <span className={`text-[11px] font-semibold block ${theme.textPrimary}`}>
                        (+) Color
                      </span>
                      <button
                        type="button"
                        onClick={() => update({ plusButtonColor: undefined })}
                        className="text-[10px] text-sky-400 hover:underline"
                      >
                        Reset to theme accent
                      </button>
                    </div>
                    <input
                      type="color"
                      value={settings.plusButtonColor || theme.palette.accent}
                      onChange={(e) => update({ plusButtonColor: e.target.value })}
                      className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </div>
                </div>
              </section>

              {/* Workspace Placement & View Density */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>View Mode</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['grid', 'list', 'compact', 'comfortable'] as ViewMode[]).map((vm) => (
                      <button
                        key={vm}
                        type="button"
                        onClick={() => update({ viewMode: vm })}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold border capitalize ${
                          settings.viewMode === vm
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {vm}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Navigation Placement</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['top', 'bottom', 'minimal'] as NavPlacement[]).map((np) => (
                      <button
                        key={np}
                        type="button"
                        onClick={() => update({ navPlacement: np })}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold border capitalize ${
                          settings.navPlacement === np
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {np}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Editor Ribbon Position</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['top', 'bottom', 'floating'] as const).map((rp) => (
                      <button
                        key={rp}
                        type="button"
                        onClick={() => update({ ribbonPosition: rp })}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold border capitalize ${
                          settings.ribbonPosition === rp
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {rp}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Content Margin</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['narrow', 'normal', 'wide'] as ContentMargin[]).map((cm) => (
                      <button
                        key={cm}
                        type="button"
                        onClick={() => update({ contentMargin: cm })}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold border capitalize ${
                          settings.contentMargin === cm
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {cm}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Show/Hide UI Elements & Card Fields */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-bold ${theme.textPrimary}`}>Show / Hide Workspace Bars</span>
                  {(
                    [
                      ['showSearchBar', 'Search Bar'],
                      ['showFolderStrip', 'Folder Filter Strip'],
                      ['showNavigationBar', 'Navigation Tabs'],
                      ['showAndroidFrame', 'Android Phone Preview Frame'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className={`flex items-center justify-between text-xs py-1 cursor-pointer ${theme.textSecondary}`}
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(settings[key])}
                        onChange={(e) => update({ [key]: e.target.checked })}
                      />
                    </label>
                  ))}
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-bold ${theme.textPrimary}`}>Visible Fields on Note Cards</span>
                  {(
                    [
                      ['excerpt', 'Note Text Preview'],
                      ['checklists', 'Interactive Checklist Preview'],
                      ['timestamps', 'Modified Timestamp'],
                      ['historyCount', 'Revision Commit Count'],
                      ['folder', 'Folder & Tag Metadata'],
                    ] as const
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className={`flex items-center justify-between text-xs py-1 cursor-pointer ${theme.textSecondary}`}
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={settings.cardFields[field]}
                        onChange={(e) =>
                          update({
                            cardFields: {
                              ...settings.cardFields,
                              [field]: e.target.checked,
                            },
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </section>

              {/* Mobile-Friendly Toolbar Control Order */}
              <section className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className={`text-xs font-bold ${theme.textPrimary}`}>
                      Toolbar Control Order
                    </span>
                    <p className={`text-[11px] ${theme.textSecondary}`}>
                      Move tools up or down to arrange the editing ribbon
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => update({ toolbarOrder: DEFAULT_TOOLBAR_ORDER })}
                    className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-semibold border shrink-0 ${theme.border} ${theme.textSecondary}`}
                  >
                    Reset
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-64 overflow-y-auto aura-scroll pr-1">
                  {settings.toolbarOrder.map((toolId, idx) => (
                    <div
                      key={toolId}
                      className={`px-3 py-1.5 rounded-xl border ${theme.border} ${theme.bgCard} flex items-center justify-between gap-2 text-xs font-medium ${theme.textPrimary}`}
                    >
                      <span className="truncate">{TOOLBAR_LABELS[toolId] || toolId}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            if (idx === 0) return;
                            const next = [...settings.toolbarOrder];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            update({ toolbarOrder: next });
                          }}
                          className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border ${theme.border} ${theme.textSecondary} disabled:opacity-30`}
                          aria-label={`Move ${TOOLBAR_LABELS[toolId] || toolId} up`}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === settings.toolbarOrder.length - 1}
                          onClick={() => {
                            if (idx >= settings.toolbarOrder.length - 1) return;
                            const next = [...settings.toolbarOrder];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            update({ toolbarOrder: next });
                          }}
                          className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border ${theme.border} ${theme.textSecondary} disabled:opacity-30`}
                          aria-label={`Move ${TOOLBAR_LABELS[toolId] || toolId} down`}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Multiple Saved Layout Presets */}
              <section className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <span className={`text-xs font-bold block ${theme.textPrimary}`}>
                  Saved Layout Presets
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newLayoutName}
                    onChange={(e) => setNewLayoutName(e.target.value)}
                    placeholder="Save current layout as (e.g. Tablet Focus)..."
                    className={`flex-1 text-xs px-3 py-2 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary}`}
                  />
                  <button
                    type="button"
                    onClick={handleSaveLayoutPreset}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold text-white ${theme.accent}`}
                  >
                    Save Preset
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {settings.savedLayouts.map((preset) => (
                    <div
                      key={preset.id}
                      className={`p-2.5 rounded-xl border ${theme.border} ${theme.bgCard} flex items-center justify-between gap-2`}
                    >
                      <button
                        type="button"
                        onClick={() => handleApplyLayoutPreset(preset)}
                        className="text-left flex-1 min-w-0"
                      >
                        <span className={`text-xs font-bold block truncate ${theme.textPrimary}`}>
                          {preset.name}
                        </span>
                        <span className={`text-[10px] ${theme.textMuted}`}>
                          {preset.viewMode} • {preset.navPlacement} nav
                        </span>
                      </button>
                      {settings.savedLayouts.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            update({
                              savedLayouts: settings.savedLayouts.filter((l) => l.id !== preset.id),
                            })
                          }
                          className="p-1 rounded text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ==================== TAB 4: CHECKLISTS & MOTION ==================== */}
          {activeTab === 'checklists' && (
            <div className="space-y-6">
              {/* Interactive Checklist Sandbox */}
              <div className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold flex items-center gap-1.5 ${theme.textPrimary}`}>
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    Interactive Checklist &amp; Scratch Preview
                  </span>
                  <span className={`text-[11px] font-mono ${theme.textMuted}`}>
                    Tap item to test
                  </span>
                </div>

                <div
                  onClick={() => {
                    const next = !demoChecked;
                    setDemoChecked(next);
                    playSound(next ? 'scratch' : 'uncheck', settings.soundEffects);
                    triggerHaptic(settings.hapticFeedback, 15);
                  }}
                  className={`p-3 rounded-xl border ${theme.border} ${theme.bgCard} flex items-center gap-3 cursor-pointer ${
                    settings.tickerPosition === 'right' ? 'flex-row-reverse text-right' : 'flex-row'
                  }`}
                >
                  <div
                    style={{
                      backgroundColor: demoChecked ? settings.checklistCheckedColor : 'transparent',
                      borderColor: demoChecked
                        ? settings.checklistCheckedColor
                        : settings.checklistUncheckedColor,
                    }}
                    className={`w-6 h-6 border-2 flex items-center justify-center shrink-0 transition-colors ${
                      settings.checklistShape === 'circle'
                        ? 'rounded-full'
                        : settings.checklistShape === 'square'
                        ? 'rounded-none'
                        : 'rounded-lg'
                    } text-white`}
                  >
                    {demoChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className={`relative inline-block text-sm ${demoChecked ? theme.textMuted : theme.textPrimary}`}>
                      Scratch animation &amp; checkbox placement live demo
                      {demoChecked && (
                        <motion.span
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          style={{
                            transformOrigin: demoOrigin,
                            backgroundColor: demoLineColor,
                          }}
                          transition={{
                            duration: settings.animationsEnabled && !settings.reducedMotion ? demoDuration : 0.01,
                          }}
                          className={`absolute left-0 top-1/2 -translate-y-1/2 w-full rounded-full pointer-events-none ${
                            settings.scratchStyle === 'marker' ? 'h-[6px] opacity-60' : 'h-[2px]'
                          }`}
                        />
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Checklist Placement, Size, Shape, Colors, Auto-move */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Checkbox Side</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['left', 'right'] as const).map((side) => (
                      <button
                        key={side}
                        type="button"
                        onClick={() => update({ tickerPosition: side })}
                        className={`py-2 rounded-xl border text-xs font-semibold capitalize ${
                          settings.tickerPosition === side
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {side} Side
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Checkbox Shape</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['rounded', 'circle', 'square', 'minimal'] as ChecklistShape[]).map((sh) => (
                      <button
                        key={sh}
                        type="button"
                        onClick={() => update({ checklistShape: sh })}
                        className={`py-1.5 rounded-lg border text-[11px] font-semibold capitalize ${
                          settings.checklistShape === sh
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {sh}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Checkbox Size</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['sm', 'md', 'lg'] as ChecklistSize[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => update({ checklistSize: sz })}
                        className={`py-1.5 rounded-lg border text-xs font-semibold uppercase ${
                          settings.checklistSize === sz
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Checklist Spacing</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['compact', 'normal', 'relaxed'] as ChecklistSpacing[]).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => update({ checklistSpacing: sp })}
                        className={`py-1.5 rounded-lg border text-[11px] font-semibold capitalize ${
                          settings.checklistSpacing === sp
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} flex items-center justify-between`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Checked Color</span>
                  <input
                    type="color"
                    value={settings.checklistCheckedColor}
                    onChange={(e) => update({ checklistCheckedColor: e.target.value })}
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} flex items-center justify-between`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Unchecked Border Color</span>
                  <input
                    type="color"
                    value={settings.checklistUncheckedColor}
                    onChange={(e) => update({ checklistUncheckedColor: e.target.value })}
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                </div>
              </section>

              <label className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} flex items-center justify-between cursor-pointer`}>
                <div>
                  <span className={`text-xs font-bold block ${theme.textPrimary}`}>
                    Auto-Move Completed Tasks to Bottom
                  </span>
                  <span className={`text-[11px] ${theme.textSecondary}`}>
                    Automatically sorts checked items beneath open tasks
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoMoveCompleted}
                  onChange={(e) => update({ autoMoveCompleted: e.target.checked })}
                />
              </label>

              {/* Scratch Physics */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Scratch Direction</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['left-to-right', 'right-to-left', 'follow-ticker', 'center-out'] as ScratchDirection[]).map(
                      (dir) => (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => update({ scratchDirection: dir })}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold capitalize ${
                            settings.scratchDirection === dir
                              ? `${theme.accent} text-white border-transparent`
                              : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                          }`}
                        >
                          {dir.replace(/-/g, ' ')}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Scratch Speed</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['lightning', 'turbo', 'snappy', 'smooth'] as ScratchSpeed[]).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => update({ scratchSpeed: spd })}
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold capitalize ${
                          settings.scratchSpeed === spd
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {spd}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Scratch Line Style</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['solid', 'double', 'marker', 'scribble'] as ScratchStyle[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => update({ scratchStyle: st })}
                        className={`py-1.5 rounded-lg border text-[11px] font-semibold capitalize ${
                          settings.scratchStyle === st
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>Scratch Line Color</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(['rose', 'crimson', 'amber', 'emerald', 'theme'] as ScratchColor[]).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => update({ scratchColor: c })}
                        className={`py-1.5 rounded-lg border text-[11px] font-semibold capitalize ${
                          settings.scratchColor === c
                            ? `${theme.accent} text-white border-transparent`
                            : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Global Animation Engine */}
              <section className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-xs font-bold ${theme.textPrimary}`}>
                    Global Animation &amp; Reduced-Motion Engine
                  </span>
                  <label className={`flex items-center gap-2 text-xs font-semibold ${theme.textPrimary}`}>
                    <input
                      type="checkbox"
                      checked={settings.animationsEnabled}
                      onChange={(e) => update({ animationsEnabled: e.target.checked })}
                    />
                    <span>Enable Animations</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className={`text-[11px] block mb-1 ${theme.textMuted}`}>Speed</span>
                    <div className="grid grid-cols-2 gap-1">
                      {(['ludicrous', 'snappy', 'smooth', 'cinematic'] as AnimationSpeed[]).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => update({ animationSpeed: sp })}
                          className={`py-1 rounded-lg border text-[11px] font-semibold capitalize ${
                            settings.animationSpeed === sp
                              ? `${theme.accent} text-white border-transparent`
                              : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                          }`}
                        >
                          {sp}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className={`text-[11px] block mb-1 ${theme.textMuted}`}>Intensity</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['subtle', 'standard', 'expressive'] as AnimationIntensity[]).map((it) => (
                        <button
                          key={it}
                          type="button"
                          onClick={() => update({ animationIntensity: it })}
                          className={`py-1 rounded-lg border text-[11px] font-semibold capitalize ${
                            settings.animationIntensity === it
                              ? `${theme.accent} text-white border-transparent`
                              : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                          }`}
                        >
                          {it}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className={`text-[11px] block mb-1 ${theme.textMuted}`}>Transition Style</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['spring', 'ease', 'instant'] as TransitionStyle[]).map((ts) => (
                        <button
                          key={ts}
                          type="button"
                          onClick={() => update({ transitionStyle: ts })}
                          className={`py-1 rounded-lg border text-[11px] font-semibold capitalize ${
                            settings.transitionStyle === ts
                              ? `${theme.accent} text-white border-transparent`
                              : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                          }`}
                        >
                          {ts}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className={`flex items-center gap-2 text-xs ${theme.textSecondary}`}>
                    <input
                      type="checkbox"
                      checked={settings.reducedMotion}
                      onChange={(e) => update({ reducedMotion: e.target.checked })}
                    />
                    <span>Reduced motion override</span>
                  </label>
                  <label className={`flex items-center gap-2 text-xs ${theme.textSecondary}`}>
                    <input
                      type="checkbox"
                      checked={settings.respectSystemReducedMotion}
                      onChange={(e) => update({ respectSystemReducedMotion: e.target.checked })}
                    />
                    <span>Follow Android/OS reduced-motion setting</span>
                  </label>
                </div>
              </section>
            </div>
          )}

          {/* ==================== TAB 5: TOOLS, REMINDERS, HISTORY & BACKUP ==================== */}
          {activeTab === 'history' && (
            <div className="space-y-6">
              {/* Quick Workspace Tools (Moved from Top Bar) */}
              <section className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <span className={`text-xs font-bold block ${theme.textPrimary}`}>
                  Quick Tools &amp; Import
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {/* Reliable Label-Wrapped File Input for Touchscreens & Android WebView */}
                  {onImportNoteFile && (
                    <label
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-2 cursor-pointer`}
                    >
                      <FileUp className="w-4 h-4 text-sky-400 shrink-0" />
                      <span>Import Note (.txt / .md)</span>
                      <input
                        type="file"
                        accept=".txt,.md,.markdown,text/plain,text/markdown"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          await onImportNoteFile(file);
                          e.target.value = '';
                          setImportFeedback(`Imported "${file.name}" into your notes.`);
                        }}
                        className="sr-only"
                      />
                    </label>
                  )}

                  {onImportNoteText && (
                    <button
                      type="button"
                      onClick={() => setShowPasteImport(!showPasteImport)}
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-2 cursor-pointer`}
                    >
                      <Plus className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Paste Text as Note</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      update({
                        tickerPosition: settings.tickerPosition === 'left' ? 'right' : 'left',
                      })
                    }
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-2 cursor-pointer`}
                  >
                    <ArrowLeftRight className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>
                      Checkbox Side: {settings.tickerPosition === 'left' ? 'Left' : 'Right'}
                    </span>
                  </button>
                </div>

                {showPasteImport && onImportNoteText && (
                  <div className={`p-3 rounded-xl border ${theme.border} ${theme.bgCard} space-y-2`}>
                    <input
                      type="text"
                      value={pasteTitle}
                      onChange={(e) => setPasteTitle(e.target.value)}
                      placeholder="Note title (optional)..."
                      className={`w-full text-xs px-3 py-2 rounded-lg border ${theme.border} ${theme.bgInput} ${theme.textPrimary}`}
                    />
                    <textarea
                      rows={4}
                      value={pasteBody}
                      onChange={(e) => setPasteBody(e.target.value)}
                      placeholder="Paste or type note text to import..."
                      className={`w-full text-xs px-3 py-2 rounded-lg border ${theme.border} ${theme.bgInput} ${theme.textPrimary}`}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPasteImport(false)}
                        className={`px-3 py-1.5 rounded-lg text-xs border ${theme.border} ${theme.textSecondary}`}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!pasteBody.trim() && !pasteTitle.trim()}
                        onClick={() => {
                          onImportNoteText(pasteTitle, pasteBody);
                          setPasteTitle('');
                          setPasteBody('');
                          setShowPasteImport(false);
                          onClose();
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold text-white ${theme.accent} disabled:opacity-50`}
                      >
                        Create Note
                      </button>
                    </div>
                  </div>
                )}

                {importFeedback && (
                  <p className="text-xs text-emerald-500 font-medium">{importFeedback}</p>
                )}
              </section>

              {/* Notification Shade & Alert Tests (Moved from Notification Shade Header) */}
              <section className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className={`text-xs font-bold flex items-center gap-1.5 ${theme.textPrimary}`}>
                      <Bell className="w-4 h-4 text-amber-500" />
                      Phone Notification Shade &amp; Reminder Tests
                    </span>
                    <p className={`text-[11px] ${theme.textSecondary}`}>
                      Send reminders to your phone notification bar even when AuraNotes is in the background
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = !settings.phoneShadeEnabled;
                      if (next && getSystemNotificationStatus() !== 'granted') {
                        await requestNotificationPermission();
                      }
                      update({ phoneShadeEnabled: next });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                      settings.phoneShadeEnabled
                        ? `${theme.accent} text-white`
                        : `border ${theme.border} ${theme.bgCard} ${theme.textSecondary}`
                    }`}
                  >
                    {settings.phoneShadeEnabled ? 'Phone Shade: ON' : 'Phone Shade: OFF'}
                  </button>
                </div>

                {(onTestNotificationPopup || onScheduleTestReminder) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {onTestNotificationPopup && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (getSystemNotificationStatus() === 'default') {
                            await requestNotificationPermission();
                          }
                          onTestNotificationPopup();
                        }}
                        className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-2 cursor-pointer`}
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>Test Notification Popup</span>
                      </button>
                    )}

                    {onScheduleTestReminder && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (getSystemNotificationStatus() === 'default') {
                            await requestNotificationPermission();
                          }
                          onScheduleTestReminder();
                          setBackupFeedback('Scheduled 10-second test reminder.');
                        }}
                        className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-2 cursor-pointer`}
                      >
                        <Timer className="w-3.5 h-3.5 text-sky-400" />
                        <span>Schedule 10s Test Timer</span>
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Revision History Preferences */}
              <section className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold flex items-center gap-1.5 ${theme.textPrimary}`}>
                    <GitBranch className="w-4 h-4 text-emerald-500" />
                    GitHub-Style Revision History Settings
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.enableGitHistory}
                    onChange={(e) => update({ enableGitHistory: e.target.checked })}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className={`text-[11px] block mb-1.5 ${theme.textSecondary}`}>
                      Max Revisions Per Note
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {[10, 25, 50, 100, 0].map((lim) => (
                        <button
                          key={lim}
                          type="button"
                          onClick={() => update({ revisionRetentionLimit: lim })}
                          className={`py-1.5 rounded-lg border text-[11px] font-semibold ${
                            settings.revisionRetentionLimit === lim
                              ? `${theme.accent} text-white border-transparent`
                              : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                          }`}
                        >
                          {lim === 0 ? '∞' : lim}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className={`text-[11px] block mb-1.5 ${theme.textSecondary}`}>
                      Timestamp Display Format
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {(['12h', '24h', 'iso', 'relative'] as TimestampFormat[]).map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => update({ timestampFormat: tf })}
                          className={`py-1.5 rounded-lg border text-[11px] font-semibold uppercase ${
                            settings.timestampFormat === tf
                              ? `${theme.accent} text-white border-transparent`
                              : `${theme.border} ${theme.bgCard} ${theme.textPrimary}`
                          }`}
                        >
                          {tf}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className={`flex items-center justify-between text-xs pt-1 cursor-pointer ${theme.textSecondary}`}>
                  <span>Track rich-text formatting changes (bold, headings, colors) in diff history</span>
                  <input
                    type="checkbox"
                    checked={settings.recordFormattingChanges}
                    onChange={(e) => update({ recordFormattingChanges: e.target.checked })}
                  />
                </label>
              </section>

              {/* Storage Usage Meter */}
              <section className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-bold flex items-center gap-1.5 ${theme.textPrimary}`}>
                    <HardDrive className="w-4 h-4 text-sky-400" />
                    Offline Local Storage Usage
                  </span>
                  <span className="font-mono text-emerald-500 font-semibold">
                    {(storageStats.totalBytes / 1024).toFixed(1)} KB total
                  </span>
                </div>
                <div className={`grid grid-cols-3 gap-2 text-[11px] ${theme.textSecondary}`}>
                  <div className={`p-2 rounded-xl border ${theme.border} ${theme.bgCard}`}>
                    <span className="block opacity-70">Notes &amp; Content</span>
                    <strong className={`font-mono ${theme.textPrimary}`}>
                      {(storageStats.notesContentBytes / 1024).toFixed(1)} KB
                    </strong>
                  </div>
                  <div className={`p-2 rounded-xl border ${theme.border} ${theme.bgCard}`}>
                    <span className="block opacity-70">Revision History</span>
                    <strong className={`font-mono ${theme.textPrimary}`}>
                      {(storageStats.historyBytes / 1024).toFixed(1)} KB
                    </strong>
                  </div>
                  <div className={`p-2 rounded-xl border ${theme.border} ${theme.bgCard}`}>
                    <span className="block opacity-70">Saved Commits</span>
                    <strong className={`font-mono ${theme.textPrimary}`}>
                      {storageStats.totalCommits} revisions
                    </strong>
                  </div>
                </div>
              </section>

              {/* Offline Backup & Recovery */}
              <section className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <span className={`text-xs font-bold block ${theme.textPrimary}`}>
                  Offline JSON Backup &amp; Auto-Recovery
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={handleExportFullBackup}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer ${theme.accent}`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Backup (.json)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportAllMarkdown}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-1.5 cursor-pointer`}
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Export All (.md)</span>
                  </button>

                  <label
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} flex items-center justify-center gap-1.5 cursor-pointer`}
                  >
                    <Upload className="w-3.5 h-3.5 text-sky-400" />
                    <span>Import (.json)</span>
                    <input
                      ref={backupInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportJsonBackup}
                      className="sr-only"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={!autoBackup}
                    onClick={handleRestoreAutoBackup}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Recover Auto-Snapshot</span>
                  </button>
                </div>

                {backupFeedback && (
                  <p className="text-xs text-emerald-500 font-medium">{backupFeedback}</p>
                )}
              </section>

              {/* Audio, Haptics & APK Compiler */}
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => update({ soundEffects: !settings.soundEffects })}
                  className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                    settings.soundEffects
                      ? `${theme.accent} text-white border-transparent`
                      : `${theme.border} ${theme.bgApp} ${theme.textSecondary}`
                  }`}
                >
                  {settings.soundEffects ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  <span>Sound FX: {settings.soundEffects ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => update({ hapticFeedback: !settings.hapticFeedback })}
                  className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                    settings.hapticFeedback
                      ? `${theme.accent} text-white border-transparent`
                      : `${theme.border} ${theme.bgApp} ${theme.textSecondary}`
                  }`}
                >
                  <Vibrate className="w-4 h-4" />
                  <span>Haptics: {settings.hapticFeedback ? 'ON' : 'OFF'}</span>
                </button>

                {onOpenApkBuilder && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenApkBuilder();
                    }}
                    className={`p-3 rounded-xl border ${theme.border} ${theme.bgApp} ${theme.textPrimary} ${theme.bgHover} flex items-center gap-2 text-xs font-semibold cursor-pointer`}
                  >
                    <Package className="w-4 h-4 text-sky-400" />
                    <span>Android APK Compiler</span>
                  </button>
                )}
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`px-4 py-3 border-t flex items-center justify-between ${theme.border} ${theme.bgApp}`}>
          <button
            type="button"
            onClick={() => {
              onUpdateSettings(DEFAULT_SETTINGS);
              playSound('tap', settings.soundEffects);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 text-rose-500 hover:bg-rose-500/10`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className={`min-h-[40px] px-5 py-2 rounded-xl text-xs font-bold text-white ${theme.accent}`}
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>
  );
};
