package ir.zamankhales.remote;

import android.content.Context;
import android.content.SharedPreferences;

/** آدرسِ سرور (مثلاً 192.168.1.23:8766) و توکنِ جفت‌کردن. */
final class Prefs {
    private static SharedPreferences sp(Context c) {
        return c.getApplicationContext().getSharedPreferences("zk", Context.MODE_PRIVATE);
    }

    static String addr(Context c) { return sp(c).getString("addr", ""); }
    static String token(Context c) { return sp(c).getString("token", ""); }
    static boolean paired(Context c) { return !addr(c).isEmpty() && !token(c).isEmpty(); }
    static String base(Context c) { return "http://" + addr(c); }

    static void save(Context c, String addr, String token) {
        sp(c).edit().putString("addr", addr).putString("token", token).apply();
    }

    static String tone(Context c) { return sp(c).getString("tone", ""); }          // "" = آهنگِ پیش‌فرضِ آلارمِ گوشی
    static int volume(Context c) { return sp(c).getInt("vol", 100); }              // ۰..۱۰۰ درصدِ بلندیِ استریمِ آلارم
    static long lastFeed(Context c) { return sp(c).getLong("lastFeed", -1); }      // آخرین هشداری که دیده‌ایم (بعد از ری‌استارتِ سرویس هم می‌ماند)
    static void setTone(Context c, String uri) { sp(c).edit().putString("tone", uri == null ? "" : uri).apply(); }
    static void setVolume(Context c, int v) { sp(c).edit().putInt("vol", Math.max(0, Math.min(100, v))).apply(); }
    static void setLastFeed(Context c, long id) { sp(c).edit().putLong("lastFeed", id).apply(); }

    static void clearToken(Context c) { sp(c).edit().remove("token").apply(); }
}
