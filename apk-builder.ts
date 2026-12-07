import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const TOOLS_ROOT = '/tmp/android-tools';
const JDK_DIR = path.join(TOOLS_ROOT, 'jdk');
const SDK_DIR = path.join(TOOLS_ROOT, 'sdk');
const BUILD_TOOLS_VERSION = '34.0.0';
const PLATFORM_VERSION = 'android-34';
const KEYSTORE_PATH = path.join(TOOLS_ROOT, 'auranotes-signing.jks');
const KEYSTORE_PASS = 'auranotes123';
const KEY_ALIAS = 'auranotes';

export interface OfflineApkOptions {
  projectRoot: string;
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  buildType?: 'debug' | 'release';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function copyDirRecursive(src: string, dest: string) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function getToolPaths() {
  const javac = path.join(JDK_DIR, 'bin', 'javac');
  const keytool = path.join(JDK_DIR, 'bin', 'keytool');
  const btDir = path.join(SDK_DIR, 'build-tools', BUILD_TOOLS_VERSION);
  const aapt2 = path.join(btDir, 'aapt2');
  const aapt = path.join(btDir, 'aapt');
  const d8 = path.join(btDir, 'd8');
  const zipalign = path.join(btDir, 'zipalign');
  const apksigner = path.join(btDir, 'apksigner');
  const androidJar = path.join(SDK_DIR, 'platforms', PLATFORM_VERSION, 'android.jar');

  return { javac, keytool, aapt2, aapt, d8, zipalign, apksigner, androidJar };
}

function isToolchainReady(): boolean {
  const t = getToolPaths();
  return (
    fs.existsSync(t.javac) &&
    fs.existsSync(t.keytool) &&
    fs.existsSync(t.aapt2) &&
    fs.existsSync(t.aapt) &&
    fs.existsSync(t.d8) &&
    fs.existsSync(t.zipalign) &&
    fs.existsSync(t.apksigner) &&
    fs.existsSync(t.androidJar)
  );
}

let installPromise: Promise<void> | null = null;

async function ensureAndroidToolchain(): Promise<void> {
  if (isToolchainReady()) return;
  if (installPromise) return installPromise;

  installPromise = (async () => {
    const script = `
      set -e
      mkdir -p "${JDK_DIR}" "${SDK_DIR}/cmdline-tools"
      if [ ! -x "${JDK_DIR}/bin/javac" ]; then
        curl -fL "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse" -o "${TOOLS_ROOT}/jdk.tar.gz"
        tar -xzf "${TOOLS_ROOT}/jdk.tar.gz" -C "${JDK_DIR}" --strip-components=1
        rm -f "${TOOLS_ROOT}/jdk.tar.gz"
      fi
      if [ ! -x "${SDK_DIR}/cmdline-tools/latest/bin/sdkmanager" ]; then
        curl -fL "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip" -o "${TOOLS_ROOT}/cmdline.zip"
        unzip -q -o "${TOOLS_ROOT}/cmdline.zip" -d "${SDK_DIR}/cmdline-tools"
        rm -rf "${SDK_DIR}/cmdline-tools/latest"
        mv "${SDK_DIR}/cmdline-tools/cmdline-tools" "${SDK_DIR}/cmdline-tools/latest"
        rm -f "${TOOLS_ROOT}/cmdline.zip"
      fi
      export JAVA_HOME="${JDK_DIR}"
      export ANDROID_SDK_ROOT="${SDK_DIR}"
      export PATH="${JDK_DIR}/bin:${SDK_DIR}/cmdline-tools/latest/bin:$PATH"
      yes | sdkmanager --sdk_root="${SDK_DIR}" --licenses >/dev/null 2>&1 || true
      sdkmanager --sdk_root="${SDK_DIR}" "platforms;${PLATFORM_VERSION}" "build-tools;${BUILD_TOOLS_VERSION}"
    `;
    await execFileAsync('bash', ['-c', script], { maxBuffer: 20 * 1024 * 1024 });
  })();

  try {
    await installPromise;
  } finally {
    installPromise = null;
  }
}

async function ensureKeystore(keytool: string): Promise<void> {
  if (fs.existsSync(KEYSTORE_PATH)) return;
  fs.mkdirSync(path.dirname(KEYSTORE_PATH), { recursive: true });
  await execFileAsync(keytool, [
    '-genkeypair',
    '-v',
    '-keystore',
    KEYSTORE_PATH,
    '-storetype',
    'PKCS12',
    '-keyalg',
    'RSA',
    '-keysize',
    '2048',
    '-validity',
    '10000',
    '-alias',
    KEY_ALIAS,
    '-storepass',
    KEYSTORE_PASS,
    '-keypass',
    KEYSTORE_PASS,
    '-dname',
    'CN=AuraNotes, OU=Mobile, O=AuraNotes, L=Local, ST=CA, C=US',
  ]);
}

function getLatestSourceMtimeMs(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let maxMtime = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      maxMtime = Math.max(maxMtime, getLatestSourceMtimeMs(fullPath));
    } else if (entry.isFile()) {
      const stat = fs.statSync(fullPath);
      if (stat.mtimeMs > maxMtime) maxMtime = stat.mtimeMs;
    }
  }
  return maxMtime;
}

