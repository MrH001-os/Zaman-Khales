import 'alarm.dart';
import 'models.dart';
import 'time.dart';
import 'work.dart';

/// Start and end alarms of calendar items.
Iterable<Alarm> itemAlarms(
  AlarmData data,
  List<Item> items,
  AlarmSettings settings,
) sync* {
  final working = data.running?.type == SegmentType.work;
  for (final item in items) {
    final label = item.label.isEmpty ? 'تسک' : item.label;
    if (!working) {
      yield Alarm(
        key: 'ts:${item.id}:${item.start}',
        kind: AlarmKind.taskStart,
        at: item.start,
        title: 'شروع تسک',
        body: label,
        urgency: settings.urgency[AlarmKind.taskStart]!,
      );
    }
    if (item.kind != ItemKind.event) {
      yield Alarm(
        key: 'te:${item.id}:${item.end}',
        kind: AlarmKind.taskEnd,
        at: item.end,
        title: 'پایان تسک',
        body: label,
        urgency: settings.urgency[AlarmKind.taskEnd]!,
        wakeUpRing: item.kind == ItemKind.habit && item.sleep ? 1 : null,
      );
    }
  }
}

/// The "preferably before" reminders and the day-end reminder of one day.
Iterable<Alarm> flexReminders(
  AlarmData data,
  Day day,
  AlarmSettings settings,
  TimeZone zone,
) sync* {
  bool finished(FlexRule rule, int at) => rule.habit
      ? data.flexDone.contains((rule.id, day))
      : flexWorkMs(data, rule.id, day, at, zone) >= rule.targetMs;

  Alarm reminder(String key, int at, String title, String body) => Alarm(
    key: key,
    kind: AlarmKind.flexRemind,
    at: at,
    title: title,
    body: body,
    urgency: settings.urgency[AlarmKind.flexRemind]!,
  );

  final dayEnd = zone.at(day, settings.flexRemindMinute);
  final late = <String>[];
  for (final rule in flexActiveOn(data.flex, day)) {
    final label = rule.label.isEmpty ? 'بلوک' : rule.label;
    final by = rule.byMinute;
    if (by == null) {
      if (!finished(rule, dayEnd)) late.add(label);
      continue;
    }
    final at = zone.at(day, by);
    if (finished(rule, at)) continue;
    final clock =
        '${'${by ~/ 60}'.padLeft(2, '0')}:${'${by % 60}'.padLeft(2, '0')}';
    yield reminder(
      'fr:${rule.id}:$day',
      at,
      'ترجیحاً تا الان',
      '$label هنوز مونده (قرار بود قبل از $clock باشه)',
    );
  }
  if (late.isNotEmpty) {
    yield reminder(
      'fe:$day',
      dayEnd,
      'هنوز ${late.length} مورد مونده',
      late.join('، '),
    );
  }
}

/// One combined reminder for the counters below today's quota.
Iterable<Alarm> counterReminders(
  AlarmData data,
  Day day,
  AlarmSettings settings,
  TimeZone zone,
) sync* {
  final late = <String>[];
  for (final counter in countersOn(data.counters, day)) {
    final (:total, :today, :quota) = counterProgress(
      counter,
      data.counterEntries,
      day,
    );
    if (total >= counter.target || today >= quota) continue;
    final label = counter.label.isEmpty ? 'تسک' : counter.label;
    final text =
        '${_persian(quota - today)} ${counter.unit} از سهمیه‌ی «$label» مونده';
    late.add(text.replaceAll(RegExp(' +'), ' '));
  }
  if (late.isEmpty) return;
  yield Alarm(
    key: 'cr:$day',
    kind: AlarmKind.counterRemind,
    at: zone.at(day, settings.counterRemindMinute),
    title: late.length == 1
        ? 'سهمیه‌ی امروز'
        : 'هنوز ${_persian(late.length)} سهمیه مونده',
    body: late.join('، '),
    urgency: settings.urgency[AlarmKind.counterRemind]!,
  );
}

String _persian(num value) {
  final text = value == value.roundToDouble()
      ? '${value.round()}'
      : value.toStringAsFixed(2).replaceAll(RegExp(r'0+$'), '');
  return text.replaceAllMapped(
    RegExp('[0-9.]'),
    (m) => m[0] == '.' ? '٫' : '۰۱۲۳۴۵۶۷۸۹'[int.parse(m[0]!)],
  );
}
