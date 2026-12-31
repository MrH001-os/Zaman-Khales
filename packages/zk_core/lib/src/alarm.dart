import 'time.dart';

enum AlarmKind {
  taskStart,
  taskEnd,
  breakEnd,
  longRun,
  flexRemind,
  counterRemind,
}

enum Urgency { low, normal, critical }

class AlarmSettings {
  const AlarmSettings({
    this.urgency = const {
      AlarmKind.taskStart: Urgency.normal,
      AlarmKind.taskEnd: Urgency.critical,
      AlarmKind.breakEnd: Urgency.critical,
      AlarmKind.longRun: Urgency.critical,
      AlarmKind.flexRemind: Urgency.normal,
      AlarmKind.counterRemind: Urgency.normal,
    },
    this.longWorkMinutes = 180,
    this.longBreakMinutes = 60,
    this.longRepeatMinutes = 30,
    this.flexRemindMinute = 21 * 60,
    this.counterRemindMinute = 21 * 60,
    this.maxRingSeconds = 120,
    this.snoozeMinutes = 10,
    this.groupBreakRepeatMinutes = 5,
    this.breakRepeatSeconds = 180,
    this.breakRepeatMax = 10,
    this.graceSeconds = 60,
  });

  final Map<AlarmKind, Urgency> urgency;

  /// Zero turns the check off.
  final int longWorkMinutes;
  final int longBreakMinutes;
  final int longRepeatMinutes;
  final int flexRemindMinute;
  final int counterRemindMinute;

  /// Zero means until stopped.
  final int maxRingSeconds;
  final int snoozeMinutes;
  final int groupBreakRepeatMinutes;

  /// Zero means once.
  final int breakRepeatSeconds;
  final int breakRepeatMax;
  final int graceSeconds;
}

class Alarm {
  const Alarm({
    required this.key,
    required this.kind,
    required this.at,
    required this.title,
    required this.body,
    required this.urgency,
    this.breakStart,
    this.wakeUpRing,
    this.snoozed = false,
  });

  /// The same alarm always has the same key, so it rings once.
  final String key;
  final AlarmKind kind;
  final int at;
  final String title;
  final String body;
  final Urgency urgency;

  /// Start of the break, for "break over" alarms.
  final int? breakStart;

  /// 1 to 3 for the wake-up alarm, null for every other alarm.
  final int? wakeUpRing;
  final bool snoozed;

  bool get critical => urgency == Urgency.critical;

  Alarm copyWith({
    required String key,
    required int at,
    required int? wakeUpRing,
    bool snoozed = false,
  }) => Alarm(
    key: key,
    kind: kind,
    at: at,
    title: title,
    body: body,
    urgency: urgency,
    breakStart: breakStart,
    wakeUpRing: wakeUpRing,
    snoozed: snoozed,
  );

  @override
  String toString() => '$key @ $at';
}

const wakeUpRingMs = 10 * minuteMs;
const wakeUpGapMs = 10 * minuteMs;
const wakeUpRings = 3;

/// How long [alarm] rings by itself, or null for "until stopped".
int? ringDurationMs(Alarm alarm, AlarmSettings settings) {
  if (alarm.wakeUpRing != null) return wakeUpRingMs;
  final seconds = settings.maxRingSeconds;
  return seconds > 0 ? seconds * 1000 : null;
}

/// The pending alarm that Snooze creates. A snoozed wake-up starts a new series.
Alarm snooze(Alarm alarm, int now, AlarmSettings settings) {
  final due = now + settings.snoozeMinutes * minuteMs;
  return alarm.copyWith(
    key: 'sz:$due:${alarm.key}',
    at: due,
    wakeUpRing: alarm.wakeUpRing == null ? null : 1,
    snoozed: true,
  );
}

/// The next ring of an unanswered wake-up alarm whose ring ended at [endedAt],
/// either by itself or because another alarm replaced it.
Alarm? nextWakeUpRing(Alarm alarm, int endedAt) {
  final ring = alarm.wakeUpRing;
  if (ring == null || ring >= wakeUpRings) return null;
  final due = endedAt + wakeUpGapMs;
  return alarm.copyWith(
    key: 'wu:$due:${alarm.key}',
    at: due,
    wakeUpRing: ring + 1,
  );
}

/// Splits alarms that are due together into the one that rings and the ones
/// that only show a notification. The wake-up alarm wins; otherwise the last.
({Alarm? ring, List<Alarm> notify}) resolveDue(List<Alarm> due) {
  Alarm? ring;
  for (final alarm in due.where((alarm) => alarm.critical)) {
    if (ring?.wakeUpRing == null || alarm.wakeUpRing != null) ring = alarm;
  }
  return (
    ring: ring,
    notify: [
      for (final alarm in due)
        if (!identical(alarm, ring)) alarm,
    ],
  );
}
