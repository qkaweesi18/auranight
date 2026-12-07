import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  IndentIncrease,
  IndentDecrease,
  Highlighter,
  Palette,
  Eraser,
  Undo2,
  Redo2,
  Superscript,
  Subscript,
  Table2,
  Search,
  Copy,
  Scissors,
  ClipboardPaste,
  CheckCheck,
  Type,
  Pilcrow,
  CalendarClock,
} from 'lucide-react';
import { ThemeConfig } from '../utils/theme';
import { ToolbarControlId } from '../types/note';
import { DEFAULT_TOOLBAR_ORDER } from '../utils/storage';
import { playSound, triggerHaptic } from '../utils/sound';

interface OfficeRibbonProps {
  onCommand: (command: string, value?: string) => void;
  onInsertChecklist?: () => void;
  onInsertTable?: (rows: number, cols: number) => void;
  onToggleFindReplace?: () => void;
  isFindReplaceOpen?: boolean;
  activeFormats?: Record<string, boolean>;
  toolbarOrder?: ToolbarControlId[];
  theme: ThemeConfig;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  position?: 'bottom' | 'top' | 'floating';
}

export const OfficeRibbon: React.FC<OfficeRibbonProps> = ({
  onCommand,
  onInsertChecklist,
  onInsertTable,
  onToggleFindReplace,
  isFindReplaceOpen = false,
  activeFormats = {},
  toolbarOrder = DEFAULT_TOOLBAR_ORDER,
  theme,
  soundEnabled,
  hapticsEnabled,
  position = 'bottom',
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'format' | 'insert' | 'layout'>('all');
  const [openPopover, setOpenPopover] = useState<
    null | 'highlight' | 'textColor' | 'fontSize' | 'fontFamily' | 'table'
  >(null);
  const [hoverTable, setHoverTable] = useState<{ r: number; c: number }>({ r: 2, c: 2 });

  const execute = (cmd: string, val?: string) => {
    playSound('tap', soundEnabled);
    triggerHaptic(hapticsEnabled, 10);
    setOpenPopover(null);
    onCommand(cmd, val);
  };

  const highlightColors = [
    { name: 'Yellow', color: '#fef08a' },
    { name: 'Mint', color: '#bbf7d0' },
    { name: 'Sky', color: '#bae6fd' },
    { name: 'Rose', color: '#fecdd3' },
    { name: 'Peach', color: '#fed7aa' },
    { name: 'Clear', color: 'transparent' },
  ];

  const textColors = [
    { name: 'Default', color: 'inherit' },
    { name: 'Slate', color: '#94a3b8' },
    { name: 'Emerald', color: '#10b981' },
    { name: 'Sky', color: '#38bdf8' },
    { name: 'Amber', color: '#f59e0b' },
    { name: 'Rose', color: '#f43f5e' },
    { name: 'Violet', color: '#a855f7' },
  ];

  const fontSizes = [
    { label: '12px Small', value: '12px' },
    { label: '14px Compact', value: '14px' },
    { label: '16px Normal', value: '16px' },
    { label: '18px Large', value: '18px' },
    { label: '22px Lead', value: '22px' },
    { label: '28px Display', value: '28px' },
  ];

  const fontFamilies = [
    { label: 'Sans (Default)', value: 'Plus Jakarta Sans, sans-serif' },
    { label: 'Editorial Serif', value: 'Source Serif 4, Georgia, serif' },
    { label: 'Code Monospace', value: 'JetBrains Mono, monospace' },
    { label: 'Modern Display', value: 'Bricolage Grotesque, sans-serif' },
  ];

  const tabControls: Record<'all' | 'format' | 'insert' | 'layout', ToolbarControlId[]> = {
    all: toolbarOrder,
    format: [
      'bold',
      'italic',
      'underline',
      'strikeThrough',
      'textColor',
      'highlight',
      'fontSize',
      'fontFamily',
      'script',
      'editActions',
    ],
    insert: ['checklist', 'lists', 'headings', 'blocks', 'table', 'findReplace'],
    layout: ['align', 'indent', 'headings', 'editActions'],
  };

  const visibleOrder = toolbarOrder.filter((id) => tabControls[activeTab].includes(id));

  const renderControlGroup = (id: ToolbarControlId) => {
    switch (id) {
      case 'bold':
        return (
          <button
            key={id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execute('bold')}
            className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center transition-colors ${
              activeFormats.bold ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
            }`}
            title="Bold (Ctrl+B)"
            aria-label="Bold"
          >
            <Bold className="w-4 h-4" />
          </button>
        );

      case 'italic':
        return (
          <button
            key={id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execute('italic')}
            className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center transition-colors ${
              activeFormats.italic ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
            }`}
            title="Italic (Ctrl+I)"
            aria-label="Italic"
          >
            <Italic className="w-4 h-4" />
          </button>
        );

      case 'underline':
        return (
          <button
            key={id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execute('underline')}
            className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center transition-colors ${
              activeFormats.underline ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
            }`}
            title="Underline (Ctrl+U)"
            aria-label="Underline"
          >
            <Underline className="w-4 h-4" />
          </button>
        );

      case 'strikeThrough':
        return (
          <button
            key={id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execute('strikeThrough')}
            className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center transition-colors ${
              activeFormats.strikeThrough
                ? 'bg-rose-600 text-white'
                : `${theme.textPrimary} ${theme.bgHover}`
            }`}
            title="Strikethrough"
            aria-label="Strikethrough"
          >
            <Strikethrough className="w-4 h-4" />
          </button>
        );

      case 'textColor':
        return (
          <div key={id} className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenPopover(openPopover === 'textColor' ? null : 'textColor')}
              className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center transition-colors ${
                openPopover === 'textColor' ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
              }`}
              title="Text Color"
              aria-label="Text Color"
            >
              <Palette className="w-4 h-4 text-sky-400" />
            </button>
          </div>
        );

      case 'highlight':
        return (
          <div key={id} className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenPopover(openPopover === 'highlight' ? null : 'highlight')}
              className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center transition-colors ${
                openPopover === 'highlight' ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
              }`}
              title="Highlight Color"
              aria-label="Highlight Color"
            >
              <Highlighter className="w-4 h-4 text-amber-400" />
            </button>
          </div>
        );

      case 'fontSize':
        return (
          <button
            key={id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setOpenPopover(openPopover === 'fontSize' ? null : 'fontSize')}
            className={`min-h-[38px] px-2.5 rounded-lg flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
              openPopover === 'fontSize' ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
            }`}
            title="Font Size"
          >
            <Type className="w-3.5 h-3.5" />
            <span>Size</span>
          </button>
        );

      case 'fontFamily':
        return (
          <button
            key={id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setOpenPopover(openPopover === 'fontFamily' ? null : 'fontFamily')}
            className={`min-h-[38px] px-2.5 rounded-lg flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
              openPopover === 'fontFamily' ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
            }`}
            title="Font Family"
          >
            <Pilcrow className="w-3.5 h-3.5" />
            <span>Font</span>
          </button>
        );

      case 'headings':
        return (
          <div key={id} className="flex items-center gap-0.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('formatBlock', '<h1>')}
              className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Heading 1"
            >
              <Heading1 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('formatBlock', '<h2>')}
              className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Heading 2"
            >
              <Heading2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('formatBlock', '<h3>')}
              className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Heading 3"
            >
              <Heading3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('formatBlock', '<p>')}
              className={`min-h-[38px] px-2 rounded-lg text-[11px] font-medium whitespace-nowrap ${theme.textSecondary} ${theme.bgHover}`}
              title="Normal Paragraph"
            >
              Body
            </button>
          </div>
        );

      case 'lists':
        return (
          <div key={id} className="flex items-center gap-0.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('insertUnorderedList')}
              className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center ${
                activeFormats.insertUnorderedList ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
              }`}
              title="Bulleted List"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('insertOrderedList')}
              className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center ${
                activeFormats.insertOrderedList ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
              }`}
              title="Numbered List"
            >
              <ListOrdered className="w-4 h-4" />
            </button>
          </div>
        );

      case 'checklist':
        return onInsertChecklist ? (
          <button
            key={id}
            type="button"
            onClick={() => {
              onInsertChecklist();
              playSound('check', soundEnabled);
              triggerHaptic(hapticsEnabled, 15);
            }}
            className={`min-h-[38px] px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium border whitespace-nowrap ${theme.border} ${theme.textPrimary} ${theme.bgHover}`}
            title="Add Checklist Item"
          >
            <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
            <span>To-Do</span>
          </button>
        ) : null;

      case 'align':
        return (
          <div key={id} className="flex items-center gap-0.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('justifyLeft')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Align Left"
            >
              <AlignLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('justifyCenter')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Align Center"
            >
              <AlignCenter className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('justifyRight')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Align Right"
            >
              <AlignRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('justifyFull')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Justify"
            >
              <AlignJustify className="w-4 h-4" />
            </button>
          </div>
        );

      case 'indent':
        return (
          <div key={id} className="flex items-center gap-0.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('indent')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Increase Indent (Nest List)"
            >
              <IndentIncrease className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('outdent')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Decrease Indent"
            >
              <IndentDecrease className="w-4 h-4" />
            </button>
          </div>
        );

      case 'script':
        return (
          <div key={id} className="flex items-center gap-0.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('superscript')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${
                activeFormats.superscript ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
              }`}
              title="Superscript"
            >
              <Superscript className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('subscript')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${
                activeFormats.subscript ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
              }`}
              title="Subscript"
            >
              <Subscript className="w-4 h-4" />
            </button>
          </div>
        );

      case 'blocks':
        return (
          <div key={id} className="flex items-center gap-0.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('formatBlock', '<blockquote>')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Blockquote"
            >
              <Quote className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('formatBlock', '<pre>')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Code Block"
            >
              <Code className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('insertHorizontalRule')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Horizontal Divider"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('insertTimestamp')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textPrimary} ${theme.bgHover}`}
              title="Insert Date & Time Stamp"
              aria-label="Insert date and time"
            >
              <CalendarClock className="w-4 h-4 text-sky-400" />
            </button>
          </div>
        );

      case 'table':
        return (
          <button
            key={id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setOpenPopover(openPopover === 'table' ? null : 'table')}
            className={`min-h-[38px] px-2 rounded-lg flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
              openPopover === 'table' ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
            }`}
            title="Insert Table"
          >
            <Table2 className="w-4 h-4" />
          </button>
        );

      case 'findReplace':
        return onToggleFindReplace ? (
          <button
            key={id}
            type="button"
            onClick={() => {
              playSound('tap', soundEnabled);
              onToggleFindReplace();
            }}
            className={`min-h-[38px] min-w-[38px] px-2 rounded-lg flex items-center justify-center transition-colors ${
              isFindReplaceOpen ? `${theme.accent} text-white` : `${theme.textPrimary} ${theme.bgHover}`
            }`}
            title="Find & Replace"
          >
            <Search className="w-4 h-4" />
          </button>
        ) : null;

      case 'editActions':
        return (
          <div key={id} className="flex items-center gap-0.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('selectAll')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textSecondary} ${theme.bgHover}`}
              title="Select All"
            >
              <CheckCheck className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('cut')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textSecondary} ${theme.bgHover}`}
              title="Cut"
            >
              <Scissors className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('copy')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textSecondary} ${theme.bgHover}`}
              title="Copy"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('pastePlain')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textSecondary} ${theme.bgHover}`}
              title="Paste"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execute('removeFormat')}
              className={`min-h-[38px] min-w-[36px] px-1.5 rounded-lg flex items-center justify-center ${theme.textSecondary} ${theme.bgHover}`}
              title="Clear Formatting"
            >
              <Eraser className="w-4 h-4" />
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div
      style={{ backgroundColor: 'var(--an-toolbar)' }}
      className={`relative w-full border rounded-2xl shadow-lg z-20 ${theme.border}`}
    >
      {/* Click-away backdrop for open popovers */}
      {openPopover && (
        <div
          onClick={() => setOpenPopover(null)}
          className="fixed inset-0 z-30"
          aria-hidden="true"
        />
      )}

      {/* Popover Tray (positioned cleanly above or below toolbar without clipping off-screen) */}
      <AnimatePresence>
        {openPopover && (
          <motion.div
            initial={{ opacity: 0, y: position === 'top' ? -6 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: position === 'top' ? -6 : 6 }}
            transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute ${
              position === 'top' ? 'top-full mt-2' : 'bottom-full mb-2'
            } left-2 right-2 sm:left-auto sm:right-auto p-3 rounded-xl border shadow-2xl z-40 max-w-[calc(100vw-1.5rem)] overflow-x-auto ${theme.bgCard} ${theme.border}`}
          >
            {openPopover === 'highlight' && (
              <div className="flex items-center gap-2">
                <span className={`text-xs font-medium ${theme.textSecondary}`}>Highlight:</span>
                {highlightColors.map((h) => (
                  <button
                    key={h.name}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => execute('hiliteColor', h.color)}
                    style={{ backgroundColor: h.color === 'transparent' ? 'transparent' : h.color }}
                    className={`w-7 h-7 rounded-full border ${theme.border} flex items-center justify-center text-[10px] font-bold hover:scale-110 transition-transform`}
                    title={h.name}
                  >
                    {h.color === 'transparent' && '×'}
                  </button>
                ))}
              </div>
            )}

            {openPopover === 'textColor' && (
              <div className="flex items-center gap-2">
                <span className={`text-xs font-medium ${theme.textSecondary}`}>Text:</span>
                {textColors.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      c.color === 'inherit'
                        ? execute('removeFormat')
                        : execute('foreColor', c.color)
                    }
                    style={{
                      backgroundColor: c.color === 'inherit' ? 'var(--an-text)' : c.color,
                    }}
                    className={`w-7 h-7 rounded-full border ${theme.border} hover:scale-110 transition-transform`}
                    title={c.name}
                  />
                ))}
              </div>
            )}

            {openPopover === 'fontSize' && (
              <div className="grid grid-cols-3 gap-1.5 min-w-[230px]">
                {fontSizes.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => execute('customFontSize', s.value)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-medium border ${theme.border} ${theme.textPrimary} ${theme.bgHover}`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}

            {openPopover === 'fontFamily' && (
              <div className="grid grid-cols-2 gap-1.5 min-w-[240px]">
                {fontFamilies.map((f) => (
                  <button
                    key={f.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => execute('fontName', f.value)}
                    style={{ fontFamily: f.value }}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border ${theme.border} ${theme.textPrimary} ${theme.bgHover} text-left`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            {openPopover === 'table' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-semibold ${theme.textPrimary}`}>
                    Insert Table ({hoverTable.r} × {hoverTable.c})
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((r) =>
                    [1, 2, 3, 4, 5].map((c) => {
                      const highlighted = r <= hoverTable.r && c <= hoverTable.c;
                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          onMouseEnter={() => setHoverTable({ r, c })}
                          onClick={() => {
                            if (onInsertTable) onInsertTable(r, c);
                            setOpenPopover(null);
                            playSound('tap', soundEnabled);
                          }}
                          className={`w-6 h-6 rounded border transition-colors ${
                            highlighted
                              ? `${theme.accent} border-transparent`
                              : `${theme.border} ${theme.bgInput}`
                          }`}
                          aria-label={`Insert ${r} by ${c} table`}
                        />
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Ribbon Strip: Mode Filter Tabs + Undo / Redo */}
      <div className={`flex items-center justify-between px-3 py-1.5 border-b ${theme.border}`}>
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {([
            { id: 'all', label: 'All Tools' },
            { id: 'format', label: 'Format' },
            { id: 'insert', label: 'Insert' },
            { id: 'layout', label: 'Layout' },
          ] as const).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setOpenPopover(null);
                  playSound('tap', soundEnabled);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? `${theme.accent} text-white`
                    : `${theme.textSecondary} ${theme.bgHover}`
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-2">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execute('undo')}
            className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg ${theme.textSecondary} ${theme.bgHover}`}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execute('redo')}
            className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg ${theme.textSecondary} ${theme.bgHover}`}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Tool Strip respecting customizable toolbarOrder */}
      <div className="px-2 py-1.5 overflow-x-auto no-scrollbar flex items-center gap-1">
        {visibleOrder.map((controlId) => renderControlGroup(controlId))}
      </div>
    </div>
  );
};
