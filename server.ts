import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { compileOfflineSignedApk } from './apk-builder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const CLOUD_APK_ENDPOINT = 'https://pwabuilder-cloudapk.azurewebsites.net/generateAppPackage';

function isPrivateOrDisallowedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 127 ||
      a === 10 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function getDerivedUrls(reqHost?: string) {
  const envAppUrl = process.env.APP_URL?.trim();
  let devUrl = envAppUrl || '';
  if (!devUrl && reqHost && !reqHost.includes('localhost') && !reqHost.startsWith('127.')) {
    devUrl = `https://${reqHost}`;
  }

  let sharedUrl = '';
  if (devUrl.includes('ais-dev-')) {
    sharedUrl = devUrl.replace('ais-dev-', 'ais-pre-');
  } else if (devUrl.includes('ais-pre-')) {
    sharedUrl = devUrl;
  } else {
    sharedUrl = devUrl;
  }

  return { devUrl, sharedUrl };
}

async function checkPublicManifest(baseUrl: string): Promise<{
  reachable: boolean;
  status: number;
  reason?: string;
}> {
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== 'https:' || isPrivateOrDisallowedHost(parsed.hostname)) {
      return {
        reachable: false,
        status: 400,
        reason: 'A public HTTPS URL is required to compile a signed cloud APK.',
      };
    }

    const manifestUrl = `${parsed.origin}/manifest.webmanifest`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(manifestUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.status >= 300 && res.status < 400) {
      return {
        reachable: false,
        status: res.status,
        reason:
          'This private dev URL requires browser login. Publish/Share your app first or paste your public HTTPS app URL.',
      };
    }

    if (!res.ok) {
      return {
        reachable: false,
        status: res.status,
        reason:
          res.status === 404
            ? 'The Shared App URL is not published yet (404). Click Share/Deploy in AI Studio first, or download the Complete APK Project (.zip) below.'
            : `Manifest returned HTTP ${res.status}.`,
      };
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('json') && !contentType.includes('manifest')) {
      return {
        reachable: false,
        status: 422,
        reason: 'Manifest endpoint did not return JSON.',
      };
    }

    return { reachable: true, status: 200 };
  } catch (err) {
    return {
      reachable: false,
      status: 502,
      reason: err instanceof Error ? err.message : 'Unable to reach manifest URL.',
    };
  }
}

