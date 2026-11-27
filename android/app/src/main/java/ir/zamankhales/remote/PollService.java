package ir.zamankhales.remote;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.IBinder;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * سرویسِ پیش‌زمینه: با long-poll (GET /api/p/wait) هر تغییرِ هشدار را فوری می‌گیرد و
 *  - هشدارها را نوتیفیکیشنِ اندروید با دکمه‌های اکشن (شروع، استراحت، ۱۰ دقیقه بعد، ...) می‌کند،
 *  - هشدارِ فوری را با آهنگ/بلندیِ انتخابیِ کاربر + لرزش + نوتیفِ تمام‌صفحه نشان می‌دهد تا قطع/انجامِ اکشن/پایانِ آلارم در کامپیوتر،
 *  - آخرین هشدارِ دیده‌شده را در Prefs نگه می‌دارد؛ هشداری که وقتِ ری‌استارت/قطعیِ شبکه از دست رفت (تا ۱۵ دقیقه) بعداً نشان داده می‌شود.
 */
public class PollService extends Service {
    static final String ACTION_DO = "ir.zamankhales.remote.DO";
    static volatile boolean uiVisible = false;
    /** زمانِ (ms) آخرین پاسخِ موفقِ کامپیوتر؛ UI با آن «آنلاین بودن» را می‌سنجد. */
    static volatile long lastOk = 0;

    private static final String CH_ONGOING = "ongoing", CH_ALERT = "alert2", CH_ALARM = "alarm";
    private static final int ID_ONGOING = 1, ID_ALARM = 2;
    private static final long MISSED_MS = 15 * 60000L;

    private volatile boolean running = false;
    private Thread thread;
    private NotificationManager nm;
    private long lastFeed = -1;            // -1 = هنوز هیچ‌وقت ندیده‌ایم؛ اولین پاسخ فقط مبنا را می‌گذارد
    private long fv = -1, knownGen = -1;
    private long ringingId = Long.MIN_VALUE;
    private final Set<Long> dismissed = new HashSet<Long>();
    private final Map<Long, Integer> notifs = new HashMap<Long, Integer>();
    private boolean lastOnline = true;
    private int nid = 100;

    @Override
    public void onCreate() {
        super.onCreate();
        nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        makeChannels();
        lastFeed = Prefs.lastFeed(this);
    }

