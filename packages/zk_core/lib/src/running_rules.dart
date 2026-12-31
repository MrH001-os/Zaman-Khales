import 'dart:math';

import 'alarm.dart';
import 'models.dart';
import 'time.dart';
import 'work.dart';

const _groupBreakMax = 201;

/// The group of [running]; a break has none of its own.
Group? groupOf(AlarmData data, Segment running) {
  var id = running.groupId;
  if (id == null) {
    for (final segment in data.segments.reversed) {
      if (segment.sessionId == running.sessionId &&
          segment.type == SegmentType.work &&
          segment.groupId != null) {
        id = segment.groupId;
        break;
      }
    }
  }
  id ??= data.selectedGroupId;
  for (final group in data.groups) {
    if (group.id == id) return group;
  }
  return null;
}

/// The times [base] + n × [step] that are not before [from], up to [to].
Iterable<int> _series(int base, int step, int from, int to) sync* {
  var at = base;
  if (at < from) {
    if (step <= 0) return;
    at += ((from - at + step - 1) ~/ step) * step;
  }
  while (at <= to) {
    yield at;
    if (step <= 0) return;
    at += step;
  }
}

/// Automatic "break over" alarms of the running break. A snooze holds them back
/// until it is due, and the series then continues from that ring.
Iterable<Alarm> breakAlarms(
  AlarmData data,
  List<Item> items,
  AlarmSettings settings,
  TimeZone zone,
  int from,
  int to,
) sync* {
  final running = data.running;
  if (running == null || running.type != SegmentType.rest) return;
  final a = running.start;

  Item? task;
  for (final item in items) {
    if (item.kind != ItemKind.task || item.start > a || a >= item.end) continue;
    if (task == null || item.start > task.start) task = item;
  }
  FlexRule? block;
  if (task == null && running.flexId != null) {
    final day = zone.dayOf(a);
    for (final rule in data.flex) {
      if (rule.id != running.flexId || rule.habit) continue;
      if (day < rule.from || (rule.until != null && day > rule.until!)) {
        continue;
      }
      if (block == null || rule.from >= block.from) block = rule;
    }
  }

  final limit = task?.breakMinutes ?? block?.breakMinutes ?? 0;
  final group = groupOf(data, running);
  final groupLimit = group?.breakMinutes ?? 0;
  if (limit <= 0 && groupLimit <= 0) return;

  final rangHere = data.rang.where((alarm) => alarm.breakStart == a);
  final automatic = rangHere.where((alarm) => !alarm.snoozed).length;
  int? heldUntil;
  for (final alarm in [...rangHere, ...data.pending]) {
    if (alarm.snoozed && alarm.breakStart == a) {
      heldUntil = max(heldUntil ?? alarm.at, alarm.at);
    }
  }

  final int step;
  final int allowed;
  if (limit > 0) {
    step = settings.breakRepeatSeconds * 1000;
    allowed = step > 0 ? settings.breakRepeatMax : 1;
  } else {
    final minutes =
        group!.breakRepeatMinutes ?? settings.groupBreakRepeatMinutes;
    step = minutes * minuteMs;
    allowed = _groupBreakMax;
  }
  if (automatic >= allowed) return;

  final base = heldUntil != null
      ? heldUntil + step
      : a + (limit > 0 ? limit : groupLimit) * minuteMs;
  if (heldUntil != null && step <= 0) return;

  final kind = limit > 0 ? 'br' : 'gb';
  final rung = {for (final alarm in rangHere) alarm.key};
  var number = automatic;
  final due = _series(
    base,
    step,
    from,
    to,
  ).where((at) => !rung.contains('$kind:$a:$at')).take(allowed - automatic);
  for (final at in due) {
    final String body;
    if (limit <= 0) {
      body = number == 0
          ? '${group!.name} — استراحت از $groupLimit دقیقه گذشت؛ برگرد سر کار'
          : '${group!.name} — هنوز داری استراحت می‌کنی '
                '(${(at - a) ~/ minuteMs} دقیقه)؛ برگرد سر کار';
    } else {
      final label =
          task?.label ?? block?.label ?? (task != null ? 'تسک' : 'بلوک');
      body = '$label — ${_breakText(data, task, block, a, number, zone)}';
    }
    number++;
    yield Alarm(
      key: '$kind:$a:$at',
      kind: AlarmKind.breakEnd,
      at: at,
      title: 'پایان استراحت',
      body: body,
      urgency: settings.urgency[AlarmKind.breakEnd]!,
      breakStart: a,
    );
  }
}

