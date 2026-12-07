export async function copyTextReliable(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

export async function shareNoteText(
  title: string,
  text: string
): Promise<'native' | 'webshare' | 'clipboard' | 'cancelled'> {
  if (typeof window !== 'undefined' && window.AuraNotesAndroid?.shareText) {
    try {
      const handled = window.AuraNotesAndroid.shareText(title || 'AuraNotes Note', text);
      if (handled) return 'native';
    } catch {
      // Fallback below
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: title || 'AuraNotes Note',
        text,
      });
      return 'webshare';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fallback to clipboard below
    }
  }

  await copyTextReliable(text);
  return 'clipboard';
}

export function triggerReliableBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Delay revoking URL so mobile Chrome / WebView download managers can finish reading it
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }, 4000);
}

export function exportTextFile(
  filename: string,
  mimeType: string,
  content: string
): 'native' | 'download' {
  if (typeof window !== 'undefined' && window.AuraNotesAndroid?.saveFileWithPicker) {
    try {
      const handled = window.AuraNotesAndroid.saveFileWithPicker(filename, mimeType, content);
      if (handled) return 'native';
    } catch {
      // Fallback to blob download
    }
  }

  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  triggerReliableBlobDownload(blob, filename);
  return 'download';
}