    @Override
    public int onStartCommand(Intent in, int flags, int startId) {
        goForeground(true);
        if (in != null && ACTION_DO.equals(in.getAction())) doAction(in.getLongExtra("item", -1), in.getLongExtra("gen", -1), in.getStringExtra("act"));
        if (!running) {
            if (!Prefs.paired(this)) {
                stopSelf();
                return START_NOT_STICKY;
            }
            running = true;
            thread = new Thread(new Runnable() {
                public void run() {
                    loop();
                }
            }, "zk-poll");
            thread.start();
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        if (thread != null) thread.interrupt();
        stopRinging();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    /** دکمه‌ی نوتیف: item>=0 ← POST /api/p/do؛ وگرنه (آلارمِ بدونِ آیتم) قطعِ آلارم. نوتیفِ همان هشدار هم بسته می‌شود. */
    private void doAction(final long item, final long gen, final String act) {
        if (item >= 0) {
            dismissed.add(item);
            cancelItem(item);
        } else if (gen >= 0) {
            dismissed.add(-gen);
        }
        if (ringingId == item || (item < 0 && ringingId == -gen)) stopRinging();
        final String base = Prefs.base(this), tok = Prefs.token(this);
        new Thread(new Runnable() {
            public void run() {
                try {
                    if (item >= 0)
                        Http.request("POST", base + "/api/p/do", new JSONObject().put("item", item).put("action", act == null ? "dismiss" : act).toString(), tok);
                    else
                        Http.request("POST", base + "/api/p/alarm/stop", "{}", tok);
                } catch (Exception ignored) {
                }
            }
        }).start();
    }

    // ---------------- حلقه‌ی long-poll ----------------
    private void loop() {
        while (running) {
            try {
                String q = "/api/p/wait?since=" + lastFeed + "&fv=" + fv + (knownGen >= 0 ? "&ag=" + knownGen : "") + "&timeout=20";
                Http.Res r = Http.request("GET", Prefs.base(this) + q, null, Prefs.token(this), 30000);
                if (r.code == 401) {            // کامپیوتر این گوشی را فراموش کرده؛ باید دوباره جفت شود
                    Prefs.clearToken(this);
                    alert(-5, "اتصال به کامپیوتر قطع شد", "برنامه را باز کن و دوباره جفت کن.", null, false);
                    running = false;
                    stopSelf();
                    return;
                }
                if (r.code == 200) {
                    lastOk = System.currentTimeMillis();
                    setOnline(true);
                    handle(new JSONObject(r.body));
                    continue;
                }
                throw new Exception("http " + r.code);
            } catch (Exception e) {
                setOnline(false);
                try {
                    Thread.sleep(3000);
                } catch (InterruptedException ie) {
                    return;
                }
            }
        }
    }

    private void handle(JSONObject s) throws Exception {
        fv = s.optLong("fv", fv);
        long now = s.optLong("now", System.currentTimeMillis());
        long ringMs = s.optJSONObject("cfg") != null ? s.getJSONObject("cfg").optLong("ring_sec", 45) * 1000 : 45000;
        JSONArray feed = s.optJSONArray("feed");
        JSONObject a = s.optJSONObject("alarm");
        knownGen = a != null ? a.optLong("gen", -1) : -1;
        boolean first = lastFeed < 0;
        long max = Math.max(lastFeed, 0);
        JSONObject best = null;
        boolean alarmHasItem = false;
        if (feed != null) {
            for (int i = 0; i < feed.length(); i++) {
                JSONObject f = feed.getJSONObject(i);
                long id = f.getLong("id");
                boolean done = f.optBoolean("done");
                boolean crit = f.optBoolean("crit");
                boolean hasGen = !f.isNull("gen");
                if (done) {
                    cancelItem(id);
                } else if (crit && !dismissed.contains(id)
                        && (hasGen ? (a != null && a.optLong("gen", -2) == f.optLong("gen", -1)) : now - f.optLong("t") < ringMs)) {
                    best = f;                   // فوری و هنوز معتبر ← زنگ
                }
                if (hasGen && a != null && a.optLong("gen", -2) == f.optLong("gen", -1)) alarmHasItem = true;
                // هشدارِ تازه (یا از دست‌رفته تا ۱۵ دقیقه): نوتیف. اولین باری که اپ نصب شده قدیمی‌ها را نشان نمی‌دهد.
                if (!first && id > lastFeed && !done && now - f.optLong("t") < MISSED_MS) {
                    boolean ringsNow = best != null && best.getLong("id") == id;
                    if (!ringsNow && !(uiVisible && !crit)) alert(id, f.optString("title"), f.optString("body"), f.optJSONArray("actions"), crit);
                }
                max = Math.max(max, id);
            }
        }
        if (first || max > lastFeed) {
            lastFeed = max;
            Prefs.setLastFeed(this, lastFeed);
        }
        if (best != null) {
            if (ringingId != best.getLong("id")) startRinging(best.getLong("id"), best.optString("title"), best.optString("body"), best.optJSONArray("actions"));
        } else if (a != null && !alarmHasItem && !dismissed.contains(-a.getLong("gen"))) {
            long gen = a.getLong("gen");           // آلارمِ بدونِ آیتمِ فید (نباید پیش بیاید؛ محافظ)
            if (ringingId != -gen) startRinging(-gen, a.optString("title"), a.optString("body"), null);
        } else if (ringingId != Long.MIN_VALUE) {
            stopRinging();
        }
        if (a == null) {
            Set<Long> keep = new HashSet<Long>();
            for (Long d : dismissed) if (d > 0) keep.add(d);
            dismissed.retainAll(keep);
        }
        if (dismissed.size() > 200) dismissed.clear();
    }

    // ---------------- اعلان‌ها ----------------
    private void makeChannels() {
        nm.createNotificationChannel(new NotificationChannel(CH_ONGOING, "اتصال", NotificationManager.IMPORTANCE_MIN));
        NotificationChannel al = new NotificationChannel(CH_ALERT, "هشدارها", NotificationManager.IMPORTANCE_HIGH);
        al.enableVibration(true);
        al.setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_ALARM),
                new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ALARM)
                        .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        nm.createNotificationChannel(al);
        NotificationChannel ar = new NotificationChannel(CH_ALARM, "آلارمِ فوری", NotificationManager.IMPORTANCE_HIGH);
        ar.setSound(null, null);            // صدا را خودمان (Sound) پخش می‌کنیم
        ar.enableVibration(false);
        nm.createNotificationChannel(ar);
    }

