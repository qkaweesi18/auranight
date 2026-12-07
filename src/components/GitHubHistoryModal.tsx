import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  GitCommit,
  GitBranch,
  RotateCcw,
  Clock,
  X,
  FileCode,
  Calendar,
  Sparkles,
  HardDrive,
  List,
  Columns,
} from 'lucide-react';
import { Note, NoteHistoryCommit, TimestampFormat } from '../types/note';
import { ThemeConfig } from '../utils/theme';
import {
  computeLineDiff,
  computeWordDiff,
  formatExactTimestamp,
  formatRelativeTime,
} from '../utils/diff';
import { playSound, triggerHaptic } from '../utils/sound';

interface GitHubHistoryModalProps {
  note: Note;
  isOpen: boolean;
  onClose: () => void;
  onRestoreCommit: (commit: NoteHistoryCommit) => void;
  onCreateCommit: (message: string) => void;
  timestampFormat?: TimestampFormat;
  recordFormattingChanges?: boolean;
  historyEnabled?: boolean;
  onToggleHistoryEnabled?: () => void;
  theme: ThemeConfig;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export const GitHubHistoryModal: React.FC<GitHubHistoryModalProps> = ({
  note,
  isOpen,
  onClose,
  onRestoreCommit,
  onCreateCommit,
  timestampFormat = '12h',
  recordFormattingChanges = false,
  historyEnabled = true,
  onToggleHistoryEnabled,
  theme,
  soundEnabled,
  hapticsEnabled,
}) => {
  const commits = useMemo(
    () => [...(note.history || [])].sort((a, b) => b.timestamp - a.timestamp),
    [note.history]
  );

  // 'feed' shows one continuous scrollable list of EVERY insertion & deletion across all revisions
  const [viewLayout, setViewLayout] = useState<'feed' | 'split'>('feed');
  const [feedFilter, setFeedFilter] = useState<'changes-only' | 'full-context'>('changes-only');
  const [selectedCommitId, setSelectedCommitId] = useState<string>(
    commits.length > 0 ? commits[0].id : ''
  );
  const [compareTargetId, setCompareTargetId] = useState<string>('previous');
  const [customCommitMsg, setCustomCommitMsg] = useState('');
  const [isCreatingCommit, setIsCreatingCommit] = useState(false);
  const [diffDetailMode, setDiffDetailMode] = useState<'rich' | 'line'>('rich');

  const latestCommitId = commits[0]?.id || '';
  useEffect(() => {
    if (isOpen && latestCommitId) {
      setSelectedCommitId(latestCommitId);
      setCompareTargetId(commits.length >= 2 ? 'previous' : 'current');
    }
  }, [isOpen, latestCommitId, commits.length]);

  const historyBytes = useMemo(
    () => JSON.stringify(note.history || []).length * 2,
    [note.history]
  );

  // Precompute complete chronological feed entries (newest first)
  const feedEntries = useMemo(() => {
    return commits.map((commit, idx) => {
      const prevCommit = commits[idx + 1];
      const prevText = prevCommit ? prevCommit.content : '';
      const nextText = commit.content || '';
      const wordSegs = computeWordDiff(prevText, nextText);
      const lineDiffs = computeLineDiff(
        prevText,
        nextText,
        commit.timestamp,
        recordFormattingChanges
      );
      const changedLines = lineDiffs.filter((l) => l.type !== 'unchanged');
      const addsCount = lineDiffs.filter((l) => l.type === 'addition').length;
      const delsCount = lineDiffs.filter((l) => l.type === 'deletion').length;
      const addedTokens = wordSegs.filter((s) => s.type === 'addition' && s.text.trim().length > 0);
      const deletedTokens = wordSegs.filter((s) => s.type === 'deletion' && s.text.trim().length > 0);

      return {
        commit,
        indexFromOldest: commits.length - idx,
        shortSha: commit.id.replace(/[^a-zA-Z0-9]/g, '').slice(-7) || `rev-${commits.length - idx}`,
        wordSegs,
        lineDiffs,
        changedLines,
        addsCount,
        delsCount,
        addedTokens,
        deletedTokens,
        isInitial: !prevCommit,
      };
    });
  }, [commits, recordFormattingChanges]);

  if (!isOpen) return null;

  const selectedIndex = commits.findIndex((c) => c.id === selectedCommitId);
  const activeIndex = selectedIndex !== -1 ? selectedIndex : 0;
  const selectedCommit = commits[activeIndex];

  let baseContent = '';
  let targetContent = '';
  let baseLabel = 'Previous Revision';

  if (selectedCommit) {
    if (compareTargetId === 'current') {
      baseContent = selectedCommit.content;
      targetContent = note.plainText || note.content;
      baseLabel = 'Selected Revision → Current Draft';
    } else if (compareTargetId === 'previous') {
      const prevCommit = commits[activeIndex + 1];
      baseContent = prevCommit ? prevCommit.content : '';
      targetContent = selectedCommit.content;
      baseLabel = prevCommit ? 'Vs Previous Revision' : 'Initial Revision';
    } else {
      const customCompare = commits.find((c) => c.id === compareTargetId);
      baseContent = customCompare ? customCompare.content : '';
      targetContent = selectedCommit.content;
      baseLabel = customCompare
        ? `Comparing ${formatRelativeTime(customCompare.timestamp)} → Selected`
        : 'Custom Comparison';
    }
  }

  const diffLines = computeLineDiff(
    baseContent,
    targetContent,
    selectedCommit?.timestamp,
    recordFormattingChanges
  );
  const inlineWordDiff = computeWordDiff(baseContent, targetContent);

  const totalAdditions = diffLines.filter((l) => l.type === 'addition').length;
  const totalDeletions = diffLines.filter((l) => l.type === 'deletion').length;

  const handleRestore = (commit: NoteHistoryCommit) => {
    playSound('commit', soundEnabled);
    triggerHaptic(hapticsEnabled, [30, 40, 50]);
    onRestoreCommit(commit);
    onClose();
  };

  const handleCreateNewCommit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCommitMsg.trim()) return;
    onCreateCommit(customCommitMsg.trim());
    setCustomCommitMsg('');
    setIsCreatingCommit(false);
    playSound('commit', soundEnabled);
    triggerHaptic(hapticsEnabled, 30);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
        className={`w-full max-w-5xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden ${theme.bgCard} ${theme.border}`}
      >
        <div className="w-10 h-1 bg-current opacity-20 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
        {/* Header */}
        <div className={`p-3.5 sm:p-4 border-b flex flex-wrap items-center justify-between gap-2 ${theme.border} ${theme.bgApp}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`p-2 rounded-xl ${theme.bgCard} border ${theme.border} flex items-center justify-center shrink-0`}>
              <GitBranch className={`w-5 h-5 ${theme.accentText}`} />
            </div>
            <div className="min-w-0">
              <h2 className={`font-bold text-base sm:text-lg truncate ${theme.textPrimary}`}>
                GitHub Revision History &amp; Diff Log
              </h2>
              <p className={`text-xs truncate ${theme.textSecondary}`}>
                {note.title || 'Untitled Note'} · {commits.length} revisions · {(historyBytes / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Feed vs Single Commit Switcher */}
            <div className={`inline-flex p-0.5 rounded-xl border ${theme.border} ${theme.bgCard}`}>
              <button
                type="button"
                onClick={() => setViewLayout('feed')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  viewLayout === 'feed'
                    ? `${theme.accent} text-white`
                    : `${theme.textSecondary} ${theme.bgHover}`
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>All Changes ({commits.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('split')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  viewLayout === 'split'
                    ? `${theme.accent} text-white`
                    : `${theme.textSecondary} ${theme.bgHover}`
                }`}
              >
                <Columns className="w-3.5 h-3.5" />
                <span>Compare Pair</span>
              </button>
            </div>

