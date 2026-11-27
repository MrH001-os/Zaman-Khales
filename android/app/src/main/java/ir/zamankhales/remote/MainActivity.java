package ir.zamankhales.remote;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

/**
 * صفحه‌ی گوشی (همان رابطِ وبِ سرور) داخل یک WebView تمام‌صفحه + جفت‌کردنِ اولیه + راه‌اندازیِ سرویسِ هشدار.
 * رابطِ تایمر و جورنال همان /remote.js سرور است؛ این برنامه فقط قابِ آن و هشدارهای پس‌زمینه است.
 */
public class MainActivity extends Activity {
    private static final String TOKEN_KEY = "zk_phone_token";    // همان کلیدی که remote.js می‌خواند

    private FrameLayout root;
    private WebView web;
    private LinearLayout setup;
    private TextView err;
    private final Handler ui = new Handler();

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setBackgroundDrawable(new ColorDrawable(0xFF14121C));
        getWindow().setStatusBarColor(0xFF14121C);
        getWindow().setNavigationBarColor(0xFF14121C);
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);

        root = new FrameLayout(this);
        setContentView(root);
        buildSetup();
        buildWeb();
        if (Prefs.paired(this)) openWeb();
        else showSetup();
    }

    @Override
    protected void onStart() {
        super.onStart();
        PollService.uiVisible = true;
    }

    @Override
    protected void onStop() {
        PollService.uiVisible = false;
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (Prefs.paired(this)) startPoll();
    }

    @Override
    protected void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        if (web != null) web.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.getVisibility() == View.VISIBLE && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density);
    }

    // ---------------- جفت‌کردن ----------------
    private void buildSetup() {
        setup = new LinearLayout(this);
        setup.setOrientation(LinearLayout.VERTICAL);
        setup.setGravity(Gravity.CENTER_HORIZONTAL);
        setup.setPadding(dp(24), dp(60), dp(24), dp(24));
        setup.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);

        TextView h = text("اتصال به کامپیوتر", 22, Color.WHITE);
        TextView p = text("روی کامپیوتر صفحه‌ی «گوشی» را باز کن (☰ صفحه‌ها ← 📱 گوشی)، آدرس و کد را همین‌جا بنویس.", 15, 0xFF9A94B3);
        final EditText addr = field("آدرس، مثلاً 192.168.1.23:8766", android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        final EditText pin = field("کد ۶ رقمی", android.text.InputType.TYPE_CLASS_NUMBER);
        addr.setText(Prefs.addr(this));
        err = text("", 15, 0xFFFF7A7A);
        Button go = new Button(this);
        go.setText("اتصال");
        go.setTextSize(18);
        go.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                pair(addr.getText().toString(), pin.getText().toString());
            }
        });
        for (View v : new View[]{h, p, addr, pin, go, err}) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(16);
            setup.addView(v, lp);
        }
        root.addView(setup, new FrameLayout.LayoutParams(-1, -1));
    }

    private TextView text(String t, int sp, int color) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(color);
        return v;
    }

    private EditText field(String hint, int type) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setInputType(type);
        e.setSingleLine(true);
        e.setTextColor(Color.WHITE);
        e.setHintTextColor(0xFF6B6680);
        e.setTextSize(18);
        e.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        return e;
    }

    private void showSetup() {
        web.setVisibility(View.GONE);
        setup.setVisibility(View.VISIBLE);
    }

    private void pair(String addrIn, String pinIn) {
        final String addr = addrIn.trim().replaceFirst("^https?://", "").replaceAll("/+$", "");
        final String pin = pinIn.trim();
        if (addr.isEmpty() || pin.isEmpty()) {
            err.setText("آدرس و کد را بنویس.");
            return;
        }
        err.setText("در حال اتصال…");
        new Thread(new Runnable() {
            public void run() {
                String msg = null;
                try {
                    String body = new JSONObject().put("pin", pin).toString();
                    Http.Res r = Http.request("POST", "http://" + addr + "/api/p/pair", body, null);
                    JSONObject j = new JSONObject(r.body);
                    if (r.code == 200 && j.optString("token").length() > 0) {
                        Prefs.save(MainActivity.this, addr, j.getString("token"));
                    } else {
                        msg = j.optString("error", "کد اشتباه یا منقضی است");
                    }
                } catch (Exception e) {
                    msg = "به کامپیوتر وصل نشد. آدرس درست است و هر دو روی یک وای‌فای‌اند؟";
                }
                final String m = msg;
                runOnUiThread(new Runnable() {
                    public void run() {
                        if (m != null) {
                            err.setText(m);
                            return;
                        }
                        err.setText("");
                        openWeb();
                        startPoll();
                        askBatteryExemption();
                    }
                });
            }
        }).start();
    }

    // ---------------- صفحه‌ی وب ----------------
    private void buildWeb() {
        web = new WebView(this);
        web.setBackgroundColor(0xFF14121C);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " ZKApp");          // remote.js: صدای آلارم را خودِ اپ پخش می‌کند
        web.addJavascriptInterface(new Object() {
            @android.webkit.JavascriptInterface
            public void play(int ms) {
                Sound.pulse(MainActivity.this, ms);
            }

            @android.webkit.JavascriptInterface
            public void openSettings() {
                runOnUiThread(new Runnable() {
                    public void run() { startActivity(new Intent(MainActivity.this, SettingsActivity.class)); }
                });
            }
        }, "ZKApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                // توکن را به localStorage صفحه می‌دهیم تا دوباره کد نخواهد؛ اگه فرق داشت یک بار reload
                String t = Prefs.token(MainActivity.this);
                if (t.isEmpty()) return;
                v.evaluateJavascript("(function(){try{var k='" + TOKEN_KEY + "';if(localStorage.getItem(k)!=='" + t
                        + "'){localStorage.setItem(k,'" + t + "');location.reload();}}catch(e){}})()", null);
            }

            @Override
            public void onReceivedError(final WebView v, WebResourceRequest req, WebResourceError e) {
                if (!req.isForMainFrame()) return;
                v.loadData("<body style='background:#14121c;color:#f1eefb;font-family:sans-serif;text-align:center;padding:40px' dir='rtl'>"
                        + "<h3>به کامپیوتر وصل نشد</h3><p>کامپیوتر روشن و روی همین وای‌فای است؟ دوباره تلاش می‌کنم…</p></body>",
                        "text/html; charset=utf-8", null);
                ui.postDelayed(new Runnable() {
                    public void run() {
                        if (Prefs.paired(MainActivity.this)) v.loadUrl(Prefs.base(MainActivity.this) + "/");
                    }
                }, 5000);
            }
        });
        web.setVisibility(View.GONE);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));

        // دکمه‌ی کوچکِ تنظیم‌مجدد (گوشه‌ی پایین)
        TextView gear = text("⚙", 18, 0x66FFFFFF);
        gear.setPadding(dp(14), dp(8), dp(14), dp(8));
        gear.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage("اتصال به کامپیوتر پاک شود و دوباره جفت کنی؟")
                        .setNegativeButton("نه", null)
                        .setPositiveButton("بله", new DialogInterface.OnClickListener() {
                            public void onClick(DialogInterface d, int w) {
                                stopService(new Intent(MainActivity.this, PollService.class));
                                Prefs.clearToken(MainActivity.this);
                                showSetup();
                            }
                        }).show();
            }
        });
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.LEFT);
        root.addView(gear, lp);
    }

    private void openWeb() {
        setup.setVisibility(View.GONE);
        web.setVisibility(View.VISIBLE);
        web.loadUrl(Prefs.base(this) + "/");
    }

    // ---------------- سرویس و باتری ----------------
    private void startPoll() {
        startForegroundService(new Intent(this, PollService.class));
    }

    /** بدونِ این، اندروید بعد از مدتی (Doze) شبکه را از سرویس می‌گیرد و هشدارِ پس‌زمینه دیر می‌رسد. */
    private void askBatteryExemption() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null && !pm.isIgnoringBatteryOptimizations(getPackageName())) {
                Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                i.setData(Uri.parse("package:" + getPackageName()));
                startActivity(i);
            }
        } catch (Exception ignored) {
        }
    }
}
