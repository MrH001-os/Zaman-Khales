package ir.zamankhales.remote;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * هشدارهای آفلاین: صفحه (remote.js) فهرستِ هشدارهای ۴۸ ساعتِ آینده را با ZKApp.setSchedule می‌دهد.
 * فقط نزدیک‌ترین مورد با setAlarmClock زمان‌بندی می‌شود و بعد از هر زنگ، مورد بعدی. اگر کامپیوتر در دسترس باشد
 * (PollService تازه جواب گرفته) هشدار را خودِ کامپیوتر می‌فرستد و اینجا چیزی نمایش داده نمی‌شود.
 */
public class LocalAlarms extends BroadcastReceiver {
    private static final String PREF = "zk_local_alarms", KEY = "items", FIRED = "fired";

    private static SharedPreferences sp(Context c) {
        return c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
    }

    static void save(Context c, String json) {
        sp(c).edit().putString(KEY, json).apply();
        arm(c);
    }

    /** نزدیک‌ترین موردِ هنوز نگذشته را زمان‌بندی می‌کند. */
    static void arm(Context c) {
        try {
            final AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            JSONArray a = new JSONArray(sp(c).getString(KEY, "[]"));
            long now = System.currentTimeMillis(), best = Long.MAX_VALUE;
            String fired = sp(c).getString(FIRED, "");
            JSONObject pick = null;
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                long t = o.getLong("t");
                if (t <= now || fired.contains("|" + o.getString("id") + "|")) continue;
                if (t < best) { best = t; pick = o; }
            }
            Intent in = new Intent(c, LocalAlarms.class);
            PendingIntent pi = PendingIntent.getBroadcast(c, 77, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            if (pick == null) { am.cancel(pi); return; }
            PendingIntent show = PendingIntent.getActivity(c, 78, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(best, show), pi);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onReceive(Context c, Intent in) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(in.getAction())) { arm(c); return; }
        try {
            JSONArray a = new JSONArray(sp(c).getString(KEY, "[]"));
            long now = System.currentTimeMillis();
            StringBuilder fired = new StringBuilder(sp(c).getString(FIRED, ""));
            boolean online = now - PollService.lastOk < 40000;
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                long t = o.getLong("t");
                String id = o.getString("id");
                if (t > now || now - t > 120000 || fired.indexOf("|" + id + "|") >= 0) continue;
                fired.append("|").append(id).append("|");
                if (online) continue;                       // کامپیوتر خودش هشدار می‌دهد
                NotificationChannel ch = new NotificationChannel("alert2", "هشدارها", NotificationManager.IMPORTANCE_HIGH);
                ch.enableVibration(true);
                nm.createNotificationChannel(ch);           // اگر PollService قبلاً ساخته باشد، تغییری نمی‌کند
                android.app.Notification.Builder nb = new android.app.Notification.Builder(c, "alert2")
                        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                        .setContentTitle(o.optString("title") + " (آفلاین)")
                        .setContentText(o.optString("body"))
                        .setAutoCancel(true)
                        .setContentIntent(PendingIntent.getActivity(c, 79, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
                nm.notify(("l" + id).hashCode(), nb.build());
                if (o.optBoolean("crit")) Sound.pulse(c, 4000);
            }
            String f = fired.toString();
            if (f.length() > 4000) f = f.substring(f.length() - 2000);
            sp(c).edit().putString(FIRED, f).apply();
        } catch (Exception ignored) {
        }
        arm(c);
    }
}
