package io.github.mrh001os.zaman_khales

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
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

/** Rings until Stop is pressed, at most two minutes. */
class AlarmService : Service() {
    private var player: MediaPlayer? = null
    private val handler = Handler(Looper.getMainLooper())

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            finish("stopped by button")
            return START_NOT_STICKY
        }
        AlarmStore(this).logErrors("alarm service") {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(1, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
            } else {
                startForeground(1, notification())
            }
            AlarmStore(this).log("service started")
            if (player == null) ring()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        getSystemService(Vibrator::class.java).cancel()
        player?.release()
        player = null
        sendBroadcast(Intent(ACTION_STOPPED).setPackage(packageName))
        AlarmStore(this).log("service ended")
    }

    private fun ring() {
        startSound()
        @Suppress("DEPRECATION")
        getSystemService(Vibrator::class.java)
            .vibrate(VibrationEffect.createWaveform(longArrayOf(0, 800, 800), 0), audio)
        handler.postDelayed({ finish("stopped by itself after 2 minutes") }, MAX_RING_MS)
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

    private fun notification(): Notification {
        val channel = NotificationChannel(CHANNEL, "آلارم", NotificationManager.IMPORTANCE_HIGH)
        channel.setSound(null, null)
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        val screen = PendingIntent.getActivity(
            this, 1, Intent(this, RingActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        val stop = PendingIntent.getService(
            this, 2, Intent(this, AlarmService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("آلارم آزمایشی")
            .setContentText("زمان خالص")
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setContentIntent(screen)
            .setFullScreenIntent(screen, true)
            .addAction(Notification.Action.Builder(null, "توقف", stop).build())
            .build()
    }

    companion object {
        const val ACTION_STOP = "io.github.mrh001os.zaman_khales.STOP"
        const val ACTION_STOPPED = "io.github.mrh001os.zaman_khales.STOPPED"
        private const val CHANNEL = "alarm"
        private const val MAX_RING_MS = 120_000L
        private val audio = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
    }
}
