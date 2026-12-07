import { DiffLine, TimestampFormat } from '../types/note';

/**
 * Strips HTML tags to get plain text while preserving line breaks
 */
export function htmlToPlainText(html: string): string {
  if (!html) return '';
  const temp = html
    .replace(/<br\s*[\/]?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  const parser = typeof DOMParser !== 'undefined' ? new DOMParser() : null;
  if (parser) {
    const doc = parser.parseFromString(temp, 'text/html');
    return (doc.body.textContent || '').trim();
  }
  return temp.trim();
}

/**
 * Normalizes HTML into readable line-separated markup for formatting diff tracking
 */
export function htmlToReadableMarkup(html: string): string {
  if (!html) return '';
  return html
    .replace(/></g, '>\n<')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Longest Common Subsequence based line diff (GitHub style)
 * Fast-path guarded so huge notes stay smooth offline.
 */
export function computeLineDiff(
  oldContent: string,
  newContent: string,
  timestamp?: number,
  preserveHtml = false
): DiffLine[] {
  const oldText = preserveHtml ? oldContent.trim() : htmlToPlainText(oldContent);
  const newText = preserveHtml ? newContent.trim() : htmlToPlainText(newContent);

  const oldLines = oldText ? oldText.split('\n') : [];
  const newLines = newText ? newText.split('\n') : [];

  const m = oldLines.length;
  const n = newLines.length;

  // Performance guard for very large notes (> 450 lines x 450 lines)
  if (m * n > 200_000) {
    const result: DiffLine[] = [];
    const maxLen = Math.max(m, n);
    for (let k = 0; k < maxLen; k++) {
      const o = oldLines[k];
      const nw = newLines[k];
      if (o === nw && o !== undefined) {
        result.push({ type: 'unchanged', content: o, oldLineNumber: k + 1, newLineNumber: k + 1, timestamp });
      } else {
        if (o !== undefined) result.push({ type: 'deletion', content: o, oldLineNumber: k + 1, timestamp });
        if (nw !== undefined) result.push({ type: 'addition', content: nw, newLineNumber: k + 1, timestamp });
      }
    }
    return result;
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  let i = m;
  let j = n;
  const rawDiff: DiffLine[] = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      rawDiff.push({
        type: 'unchanged',
        content: oldLines[i - 1],
        oldLineNumber: i,
        newLineNumber: j,
        timestamp,
      });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      rawDiff.push({
        type: 'addition',
        content: newLines[j - 1],
        newLineNumber: j,
        timestamp,
      });
      j--;
    } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
      rawDiff.push({
        type: 'deletion',
        content: oldLines[i - 1],
        oldLineNumber: i,
        timestamp,
      });
      i--;
    }
  }

  return rawDiff.reverse();
}

export interface InlineSegment {
  type: 'addition' | 'deletion' | 'unchanged';
  text: string;
}