async function ensureBuiltWebAssets(projectRoot: string): Promise<string> {
  const distDir = path.join(projectRoot, 'dist');
  const distIndex = path.join(distDir, 'index.html');

  let needsBuild = !fs.existsSync(distIndex);
  if (!needsBuild) {
    const distMtime = fs.statSync(distIndex).mtimeMs;
    const srcMtime = getLatestSourceMtimeMs(path.join(projectRoot, 'src'));
    const publicMtime = getLatestSourceMtimeMs(path.join(projectRoot, 'public'));
    const htmlMtime = fs.existsSync(path.join(projectRoot, 'index.html'))
      ? fs.statSync(path.join(projectRoot, 'index.html')).mtimeMs
      : 0;
    if (Math.max(srcMtime, publicMtime, htmlMtime) > distMtime) {
      needsBuild = true;
    }
  }

  if (needsBuild) {
    await execFileAsync('npx', ['vite', 'build'], {
      cwd: projectRoot,
      maxBuffer: 20 * 1024 * 1024,
    });
  }
  if (!fs.existsSync(distIndex)) {
    throw new Error('Failed to generate dist/ web bundle for APK.');
  }
  return distDir;
}

function buildReminderReceiverJava(packageId: string): string {
  return `package ${packageId};

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.PowerManager;
import java.util.Map;

public class ReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "auranotes_reminders_v2";
    public static final String ACTION_TRIGGER = "${packageId}.ACTION_REMINDER_TRIGGER";
    public static final String ACTION_MARK_DONE = "${packageId}.ACTION_REMINDER_DONE";
    public static final String ACTION_SNOOZE = "${packageId}.ACTION_REMINDER_SNOOZE";
    public static final String ACTION_STATE_CHANGED = "${packageId}.REMINDER_STATE_CHANGED";
    private static final String PREFS_NAME = "auranotes_reminder_events";
    private static final String KEY_EVENTS = "pending_events";
    private static final String ALARMS_PREFS = "auranotes_scheduled_alarms";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();

        if (Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            restoreAlarmsAfterBoot(context);
            return;
        }

        if (!ACTION_TRIGGER.equals(action) && !ACTION_MARK_DONE.equals(action) && !ACTION_SNOOZE.equals(action)) {
            return;
        }

        PowerManager.WakeLock wakeLock = null;
        try {
            PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AuraNotes:ReminderWake");
                wakeLock.acquire(5000L);
            }
        } catch (Exception ignored) {
        }

        try {
            String id = intent.getStringExtra("id");
            if (id == null || id.isEmpty()) id = "rem-" + System.currentTimeMillis();
            String title = intent.getStringExtra("title");
            if (title == null || title.isEmpty()) title = "AuraNotes Reminder";
            String body = intent.getStringExtra("body");
            if (body == null || body.isEmpty()) body = "Tap to view your note or task.";
            String noteId = intent.getStringExtra("noteId");
            String checklistId = intent.getStringExtra("checklistId");

            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            int notifId = id.hashCode();

            if (ACTION_MARK_DONE.equals(action)) {
                if (nm != null) nm.cancel(notifId);
                removePersistedAlarm(context, id);
                appendEvent(context, "DONE|" + id);
                notifyAppUi(context);
                return;
            }

            if (ACTION_SNOOZE.equals(action)) {
                if (nm != null) nm.cancel(notifId);
                long snoozeAt = System.currentTimeMillis() + 10L * 60L * 1000L;
                scheduleAlarm(context, id, title, body, snoozeAt, noteId, checklistId);
                appendEvent(context, "SNOOZE|" + id + "|" + snoozeAt);
                notifyAppUi(context);
                return;
            }

            removePersistedAlarm(context, id);
            appendEvent(context, "FIRED|" + id + "|" + System.currentTimeMillis());
            showNotification(context, id, title, body, noteId, checklistId);
            notifyAppUi(context);
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                try {
                    wakeLock.release();
                } catch (Exception ignored) {
                }
            }
        }
    }

    public static void ensureChannel(Context context, NotificationManager nm) {
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing == null) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Note & To-Do Reminders",
                    NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("High-priority alerts and notification shade actions for AuraNotes reminders");
                channel.enableVibration(true);
                channel.setVibrationPattern(new long[]{0L, 180L, 90L, 180L});
                channel.setShowBadge(true);
                channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                channel.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION), attrs);
                nm.createNotificationChannel(channel);
            }
        }
    }

    public static void showNotification(Context context, String id, String title, String body, String noteId, String checklistId) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        ensureChannel(context, nm);

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        int notifId = id.hashCode();

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        openIntent.putExtra("openNoteId", noteId != null ? noteId : "");
        PendingIntent openPending = PendingIntent.getActivity(context, notifId, openIntent, piFlags);

        Intent doneIntent = new Intent(context, ReminderReceiver.class);
        doneIntent.setAction(ACTION_MARK_DONE);
        doneIntent.putExtra("id", id);
        PendingIntent donePending = PendingIntent.getBroadcast(context, notifId + 1, doneIntent, piFlags);

        Intent snoozeIntent = new Intent(context, ReminderReceiver.class);
        snoozeIntent.setAction(ACTION_SNOOZE);
        snoozeIntent.putExtra("id", id);
        snoozeIntent.putExtra("title", title);
        snoozeIntent.putExtra("body", body);
        snoozeIntent.putExtra("noteId", noteId != null ? noteId : "");
        snoozeIntent.putExtra("checklistId", checklistId != null ? checklistId : "");
        PendingIntent snoozePending = PendingIntent.getBroadcast(context, notifId + 2, snoozeIntent, piFlags);

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(context, CHANNEL_ID)
            : new Notification.Builder(context);

        builder
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setColor(0xFF10B981)
            .setContentTitle(title)
            .setContentText(body)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setWhen(System.currentTimeMillis())
            .setShowWhen(true)
            .setOnlyAlertOnce(true)
            .setAutoCancel(true)
            .setContentIntent(openPending)
            .setPriority(Notification.PRIORITY_DEFAULT)
            .addAction(new Notification.Action.Builder(
                Icon.createWithResource(context, android.R.drawable.checkbox_on_background),
                "Done",
                donePending
            ).build())
            .addAction(new Notification.Action.Builder(
                Icon.createWithResource(context, android.R.drawable.ic_menu_recent_history),
                "+10m",
                snoozePending
            ).build());

        nm.notify(notifId, builder.build());
    }

    public static void scheduleAlarm(Context context, String id, String title, String body, long triggerAtMillis, String noteId, String checklistId) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        persistAlarm(context, id, triggerAtMillis, noteId, checklistId, title, body);

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        int reqCode = id.hashCode();

        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction(ACTION_TRIGGER);
        intent.putExtra("id", id);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("noteId", noteId != null ? noteId : "");
        intent.putExtra("checklistId", checklistId != null ? checklistId : "");

        PendingIntent pi = PendingIntent.getBroadcast(context, reqCode, intent, piFlags);

        try {
            if (Build.VERSION.SDK_INT >= 31) {
                if (am.canScheduleExactAlarms()) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                }
            } else if (Build.VERSION.SDK_INT >= 23) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            }
        } catch (SecurityException se) {
            if (Build.VERSION.SDK_INT >= 23) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            }
        }
    }

    public static void cancelAlarmAndNotification(Context context, String id) {
        if (id == null || id.isEmpty()) return;
        removePersistedAlarm(context, id);
        int notifId = id.hashCode();
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(notifId);

        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            int piFlags = PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            Intent intent = new Intent(context, ReminderReceiver.class);
            intent.setAction(ACTION_TRIGGER);
            PendingIntent pi = PendingIntent.getBroadcast(context, notifId, intent, piFlags);
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        }
    }

    private static void persistAlarm(Context context, String id, long triggerAtMillis, String noteId, String checklistId, String title, String body) {
        SharedPreferences prefs = context.getSharedPreferences(ALARMS_PREFS, Context.MODE_PRIVATE);
        String safeTitle = (title != null ? title : "").replace("|", " ").replace("\\n", " ");
        String safeNoteId = (noteId != null ? noteId : "").replace("|", "");
        String safeChecklistId = (checklistId != null ? checklistId : "").replace("|", "");
        String safeBody = body != null ? body : "";
        String packed = triggerAtMillis + "|" + safeNoteId + "|" + safeChecklistId + "|" + safeTitle + "|" + safeBody;
        prefs.edit().putString(id, packed).apply();
    }

    private static void removePersistedAlarm(Context context, String id) {
        SharedPreferences prefs = context.getSharedPreferences(ALARMS_PREFS, Context.MODE_PRIVATE);
        prefs.edit().remove(id).apply();
    }

    private static void restoreAlarmsAfterBoot(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(ALARMS_PREFS, Context.MODE_PRIVATE);
        Map<String, ?> all = prefs.getAll();
        long now = System.currentTimeMillis();
        for (Map.Entry<String, ?> entry : all.entrySet()) {
            Object val = entry.getValue();
            if (!(val instanceof String)) continue;
            String[] parts = ((String) val).split("\\\\|", 5);
            if (parts.length < 5) continue;
            try {
                long triggerAt = Long.parseLong(parts[0]);
                String noteId = parts[1];
                String checklistId = parts[2];
                String title = parts[3];
                String body = parts[4];
                if (triggerAt <= now) {
                    removePersistedAlarm(context, entry.getKey());
                    showNotification(context, entry.getKey(), title, body, noteId, checklistId);
                } else {
                    scheduleAlarm(context, entry.getKey(), title, body, triggerAt, noteId, checklistId);
                }
            } catch (Exception ignored) {
            }
        }
    }

    private static void notifyAppUi(Context context) {
        try {
            Intent syncIntent = new Intent(ACTION_STATE_CHANGED);
            syncIntent.setPackage(context.getPackageName());
            context.sendBroadcast(syncIntent);
        } catch (Exception ignored) {
        }
    }

    private static synchronized void appendEvent(Context context, String entry) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String existing = prefs.getString(KEY_EVENTS, "");
        String next = existing.isEmpty() ? entry : (existing + "\\n" + entry);
        prefs.edit().putString(KEY_EVENTS, next).commit();
    }

    public static synchronized String consumeEvents(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String existing = prefs.getString(KEY_EVENTS, "");
        if (!existing.isEmpty()) {
            prefs.edit().remove(KEY_EVENTS).commit();
        }
        return existing;
    }
}
`;
}

