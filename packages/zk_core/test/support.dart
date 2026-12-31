import 'package:zk_core/zk_core.dart';

/// UTC, so results do not depend on the machine that runs the tests.
class UtcZone implements TimeZone {
  const UtcZone();

  @override
  Day dayOf(int time) {
    final t = DateTime.fromMillisecondsSinceEpoch(time, isUtc: true);
    return Day(t.year, t.month, t.day);
  }

  @override
  int at(Day day, [int minutes = 0]) => DateTime.utc(
    day.year,
    day.month,
    day.day,
    0,
    minutes,
  ).millisecondsSinceEpoch;
}

const zone = UtcZone();

/// Saturday.
final today = Day(2026, 10, 10);

int at(int hour, [int minute = 0, Day? day]) =>
    zone.at(day ?? today, hour * 60 + minute);

String clock(int time) => DateTime.fromMillisecondsSinceEpoch(
  time,
  isUtc: true,
).toIso8601String().substring(11, 16);

List<Alarm> plan(
  AlarmData data,
  int now, {
  AlarmSettings settings = const AlarmSettings(),
  Duration horizon = const Duration(hours: 4),
}) => planAlarms(
  data,
  now: now,
  zone: zone,
  settings: settings,
  horizon: horizon,
);

/// The clock times of the alarms of one kind.
List<String> times(List<Alarm> alarms, AlarmKind kind) => [
  for (final alarm in alarms)
    if (alarm.kind == kind) clock(alarm.at),
];

Segment work(
  int start, {
  int? end,
  int group = 1,
  int? flex,
  int session = 1,
}) => Segment(
  type: SegmentType.work,
  start: start,
  end: end,
  sessionId: session,
  groupId: group,
  flexId: flex,
);

Segment rest(int start, {int? end, int? flex, int session = 1}) => Segment(
  type: SegmentType.rest,
  start: start,
  end: end,
  sessionId: session,
  flexId: flex,
);

Item item(
  int start,
  int end, {
  String id = '1',
  ItemKind kind = ItemKind.task,
  String label = 'زیست',
  int breakMinutes = 0,
  int breakCount = 0,
  bool sleep = false,
}) => Item(
  id: id,
  kind: kind,
  label: label,
  start: start,
  end: end,
  breakMinutes: breakMinutes,
  breakCount: breakCount,
  sleep: sleep,
);

const noLongRun = AlarmSettings(longWorkMinutes: 0, longBreakMinutes: 0);
