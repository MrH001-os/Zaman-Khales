package io.github.mrh001os.zaman_khales

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.util.Locale

/** The ringing screen over the lock screen. Native, so it does not wait for Flutter. */
class RingActivity : Activity() {
    private val serviceChanges = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == AlarmService.ACTION_STOPPED) finish() else showAlarm()
        }
    }
    private val tick = Handler(Looper.getMainLooper())
    private lateinit var title: TextView
    private lateinit var body: TextView
    private lateinit var elapsed: TextView
    private lateinit var snooze: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        AlarmStore(this).logErrors("ring screen") { show() }
    }

    private fun show() {
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        fun line(size: Float) = TextView(this).apply {
            textSize = size
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 48)
        }
        title = line(32f)
        body = line(22f)
        elapsed = line(20f)
        fun button(size: Float, action: String) = Button(this).apply {
            textSize = size
            minHeight = 200
            setOnClickListener {
                val alarm = AlarmStore(context).ringing ?: return@setOnClickListener finish()
                startService(AlarmService.command(context, action, alarm.getString("key")))
            }
        }
        val stop = button(28f, AlarmService.ACTION_STOP).apply { text = "توقف" }
        snooze = button(22f, AlarmService.ACTION_SNOOZE)
        setContentView(
            LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(64, 64, 64, 64)
                listOf(title, body, elapsed, stop, snooze).forEach(::addView)
            },
        )

        val filter = IntentFilter(AlarmService.ACTION_STOPPED)
        filter.addAction(AlarmService.ACTION_CHANGED)
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(serviceChanges, filter, RECEIVER_NOT_EXPORTED)
        } else {
            registerReceiver(serviceChanges, filter)
        }
        AlarmStore(this).log("full-screen screen shown")
        showAlarm()
    }

    private fun showAlarm() {
        tick.removeCallbacksAndMessages(null)
        val alarm = AlarmStore(this).ringing ?: return finish()
        title.text = alarm.getString("title")
        body.text = alarm.getString("body")
        snooze.text = "تعویق ${alarm.getLong("snoozeMs") / 60_000} دقیقه"
        val since = alarm.getLong("startedAt")
        val count = object : Runnable {
            override fun run() {
                val seconds = (System.currentTimeMillis() - since) / 1000
                elapsed.text = String.format(Locale.US, "%d:%02d", seconds / 60, seconds % 60)
                tick.postDelayed(this, 1000)
            }
        }
        count.run()
    }

    override fun onDestroy() {
        tick.removeCallbacksAndMessages(null)
        unregisterReceiver(serviceChanges)
        super.onDestroy()
    }
}