function buildMainActivityJava(packageId: string): string {
  return `package ${packageId};

import android.app.Activity;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Window;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String VIRTUAL_HOST = "appassets.auranotes.local";
    private static final int REQ_FILE_CHOOSER = 2001;
    private static final int REQ_SAVE_EXPORT = 2002;
    private WebView webView;
    private volatile String pendingOpenNoteId = "";
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingExportContent = "";
    private BroadcastReceiver reminderSyncReceiver;

    public class AuraNotesBridge {
        @JavascriptInterface
        public void showImmediateNotification(String id, String title, String body, String noteId, String checklistId) {
            ReminderReceiver.showNotification(MainActivity.this, id, title, body, noteId, checklistId);
        }

        @JavascriptInterface
        public void scheduleReminder(String id, String title, String body, double triggerAtMillis, String noteId, String checklistId) {
            long target = (long) triggerAtMillis;
            if (target <= System.currentTimeMillis() + 1500L) {
                ReminderReceiver.showNotification(MainActivity.this, id, title, body, noteId, checklistId);
            } else {
                ReminderReceiver.scheduleAlarm(MainActivity.this, id, title, body, target, noteId, checklistId);
            }
        }

        @JavascriptInterface
        public void cancelReminder(String id) {
            ReminderReceiver.cancelAlarmAndNotification(MainActivity.this, id);
        }

        @JavascriptInterface
        public String consumeActionEvents() {
            return ReminderReceiver.consumeEvents(MainActivity.this);
        }

        @JavascriptInterface
        public String consumePendingOpenNoteId() {
            String noteId = pendingOpenNoteId;
            pendingOpenNoteId = "";
            return noteId != null ? noteId : "";
        }

        @JavascriptInterface
        public boolean areNotificationsEnabled() {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            boolean channelEnabled = nm == null || (Build.VERSION.SDK_INT < 24 || nm.areNotificationsEnabled());
            if (Build.VERSION.SDK_INT >= 33) {
                return channelEnabled && checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
            }
            return channelEnabled;
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1001);
                    } else if (Build.VERSION.SDK_INT >= 26) {
                        Intent settingsIntent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                        startActivity(settingsIntent);
                    }
                }
            });
        }

        @JavascriptInterface
        public boolean shareText(final String title, final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent sendIntent = new Intent(Intent.ACTION_SEND);
                        sendIntent.setType("text/plain");
                        sendIntent.putExtra(Intent.EXTRA_SUBJECT, title != null ? title : "AuraNotes");
                        sendIntent.putExtra(Intent.EXTRA_TEXT, text != null ? text : "");
                        Intent chooser = Intent.createChooser(sendIntent, "Share note");
                        startActivity(chooser);
                    } catch (Exception ignored) {
                    }
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean saveFileWithPicker(final String filename, final String mimeType, final String content) {
            pendingExportContent = content != null ? content : "";
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType(mimeType != null && !mimeType.isEmpty() ? mimeType : "text/plain");
                        intent.putExtra(Intent.EXTRA_TITLE, filename != null && !filename.isEmpty() ? filename : "note.txt");
                        startActivityForResult(intent, REQ_SAVE_EXPORT);
                    } catch (Exception ignored) {
                    }
                }
            });
            return true;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        captureOpenNoteIntent(getIntent());

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        ReminderReceiver.ensureChannel(this, nm);

        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= 21) {
            window.setStatusBarColor(Color.parseColor("#0d1117"));
            window.setNavigationBarColor(Color.parseColor("#0d1117"));
        }

        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1001);
            }
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0d1117"));
        webView.addJavascriptInterface(new AuraNotesBridge(), "AuraNotesAndroid");

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                if (Build.VERSION.SDK_INT >= 21) {
                    request.grant(request.getResources());
                }
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams fileChooserParams) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                    filePathCallback = null;
                }
                filePathCallback = callback;
                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    startActivityForResult(intent, REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long contentLength) {
                if (url == null || url.startsWith("blob:") || url.startsWith("data:")) {
                    return;
                }
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(intent);
                } catch (Exception ignored) {
                }
            }
        });

        final AssetManager assetManager = getAssets();
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (url != null && VIRTUAL_HOST.equalsIgnoreCase(url.getHost())) {
                    String reqPath = url.getPath();
                    if (reqPath == null || reqPath.equals("/") || reqPath.isEmpty()) {
                        reqPath = "/index.html";
                    }
                    String assetPath = "www" + reqPath;
                    InputStream stream = openAssetOrFallback(assetManager, assetPath, reqPath);
                    if (stream != null) {
                        String effectivePath = assetExists(assetManager, assetPath) ? reqPath : "/index.html";
                        String mime = guessMimeType(effectivePath);
                        Map<String, String> headers = new HashMap<String, String>();
                        headers.put("Access-Control-Allow-Origin", "*");
                        headers.put("Cache-Control", "no-cache");
                        if (Build.VERSION.SDK_INT >= 21) {
                            return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, stream);
                        }
                        return new WebResourceResponse(mime, "UTF-8", stream);
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (url != null && !VIRTUAL_HOST.equalsIgnoreCase(url.getHost())) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, url);
                        startActivity(intent);
                        return true;
                    } catch (Exception ignored) {
                    }
                }
                return false;
            }
        });

        setContentView(webView);
        webView.loadUrl("https://" + VIRTUAL_HOST + "/");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == Activity.RESULT_OK && data != null && data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
            return;
        }
        if (requestCode == REQ_SAVE_EXPORT && resultCode == Activity.RESULT_OK && data != null && data.getData() != null) {
            Uri uri = data.getData();
            OutputStream out = null;
            try {
                out = getContentResolver().openOutputStream(uri);
                if (out != null) {
                    out.write(pendingExportContent.getBytes(StandardCharsets.UTF_8));
                    out.flush();
                }
            } catch (Exception ignored) {
            } finally {
                if (out != null) {
                    try {
                        out.close();
                    } catch (IOException ignored) {
                    }
                }
                pendingExportContent = "";
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (reminderSyncReceiver == null) {
            reminderSyncReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    dispatchSyncEventToWeb();
                }
            };
        }
        try {
            IntentFilter filter = new IntentFilter(ReminderReceiver.ACTION_STATE_CHANGED);
            if (Build.VERSION.SDK_INT >= 33) {
                registerReceiver(reminderSyncReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(reminderSyncReceiver, filter);
            }
        } catch (Exception ignored) {
        }
        dispatchSyncEventToWeb();
    }

    @Override
    protected void onPause() {
        if (reminderSyncReceiver != null) {
            try {
                unregisterReceiver(reminderSyncReceiver);
            } catch (Exception ignored) {
            }
        }
        super.onPause();
    }

    private void dispatchSyncEventToWeb() {
        if (webView == null) return;
        webView.post(new Runnable() {
            @Override
            public void run() {
                if (Build.VERSION.SDK_INT >= 19) {
                    webView.evaluateJavascript("window.dispatchEvent(new Event('auranotes-native-sync'));", null);
                }
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureOpenNoteIntent(intent);
        dispatchSyncEventToWeb();
    }

    private void captureOpenNoteIntent(Intent intent) {
        if (intent == null) return;
        String targetNote = intent.getStringExtra("openNoteId");
        if (targetNote != null && !targetNote.isEmpty()) {
            pendingOpenNoteId = targetNote;
        }
    }

    private boolean assetExists(AssetManager assets, String path) {
        try {
            InputStream test = assets.open(path);
            test.close();
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    private InputStream openAssetOrFallback(AssetManager assets, String assetPath, String reqPath) {
        try {
            return assets.open(assetPath);
        } catch (IOException e) {
            int slash = reqPath.lastIndexOf('/');
            String tail = slash >= 0 ? reqPath.substring(slash + 1) : reqPath;
            if (!tail.contains(".")) {
                try {
                    return assets.open("www/index.html");
                } catch (IOException ignored) {
                }
            }
            return null;
        }
    }

    private String guessMimeType(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".ttf")) return "font/ttf";
        return "application/octet-stream";
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
`;
}

