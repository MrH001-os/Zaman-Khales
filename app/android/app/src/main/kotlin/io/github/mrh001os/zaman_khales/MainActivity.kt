package io.github.mrh001os.zaman_khales

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "zk/alarm")
            .setMethodCallHandler { call, result ->
                val store = AlarmStore(this)
                store.logErrors(call.method) {
                    when (call.method) {
                        "status" -> result.success(status(store))
                        "schedule" -> {
                            val minutes = call.arguments as Int
                            AlarmScheduler.schedule(this, System.currentTimeMillis() + minutes * 60_000L)
                            result.success(null)
                        }
                        "scheduleAt" -> {
                            AlarmScheduler.schedule(this, call.arguments as Long)
                            result.success(null)
                        }
                        "confirmAppLaunch" -> {
                            store.appLaunchConfirmed = call.arguments as Boolean
                            store.log("app launch setting confirmed by user: ${store.appLaunchConfirmed}")
                            result.success(null)
                        }
                        "cancel" -> {
                            AlarmScheduler.cancel(this)
                            result.success(null)
                        }
                        "clearLog" -> {
                            store.clearLog()
                            result.success(null)
                        }
                        "fix" -> {
                            fix(call.arguments as String)
                            result.success(null)
                        }
                        else -> result.notImplemented()
                    }
                }
            }
    }

    override fun onResume() {
        super.onResume()
        AlarmStore(this).log("app opened; ${Permissions.describe(this)}")
    }

    private fun status(store: AlarmStore): Map<String, Any?> = mapOf(
        "notifications" to Permissions.notifications(this),
        "exactAlarms" to Permissions.exactAlarms(this),
        "fullScreen" to Permissions.fullScreen(this),
        // Null on phones that do not have the setting.
        "appLaunch" to store.appLaunchConfirmed.takeIf { AppLaunch.required },
        "due" to store.due.takeIf { it != 0L }?.let { AlarmStore.format(it) },
        "log" to store.log,
    )

    private fun fix(what: String) {
        val app = Uri.parse("package:$packageName")
        when (what) {
            "notifications" ->
                if (Build.VERSION.SDK_INT >= 33 && canAskForNotifications()) {
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
                } else {
                    startActivity(
                        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(Settings.EXTRA_APP_PACKAGE, packageName),
                    )
                }
            "exactAlarms" ->
                startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, app))
            "fullScreen" ->
                startActivity(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, app))
            "appLaunch" -> AppLaunch.openSettings(this)
            "appSettings" ->
                startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app))
        }
    }

    /** Android stops showing the permission dialog after two refusals. */
    private fun canAskForNotifications(): Boolean {
        val prefs = getPreferences(MODE_PRIVATE)
        val first = !prefs.getBoolean("askedForNotifications", false)
        prefs.edit().putBoolean("askedForNotifications", true).apply()
        return first || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)
    }
}
