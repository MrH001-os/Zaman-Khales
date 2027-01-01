package io.github.mrh001os.zaman_khales

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        AlarmChannel(this, ::screenCall).attach(flutterEngine.dartExecutor.binaryMessenger)
    }

    override fun onResume() {
        super.onResume()
        AlarmStore(this).log("app opened; ${Permissions.describe(this)}")
    }

    private fun screenCall(call: MethodCall): Boolean {
        val store = AlarmStore(this)
        when (call.method) {
            "confirmAppLaunch" -> {
                store.appLaunchConfirmed = call.arguments as Boolean
                store.log("app launch setting confirmed by user: ${store.appLaunchConfirmed}")
            }
            "clearLog" -> store.clearLog()
            "fix" -> fix(call.arguments as String)
            else -> return false
        }
        return true
    }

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