export async function compileOfflineSignedApk(options: OfflineApkOptions): Promise<Buffer> {
  await ensureAndroidToolchain();
  const tools = getToolPaths();
  await ensureKeystore(tools.keytool);

  const distDir = await ensureBuiltWebAssets(options.projectRoot);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'auranotes-apk-'));

  const env = {
    ...process.env,
    JAVA_HOME: JDK_DIR,
    ANDROID_SDK_ROOT: SDK_DIR,
    PATH: `${JDK_DIR}/bin:${SDK_DIR}/build-tools/${BUILD_TOOLS_VERSION}:${process.env.PATH || ''}`,
  };

  try {
    const pkgDirs = options.packageId.split('.');
    const srcJavaDir = path.join(workDir, 'src', ...pkgDirs);
    const resDir = path.join(workDir, 'res');
    const valuesDir = path.join(resDir, 'values');
    const mipmapHdpi = path.join(resDir, 'mipmap-hdpi');
    const mipmapXhdpi = path.join(resDir, 'mipmap-xhdpi');
    const mipmapXxhdpi = path.join(resDir, 'mipmap-xxhdpi');
    const mipmapXxxhdpi = path.join(resDir, 'mipmap-xxxhdpi');
    const assetsWwwDir = path.join(workDir, 'assets', 'www');
    const genDir = path.join(workDir, 'gen');
    const classesDir = path.join(workDir, 'classes');
    const dexDir = path.join(workDir, 'dex');

    fs.mkdirSync(srcJavaDir, { recursive: true });
    fs.mkdirSync(valuesDir, { recursive: true });
    fs.mkdirSync(mipmapHdpi, { recursive: true });
    fs.mkdirSync(mipmapXhdpi, { recursive: true });
    fs.mkdirSync(mipmapXxhdpi, { recursive: true });
    fs.mkdirSync(mipmapXxxhdpi, { recursive: true });
    fs.mkdirSync(assetsWwwDir, { recursive: true });
    fs.mkdirSync(genDir, { recursive: true });
    fs.mkdirSync(classesDir, { recursive: true });
    fs.mkdirSync(dexDir, { recursive: true });

    // Copy web dist bundle into assets/www
    copyDirRecursive(distDir, assetsWwwDir);

    // Copy launcher icons from public/
    const icon192 = path.join(options.projectRoot, 'public', 'pwa-192x192.png');
    const icon512 = path.join(options.projectRoot, 'public', 'pwa-512x512.png');
    const fallbackIcon = fs.existsSync(icon512) ? icon512 : icon192;
    const hdpiIcon = fs.existsSync(icon192) ? icon192 : fallbackIcon;

    if (fs.existsSync(hdpiIcon)) {
      fs.copyFileSync(hdpiIcon, path.join(mipmapHdpi, 'ic_launcher.png'));
      fs.copyFileSync(hdpiIcon, path.join(mipmapXhdpi, 'ic_launcher.png'));
    }
    if (fs.existsSync(fallbackIcon)) {
      fs.copyFileSync(fallbackIcon, path.join(mipmapXxhdpi, 'ic_launcher.png'));
      fs.copyFileSync(fallbackIcon, path.join(mipmapXxxhdpi, 'ic_launcher.png'));
    }

    // Write strings.xml
    fs.writeFileSync(
      path.join(valuesDir, 'strings.xml'),
      `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(options.appName)}</string>
</resources>
`
    );

    // Write AndroidManifest.xml
    const isDebug = options.buildType === 'debug';
    const manifestPath = path.join(workDir, 'AndroidManifest.xml');
    fs.writeFileSync(
      manifestPath,
      `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${escapeXml(options.packageId)}"
    android:versionCode="${options.versionCode}"
    android:versionName="${escapeXml(options.versionName)}">

    <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34" />

    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.INTERNET" />

    <application
        android:allowBackup="true"
        android:debuggable="${isDebug ? 'true' : 'false'}"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.DeviceDefault.NoActionBar">
        <receiver
            android:name=".ReminderReceiver"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden|keyboard|uiMode"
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

    // Write MainActivity.java & ReminderReceiver.java
    const mainActivityPath = path.join(srcJavaDir, 'MainActivity.java');
    const reminderReceiverPath = path.join(srcJavaDir, 'ReminderReceiver.java');
    fs.writeFileSync(mainActivityPath, buildMainActivityJava(options.packageId));
    fs.writeFileSync(reminderReceiverPath, buildReminderReceiverJava(options.packageId));

    // 1. Compile Android resources with aapt2
    const compiledResZip = path.join(workDir, 'compiled_res.zip');
    await execFileAsync(tools.aapt2, ['compile', '--dir', resDir, '-o', compiledResZip], { env });

    // 2. Link resources, manifest, and assets into base.apk
    const baseApk = path.join(workDir, 'base.apk');
    await execFileAsync(
      tools.aapt2,
      [
        'link',
        '-o',
        baseApk,
        '-I',
        tools.androidJar,
        '--manifest',
        manifestPath,
        compiledResZip,
        '--java',
        genDir,
        '-A',
        path.join(workDir, 'assets'),
        '--min-sdk-version',
        '24',
        '--target-sdk-version',
        '34',
        '--version-code',
        String(options.versionCode),
        '--version-name',
        options.versionName,
        '--auto-add-overlay',
      ],
      { env }
    );

    // 3. Compile Java source -> .class
    const rJavaPath = path.join(genDir, ...pkgDirs, 'R.java');
    const javaFiles = fs.existsSync(rJavaPath)
      ? [rJavaPath, reminderReceiverPath, mainActivityPath]
      : [reminderReceiverPath, mainActivityPath];
    await execFileAsync(
      tools.javac,
      ['--release', '8', '-cp', tools.androidJar, '-d', classesDir, ...javaFiles],
      { env }
    );

    // Collect all .class files
    const classFiles: string[] = [];
    const walkClasses = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkClasses(full);
        else if (entry.name.endsWith('.class')) classFiles.push(full);
      }
    };
    walkClasses(classesDir);

    // 4. Compile .class -> classes.dex with d8
    await execFileAsync(
      tools.d8,
      ['--min-api', '24', '--lib', tools.androidJar, '--output', dexDir, ...classFiles],
      { env }
    );

    // 5. Add classes.dex into base.apk
    await execFileAsync(tools.aapt, ['add', baseApk, 'classes.dex'], {
      cwd: dexDir,
      env,
    });

    // 6. Align APK for Android 11+ (4-byte resources.arsc alignment)
    const alignedApk = path.join(workDir, 'aligned.apk');
    await execFileAsync(tools.zipalign, ['-f', '-p', '4', baseApk, alignedApk], { env });

    // 7. Sign APK with apksigner (v1 + v2 + v3)
    const signedApk = path.join(workDir, 'signed.apk');
    await execFileAsync(
      tools.apksigner,
      [
        'sign',
        '--ks',
        KEYSTORE_PATH,
        '--ks-pass',
        `pass:${KEYSTORE_PASS}`,
        '--ks-key-alias',
        KEY_ALIAS,
        '--key-pass',
        `pass:${KEYSTORE_PASS}`,
        '--out',
        signedApk,
        alignedApk,
      ],
      { env }
    );

    // 8. Verify APK signature
    await execFileAsync(tools.apksigner, ['verify', signedApk], { env });

    return fs.readFileSync(signedApk);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
