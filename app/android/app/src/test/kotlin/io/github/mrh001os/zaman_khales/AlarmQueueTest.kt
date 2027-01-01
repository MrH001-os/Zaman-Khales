package io.github.mrh001os.zaman_khales

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AlarmQueueTest {
    private fun alarm(key: String, wakeUpRing: Int? = null, urgency: String = "critical") =
        JSONObject()
            .put("key", key)
            .put("at", 1000L)
            .put("urgency", urgency)
            .put("wakeUpRing", wakeUpRing ?: JSONObject.NULL)
            .put("expires", 61_000L)
            .put("snoozeMs", 600_000L)
            .put("rings", 3)
            .put("ringGapMs", 600_000L)

    @Test
    fun snoozeUsesTheKeyOfTheDartCodeAndNeverExpires() {
        val snoozed = AlarmQueue.snoozed(alarm("te:1:1000"), 5000)
        assertEquals("sz:605000:te:1:1000", snoozed.getString("key"))
        assertEquals(605_000L, snoozed.getLong("at"))
        assertTrue(snoozed.isNull("wakeUpRing"))
        assertTrue(!AlarmQueue.expired(snoozed, Long.MAX_VALUE))
    }

    @Test
    fun aWakeUpRingsThreeTimes() {
        val first = alarm("te:1:1000", wakeUpRing = 1)
        val second = AlarmQueue.reRing(first, 5000)!!
        assertEquals("wu:605000:te:1:1000", second.getString("key"))
        assertTrue(AlarmQueue.isReRingOf(second, "te:1:1000"))
        val third = AlarmQueue.reRing(second, 700_000)!!
        assertEquals(3, third.getInt("wakeUpRing"))
        assertNull(AlarmQueue.reRing(third, 2_000_000))
        assertNull(AlarmQueue.reRing(alarm("te:2:1000"), 5000))
        assertEquals(1, AlarmQueue.snoozed(third, 0).getInt("wakeUpRing"))
    }

    @Test
    fun oldComputedAlarmsExpireAndTheLastCriticalOneRings() {
        assertTrue(!AlarmQueue.expired(alarm("a"), 61_000))
        assertTrue(AlarmQueue.expired(alarm("a"), 61_001))
        val due = listOf(alarm("a"), alarm("b"), alarm("c", urgency = "normal"))
        assertEquals("b", AlarmQueue.toRing(due)!!.getString("key"))
    }
}
