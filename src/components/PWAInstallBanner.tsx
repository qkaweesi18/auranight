import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Smartphone, Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ThemeConfig } from '../utils/theme';
import { playSound } from '../utils/sound';

interface PWAInstallBannerProps {
  theme: ThemeConfig;
  onOpenSettings?: () => void;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({
  theme,
  onOpenSettings,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  if (isInstalled || isDismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    playSound('commit', true);
    if (isInstallable) {
      await install();
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <div
        className={`px-3.5 py-2.5 rounded-2xl border ${theme.border} ${theme.bgCard} flex items-center justify-between gap-2.5 mb-3 shadow-sm`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className={`text-xs font-bold truncate ${theme.textPrimary}`}>
              Use AuraNotes Offline Anywhere
            </h4>
            <p className={`text-[11px] truncate ${theme.textSecondary}`}>
              Add to your home screen for instant offline access
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 ${theme.accent} hover:opacity-90 whitespace-nowrap cursor-pointer`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isIOS ? 'Add App' : 'Install'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl ${theme.textMuted} ${theme.bgHover} shrink-0`}
            title="Dismiss banner"
            aria-label="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showGuideModal && (
          <div
            onClick={() => setShowGuideModal(false)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className={`w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl border p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 shadow-2xl ${theme.bgCard} ${theme.border}`}
            >
              <div className="w-10 h-1 bg-current opacity-20 rounded-full mx-auto mb-3 sm:hidden" />
              <h3 className={`text-base font-bold mb-2 ${theme.textPrimary}`}>
                Install AuraNotes to Home Screen
              </h3>
              {isIOS ? (
                <p className={`text-xs ${theme.textSecondary} mb-4 leading-relaxed`}>
                  1. Tap the <strong className={theme.textPrimary}>Share</strong> button in Safari.<br />
                  2. Select <strong className="text-emerald-400">Add to Home Screen</strong>.<br />
                  3. AuraNotes opens offline anytime with your notes saved locally.
                </p>
              ) : (
                <p className={`text-xs ${theme.textSecondary} mb-4 leading-relaxed`}>
                  1. Open your phone browser menu (<strong className={theme.textPrimary}>⋮</strong>).<br />
                  2. Tap <strong className="text-emerald-400">Install app</strong> or{' '}
                  <strong className="text-emerald-400">Add to Home screen</strong>.<br />
                  3. You can also export an Android <strong className={theme.textPrimary}>.APK</strong> inside Settings.
                </p>
              )}
              <div className="flex items-center gap-2">
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowGuideModal(false);
                      onOpenSettings();
                    }}
                    className={`flex-1 min-h-[40px] py-2 rounded-xl text-xs font-bold border ${theme.border} ${theme.textPrimary} ${theme.bgHover}`}
                  >
                    Open Settings
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className={`flex-1 min-h-[40px] py-2 rounded-xl text-xs font-bold text-white ${theme.accent}`}
                >
                  Got It
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
