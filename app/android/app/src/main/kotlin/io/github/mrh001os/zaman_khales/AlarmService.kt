package io.github.mrh001os.zaman_khales

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import org.json.JSONObject

/**
 * Rings one alarm until Stop or Snooze, or for the alarm's ring time. A new
 * alarm replaces the ringing one.
 */
class AlarmService : Service() {
    private var player: MediaPlayer? = null
    private val handler = Handler(Looper.getMainLooper())

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        active = true
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        AlarmStore(this).logErrors("alarm service") {
            when (intent?.action) {
                ACTION_RING -> ring(JSONObject(intent.getStringExtra(EXTRA_ALARM)!!))
                ACTION_STOP -> answer(intent, "stopped")
                ACTION_SNOOZE -> answer(intent, "snoozed")
            }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        active = false
        silence()
        AlarmStore(this).ringing = null
        sendBroadcast(Intent(ACTION_STOPPED).setPackage(packageName))
        AlarmStore(this).log("service ended")
    }

    private fun ring(alarm: JSONObject) {
        val store = AlarmStore(this)
        val key = alarm.getString("key")
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(1, notification(alarm), ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
        } else {
            startForeground(1, notification(alarm))
        }
        store.log("service started for $key")
        val now = System.currentTimeMillis()
        store.ringing?.takeIf { player != null }?.let {
            store.log("replaced ${it.getString("key")}")
            // A replaced wake-up alarm is unanswered: it rings again.
            AlarmScheduler.removeReRings(this, it.getString("key"))
            store.addEvent("ringStarted", it, now)
            AlarmScheduler.addReRing(this, it, now)
        }
        silence()
        store.ringing = JSONObject(alarm.toString()).put("startedAt", now)
        val ringMs = if (alarm.isNull("ringMs")) null else alarm.getLong("ringMs")
        // Listed now, so the next wake-up ring survives a restart during this one.
        if (!alarm.isNull("wakeUpRing")) {
            val end = now + ringMs!!
            store.addEvent("ringStarted", alarm, end)
            AlarmScheduler.addReRing(this, alarm, end)
        }
        startSound()
        @Suppress("DEPRECATION")
        getSystemService(Vibrator::class.java)
            .vibrate(VibrationEffect.createWaveform(longArrayOf(0, 800, 800), 0), audio)
        if (ringMs != null) {
            handler.postDelayed({ finish("$key stopped by itself after ${ringMs / 1000}s") }, ringMs)
        }
        // The full-screen intent does not reopen a screen that is already open.
        sendBroadcast(Intent(ACTION_CHANGED).setPackage(packageName))
    }

    private fun answer(intent: Intent, type: String) {
        val store = AlarmStore(this)
        val alarm = store.ringing
        if (alarm == null) {
            stopSelf()
            return
        }
        val key = alarm.getString("key")
        // A button of an alarm that has been replaced does nothing.
        if (intent.getStringExtra(EXTRA_KEY) != key) return
        val now = System.currentTimeMillis()
        store.addEvent(type, alarm, now)
        AlarmScheduler.removeReRings(this, key)
        if (type == "snoozed") AlarmScheduler.add(this, AlarmQueue.snoozed(alarm, now))
        finish("$key $type by button")
        Planner.run(this)
    }

    private fun silence() {
        handler.removeCallbacksAndMessages(null)
        getSystemService(Vibrator::class.java).cancel()
        player?.release()
        player = null
    }

    private fun finish(reason: String) {
        AlarmStore(this).log(reason)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun startSound() {
        var source = "system alarm sound"
        player = try {
            play(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM))
        } catch (e: Exception) {
            // The system sound can be unreadable before the first unlock. An alarm must still ring.
            AlarmStore(this).logError("system alarm sound", e)
            source = "own tone"
            play(Uri.parse("android.resource://$packageName/${R.raw.alarm_tone}"))
        }
        val volume = getSystemService(AudioManager::class.java)
            .getStreamVolume(AudioManager.STREAM_ALARM)
        AlarmStore(this).log("sound started: $source, alarm volume $volume")
    }

    private fun play(uri: Uri) = MediaPlayer().apply {
        setAudioAttributes(audio)
        setDataSource(this@AlarmService, uri)
        isLooping = true
        setOnErrorListener { _, what, extra ->
            AlarmStore(this@AlarmService).log("error in player: what=$what extra=$extra")
            false
        }
        setWakeMode(this@AlarmService, PowerManager.PARTIAL_WAKE_LOCK)
        prepare()
        start()
    }

    private fun notification(alarm: JSONObject): Notification {
        val channel = NotificationChannel(CHANNEL, "آلارم", NotificationManager.IMPORTANCE_HIGH)
        channel.setSound(null, null)
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        val screen = PendingIntent.getActivity(
            this, 1, Intent(this, RingActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        val key = alarm.getString("key")
        fun button(label: String, action: String, request: Int) = Notification.Action.Builder(
            null,
            label,
            PendingIntent.getService(
                this, request, command(this, action, key),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            ),
        ).build()
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(alarm.getString("title"))
            .setContentText(alarm.getString("body"))
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setContentIntent(screen)
            .setFullScreenIntent(screen, true)
            .addAction(button("توقف", ACTION_STOP, 2))
            .addAction(button("تعویق", ACTION_SNOOZE, 4))
            .build()
    }

    companion object {
        const val ACTION_RING = "io.github.mrh001os.zaman_khales.RING"
        const val ACTION_STOP = "io.github.mrh001os.zaman_khales.STOP"
        const val ACTION_SNOOZE = "io.github.mrh001os.zaman_khales.SNOOZE"
        const val ACTION_STOPPED = "io.github.mrh001os.zaman_khales.STOPPED"
        const val ACTION_CHANGED = "io.github.mrh001os.zaman_khales.CHANGED"
        const val EXTRA_ALARM = "alarm"
        private const val EXTRA_KEY = "key"
        private const val CHANNEL = "alarm"
        private val audio = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

        /** Whether the service exists in this process. */
        var active = false
            private set

        fun command(context: Context, action: String, key: String): Intent =
            Intent(context, AlarmService::class.java).setAction(action).putExtra(EXTRA_KEY, key)
    }
}
