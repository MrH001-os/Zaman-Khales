package ir.zamankhales.remote;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;

/** پخشِ آلارم با آهنگ و بلندیِ انتخابیِ کاربر (Prefs). بلندیِ استریمِ آلارم موقتاً بالا می‌رود و بعد برمی‌گردد. */
final class Sound {
    private static Ringtone ring;
    private static int prevVol = -1;

    static synchronized void start(Context ctx) {
        stop(ctx);
        Context c = ctx.getApplicationContext();
        try {
            AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
            int max = am.getStreamMaxVolume(AudioManager.STREAM_ALARM);
            prevVol = am.getStreamVolume(AudioManager.STREAM_ALARM);
            int v = Math.max(1, Math.round(max * Prefs.volume(c) / 100f));
            am.setStreamVolume(AudioManager.STREAM_ALARM, v, 0);
        } catch (Exception ignored) {          // مثلاً حالتِ «مزاحم نشو» اجازه‌ی تغییر نمی‌دهد
            prevVol = -1;
        }
        try {
            String t = Prefs.tone(c);
            Uri u = t.isEmpty() ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) : Uri.parse(t);
            ring = RingtoneManager.getRingtone(c, u);
            if (ring == null) ring = RingtoneManager.getRingtone(c, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE));
            if (ring != null) {
                ring.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
                if (Build.VERSION.SDK_INT >= 28) {
                    ring.setLooping(true);
                    ring.setVolume(1f);
                }
                ring.play();
            }
        } catch (Exception ignored) {
        }
        Vibrator vb = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        if (vb != null) vb.vibrate(VibrationEffect.createWaveform(new long[]{0, 500, 300, 500, 300}, 0));
    }

    private static int pulseToken = 0;

    /** صدای کوتاهِ هشدارهای داخلِ صفحه روی استریمِ آلارم (نه مدیا)؛ اگر آلارمِ اصلی در حال پخش است کاری نمی‌کند. */
    static void pulse(final Context ctx, int ms) {
        final int tok;
        synchronized (Sound.class) {
            if (ring != null) return;
            tok = ++pulseToken;
        }
        start(ctx);
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new Runnable() {
            public void run() {
                synchronized (Sound.class) {
                    if (tok != pulseToken) return;
                }
                stop(ctx);
            }
        }, Math.max(300, Math.min(ms, 5000)));
    }

    static synchronized void stop(Context ctx) {
        Context c = ctx.getApplicationContext();
        try {
            if (ring != null) ring.stop();
        } catch (Exception ignored) {
        }
        ring = null;
        if (prevVol >= 0) {
            try {
                ((AudioManager) c.getSystemService(Context.AUDIO_SERVICE)).setStreamVolume(AudioManager.STREAM_ALARM, prevVol, 0);
            } catch (Exception ignored) {
            }
            prevVol = -1;
        }
        Vibrator vb = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        if (vb != null) vb.cancel();
    }

    static synchronized boolean playing() {
        return ring != null;
    }
}