    private PendingIntent openApp() {
        Intent i = new Intent(this, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification ongoing(boolean online) {
        return new Notification.Builder(this, CH_ONGOING)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("زمان خالص")
                .setContentText(online ? "به کامپیوتر وصل است" : "ارتباط با کامپیوتر قطع است…")
                .setContentIntent(openApp())
                .setOngoing(true)
                .build();
    }

    private void goForeground(boolean online) {
        if (Build.VERSION.SDK_INT >= 29)
            startForeground(ID_ONGOING, ongoing(online), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        else
            startForeground(ID_ONGOING, ongoing(online));
    }

    private void setOnline(boolean online) {
        if (online == lastOnline) return;
        lastOnline = online;
        nm.notify(ID_ONGOING, ongoing(online));
    }

    /** حداکثر ۳ دکمه روی نوتیف؛ اگر بیشتر بود (حالِ جورنال: ۵ حالت) اولی، وسطی و آخری. */
    private void addActions(Notification.Builder nb, long item, JSONArray acts, int max) {
        if (acts == null) return;
        int n = acts.length();
        int[] idx = n <= max ? null : new int[]{0, n / 2, n - 1};
        int cnt = idx == null ? n : Math.min(max, idx.length);
        for (int k = 0; k < cnt; k++) {
            JSONObject o = acts.optJSONObject(idx == null ? k : idx[k]);
            if (o == null) continue;
            nb.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(this, android.R.drawable.ic_media_play), o.optString("label"),
                    actionPi(item, -1, o.optString("id"), k)).build());
        }
    }

    private PendingIntent actionPi(long item, long gen, String act, int k) {
        Intent i = new Intent(this, StopReceiver.class);
        i.putExtra("item", item);
        i.putExtra("gen", gen);
        i.putExtra("act", act);
        int code = (int) (((item < 0 ? -item * 3 : item) * 7 + k) & 0x7fffffff);
        return PendingIntent.getBroadcast(this, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private void alert(long item, String title, String body, JSONArray acts, boolean crit) {
        Notification.Builder nb = new Notification.Builder(this, CH_ALERT)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(title)
                .setContentText(body)
                .setContentIntent(openApp())
                .setAutoCancel(true);
        if (item >= 0) addActions(nb, item, acts, 3);
        int id = nid++;
        if (item >= 0) notifs.put(item, id);
        nm.notify(id, nb.build());
    }

    private void cancelItem(long item) {
        Integer id = notifs.remove(item);
        if (id != null) nm.cancel(id);
    }

    // ---------------- آلارمِ فوری ----------------
    private void startRinging(long id, String title, String body, JSONArray acts) {
        stopRinging();
        ringingId = id;
        Notification.Builder nb = new Notification.Builder(this, CH_ALARM)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("⏰ " + title)
                .setContentText(body)
                .setCategory(Notification.CATEGORY_ALARM)
                .setOngoing(true)
                .setContentIntent(openApp())
                .setFullScreenIntent(openApp(), true);
        if (id >= 0) addActions(nb, id, acts, 2);
        nb.addAction(new Notification.Action.Builder(
                Icon.createWithResource(this, android.R.drawable.ic_menu_close_clear_cancel), "قطع",
                actionPi(id >= 0 ? id : -1, id < 0 ? -id : -1, "dismiss", 9)).build());
        nm.notify(ID_ALARM, nb.build());
        Sound.start(this);
    }

    private void stopRinging() {
        if (ringingId == Long.MIN_VALUE && !Sound.playing()) return;
        ringingId = Long.MIN_VALUE;
        Sound.stop(this);
        nm.cancel(ID_ALARM);
    }
}
