package io.github.mrh001os.zaman_khales

import android.content.BroadcastReceiver
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.UserManager
import io.flutter.FlutterInjector
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.embedding.engine.dart.DartExecutor
import io.flutter.plugin.common.MethodChannel

/**
 * Runs the Dart entry point `alarmSync` without a screen. It applies the stored
 * events to the database and sends back a new list.
 */
object Planner {
    // Lets a ringing alarm start before the engine occupies the main thread.
    private const val START_DELAY_MS = 1_500L
    // Below the time Android allows a broadcast receiver.
    private const val RECEIVER_MS = 9_000L
    private const val TIMEOUT_MS = 30_000L
    private var engine: FlutterEngine? = null
    private var again = false
    private val waiting = mutableListOf<BroadcastReceiver.PendingResult>()
    private val handler = Handler(Looper.getMainLooper())
    private var timeout: Runnable? = null

    fun run(context: Context, result: BroadcastReceiver.PendingResult? = null) {
        val app = context.applicationContext
        if (result != null) {
            handler.post { waiting.add(result) }
            handler.postDelayed({ if (waiting.remove(result)) result.finish() }, RECEIVER_MS)
        }
        handler.postDelayed({
            if (!app.getSystemService(UserManager::class.java).isUserUnlocked) {
                AlarmStore(app).log("list not rebuilt: phone not unlocked yet")
                finish()
            } else if (engine != null) {
                again = true
            } else {
                start(app)
            }
        }, START_DELAY_MS)
    }

    private fun start(context: Context) {
        val store = AlarmStore(context)
        try {
            val loader = FlutterInjector.instance().flutterLoader()
            loader.startInitialization(context)
            loader.ensureInitializationComplete(context, null)
            val started = FlutterEngine(context)
            engine = started
            AlarmChannel(context).attach(started.dartExecutor.binaryMessenger)
            MethodChannel(started.dartExecutor.binaryMessenger, "zk/planner")
                .setMethodCallHandler { call, reply ->
                    reply.success(null)
                    if (call.method == "error") store.log("error in list rebuild: ${call.arguments}")
                    handler.post { stop(context) }
                }
            started.dartExecutor.executeDartEntrypoint(
                DartExecutor.DartEntrypoint(loader.findAppBundlePath(), "alarmSync"),
            )
            timeout = Runnable {
                store.log("error in list rebuild: timed out")
                stop(context)
            }.also { handler.postDelayed(it, TIMEOUT_MS) }
        } catch (e: Exception) {
            // A ringing alarm does not depend on this; the next start applies the events.
            store.logError("list rebuild", e)
            stop(context)
        }
    }

    private fun stop(context: Context) {
        timeout?.let(handler::removeCallbacks)
        val finished = engine
        engine = null
        // Destroying inside the channel callback is not safe.
        handler.post { finished?.destroy() }
        if (again) {
            again = false
            start(context)
        } else {
            finish()
        }
    }

    private fun finish() {
        waiting.forEach { it.finish() }
        waiting.clear()
    }
}
