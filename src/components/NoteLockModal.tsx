import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Unlock, X, ShieldCheck } from 'lucide-react';
import { ThemeConfig } from '../utils/theme';
import { getSavedPinHash, hashPinSimple, savePinHash } from '../utils/storage';
import { playSound, triggerHaptic } from '../utils/sound';

interface NoteLockModalProps {
  isOpen: boolean;
  mode: 'unlock' | 'set-pin';
  noteTitle: string;
  onClose: () => void;
  onSuccess: () => void;
  theme: ThemeConfig;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export const NoteLockModal: React.FC<NoteLockModalProps> = ({
  isOpen,
  mode,
  noteTitle,
  onClose,
  onSuccess,
  theme,
  soundEnabled,
  hapticsEnabled,
}) => {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const existingHash = getSavedPinHash();
  const isCreatingFirstPin = !existingHash || mode === 'set-pin';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (pin.length < 4) {
      setError('Enter at least 4 digits for your offline PIN.');
      return;
    }

    if (isCreatingFirstPin && !existingHash) {
      if (pin !== confirmPin) {
        setError('PINs do not match.');
        playSound('delete', soundEnabled);
        return;
      }
      savePinHash(pin);
      playSound('success', soundEnabled);
      triggerHaptic(hapticsEnabled, 20);
      setPin('');
      setConfirmPin('');
      onSuccess();
      return;
    }

    if (existingHash && hashPinSimple(pin) !== existingHash) {
      setError('Incorrect PIN. Please try again.');
      playSound('delete', soundEnabled);
      triggerHaptic(hapticsEnabled, [30, 40]);
      return;
    }

    playSound('success', soundEnabled);
    triggerHaptic(hapticsEnabled, 18);
    setPin('');
    setConfirmPin('');
    onSuccess();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
        className={`w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl border p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 shadow-2xl ${theme.bgCard} ${theme.border}`}
      >
        <div className="w-10 h-1 bg-current opacity-20 rounded-full mx-auto mb-3 sm:hidden" />
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl ${theme.accent} text-white flex items-center justify-center`}>
              {isCreatingFirstPin && !existingHash ? (
                <ShieldCheck className="w-4 h-4" />
              ) : mode === 'unlock' ? (
                <Unlock className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className={`text-sm font-bold ${theme.textPrimary}`}>
                {!existingHash
                  ? 'Create Offline Note PIN'
                  : mode === 'unlock'
                  ? 'Unlock Protected Note'
                  : 'Lock Note with PIN'}
              </h3>
              <p className={`text-[11px] truncate max-w-[200px] ${theme.textSecondary}`}>
                {noteTitle || 'Untitled Note'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl ${theme.bgHover} ${theme.textSecondary}`}
            aria-label="Close PIN modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>
              {!existingHash ? 'New 4–8 Digit Offline PIN' : 'Enter Offline PIN'}
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              autoFocus
              className={`w-full text-center tracking-[0.4em] font-mono text-lg px-3 py-2.5 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none`}
            />
          </div>

          {!existingHash && (
            <div>
              <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>
                Confirm PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={8}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                className={`w-full text-center tracking-[0.4em] font-mono text-lg px-3 py-2.5 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none`}
              />
            </div>
          )}

          {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold border ${theme.border} ${theme.textSecondary} ${theme.bgHover}`}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`flex-1 min-h-[42px] rounded-xl text-xs font-bold text-white ${theme.accent}`}
            >
              {!existingHash ? 'Save PIN & Lock' : mode === 'unlock' ? 'Unlock' : 'Lock Note'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
