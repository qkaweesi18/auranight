import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  GitBranch,
  Smartphone,
  Download,
  Package,
  ArrowRight,
  Check,
  ShieldCheck,
  History,
  WifiOff,
} from 'lucide-react';
import { ThemeConfig } from '../utils/theme';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { playSound, triggerHaptic } from '../utils/sound';

interface LaunchSetupModalProps {
  isOpen: boolean;
  initialEnableGitHistory: boolean;
  onLaunch: (enableGitHistory: boolean) => void;
  onOpenApkBuilder: () => void;
  theme: ThemeConfig;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export const LaunchSetupModal: React.FC<LaunchSetupModalProps> = ({
  isOpen,
  initialEnableGitHistory,
  onLaunch,
  onOpenApkBuilder,
  theme,
  soundEnabled,
  hapticsEnabled,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [enableHistory, setEnableHistory] = useState(initialEnableGitHistory);
  const [showManualGuide, setShowManualGuide] = useState(false);

  if (!isOpen) return null;

  const handleToggleHistory = () => {
    const next = !enableHistory;
    setEnableHistory(next);
    playSound('tap', soundEnabled);
    triggerHaptic(hapticsEnabled, 12);
  };

  const handleInstallClick = async () => {
    playSound('commit', soundEnabled);
    if (isInstallable) {
      await install();
    } else {
      setShowManualGuide((prev) => !prev);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden my-auto ${theme.bgCard} ${theme.border}`}
      >
        {/* Top App Identity */}
        <div className={`p-5 sm:p-6 border-b ${theme.border}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className={`text-xl sm:text-2xl font-extrabold tracking-tight ${theme.textPrimary}`}>
                Welcome to AuraNotes
              </h1>
              <p className={`text-xs sm:text-sm mt-1 ${theme.textSecondary}`}>
                Configure your offline workspace before launching
              </p>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border ${theme.border} ${theme.bgApp} flex items-center gap-1.5 text-xs font-medium ${theme.textSecondary}`}>
              <WifiOff className="w-3.5 h-3.5 text-emerald-400" />
              <span>Offline Ready</span>
            </div>
          </div>
        </div>

        {/* Setup Controls */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* 1. ROBUST GITHUB LIVE HISTORY SETTING (Asked right before launching!) */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              enableHistory
                ? 'border-emerald-500/70 bg-emerald-950/20'
                : `${theme.border} ${theme.bgApp}`
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    enableHistory
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-neutral-800 text-neutral-400'
                  }`}
                >
                  <GitBranch className="w-5 h-5" />
                </div>
                <div>
                  <h2 className={`text-sm font-bold ${theme.textPrimary}`}>
                    Enable Robust GitHub History?
                  </h2>
                  <p className={`text-xs mt-1 leading-relaxed ${theme.textSecondary}`}>
                    Automatically record every note creation, added text, and deleted text with exact timestamps —{' '}
                    <strong className={theme.textPrimary}>even if you do not save the note</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={enableHistory}
                onClick={handleToggleHistory}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  enableHistory
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                }`}
              >
                {enableHistory && <Check className="w-3.5 h-3.5" />}
                <span>{enableHistory ? 'Enabled' : 'Disabled'}</span>
              </button>
            </div>

            {/* Live GitHub-Style Diff Preview */}
            <div className="mt-3 rounded-xl overflow-hidden border border-neutral-800 bg-black/50 font-mono text-[11px]">
              <div className="px-2.5 py-1 bg-emerald-950/40 text-emerald-300 flex items-center justify-between">
                <span>+ Added text recorded live</span>
                <span className="text-[10px] text-neutral-500">Auto-logged</span>
              </div>
              <div className="px-2.5 py-1 bg-rose-950/40 text-rose-300 flex items-center justify-between">
                <span className="line-through">- Deleted text recorded live</span>
                <span className="text-[10px] text-neutral-500">Exact time</span>
              </div>
            </div>
          </div>

          {/* 2. INSTALL TO HOME SCREEN & ANDROID APK EXPORT */}
          <div className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-sky-500/15 text-sky-400 shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h2 className={`text-sm font-bold ${theme.textPrimary}`}>
                  Install to Home Screen & Android APK
                </h2>
                <p className={`text-xs mt-1 leading-relaxed ${theme.textSecondary}`}>
                  Install to your home screen to replace the system notes app with full offline support, or compile an Android APK package.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {!isInstalled ? (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-bold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-2 transition-all cursor-pointer`}
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>Install to Home Screen</span>
                </button>
              ) : (
                <div className="min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-950/40 border border-emerald-800/50 text-emerald-300 flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Installed on Device</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  playSound('tap', soundEnabled);
                  onOpenApkBuilder();
                }}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-bold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-2 transition-all cursor-pointer`}
              >
                <Package className="w-4 h-4 text-sky-400" />
                <span>Create APK File</span>
              </button>
            </div>

            {showManualGuide && (
              <div className={`p-3 rounded-xl border ${theme.border} ${theme.bgCard} text-xs ${theme.textSecondary} space-y-1`}>
                {isIOS ? (
                  <p>Tap Safari&apos;s <strong className={theme.textPrimary}>Share</strong> button, then select <strong className="text-emerald-400">Add to Home Screen</strong>.</p>
                ) : (
                  <p>In Chrome on Android, open the <strong className={theme.textPrimary}>⋮</strong> menu and tap <strong className="text-emerald-400">Install app</strong> or <strong className="text-emerald-400">Add to Home screen</strong>.</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer CTA */}
        <div className={`p-5 sm:p-6 pt-2 flex flex-col gap-2`}>
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => {
              playSound('success', soundEnabled);
              triggerHaptic(hapticsEnabled, [15, 25]);
              onLaunch(enableHistory);
            }}
            className={`w-full min-h-[48px] px-5 py-3 rounded-2xl text-sm font-bold text-white flex items-center justify-center gap-2 ${theme.accent} shadow-lg hover:opacity-95 transition-all cursor-pointer`}
          >
            <History className="w-4 h-4" />
            <span>Launch AuraNotes</span>
            <ArrowRight className="w-4 h-4" />
          </motion.button>
          <p className={`text-center text-[11px] ${theme.textMuted}`}>
            No account or sign-in required · Change anytime in Settings
          </p>
        </div>
      </motion.div>
    </div>
  );
};