function addDirectoryToZip(zip: JSZip, rootDir: string, zipPrefix: string, excludes: Set<string>) {
  if (!fs.existsSync(rootDir)) return;
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  for (const entry of entries) {
    if (excludes.has(entry.name)) continue;
    if (entry.name.startsWith('.env')) continue;
    const fullPath = path.join(rootDir, entry.name);
    const relPath = zipPrefix ? `${zipPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      addDirectoryToZip(zip, fullPath, relPath, excludes);
    } else if (entry.isFile()) {
      zip.file(relPath, fs.readFileSync(fullPath));
    }
  }
}

function buildGithubActionsWorkflowYaml(appName: string, versionName: string): string {
  const safeFileBase = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'auranotes';
  const cleanVersion = versionName.replace(/[^a-zA-Z0-9._-]/g, '') || '1.0.0';
  return `name: Build ${appName} Android APK

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

permissions:
  contents: read

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Setup Java 21
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '21'

      - name: Setup Android SDK
        uses: android-actions/setup-android@v3

      - name: Install dependencies & build web bundle
        run: |
          npm install
          npm run build

      - name: Generate Android project & sync Capacitor
        run: |
          npm install @capacitor/core @capacitor/cli @capacitor/android
          if [ ! -d "android" ]; then
            npx cap add android
          fi
          if [ -f "android-template/AndroidManifest.xml" ]; then
            cp android-template/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
          fi
          npx cap sync android

      - name: Compile Android Debug APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleDebug
          mkdir -p ../apk-output
          cp app/build/outputs/apk/debug/app-debug.apk ../${safeFileBase}-${cleanVersion}.apk
          cp app/build/outputs/apk/debug/app-debug.apk ../apk-output/${safeFileBase}-${cleanVersion}.apk

      - name: Upload compiled APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${safeFileBase}-${cleanVersion}-apk
          path: apk-output/${safeFileBase}-${cleanVersion}.apk
`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Check live APK readiness (dev vs shared URL)
  app.get('/api/apk/status', async (req, res) => {
    const reqHost = req.get('host');
    const { devUrl, sharedUrl } = getDerivedUrls(reqHost);
    let sharedUrlReady = false;
    let statusReason = '';

    if (sharedUrl) {
      const check = await checkPublicManifest(sharedUrl);
      sharedUrlReady = check.reachable;
      statusReason = check.reason || '';
    }

    res.json({
      devUrl,
      sharedUrl,
      sharedUrlReady,
      statusReason,
    });
  });

  // Direct GET download route for compiled offline signed .APK
  app.get('/api/apk/download', async (req, res) => {
    try {
      const cleanBuildType: 'debug' | 'release' =
        req.query.buildType === 'debug' ? 'debug' : 'release';
      const cleanAppName =
        String(req.query.appName || 'AuraNotes').trim().slice(0, 40) || 'AuraNotes';
      const rawPkg = String(req.query.packageId || 'com.auranotes.notes').trim();
      const cleanPkg = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(rawPkg)
        ? rawPkg
        : 'com.auranotes.notes';
      const rawVer = String(req.query.versionName || '1.0.0').trim();
      const cleanVersion = /^\d+\.\d+\.\d+(\.\d+)?$/.test(rawVer) ? rawVer : '1.0.0';
      const cleanVersionCode = Math.max(
        1,
        Number.parseInt(String(req.query.versionCode || '1'), 10) || 1
      );
      const safeFileBase =
        cleanAppName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'auranotes';
      const apkSuffix = cleanBuildType === 'debug' ? 'debug' : 'release-signed';

      const apkBuffer = await compileOfflineSignedApk({
        projectRoot: __dirname,
        appName: cleanAppName,
        packageId: cleanPkg,
        versionName: cleanVersion,
        versionCode: cleanVersionCode,
        buildType: cleanBuildType,
      });

      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeFileBase}-${cleanVersion}-${apkSuffix}.apk"`
      );
      res.send(apkBuffer);
    } catch (err) {
      res.status(500).json({
        errorCode: 'SERVER_ERROR',
        message: err instanceof Error ? err.message : 'Failed to build offline APK.',
      });
    }
  });

  // 2. Compile & download real signed Android .APK (Offline Native APK by default, or Cloud TWA)
  app.post('/api/apk/compile', async (req, res) => {
    try {
      const {
        mode = 'offline',
        buildType = 'release',
        targetUrl,
        appName = 'AuraNotes',
        packageId = 'com.auranotes.notes',
        versionName = '1.0.0',
        versionCode = 1,
        format = 'apk',
      } = req.body || {};

      const cleanBuildType: 'debug' | 'release' = buildType === 'debug' ? 'debug' : 'release';
      const cleanAppName = String(appName).trim().slice(0, 40) || 'AuraNotes';
      const cleanPkg = String(packageId).trim();
      if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(cleanPkg)) {
        res.status(400).json({
          errorCode: 'INVALID_PACKAGE_ID',
          message: 'Package ID must look like com.auranotes.notes',
        });
        return;
      }

      const cleanVersion = /^\d+\.\d+\.\d+(\.\d+)?$/.test(String(versionName).trim())
        ? String(versionName).trim()
        : '1.0.0';
      const cleanVersionCode = Math.max(1, Number.parseInt(String(versionCode), 10) || 1);
      const safeFileBase = cleanAppName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'auranotes';
      const apkSuffix = cleanBuildType === 'debug' ? 'debug' : 'release-signed';

      if (mode !== 'twa') {
        const apkBuffer = await compileOfflineSignedApk({
          projectRoot: __dirname,
          appName: cleanAppName,
          packageId: cleanPkg,
          versionName: cleanVersion,
          versionCode: cleanVersionCode,
          buildType: cleanBuildType,
        });

        if (format === 'bundle') {
          const bundleZip = new JSZip();
          bundleZip.file(`${safeFileBase}-${cleanVersion}-${apkSuffix}.apk`, apkBuffer);
          bundleZip.file(
            'INSTALL-ANDROID.txt',
            `${cleanAppName} (${cleanPkg}) v${cleanVersion} [${cleanBuildType.toUpperCase()}]\n\n1. Copy ${safeFileBase}-${cleanVersion}-${apkSuffix}.apk to your Android phone.\n2. Tap the .apk file in Files / Downloads.\n3. Allow "Install unknown apps" if prompted and tap Install.\n4. Everything runs 100% offline with local note storage & GitHub history.\n`
          );
          const zipOut = await bundleZip.generateAsync({ type: 'nodebuffer' });
          res.setHeader('Content-Type', 'application/zip');
          res.setHeader(
            'Content-Disposition',
            `attachment; filename="${safeFileBase}-${cleanVersion}-${cleanBuildType}-android-bundle.zip"`
          );
          res.send(zipOut);
          return;
        }

        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${safeFileBase}-${cleanVersion}-${apkSuffix}.apk"`
        );
        res.send(apkBuffer);
        return;
      }

      const rawUrl = String(targetUrl || '').trim();
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawUrl);
      } catch {
        res.status(400).json({
          errorCode: 'INVALID_URL',
          message: 'Please provide a valid public HTTPS URL.',
        });
        return;
      }

      const check = await checkPublicManifest(parsedUrl.origin);
      if (!check.reachable) {
        res.status(422).json({
          errorCode: 'URL_NOT_PUBLIC',
          message: check.reason || 'App URL is not publicly reachable yet.',
        });
        return;
      }

      const origin = parsedUrl.origin;

      const payload = {
        additionalTrustedOrigins: [],
        appVersion: cleanVersion,
        appVersionCode: cleanVersionCode,
        backgroundColor: '#0d1117',
        display: 'standalone',
        enableNotifications: true,
        enableSiteSettingsShortcut: true,
        fallbackType: 'customtabs',
        features: {
          locationDelegation: { enabled: false },
          playBilling: { enabled: false },
        },
        host: parsedUrl.host,
        iconUrl: `${origin}/pwa-512x512.png`,
        maskableIconUrl: `${origin}/pwa-maskable-512x512.png`,
        includeSourceCode: false,
        launcherName: cleanAppName.slice(0, 12),
        name: cleanAppName,
        navigationColor: '#0d1117',
        navigationColorDark: '#000000',
        orientation: 'portrait',
        packageId: cleanPkg,
        pwaUrl: `${origin}/`,
        signingMode: 'new',
        signing: {
          file: null,
          alias: 'auranotes',
          fullName: `${cleanAppName} Publisher`,
          organization: cleanAppName,
          organizationalUnit: 'Mobile',
          countryCode: 'US',
        },
        splashScreenFadeOutDuration: 300,
        startUrl: '/',
        themeColor: '#0d1117',
        themeColorDark: '#000000',
        webManifestUrl: `${origin}/manifest.webmanifest`,
      };

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120_000);
      const cloudRes = await fetch(CLOUD_APK_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!cloudRes.ok) {
        const errText = await cloudRes.text();
        res.status(502).json({
          errorCode: 'CLOUD_BUILD_FAILED',
          message: `Cloud APK compiler error (${cloudRes.status}): ${errText.slice(0, 260)}`,
        });
        return;
      }

      const zipArrayBuf = await cloudRes.arrayBuffer();
      const zipBuffer = Buffer.from(zipArrayBuf);

      if (format === 'bundle') {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${safeFileBase}-${cleanVersion}-android-bundle.zip"`
        );
        res.send(zipBuffer);
        return;
      }

      // Extract the actual .apk file from the CloudAPK ZIP
      const zip = await JSZip.loadAsync(zipBuffer);
      const apkEntryName =
        Object.keys(zip.files).find((name) => name.endsWith('-signed.apk')) ||
        Object.keys(zip.files).find((name) => name.toLowerCase().endsWith('.apk'));

      if (!apkEntryName) {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${safeFileBase}-${cleanVersion}-android-bundle.zip"`
        );
        res.send(zipBuffer);
        return;
      }

      const apkBuffer = await zip.files[apkEntryName].async('nodebuffer');
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeFileBase}-${cleanVersion}.apk"`
      );
      res.send(apkBuffer);
    } catch (err) {
      res.status(500).json({
        errorCode: 'SERVER_ERROR',
        message: err instanceof Error ? err.message : 'Failed to compile APK.',
      });
    }
  });

  // 3. Download Complete Offline-Ready Full Project + Capacitor/Gradle APK Kit (.zip)
  app.get('/api/apk/project-zip', async (req, res) => {
    try {
      const appName = String(req.query.appName || 'AuraNotes').trim().slice(0, 40) || 'AuraNotes';
      const packageId = String(req.query.packageId || 'com.auranotes.notes').trim();
      const versionName = String(req.query.versionName || '1.0.0').trim();
      const versionCode = Math.max(1, Number.parseInt(String(req.query.versionCode || '1'), 10) || 1);
      const { sharedUrl, devUrl } = getDerivedUrls(req.get('host'));
      const targetUrl = String(req.query.targetUrl || sharedUrl || devUrl || 'https://example.com').trim();
      const cleanHost = targetUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

      const zip = new JSZip();
      const excludes = new Set([
        'node_modules',
        '.git',
        'dev-dist',
        '.DS_Store',
        'workspace',
      ]);

      // Include root config files
      for (const fileName of [
        'package.json',
        'index.html',
        'tsconfig.json',
        'vite.config.ts',
        'metadata.json',
        'server.ts',
        'apk-builder.ts',
      ]) {
        const filePath = path.join(__dirname, fileName);
        if (fs.existsSync(filePath)) {
          zip.file(fileName, fs.readFileSync(filePath));
        }
      }

      // Include src, public, and dist (if built)
      addDirectoryToZip(zip, path.join(__dirname, 'src'), 'src', excludes);
      addDirectoryToZip(zip, path.join(__dirname, 'public'), 'public', excludes);
      if (fs.existsSync(path.join(__dirname, 'dist'))) {
        addDirectoryToZip(zip, path.join(__dirname, 'dist'), 'dist', excludes);
      }

      // Add Capacitor config
      zip.file(
        'capacitor.config.json',
        JSON.stringify(
          {
            appId: packageId,
            appName,
            webDir: 'dist',
            android: {
              allowMixedContent: false,
              backgroundColor: '#0d1117',
            },
          },
          null,
          2
        )
      );

      // Add TWA manifest
      zip.file(
        'twa-manifest.json',
        JSON.stringify(
          {
            packageId,
            host: cleanHost,
            name: appName,
            launcherName: appName.slice(0, 12),
            display: 'standalone',
            themeColor: '#0D1117',
            backgroundColor: '#0D1117',
            enableNotifications: true,
            startUrl: '/',
            iconUrl: `${targetUrl.replace(/\/$/, '')}/pwa-512x512.png`,
            maskableIconUrl: `${targetUrl.replace(/\/$/, '')}/pwa-maskable-512x512.png`,
            splashScreenFadeOutDuration: 300,
            appVersionName: versionName,
            appVersionCode: versionCode,
            orientation: 'portrait',
          },
          null,
          2
        )
      );

      // Add AndroidManifest template
      zip.file(
        'android-template/AndroidManifest.xml',
        `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
    <application
        android:allowBackup="true"
        android:label="${appName}"
        android:supportsRtl="true"
        android:usesCleartextTraffic="false">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation"
            android:exported="true"
            android:launchMode="singleTask">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`
      );

      // Add 1-command local APK builder & GitHub Actions APK compiler workflow
      zip.file(
        'build-apk.sh',
        `#!/usr/bin/env bash
set -e
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
if [ ! -d "android" ]; then
  npx cap add android
fi
if [ -f "android-template/AndroidManifest.xml" ]; then
  cp android-template/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
fi
npx cap sync android
cd android && chmod +x gradlew && ./gradlew assembleDebug
echo "✅ Compiled APK: android/app/build/outputs/apk/debug/app-debug.apk"
`
      );

      const workflowYaml = buildGithubActionsWorkflowYaml(appName, versionName);
      zip.file('.github/workflows/build-apk.yml', workflowYaml);

      zip.file(
        'README-GITHUB-APK.md',
        `# ${appName} — GitHub Actions Cloud APK Builder

Build a standalone offline Android \`.apk\` for **${appName}** (\`${packageId}\`) automatically using GitHub Actions (no Android Studio or local SDK required):

1. Create a new empty repository on https://github.com/new
2. Extract this ZIP and push its contents (including \`.github/workflows/build-apk.yml\`) to \`main\`
3. Open the **Actions** tab in your GitHub repository -> select **Build ${appName} Android APK**
4. Once finished (~2 minutes), download the compiled \`.apk\` from **Artifacts** directly onto your Android phone and install it.
`
      );

      const outBuffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      const safeFileBase = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'auranotes';
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeFileBase}-full-android-apk-project.zip"`
      );
      res.send(outBuffer);
    } catch (err) {
      res.status(500).json({
        message: err instanceof Error ? err.message : 'Failed to package project ZIP.',
      });
    }
  });

  // 4. Direct GitHub Actions APK Workflow (.github/workflows/build-apk.yml)
  app.get('/api/apk/github-workflow', (req, res) => {
    const appName = String(req.query.appName || 'AuraNotes').trim().slice(0, 40) || 'AuraNotes';
    const versionName = String(req.query.versionName || '1.0.0').trim() || '1.0.0';
    const download = req.query.download === '1' || req.query.download === 'true';
    const yaml = buildGithubActionsWorkflowYaml(appName, versionName);

    if (download) {
      res.setHeader('Content-Type', 'application/x-yaml');
      res.setHeader('Content-Disposition', 'attachment; filename="build-apk.yml"');
      res.send(yaml);
      return;
    }

    res.json({
      filename: '.github/workflows/build-apk.yml',
      yaml,
    });
  });

  // Mount Vite middleware in development, static dist in production
  const distDir = path.join(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const isDev = process.env.NODE_ENV === 'development' || !fs.existsSync(distIndex);

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AuraNotes full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
