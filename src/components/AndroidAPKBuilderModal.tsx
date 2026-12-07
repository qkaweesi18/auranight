import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Smartphone,
  Download,
  Package,
  Terminal,
  Copy,
  Check,
  ShieldCheck,
  WifiOff,
  FileArchive,
  Play,
  Loader2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  GitBranch,
  ExternalLink,
} from 'lucide-react';
import { ThemeConfig } from '../utils/theme';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { copyTextReliable, exportTextFile, triggerReliableBlobDownload } from '../utils/exportShare';
import { playSound, triggerHaptic } from '../utils/sound';

export type ApkBuilderTab = 'apk' | 'github' | 'project' | 'webapk';

interface AndroidAPKBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeConfig;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  initialTab?: ApkBuilderTab;
}

interface ApkStatusResponse {
  devUrl: string;
  sharedUrl: string;
  sharedUrlReady: boolean;
  statusReason: string;
}

export const AndroidAPKBuilderModal: React.FC<AndroidAPKBuilderModalProps> = ({
  isOpen,
  onClose,
  theme,
  soundEnabled,
  hapticsEnabled,
  initialTab = 'apk',
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [activeMethod, setActiveMethod] = useState<ApkBuilderTab>(initialTab);
  const [compileMode, setCompileMode] = useState<'offline' | 'twa'>('offline');
  const [buildType, setBuildType] = useState<'release' | 'debug'>('release');
  const [workflowYaml, setWorkflowYaml] = useState<string>('');
  const [isLoadingYaml, setIsLoadingYaml] = useState(false);
  const [appName, setAppName] = useState('AuraNotes');
  const [packageId, setPackageId] = useState('com.auranotes.notes');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('1');
  const [targetUrl, setTargetUrl] = useState(
    'https://ais-pre-7gw3fusq62jtuylsbf4sfg-61793349261.europe-west1.run.app'
  );
  const [statusInfo, setStatusInfo] = useState<ApkStatusResponse | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const [compileMessage, setCompileMessage] = useState<string | null>(null);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);

  const checkStatus = useCallback(async () => {
    setIsCheckingStatus(true);
    try {
      const res = await fetch('/api/apk/status');
      if (res.ok) {
        const data: ApkStatusResponse = await res.json();
        setStatusInfo(data);
        if (data.sharedUrl) {
          setTargetUrl(data.sharedUrl);
        }
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setIsCheckingStatus(false);
    }
  }, []);

  const fetchWorkflowYaml = useCallback(async (name: string, ver: string) => {
    setIsLoadingYaml(true);
    try {
      const params = new URLSearchParams({
        appName: name || 'AuraNotes',
        versionName: ver || '1.0.0',
      });
      const res = await fetch(`/api/apk/github-workflow?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.yaml) setWorkflowYaml(data.yaml);
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setIsLoadingYaml(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActiveMethod(initialTab);
      checkStatus();
      fetchWorkflowYaml(appName, versionName);
      setCompileError(null);
      setCompileMessage(null);
    }
  }, [isOpen, initialTab, checkStatus, fetchWorkflowYaml, appName, versionName]);

  if (!isOpen) return null;

  const cleanOrigin = targetUrl.replace(/\/$/, '');
  const manifestUrl = `${cleanOrigin}/manifest.webmanifest`;
  const bubblewrapCommand = `npx @bubblewrap/cli init --manifest="${manifestUrl}" && npx @bubblewrap/cli build`;
  const capacitorCommands = `npm install && npm run build && npm install @capacitor/core @capacitor/cli @capacitor/android && npx cap add android && cd android && ./gradlew assembleDebug`;

  const copyText = async (key: string, value: string) => {
    const ok = await copyTextReliable(value);
    if (ok) {
      setCopiedKey(key);
      playSound('tap', soundEnabled);
      triggerHaptic(hapticsEnabled, 12);
      setTimeout(() => setCopiedKey(null), 2000);
    } else {
      setCompileError('Clipboard copy unavailable in this browser view.');
    }
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    triggerReliableBlobDownload(blob, filename);
  };

  const handleCompileRealApk = async (format: 'apk' | 'bundle' = 'apk') => {
    setIsCompiling(true);
    setCompileError(null);
    setCompileMessage(
      format === 'apk'
        ? 'Compiling signed Android .apk package...'
        : 'Building Android .apk + .aab + signing keystore bundle...'
    );
    playSound('tap', soundEnabled);

    try {
      const res = await fetch('/api/apk/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: compileMode,
          buildType,
          targetUrl,
          appName,
          packageId,
          versionName,
          versionCode: Number(versionCode) || 1,
          format,
        }),
      });

      if (!res.ok) {
        let msg = `Compilation failed (HTTP ${res.status})`;
        try {
          const errData = await res.json();
          if (errData.message) msg = errData.message;
        } catch {
          // ignore
        }
        setCompileError(msg);
        setCompileMessage(null);
        playSound('delete', soundEnabled);
        return;
      }

      const blob = await res.blob();
      const safeName = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'auranotes';
      const suffix = buildType === 'debug' ? 'debug' : 'release-signed';
      const filename =
        format === 'apk'
          ? `${safeName}-${versionName}-${suffix}.apk`
          : `${safeName}-${versionName}-${buildType}-android-bundle.zip`;

      triggerBlobDownload(blob, filename);
      setCompileMessage(`Downloaded ${filename}! Ready to install on Android.`);
      playSound('success', soundEnabled);
      triggerHaptic(hapticsEnabled, [25, 35]);
    } catch (err) {
      setCompileError(err instanceof Error ? err.message : 'Network error during APK build.');
      setCompileMessage(null);
    } finally {
      setIsCompiling(false);
    }
  };

  const handleDownloadProjectZip = async () => {
    setIsDownloadingZip(true);
    setCompileError(null);
    playSound('commit', soundEnabled);
    triggerHaptic(hapticsEnabled, [20, 30]);

    try {
      const params = new URLSearchParams({
        appName,
        packageId,
        versionName,
        versionCode,
        targetUrl,
      });
      const res = await fetch(`/api/apk/project-zip?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`Failed to package project ZIP (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const safeName = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'auranotes';
      triggerBlobDownload(blob, `${safeName}-full-android-apk-project.zip`);
      setCompileMessage('Downloaded full offline project & Capacitor APK builder (.zip)!');
      playSound('success', soundEnabled);
    } catch (err) {
      setCompileError(err instanceof Error ? err.message : 'Failed to download project ZIP.');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const handleDownloadWorkflowYml = async () => {
    playSound('commit', soundEnabled);
    triggerHaptic(hapticsEnabled, 14);
    try {
      const params = new URLSearchParams({
        appName,
        versionName,
        download: '1',
      });
      const res = await fetch(`/api/apk/github-workflow?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch workflow file');
      const ymlText = await res.text();
      exportTextFile('build-apk.yml', 'text/yaml', ymlText);
      setCompileMessage('Exported build-apk.yml (.github/workflows/build-apk.yml)!');
      playSound('success', soundEnabled);
    } catch (err) {
      setCompileError(err instanceof Error ? err.message : 'Failed to download build-apk.yml.');
    }
  };

  const gitPushCommands = `git init
git add .
git commit -m "Build ${appName} Android APK"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/${appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'auranotes'}.git
git push -u origin main`;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 14 }}
        transition={{ duration: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className={`w-full max-w-2xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden ${theme.bgCard} ${theme.border}`}
      >
        <div className="w-10 h-1 bg-current opacity-20 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
        {/* Header */}
        <div className={`p-4 border-b flex items-center justify-between ${theme.border}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl ${theme.accent} text-white flex items-center justify-center shrink-0`}>
              <Package className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className={`text-base sm:text-lg font-bold truncate ${theme.textPrimary}`}>
                Dashboard Android APK Compiler
              </h2>
              <p className={`text-xs truncate ${theme.textSecondary}`}>
                Compile a signed .apk or export the full APK build bundle
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl shrink-0 ${theme.bgHover} ${theme.textSecondary}`}
            aria-label="Close APK builder"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto aura-scroll p-4 sm:p-5 space-y-5">
          {/* App Identity / Package Configuration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={`block text-xs font-semibold mb-1 ${theme.textSecondary}`}>
                Android App Name
              </label>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className={`w-full text-xs px-3 py-2.5 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none focus:ring-1 focus:ring-emerald-500`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${theme.textSecondary}`}>
                Package ID (Application ID)
              </label>
              <input
                type="text"
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className={`w-full text-xs font-mono px-3 py-2.5 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none focus:ring-1 focus:ring-emerald-500`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${theme.textSecondary}`}>
                Version Name
              </label>
              <input
                type="text"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                className={`w-full text-xs font-mono px-3 py-2.5 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none focus:ring-1 focus:ring-emerald-500`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${theme.textSecondary}`}>
                Version Code
              </label>
              <input
                type="number"
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                className={`w-full text-xs font-mono px-3 py-2.5 rounded-xl border ${theme.border} ${theme.bgInput} ${theme.textPrimary} focus:outline-none focus:ring-1 focus:ring-emerald-500`}
              />
            </div>
          </div>

          {/* Method Switcher */}
          <div className={`grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl border ${theme.border} ${theme.bgApp}`}>
            {[
              { id: 'apk', label: 'Compile .APK' },
              { id: 'github', label: 'GitHub APK' },
              { id: 'project', label: 'Full Project .ZIP' },
              { id: 'webapk', label: 'Phone WebAPK' },
            ].map((tab) => {
              const active = activeMethod === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveMethod(tab.id as ApkBuilderTab);
                    playSound('tap', soundEnabled);
                  }}
                  className={`min-h-[40px] px-2 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap truncate ${
                    active
                      ? `${theme.accent} text-white shadow-sm`
                      : `${theme.textSecondary} ${theme.bgHover}`
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Status Feedback Banner */}
          {compileMessage && (
            <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-700/60 text-emerald-300 text-xs flex items-center gap-2">
              {isCompiling ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{compileMessage}</span>
            </div>
          )}

          {compileError && (
            <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-700/60 text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-rose-300">Cloud .APK build notice</p>
                <p className="leading-relaxed">{compileError}</p>
              </div>
            </div>
          )}

          {/* TAB 1: Direct Dashboard .APK Compiler */}
          {activeMethod === 'apk' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className={`text-xs font-bold ${theme.textPrimary}`}>
                      APK Packaging Engine
                    </span>
                    <p className={`text-[11px] ${theme.textSecondary}`}>
                      {compileMode === 'offline'
                        ? 'Bundles your entire notes app into a standalone signed offline .apk right now.'
                        : 'Wraps your published HTTPS URL via PWABuilder CloudAPK (requires public URL).'}
                    </p>
                  </div>

                  <div className={`inline-flex p-0.5 rounded-lg border ${theme.border} ${theme.bgCard}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setCompileMode('offline');
                        setCompileError(null);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                        compileMode === 'offline'
                          ? `${theme.accent} text-white`
                          : theme.textSecondary
                      }`}
                    >
                      Offline APK (Instant)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCompileMode('twa');
                        setCompileError(null);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                        compileMode === 'twa'
                          ? `${theme.accent} text-white`
                          : theme.textSecondary
                      }`}
                    >
                      Cloud TWA URL
                    </button>
                  </div>
                </div>

                {compileMode === 'offline' ? (
                  <div className="space-y-3">
                    <div className={`p-2.5 rounded-xl border ${theme.border} ${theme.bgCard} flex flex-wrap items-center justify-between gap-2`}>
                      <div>
                        <span className={`text-xs font-semibold block ${theme.textPrimary}`}>
                          Android Build Variant
                        </span>
                        <span className={`text-[11px] ${theme.textSecondary}`}>
                          {buildType === 'release'
                            ? 'Signed Release APK (v1/v2/v3 keystore, production flags)'
                            : 'Debug APK (android:debuggable="true" for ADB & testing)'}
                        </span>
                      </div>
                      <div className={`inline-flex p-0.5 rounded-lg border ${theme.border} ${theme.bgApp}`}>
                        <button
                          type="button"
                          onClick={() => setBuildType('release')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                            buildType === 'release'
                              ? `${theme.accent} text-white`
                              : theme.textSecondary
                          }`}
                        >
                          Signed Release
                        </button>
                        <button
                          type="button"
                          onClick={() => setBuildType('debug')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                            buildType === 'debug'
                              ? `${theme.accent} text-white`
                              : theme.textSecondary
                          }`}
                        >
                          Debug APK
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className={`p-2.5 rounded-xl border ${theme.border} ${theme.bgCard} flex items-center gap-2`}>
                        <WifiOff className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className={theme.textPrimary}>Works 100% offline — zero publishing needed</span>
                      </div>
                      <div className={`p-2.5 rounded-xl border ${theme.border} ${theme.bgCard} flex items-center gap-2`}>
                        <ShieldCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span className={theme.textPrimary}>v1/v2/v3 apksigner signed &amp; zipaligned</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-semibold ${theme.textPrimary}`}>
                        Public App URL for TWA
                      </span>
                      <button
                        type="button"
                        onClick={checkStatus}
                        disabled={isCheckingStatus}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${theme.border} ${theme.bgCard} ${theme.textSecondary} flex items-center gap-1`}
                      >
                        <RefreshCw className={`w-3 h-3 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                        <span>Check URL</span>
                      </button>
                    </div>

                    <input
                      type="url"
                      value={targetUrl}
                      onChange={(e) => setTargetUrl(e.target.value)}
                      placeholder="https://ais-pre-..."
                      className={`w-full text-xs font-mono px-3 py-2.5 rounded-xl border ${theme.border} ${theme.bgCard} ${theme.textPrimary} focus:outline-none focus:ring-1 focus:ring-emerald-500`}
                    />

                    {statusInfo && (
                      <p
                        className={`text-[11px] leading-relaxed ${
                          statusInfo.sharedUrlReady ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {statusInfo.sharedUrlReady
                          ? 'Public manifest verified! Ready to compile a Cloud TWA .apk.'
                          : statusInfo.statusReason ||
                            'Click Share / Publish in AI Studio first, or switch back to Offline APK (Instant).'}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isCompiling}
                    onClick={() => handleCompileRealApk('apk')}
                    className={`min-h-[48px] px-4 py-3 rounded-xl text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2 ${theme.accent} hover:opacity-90 transition-all shadow-md cursor-pointer disabled:opacity-60`}
                  >
                    {isCompiling ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>{isCompiling ? 'Compiling Signed .APK...' : 'Compile & Download .APK'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isCompiling}
                    onClick={() => handleCompileRealApk('bundle')}
                    className={`min-h-[48px] px-4 py-3 rounded-xl text-xs font-bold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60`}
                  >
                    <Package className="w-4 h-4 text-sky-400" />
                    <span>Download .APK Bundle (.zip)</span>
                  </button>
                </div>

                {compileMode === 'offline' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <span className={theme.textMuted}>
                      Includes latest offline app build, themes, poems &amp; reminder bridge.
                    </span>
                    <a
                      href={`/api/apk/download?buildType=${buildType}&appName=${encodeURIComponent(
                        appName || 'AuraNotes'
                      )}&packageId=${encodeURIComponent(
                        packageId || 'com.auranotes.notes'
                      )}&versionName=${encodeURIComponent(
                        versionName || '1.0.0'
                      )}&versionCode=${encodeURIComponent(versionCode || '1')}`}
                      download={`${(appName || 'auranotes')
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')}-${versionName || '1.0.0'}-${
                        buildType === 'debug' ? 'debug' : 'release-signed'
                      }.apk`}
                      className="font-semibold text-emerald-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      <span>Direct .APK link</span>
                    </a>
                  </div>
                )}
              </div>

              <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold flex items-center gap-1.5 ${theme.textPrimary}`}>
                    <Terminal className="w-3.5 h-3.5 text-sky-400" />
                    Google Bubblewrap TWA CLI
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('bubblewrap', bubblewrapCommand)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgCard} ${theme.textSecondary} flex items-center gap-1`}
                  >
                    {copiedKey === 'bubblewrap' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'bubblewrap' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-sky-300 bg-black/40 p-2.5 rounded-lg overflow-x-auto whitespace-pre-wrap break-all">
                  {bubblewrapCommand}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 2: GitHub Actions Cloud APK Builder */}
          {activeMethod === 'github' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
                    <GitBranch className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className={`text-sm font-bold ${theme.textPrimary}`}>
                      GitHub Actions Cloud APK Compiler (Free, Zero Local SDK)
                    </h3>
                    <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                      GitHub compiles a standalone offline <span className="font-mono text-emerald-400">.apk</span> in the cloud using Java 21 + Android SDK + Capacitor—even while your preview URL is private.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isDownloadingZip}
                    onClick={handleDownloadProjectZip}
                    className={`min-h-[48px] px-4 py-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 ${theme.accent} hover:opacity-90 transition-all shadow-md cursor-pointer disabled:opacity-60`}
                  >
                    {isDownloadingZip ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileArchive className="w-4 h-4" />
                    )}
                    <span>
                      {isDownloadingZip
                        ? 'Packaging GitHub Repo...'
                        : '1. Download GitHub-Ready Repo (.zip)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadWorkflowYml}
                    className={`min-h-[48px] px-4 py-3 rounded-xl text-xs font-bold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} flex items-center justify-center gap-2 transition-all cursor-pointer`}
                  >
                    <Download className="w-4 h-4 text-sky-400" />
                    <span>Download build-apk.yml</span>
                  </button>
                </div>

                <div className={`p-3 rounded-xl border ${theme.border} ${theme.bgCard} text-xs space-y-1.5 ${theme.textSecondary}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`font-semibold ${theme.textPrimary}`}>3 Quick Steps to Get Your .APK on Phone:</p>
                    <a
                      href="https://github.com/new"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:underline"
                    >
                      <span>Create Repo</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <p>1. Download the <strong className={theme.textPrimary}>GitHub-Ready Repo (.zip)</strong> above (it already includes <span className="font-mono text-emerald-400">.github/workflows/build-apk.yml</span>) and unzip it.</p>
                  <p>2. Push it to your GitHub repository (or create <span className="font-mono">.github/workflows/build-apk.yml</span> via GitHub &rarr; Add file &rarr; Create new file).</p>
                  <p>3. Open the <strong className={theme.textPrimary}>Actions</strong> tab on GitHub &rarr; click <strong className="text-emerald-400">Build {appName} Android APK</strong> &rarr; download the <strong className={theme.textPrimary}>Artifacts</strong> zip containing your <span className="font-mono">.apk</span>.</p>
                </div>
              </div>

              {/* Push Script */}
              <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold flex items-center gap-1.5 ${theme.textPrimary}`}>
                    <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                    Git Push Commands (Run Inside Unzipped Folder)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('gitpush', gitPushCommands)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgCard} ${theme.textSecondary} flex items-center gap-1`}
                  >
                    {copiedKey === 'gitpush' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'gitpush' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-emerald-300 bg-black/40 p-2.5 rounded-lg overflow-x-auto whitespace-pre-wrap">
                  {gitPushCommands}
                </pre>
              </div>

              {/* Live .github/workflows/build-apk.yml Preview */}
              <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold flex items-center gap-1.5 ${theme.textPrimary}`}>
                    <GitBranch className="w-3.5 h-3.5 text-sky-400" />
                    .github/workflows/build-apk.yml
                  </span>
                  <button
                    type="button"
                    disabled={!workflowYaml}
                    onClick={() => copyText('workflowyaml', workflowYaml)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgCard} ${theme.textSecondary} flex items-center gap-1 disabled:opacity-50`}
                  >
                    {copiedKey === 'workflowyaml' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'workflowyaml' ? 'Copied YAML' : 'Copy YAML'}</span>
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-sky-300 bg-black/40 p-2.5 rounded-lg overflow-x-auto max-h-56 whitespace-pre">
                  {isLoadingYaml ? 'Generating workflow YAML...' : workflowYaml}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 3: Full Offline Project + Capacitor APK Kit (.zip) */}
          {activeMethod === 'project' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-3`}>
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
                    <FileArchive className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className={`text-sm font-bold ${theme.textPrimary}`}>
                      Download Complete Offline Project &amp; APK Compiler (.zip)
                    </h3>
                    <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                      Packages the entire AuraNotes app source, production web bundle, Capacitor &amp; AndroidManifest templates, local <span className="font-mono">build-apk.sh</span> script, and GitHub Actions APK compiler workflow into a single zip.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isDownloadingZip}
                  onClick={handleDownloadProjectZip}
                  className={`w-full min-h-[48px] px-4 py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 ${theme.accent} hover:opacity-90 transition-all shadow-md cursor-pointer disabled:opacity-60`}
                >
                  {isDownloadingZip ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {isDownloadingZip
                      ? 'Packaging Complete Project ZIP...'
                      : 'Download Complete Project + APK Kit (.zip)'}
                  </span>
                </button>
              </div>

              <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgApp} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold flex items-center gap-1.5 ${theme.textPrimary}`}>
                    <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                    Local Capacitor APK Compile Command
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('cap', capacitorCommands)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgCard} ${theme.textSecondary} flex items-center gap-1`}
                  >
                    {copiedKey === 'cap' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'cap' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-emerald-300 bg-black/40 p-2.5 rounded-lg overflow-x-auto whitespace-pre-wrap break-all">
                  {capacitorCommands}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 3: Instant Phone WebAPK Install */}
          {activeMethod === 'webapk' && (
            <div className={`p-4 rounded-2xl border ${theme.border} ${theme.bgApp} space-y-4`}>
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className={`text-sm font-bold ${theme.textPrimary}`}>
                    Instant Chrome WebAPK Installation on Android
                  </h3>
                  <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                    Install to your home screen to replace the system notes app with full offline support. Android Chrome wraps AuraNotes directly into a standalone WebAPK on your phone.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className={`p-3 rounded-xl border ${theme.border} ${theme.bgCard} flex items-center gap-2`}>
                  <WifiOff className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className={theme.textPrimary}>Works 100% offline with cached storage</span>
                </div>
                <div className={`p-3 rounded-xl border ${theme.border} ${theme.bgCard} flex items-center gap-2`}>
                  <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className={theme.textPrimary}>Zero sign-in or Play Store required</span>
                </div>
              </div>

              {isInstalled ? (
                <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-700/50 text-emerald-300 text-xs font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>AuraNotes is already installed in standalone Android mode!</span>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    playSound('commit', soundEnabled);
                    await install();
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 ${theme.accent} hover:opacity-90 shadow-md`}
                >
                  <Play className="w-4 h-4" />
                  <span>Install WebAPK to Home Screen Now</span>
                </button>
              ) : (
                <div className={`p-3.5 rounded-xl border ${theme.border} ${theme.bgCard} text-xs space-y-1.5 ${theme.textSecondary}`}>
                  <p className={`font-semibold ${theme.textPrimary}`}>
                    On your Android device in Chrome:
                  </p>
                  <p>1. Open the browser menu (<strong className={theme.textPrimary}>⋮</strong>) at the top right.</p>
                  <p>2. Tap <strong className="text-emerald-400">Install app</strong> or <strong className="text-emerald-400">Add to Home screen</strong>.</p>
                  <p>3. Confirm <strong className={theme.textPrimary}>Install</strong> — AuraNotes installs into your App Drawer immediately.</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3 border-t flex items-center justify-end ${theme.border} ${theme.bgApp}`}>
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold border ${theme.border} ${theme.bgCard} ${theme.textPrimary} ${theme.bgHover} transition-colors`}
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>
  );
};
