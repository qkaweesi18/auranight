import React, { useState } from 'react';
import { motion } from 'motion/react';
import { FolderPlus, Trash2, X, Folder } from 'lucide-react';
import { FolderItem } from '../types/note';
import { ThemeConfig } from '../utils/theme';
import { playSound } from '../utils/sound';

interface FolderManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  folders: FolderItem[];
  onSaveFolders: (folders: FolderItem[]) => void;
  theme: ThemeConfig;
  soundEnabled: boolean;
}

const FOLDER_COLORS = [
  '#64748b',
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#14b8a6',
];

export const FolderManagerModal: React.FC<FolderManagerModalProps> = ({
  isOpen,
  onClose,
  folders,
  onSaveFolders,
  theme,
  soundEnabled,
}) => {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#3b82f6');

  if (!isOpen) return null;

  const handleAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    if (folders.some((f) => f.name.toLowerCase() === clean.toLowerCase())) return;
    const item: FolderItem = {
      id: 'folder-' + Date.now(),
      name: clean,
      color: newColor,
      createdAt: Date.now(),
    };
    onSaveFolders([...folders, item]);
    setNewName('');
    playSound('commit', soundEnabled);
  };

  const handleRename = (id: string, name: string) => {
    onSaveFolders(folders.map((f) => (f.id === id ? { ...f, name } : f)));
  };

  const handleColorChange = (id: string, color: string) => {
    onSaveFolders(folders.map((f) => (f.id === id ? { ...f, color } : f)));
    playSound('tap', soundEnabled);
  };

  const handleDelete = (id: string) => {
    if (folders.length <= 1) return;
    onSaveFolders(folders.filter((f) => f.id !== id));
    playSound('delete', soundEnabled);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-0 ${theme.bgCard} ${theme.border}`}
      >
        <div className="w-10 h-1 bg-current opacity-20 rounded-full mx-auto mt-2.5 sm:hidden" />

        <div className={`p-4 border-b flex items-center justify-between ${theme.border} ${theme.bgApp}`}>
          <div className="flex items-center gap-2">
            <Folder className={`w-4 h-4 ${theme.accentText}`} />
            <h3 className={`text-sm font-bold ${theme.textPrimary}`}>Manage Folders &amp; Colors</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl ${theme.bgHover} ${theme.textSecondary}`}
            aria-label="Close folders"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[72dvh] overflow-y-auto aura-scroll">
          <form onSubmit={handleAddFolder} className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="New folder name..."
                className={`flex-1 min-h-[42px] text-xs px-3 py-2 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none`}
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 ${
                  newName.trim() ? theme.accent : 'opacity-50 bg-neutral-600 cursor-not-allowed'
                }`}
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-7 h-7 rounded-full transition-transform ${
                    newColor === c ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                  }`}
                  aria-label={`Select folder color ${c}`}
                />
              ))}
            </div>
          </form>

          <div className="space-y-2">
            {folders.map((folder) => (
              <div
                key={folder.id}
                className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${theme.border} ${theme.bgApp}`}
              >
                <span
                  style={{ backgroundColor: folder.color }}
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                />
                <input
                  type="text"
                  value={folder.name}
                  onChange={(e) => handleRename(folder.id, e.target.value)}
                  className={`flex-1 min-w-0 min-h-[36px] bg-transparent text-xs font-medium ${theme.textPrimary} focus:outline-none`}
                />
                <div className="flex items-center gap-1.5">
                  {FOLDER_COLORS.slice(0, 4).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleColorChange(folder.id, c)}
                      style={{ backgroundColor: c }}
                      className={`w-5 h-5 rounded-full ${
                        folder.color === c ? 'ring-2 ring-white scale-110' : 'opacity-50'
                      }`}
                      aria-label={`Change folder color`}
                    />
                  ))}
                </div>
                {folders.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDelete(folder.id)}
                    className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:text-rose-400 ${theme.textMuted}`}
                    title="Delete folder"
                    aria-label="Delete folder"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
