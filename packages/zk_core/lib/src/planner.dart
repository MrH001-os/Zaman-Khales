import 'alarm.dart';
import 'day_rules.dart';
import 'models.dart';
import 'running_rules.dart';
import 'time.dart';

/// The alarms to schedule, in the order they are due. The platform rebuilds the
/// list after every change, alarm, Stop, Snooze and restart, and daily.
///
/// Computed alarms older than the grace period are left out. Pending snoozes and
/// re-rings stay however late they are, except those of a break that has ended.
List<Alarm> planAlarms(
  AlarmData data, {
  required int now,
  required TimeZone zone,
  AlarmSettings settings = const AlarmSettings(),
  Duration horizon = const Duration(hours: 48),
}) {
  final from = now - settings.graceSeconds * 1000;
  final to = now + horizon.inMilliseconds;
  final today = zone.dayOf(now);
  final lastDay = zone.dayOf(to);

  // Two days back covers items that started earlier and end now.
  final items = [
    ...data.items,
    for (final rule in data.rules)
      ...rule.occurrences(today.addDays(-2), lastDay, zone),
  ];

  final computed = [
    ...itemAlarms(data, items, settings),
    ...breakAlarms(data, items, settings, zone, from, to),
    ...longRunAlarms(data, settings, from, to),
    ...blockDoneAlarms(data, settings, zone, now),
    for (final day in daysBetween(today.addDays(-1), lastDay)) ...[
      ...flexReminders(data, day, settings, zone),
      ...counterReminders(data, day, settings, zone),
    ],
  ];

  final running = data.running;
  final rang = {for (final alarm in data.rang) alarm.key};
  final planned = [
    for (final alarm in computed)
      if (alarm.at >= from && alarm.at <= to) alarm,
    for (final alarm in data.pending)
      if (alarm.breakStart == null ||
          (running?.type == SegmentType.rest &&
              running!.start == alarm.breakStart))
        alarm,
  ].where((alarm) => !rang.contains(alarm.key)).toList();
  return planned..sort((a, b) => a.at.compareTo(b.at));
}