export function computeWordDiff(oldText: string, newText: string): InlineSegment[] {
  const cleanOld = htmlToPlainText(oldText);
  const cleanNew = htmlToPlainText(newText);

  const oldWords = cleanOld ? cleanOld.split(/(\s+)/) : [];
  const newWords = cleanNew ? cleanNew.split(/(\s+)/) : [];

  const m = oldWords.length;
  const n = newWords.length;

  // Guard for very large word diffs to maintain instant UI responsiveness
  if (m * n > 250_000) {
    const segs: InlineSegment[] = [];
    if (cleanOld) segs.push({ type: 'deletion', text: cleanOld });
    if (cleanNew) segs.push({ type: 'addition', text: cleanNew });
    return segs;
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldWords[i - 1] === newWords[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  let i = m;
  let j = n;
  const segments: InlineSegment[] = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldWords[i - 1] === newWords[j - 1]) {
      segments.push({ type: 'unchanged', text: oldWords[i - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      segments.push({ type: 'addition', text: newWords[j - 1] });
      j--;
    } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
      segments.push({ type: 'deletion', text: oldWords[i - 1] });
      i--;
    }
  }

  return segments.reverse();
}

export function formatExactTimestamp(timestamp: number, format: TimestampFormat = '12h'): string {
  const date = new Date(timestamp);
  if (format === 'iso') {
    return date.toISOString().replace('T', ' ').slice(0, 19);
  }
  if (format === '24h') {
    return date.toLocaleString('en-GB', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }
  if (format === 'relative') {
    return `${formatRelativeTime(timestamp)} (${date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })})`;
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 15) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDays = Math.floor(diffHour / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildNoteSnapshotText(
  title: string,
  contentHtml: string,
  checklists: { text: string; completed: boolean }[] = [],
  includeFormatting = false
): string {
  const cleanTitle = (title || '').trim();
  const bodyText = includeFormatting ? htmlToReadableMarkup(contentHtml) : htmlToPlainText(contentHtml);
  const parts: string[] = [];

  if (cleanTitle) {
    parts.push(`# ${cleanTitle}`);
  }
  if (bodyText) {
    parts.push(bodyText);
  }
  if (checklists.length > 0) {
    const taskLines = checklists.map((c) => `[${c.completed ? 'x' : ' '}] ${c.text}`);
    parts.push(taskLines.join('\n'));
  }

  return parts.join('\n\n').trim();
}

export function analyzeCommitDiff(prevContent: string, nextContent: string): {
  additions: number;
  deletions: number;
  changeType: 'add' | 'delete' | 'modify';
  autoMessage: string;
  hasChanges: boolean;
} {
  const normalizedPrev = prevContent.trim();
  const normalizedNext = nextContent.trim();

  if (normalizedPrev === normalizedNext) {
    return {
      additions: 0,
      deletions: 0,
      changeType: 'modify',
      autoMessage: 'No changes',
      hasChanges: false,
    };
  }

  const linesDiff = computeLineDiff(normalizedPrev, normalizedNext, undefined, true);
  const addedLines = linesDiff.filter((l) => l.type === 'addition');
  const deletedLines = linesDiff.filter((l) => l.type === 'deletion');

  const wordDiff = computeWordDiff(normalizedPrev, normalizedNext);
  const addedWords = wordDiff
    .filter((w) => w.type === 'addition' && w.text.trim().length > 0)
    .map((w) => w.text.trim());
  const deletedWords = wordDiff
    .filter((w) => w.type === 'deletion' && w.text.trim().length > 0)
    .map((w) => w.text.trim());

  const additions = Math.max(addedLines.length, addedWords.length > 0 ? 1 : 0);
  const deletions = Math.max(deletedLines.length, deletedWords.length > 0 ? 1 : 0);

  let changeType: 'add' | 'delete' | 'modify' = 'modify';
  let autoMessage = 'Updated note';

  const truncateSnippet = (str: string, max = 32) =>
    str.length > max ? `${str.slice(0, max)}…` : str;

  if (addedWords.length > 0 && deletedWords.length === 0) {
    changeType = 'add';
    autoMessage = `Added: "${truncateSnippet(addedWords.join(' '))}"`;
  } else if (deletedWords.length > 0 && addedWords.length === 0) {
    changeType = 'delete';
    autoMessage = `Deleted: "${truncateSnippet(deletedWords.join(' '))}"`;
  } else {
    changeType = 'modify';
    const addPreview = addedWords.slice(0, 4).join(' ');
    const delPreview = deletedWords.slice(0, 4).join(' ');
    if (addPreview && delPreview) {
      autoMessage = `Replaced "${truncateSnippet(delPreview, 18)}" → "${truncateSnippet(addPreview, 18)}"`;
    } else {
      autoMessage = `Edited (+${additions} / -${deletions})`;
    }
  }

  return {
    additions,
    deletions,
    changeType,
    autoMessage,
    hasChanges: true,
  };
}
