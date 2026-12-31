package io.github.mrh001os.zaman_khales

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** The ringing screen over the lock screen. Native, so it does not wait for Flutter. */
class RingActivity : Activity() {
    private val closeWhenStopped = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = finish()
    }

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

        val title = TextView(this).apply {
            text = "آلارم آزمایشی"
            textSize = 32f
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 96)
        }
        val stop = Button(this).apply {
            text = "توقف"
            textSize = 28f
            minHeight = 240
            setOnClickListener {
                startService(
                    Intent(context, AlarmService::class.java).setAction(AlarmService.ACTION_STOP),
                )
                finish()
            }
        }
        setContentView(
            LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(64, 64, 64, 64)
                addView(title)
                addView(stop)
            },
        )

        val filter = IntentFilter(AlarmService.ACTION_STOPPED)
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(closeWhenStopped, filter, RECEIVER_NOT_EXPORTED)
        } else {
            registerReceiver(closeWhenStopped, filter)
        }
        AlarmStore(this).log("full-screen screen shown")
    }

    override fun onDestroy() {
        unregisterReceiver(closeWhenStopped)
        super.onDestroy()
    }
}
