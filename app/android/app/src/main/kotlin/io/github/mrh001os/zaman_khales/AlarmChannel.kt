package io.github.mrh001os.zaman_khales

import android.content.Context
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import org.json.JSONArray
import org.json.JSONObject

/** What the Dart side may ask for, from the app screen or the headless engine. */
class AlarmChannel(
    private val context: Context,
    private val onScreenCall: (MethodCall) -> Boolean = { false },
) {
    fun attach(messenger: BinaryMessenger) {
        MethodChannel(messenger, "zk/alarm").setMethodCallHandler { call, result ->
            val store = AlarmStore(context)
            store.logErrors(call.method) {
                when (call.method) {
                    "databasePath" -> {
                        val file = context.getDatabasePath("zk.db")
                        file.parentFile!!.mkdirs()
                        result.success(file.path)
                    }
                    "events" -> result.success(JSONArray(store.events).toString())
                    "replace" -> {
                        replace(store, call)
                        result.success(null)
                    }
                    "log" -> {
                        store.log(call.arguments as String)
                        result.success(null)
                    }
                    "status" -> result.success(status(store))
                    else ->
                        if (onScreenCall(call)) result.success(null) else result.notImplemented()
                }
            }
        }
    }

    private fun replace(store: AlarmStore, call: MethodCall) {
        val applied = call.argument<List<String>>("applied")!!.toSet()
        store.removeEvents(applied)
        val array = JSONArray(call.argument<String>("list")!!)
        AlarmScheduler.replace(context, List(array.length()) { array.getJSONObject(it) })
        // The new list does not know what happened while it was built.
        store.events.forEach(::applyToList)
    }

    private fun applyToList(event: JSONObject) {
        val alarm = event.getJSONObject("alarm")
        val key = alarm.getString("key")
        val at = event.getLong("at")
        when (event.getString("type")) {
            "fired" -> AlarmScheduler.remove(context, key)
            "stopped" -> AlarmScheduler.removeReRings(context, key)
            "ringStarted" -> {
                AlarmScheduler.removeReRings(context, key)
                AlarmScheduler.addReRing(context, alarm, at)
            }
            "snoozed" -> {
                AlarmScheduler.removeReRings(context, key)
                AlarmScheduler.add(context, AlarmQueue.snoozed(alarm, at))
            }
        }
    }

    private fun status(store: AlarmStore): Map<String, Any?> = mapOf(
        "notifications" to Permissions.notifications(context),
        "exactAlarms" to Permissions.exactAlarms(context),
        "fullScreen" to Permissions.fullScreen(context),
        // Null on phones that do not have the setting.
        "appLaunch" to store.appLaunchConfirmed.takeIf { AppLaunch.required },
        "log" to store.log,
    )
}
