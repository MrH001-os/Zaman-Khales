import 'dart:math';

import 'models.dart';
import 'time.dart';

/// Work of one flex block on [day], with the running segment counted to [now].
int flexWorkMs(AlarmData data, int flexId, Day day, int now, TimeZone zone) {
  final first = zone.at(day);
  final last = zone.at(day.addDays(1));
  var total = 0;
  for (final segment in [...data.segments, ?data.running]) {
    if (segment.type != SegmentType.work || segment.flexId != flexId) continue;
    total += max(0, min(segment.end ?? now, last) - max(segment.start, first));
  }
  return total;
}

/// The rule versions active on [day]; of several versions of one id the newest.
Iterable<FlexRule> flexActiveOn(Iterable<FlexRule> rules, Day day) {
  final active = <int, FlexRule>{};
  for (final rule in rules) {
    if (day < rule.from || (rule.until != null && day > rule.until!)) continue;
    if (!rule.weekdays.contains(day.weekday)) continue;
    final other = active[rule.id];
    if (other == null || rule.from >= other.from) active[rule.id] = rule;
  }
  return active.values;
}

/// The counter versions in force on [day] whose counting range includes it.
Iterable<Counter> countersOn(Iterable<Counter> counters, Day day) =>
    counters.where(
      (c) =>
          day >= c.validFrom &&
          (c.validUntil == null || day <= c.validUntil!) &&
          day >= c.from &&
          (c.until == null || day <= c.until!),
    );

({double total, double today, int quota}) counterProgress(
  Counter counter,
  Map<(int, Day), double> entries,
  Day day,
) {
  var total = 0.0;
  var today = 0.0;
  for (final MapEntry(key: (id, entryDay), :value) in entries.entries) {
    if (id != counter.id || entryDay < counter.from) continue;
    if (counter.until != null && entryDay > counter.until!) continue;
    total += value;
    if (entryDay == day) today = value;
  }
  final daysLeft = counter.until == null
      ? 1
      : max(1, day.daysUntil(counter.until!) + 1);
  // Entries have two decimals; rounding keeps float noise out of ceil().
  final left = (max(1.0, counter.target) - (total - today)) * 100;
  final quota = max(0, (left.round() / 100 / daysLeft).ceil());
  return (total: total, today: today, quota: quota);
}