            {onToggleHistoryEnabled && (
              <button
                type="button"
                onClick={onToggleHistoryEnabled}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  historyEnabled
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500'
                    : 'border-amber-500/50 bg-amber-500/15 text-amber-500'
                }`}
              >
                Auto-History: {historyEnabled ? 'ON' : 'OFF'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCreatingCommit(!isCreatingCommit)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover}`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden sm:inline">Save Snapshot</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl ${theme.bgHover} ${theme.textSecondary}`}
              aria-label="Close revision history"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Manual Snapshot Creator */}
        {isCreatingCommit && (
          <div className={`p-3 border-b ${theme.border} ${theme.bgCard}`}>
            <form onSubmit={handleCreateNewCommit} className="flex items-center gap-2">
              <input
                type="text"
                value={customCommitMsg}
                onChange={(e) => setCustomCommitMsg(e.target.value)}
                placeholder="Describe this milestone revision..."
                className={`flex-1 min-h-[40px] text-xs px-3 py-2 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none`}
                autoFocus
              />
              <button
                type="submit"
                disabled={!customCommitMsg.trim()}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 ${
                  customCommitMsg.trim() ? theme.accent : 'opacity-50 cursor-not-allowed bg-neutral-600'
                }`}
              >
                <GitCommit className="w-3.5 h-3.5" />
                <span>Commit</span>
              </button>
            </form>
          </div>
        )}

        {/* ==================== MODE 1: CONTINUOUS SCROLLABLE ALL-CHANGES LOG ==================== */}
        {viewLayout === 'feed' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Filter Sub-bar */}
            <div className={`px-4 py-2 border-b ${theme.border} ${theme.bgCard} flex flex-wrap items-center justify-between gap-2 text-xs`}>
              <span className={theme.textSecondary}>
                Showing all <strong>{commits.length}</strong> recorded insertions &amp; deletions continuously (newest at top)
              </span>
              <div className={`inline-flex p-0.5 rounded-lg border ${theme.border} ${theme.bgApp}`}>
                <button
                  type="button"
                  onClick={() => setFeedFilter('changes-only')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                    feedFilter === 'changes-only'
                      ? `${theme.accent} text-white`
                      : theme.textSecondary
                  }`}
                >
                  Insertions &amp; Deletions
                </button>
                <button
                  type="button"
                  onClick={() => setFeedFilter('full-context')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                    feedFilter === 'full-context'
                      ? `${theme.accent} text-white`
                      : theme.textSecondary
                  }`}
                >
                  Full Note Context
                </button>
              </div>
            </div>

            {/* Long Scrollable Changelog Feed */}
            <div className="flex-1 overflow-y-auto aura-scroll p-3 sm:p-4 space-y-3 select-text">
              {feedEntries.length === 0 ? (
                <div className={`p-12 text-center text-xs ${theme.textMuted}`}>
                  No revisions recorded yet. Start editing your note to see every insertion &amp; deletion logged here automatically.
                </div>
              ) : (
                feedEntries.map((entry) => {
                  const linesToDisplay =
                    feedFilter === 'changes-only' && !entry.isInitial
                      ? entry.changedLines
                      : entry.lineDiffs;

                  return (
                    <div
                      key={entry.commit.id}
                      className={`rounded-2xl border ${theme.border} ${theme.bgApp} overflow-hidden`}
                    >
                      {/* Commit Card Header */}
                      <div className={`px-3.5 py-2.5 border-b ${theme.border} ${theme.bgCard} flex flex-wrap items-center justify-between gap-2`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded border ${theme.border} ${theme.textMuted}`}>
                            #{entry.indexFromOldest} · {entry.shortSha}
                          </span>
                          <span className={`text-xs font-bold truncate ${theme.textPrimary}`}>
                            {entry.commit.message || 'Note updated'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 text-xs">
                          <span className={`text-[11px] font-mono ${theme.textMuted}`}>
                            {formatExactTimestamp(entry.commit.timestamp, timestampFormat)}
                          </span>
                          <span className="font-mono font-bold text-emerald-500">
                            +{entry.addsCount}
                          </span>
                          <span className="font-mono font-bold text-rose-500">
                            -{entry.delsCount}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRestore(entry.commit)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white flex items-center gap-1 ${theme.accent}`}
                            title="Restore note to this revision"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                        </div>
                      </div>

                      {/* Exact Word-Level Highlights (Always shows what was inserted in green and deleted in red strikethrough!) */}
                      <div className="p-3 space-y-2.5">
                        <div className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${theme.textPrimary}`}>
                          {feedFilter === 'changes-only' && !entry.isInitial ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {entry.deletedTokens.length === 0 && entry.addedTokens.length === 0 ? (
                                <span className={`text-xs ${theme.textMuted}`}>
                                  Formatting or metadata change
                                </span>
                              ) : (
                                entry.wordSegs
                                  .filter((s) => s.type !== 'unchanged' && s.text.trim().length > 0)
                                  .map((seg, i) =>
                                    seg.type === 'addition' ? (
                                      <span
                                        key={i}
                                        className={`${theme.diffAdditionBg} ${theme.diffAdditionText} px-1.5 py-0.5 rounded font-medium inline-flex items-center gap-1`}
                                      >
                                        <span className="font-mono font-bold">+</span>
                                        {seg.text}
                                      </span>
                                    ) : (
                                      <span
                                        key={i}
                                        className={`${theme.diffDeletionBg} ${theme.diffDeletionText} line-through px-1.5 py-0.5 rounded inline-flex items-center gap-1`}
                                      >
                                        <span className="font-mono font-bold no-underline">-</span>
                                        {seg.text}
                                      </span>
                                    )
                                  )
                              )}
                            </div>
                          ) : (
                            <div>
                              {entry.wordSegs.map((seg, i) =>
                                seg.type === 'addition' ? (
                                  <span
                                    key={i}
                                    className={`${theme.diffAdditionBg} ${theme.diffAdditionText} px-1 py-0.5 rounded font-medium`}
                                  >
                                    {seg.text}
                                  </span>
                                ) : seg.type === 'deletion' ? (
                                  <span
                                    key={i}
                                    className={`${theme.diffDeletionBg} ${theme.diffDeletionText} line-through px-1 py-0.5 rounded`}
                                  >
                                    {seg.text}
                                  </span>
                                ) : (
                                  <span key={i}>{seg.text}</span>
                                )
                              )}
                            </div>
                          )}
                        </div>

                        {/* Line-by-Line GitHub Hunk */}
                        {linesToDisplay.length > 0 && (
                          <div className={`rounded-xl overflow-hidden border ${theme.border} divide-y divide-[var(--an-border)] font-mono text-xs`}>
                            {linesToDisplay.map((line, lineIndex) => {
                              const isAddition = line.type === 'addition';
                              const isDeletion = line.type === 'deletion';
                              return (
                                <div
                                  key={lineIndex}
                                  className={`flex items-start ${
                                    isAddition
                                      ? `${theme.diffAdditionBg} ${theme.diffAdditionText}`
                                      : isDeletion
                                      ? `${theme.diffDeletionBg} ${theme.diffDeletionText}`
                                      : theme.textSecondary
                                  }`}
                                >
                                  <span className={`hidden sm:inline-block w-8 text-right pr-1.5 py-1 text-[10px] opacity-60 select-none border-r ${theme.border} tabular-nums shrink-0`}>
                                    {line.oldLineNumber || ''}
                                  </span>
                                  <span className={`w-7 sm:w-8 text-right pr-1 sm:pr-1.5 py-1 text-[10px] opacity-60 select-none border-r ${theme.border} tabular-nums shrink-0`}>
                                    {line.newLineNumber || line.oldLineNumber || ''}
                                  </span>
                                  <span className="w-5 text-center py-1 select-none font-bold shrink-0">
                                    {isAddition ? '+' : isDeletion ? '-' : ' '}
                                  </span>
                                  <div className="flex-1 py-1 px-2 overflow-x-auto whitespace-pre-wrap break-words min-w-0">
                                    <span className={isDeletion ? 'line-through' : ''}>
                                      {line.content || ' '}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ==================== MODE 2: CLASSIC SPLIT-PANE PAIR COMPARISON ==================== */}
        {viewLayout === 'split' && (
          <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[380px]">
            {/* Chronological Revision List */}
            <div className={`md:col-span-4 border-b md:border-b-0 md:border-r overflow-y-auto aura-scroll p-3 space-y-2 max-h-52 md:max-h-none ${theme.border} ${theme.bgApp}`}>
              <div className={`flex items-center justify-between text-xs font-medium px-1 pb-1 ${theme.textMuted}`}>
                <span>Revisions ({commits.length})</span>
                <span className="flex items-center gap-1 font-mono text-[11px]">
                  <HardDrive className="w-3 h-3" />
                  {(historyBytes / 1024).toFixed(1)} KB
                </span>
              </div>

              {commits.map((commit, idx) => {
                const isSelected = commit.id === selectedCommit?.id;
                const shortSha =
                  commit.id.replace(/[^a-zA-Z0-9]/g, '').slice(-7) || `rev-${commits.length - idx}`;

                return (
                  <button
                    key={commit.id}
                    type="button"
                    onClick={() => {
                      setSelectedCommitId(commit.id);
                      playSound('tap', soundEnabled);
                      triggerHaptic(hapticsEnabled, 8);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? `${theme.bgCard} border-[var(--an-accent)] ring-1 ring-[var(--an-accent)]`
                        : `${theme.border} ${theme.bgCard} ${theme.bgHover} opacity-85 hover:opacity-100`
                    }`}
                  >
                    <div className={`flex items-center justify-between gap-1 mb-1 text-[11px] ${theme.textMuted}`}>
                      <span className="font-mono">{shortSha}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatRelativeTime(commit.timestamp)}
                      </span>
                    </div>

                    <p className={`text-xs font-semibold line-clamp-2 ${theme.textPrimary}`}>
                      {commit.message || 'Note update'}
                    </p>

                    <div className={`mt-2 flex items-center justify-between text-[11px] ${theme.textMuted}`}>
                      <span className="truncate max-w-[155px]">
                        {formatExactTimestamp(commit.timestamp, timestampFormat)}
                      </span>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                        <span className="text-emerald-500 font-semibold">+{commit.diffStats?.additions ?? 0}</span>
                        <span className="text-rose-500 font-semibold">-{commit.diffStats?.deletions ?? 0}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Diff Viewer */}
            <div className={`md:col-span-8 flex flex-col overflow-hidden ${theme.bgCard}`}>
              {selectedCommit ? (
                <>
                  <div className={`p-3 border-b flex flex-wrap items-center justify-between gap-2 ${theme.border} ${theme.bgApp}`}>
                    <div className="flex items-center gap-2 text-xs">
                      <FileCode className={`w-4 h-4 ${theme.textSecondary}`} />
                      <span className={`font-mono font-semibold ${theme.textPrimary}`}>
                        revision-diff
                      </span>
                      <span className="font-mono tabular-nums text-emerald-500 font-semibold">
                        +{totalAdditions}
                      </span>
                      <span className="font-mono tabular-nums text-rose-500 font-semibold">
                        -{totalDeletions}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <select
                        value={compareTargetId}
                        onChange={(e) => setCompareTargetId(e.target.value)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none`}
                        aria-label="Compare against revision"
                      >
                        <option value="previous">Compare: Vs Previous Revision</option>
                        <option value="current">Compare: Selected → Current Note</option>
                        {commits
                          .filter((c) => c.id !== selectedCommit.id)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              Compare: Vs {formatRelativeTime(c.timestamp)} ({c.message.slice(0, 22)})
                            </option>
                          ))}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          setDiffDetailMode(diffDetailMode === 'rich' ? 'line' : 'rich')
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover}`}
                      >
                        {diffDetailMode === 'rich' ? 'Word + Line' : 'Line Only'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRestore(selectedCommit)}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 ${theme.accent}`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore</span>
                      </button>
                    </div>
                  </div>

                  <div className={`px-4 py-2 border-b ${theme.border} flex flex-wrap items-center justify-between gap-2 text-xs ${theme.textSecondary}`}>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        Recorded: <strong className={theme.textPrimary}>{formatExactTimestamp(selectedCommit.timestamp, timestampFormat)}</strong>
                      </span>
                    </div>
                    <span className="text-[11px]">{baseLabel}</span>
                  </div>

                  <div className="flex-1 overflow-y-auto aura-scroll p-3 space-y-3 select-text">
                    {diffDetailMode === 'rich' && inlineWordDiff.length > 0 && (
                      <div className={`rounded-xl border ${theme.border} ${theme.bgApp} p-3.5 space-y-1.5`}>
                        <div className={`text-[11px] font-semibold flex items-center justify-between ${theme.textSecondary}`}>
                          <span>Exact Word-by-Word Changes</span>
                          <span>Green = Added · Red Strikethrough = Deleted</span>
                        </div>
                        <div className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${theme.textPrimary}`}>
                          {inlineWordDiff.map((seg, idx) => {
                            if (seg.type === 'addition') {
                              return (
                                <span
                                  key={idx}
                                  className={`${theme.diffAdditionBg} ${theme.diffAdditionText} px-1 py-0.5 rounded font-medium`}
                                >
                                  {seg.text}
                                </span>
                              );
                            }
                            if (seg.type === 'deletion') {
                              return (
                                <span
                                  key={idx}
                                  className={`${theme.diffDeletionBg} ${theme.diffDeletionText} line-through px-1 py-0.5 rounded`}
                                >
                                  {seg.text}
                                </span>
                              );
                            }
                            return <span key={idx}>{seg.text}</span>;
                          })}
                        </div>
                      </div>
                    )}

                    {diffLines.length === 0 ? (
                      <div className={`p-8 text-center text-xs ${theme.textMuted}`}>
                        No differences found between these two revisions.
                      </div>
                    ) : (
                      <div className={`rounded-xl overflow-hidden border ${theme.border} divide-y divide-[var(--an-border)] font-mono text-xs`}>
                        {diffLines.map((line, lineIndex) => {
                          const isAddition = line.type === 'addition';
                          const isDeletion = line.type === 'deletion';

                          return (
                            <div
                              key={lineIndex}
                              className={`flex items-start ${
                                isAddition
                                  ? `${theme.diffAdditionBg} ${theme.diffAdditionText}`
                                  : isDeletion
                                  ? `${theme.diffDeletionBg} ${theme.diffDeletionText}`
                                  : theme.textSecondary
                              }`}
                            >
                              <span className={`hidden sm:inline-block w-10 text-right pr-2 py-1 text-[11px] opacity-60 select-none border-r ${theme.border} tabular-nums shrink-0`}>
                                {line.oldLineNumber || ''}
                              </span>
                              <span className={`w-7 sm:w-10 text-right pr-1 sm:pr-2 py-1 text-[11px] opacity-60 select-none border-r ${theme.border} tabular-nums shrink-0`}>
                                {line.newLineNumber || line.oldLineNumber || ''}
                              </span>
                              <span className="w-5 sm:w-6 text-center py-1 select-none font-bold shrink-0">
                                {isAddition ? '+' : isDeletion ? '-' : ' '}
                              </span>
                              <div className="flex-1 py-1 px-2 overflow-x-auto whitespace-pre-wrap break-words min-w-0">
                                <span className={isDeletion ? 'line-through' : ''}>
                                  {line.content || ' '}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className={`flex-1 flex flex-col items-center justify-center p-8 text-xs ${theme.textMuted}`}>
                  <GitCommit className="w-10 h-10 mb-2 stroke-1" />
                  <p>No revisions recorded for this note yet.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className={`px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3 border-t flex items-center justify-between gap-2 text-xs ${theme.border} ${theme.bgApp}`}>
          <span className={`text-[11px] truncate ${theme.textMuted}`}>
            Stored locally offline with 1-tap restore
          </span>
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold border shrink-0 ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover}`}
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
};
