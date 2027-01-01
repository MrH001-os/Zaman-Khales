package io.github.mrh001os.zaman_khales

import org.json.JSONObject

/**
 * Operations on the scheduled list built by the Dart code. Snooze and wake-up
 * re-rings are repeated here, with the same keys as zk_core, because they must
 * work before the first unlock, when the database cannot be read.
 */
object AlarmQueue {
    fun snoozed(alarm: JSONObject, now: Long): JSONObject {
        val due = now + alarm.getLong("snoozeMs")
        return copy(alarm, "sz:$due:${alarm.getString("key")}", due).apply {
            put("snoozed", true)
            if (!alarm.isNull("wakeUpRing")) put("wakeUpRing", 1)
        }
    }

    /** The next ring of a wake-up alarm whose ring ends at [endedAt]. */
    fun reRing(alarm: JSONObject, endedAt: Long): JSONObject? {
        if (alarm.isNull("wakeUpRing")) return null
        val ring = alarm.getInt("wakeUpRing")
        if (ring >= alarm.getInt("rings")) return null
        val due = endedAt + alarm.getLong("ringGapMs")
        return copy(alarm, "wu:$due:${alarm.getString("key")}", due).apply {
            put("wakeUpRing", ring + 1)
            put("snoozed", false)
        }
    }

    fun isReRingOf(entry: JSONObject, key: String): Boolean {
        val other = entry.getString("key")
        return other.startsWith("wu:") && other.endsWith(":$key")
    }

    /** Computed alarms older than the grace period are skipped. */
    fun expired(entry: JSONObject, now: Long) =
        !entry.isNull("expires") && now > entry.getLong("expires")

    /** The list is in the order to ring, so the last critical alarm wins. */
    fun toRing(due: List<JSONObject>) = due.lastOrNull { it.optString("urgency") == "critical" }

    private fun copy(alarm: JSONObject, key: String, at: Long) =
        JSONObject(alarm.toString()).apply {
            put("key", key)
            put("at", at)
            put("expires", JSONObject.NULL)
        }
}
