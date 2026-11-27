package ir.zamankhales.remote;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;

/** تنظیماتِ آلارمِ گوشی: آهنگ، بلندی، آزمایش، و میان‌برِ مجوزهایی که بدونشان آلارم دیر می‌رسد یا اصلاً نمی‌رسد. */
public class SettingsActivity extends Activity {
    private static final int REQ_TONE = 7;
    private TextView toneName, volText;
    private final Handler ui = new Handler();

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xFF14121C));
        ScrollView sv = new ScrollView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(dp(20), dp(40), dp(20), dp(24));
        col.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        sv.addView(col);
        setContentView(sv);

        add(col, text("تنظیماتِ آلارم", 22, Color.WHITE));
        add(col, text("آهنگ", 15, 0xFF9A94B3));
        toneName = text("", 17, Color.WHITE);
        add(col, toneName);
        add(col, button("انتخابِ آهنگ", new View.OnClickListener() {
            public void onClick(View v) {
                Intent i = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
                i.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM | RingtoneManager.TYPE_RINGTONE);
                i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
                i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false);
                String t = Prefs.tone(SettingsActivity.this);
                i.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, t.isEmpty() ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) : Uri.parse(t));
                startActivityForResult(i, REQ_TONE);
            }
        }));

        volText = text("", 15, 0xFF9A94B3);
        add(col, volText);
        SeekBar sb = new SeekBar(this);
        sb.setMax(100);
        sb.setProgress(Prefs.volume(this));
        sb.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar s, int p, boolean user) {
                Prefs.setVolume(SettingsActivity.this, p);
                drawVol();
            }
            public void onStartTrackingTouch(SeekBar s) { }
            public void onStopTrackingTouch(SeekBar s) { }
        });
        add(col, sb);
        add(col, button("آزمایشِ آلارم (۴ ثانیه)", new View.OnClickListener() {
            public void onClick(View v) {
                Sound.start(SettingsActivity.this);
                ui.removeCallbacksAndMessages(null);
                ui.postDelayed(new Runnable() {
                    public void run() { Sound.stop(SettingsActivity.this); }
                }, 4000);
            }
        }));

        add(col, text("برای اینکه آلارم‌ها نرسند، این‌ها باید درست باشند:", 15, 0xFF9A94B3));
        add(col, button("اعلان‌ها (باید روشن باشد؛ کانالِ «آلارمِ فوری» هم)", new View.OnClickListener() {
            public void onClick(View v) {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                go(i);
            }
        }));
        add(col, button("باتری: «بدونِ محدودیت» (Doze آلارم را عقب نیندازد)", new View.OnClickListener() {
            public void onClick(View v) {
                try {
                    PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                    if (pm != null && !pm.isIgnoringBatteryOptimizations(getPackageName())) {
                        Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                        i.setData(Uri.parse("package:" + getPackageName()));
                        startActivity(i);
                    } else {
                        go(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                    }
                } catch (Exception ignored) {
                }
            }
        }));
        if (Build.VERSION.SDK_INT >= 34) {
            add(col, button("نمایش تمام‌صفحه روی قفل", new View.OnClickListener() {
                public void onClick(View v) {
                    Intent i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT);
                    i.setData(Uri.parse("package:" + getPackageName()));
                    go(i);
                }
            }));
        }
        add(col, button("بازگشت", new View.OnClickListener() {
            public void onClick(View v) { finish(); }
        }));
        drawTone();
        drawVol();
    }

    @Override
    protected void onPause() {
        ui.removeCallbacksAndMessages(null);
        Sound.stop(this);
        super.onPause();
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_TONE && res == RESULT_OK && data != null) {
            Uri u = data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
            Prefs.setTone(this, u == null ? "" : u.toString());
            drawTone();
        }
    }

    private void drawTone() {
        String t = Prefs.tone(this);
        String name = "پیش‌فرضِ آلارمِ گوشی";
        if (!t.isEmpty()) {
            try {
                name = RingtoneManager.getRingtone(this, Uri.parse(t)).getTitle(this);
            } catch (Exception e) {
                name = "آهنگِ انتخابی";
            }
        }
        toneName.setText(name);
    }

    private void drawVol() {
        volText.setText("بلندی: " + Prefs.volume(this) + "٪ (روی استریمِ آلارم؛ بعد از آلارم به حالت قبل برمی‌گردد)");
    }

    private void go(Intent i) {
        try {
            startActivity(i);
        } catch (Exception ignored) {
        }
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density);
    }

    private TextView text(String t, int sp, int color) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(color);
        return v;
    }

    private Button button(String t, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(t);
        b.setOnClickListener(l);
        return b;
    }

    private void add(LinearLayout col, View v) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(14);
        col.addView(v, lp);
    }
}