String _breakText(
  AlarmData data,
  Item? task,
  FlexRule? block,
  int breakStart,
  int number,
  TimeZone zone,
) {
  if (number > 0) return 'هنوز داری استراحت می‌کنی؛ برگرد سر کار';
  final breaks = data.segments.where((s) => s.type == SegmentType.rest);
  final int earlier;
  if (task != null) {
    earlier = breaks
        .where((s) => s.start >= task.start && s.start < task.end)
        .length;
  } else {
    final day = zone.dayOf(breakStart);
    earlier = breaks
        .where((s) => s.flexId == block!.id && zone.dayOf(s.start) == day)
        .length;
  }
  final used = earlier + 1;
  final count = task?.breakCount ?? block!.breakCount;
  if (count > 0 && used <= count) return 'استراحت $used از $count تموم شد';
  return 'این استراحت از سهمیه‌ی ${task != null ? 'تسک' : 'بلوک'} بیرونه';
}

/// "Are you still there?" for a timer that was probably forgotten.
Iterable<Alarm> longRunAlarms(
  AlarmData data,
  AlarmSettings settings,
  int from,
  int to,
) sync* {
  final running = data.running;
  if (running == null) return;
  final group = groupOf(data, running);
  if (group?.skipsLongRun ?? false) return;
  final working = running.type == SegmentType.work;
  if (!working && group?.breakMinutes != null) return;

  var limit = working ? settings.longWorkMinutes : settings.longBreakMinutes;
  var repeat = settings.longRepeatMinutes;
  final own = group?.longRunMinutes;
  if (working && own != null) limit = repeat = own;
  if (limit <= 0) return;

  final a = running.start;
  for (final at in _series(a + limit * minuteMs, repeat * minuteMs, from, to)) {
    final minutes = (at - a) ~/ minuteMs;
    final hours = minutes >= 60 ? '${minutes ~/ 60} ساعت و ' : '';
    yield Alarm(
      key: 'lr:$a:$at',
      kind: AlarmKind.longRun,
      at: at,
      title: 'هنوز اینجایی؟',
      body:
          'تایمر ${working ? 'کار' : 'استراحت'} «${group?.name ?? ''}» '
          '$hours${minutes % 60} دقیقه است که روشنه. '
          'اگه فراموش کردی، متوقفش کن.',
      urgency: settings.urgency[AlarmKind.longRun]!,
    );
  }
}

/// The moments at which the running flex block completes another block today.
Iterable<Alarm> blockDoneAlarms(
  AlarmData data,
  AlarmSettings settings,
  TimeZone zone,
  int now,
) sync* {
  final running = data.running;
  if (running == null || running.type != SegmentType.work) return;
  final id = running.flexId;
  if (id == null) return;
  final today = zone.dayOf(now);
  // Tomorrow too: the block can keep running past midnight.
  for (final day in [today, today.addDays(1)]) {
    final startedAt = max(running.start, zone.at(day));
    final before = flexWorkMs(data, id, day, startedAt, zone);
    for (final rule in flexActiveOn(data.flex, day)) {
      if (rule.id != id || rule.habit || rule.lengthMinutes <= 0) continue;
      final length = rule.lengthMinutes * minuteMs;
      for (var n = 1; n <= rule.count; n++) {
        final at = startedAt + n * length - before;
        if (at < startedAt || at >= zone.at(day.addDays(1))) continue;
        yield Alarm(
          key: 'fb:$id:$day:$n',
          kind: AlarmKind.taskEnd,
          at: at,
          title: 'پایان بلوک',
          body: '${rule.label} — بلوک $n از ${rule.count}',
          urgency: settings.urgency[AlarmKind.taskEnd]!,
        );
      }
    }
  }
}
