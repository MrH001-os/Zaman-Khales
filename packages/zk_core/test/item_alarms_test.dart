import 'package:test/test.dart';
import 'package:zk_core/zk_core.dart';

import 'support.dart';

void main() {
  test('a task alarms at its start and end', () {
    final alarms = plan(AlarmData(items: [item(at(9), at(11))]), at(8));
    expect(times(alarms, AlarmKind.taskStart), ['09:00']);
    expect(times(alarms, AlarmKind.taskEnd), ['11:00']);
  });

  test('events have no end alarm; habits have both', () {
    final event = item(at(9), at(10), kind: ItemKind.event);
    final habit = item(at(11), at(12), id: '2', kind: ItemKind.habit);
    final alarms = plan(AlarmData(items: [event, habit]), at(8));
    expect(times(alarms, AlarmKind.taskStart), ['09:00', '11:00']);
    expect(times(alarms, AlarmKind.taskEnd), ['12:00']);
  });

  test('running work suppresses the start alarm only', () {
    final data = AlarmData(items: [item(at(9), at(11))], running: work(at(8)));
    final alarms = plan(data, at(8, 30), settings: noLongRun);
    expect(alarms.map((a) => a.kind), [AlarmKind.taskEnd]);
  });

  test('alarms older than the grace period are skipped', () {
    final data = AlarmData(items: [item(at(9), at(11))]);
    expect(times(plan(data, at(9, 1)), AlarmKind.taskStart), ['09:00']);
    expect(times(plan(data, at(9, 1) + 1000), AlarmKind.taskStart), isEmpty);
  });

  test('an alarm that rang is not planned again', () {
    final data = AlarmData(items: [item(at(9), at(11))]);
    final first = plan(data, at(9)).first;
    final again = AlarmData(items: data.items, rang: [first]);
    expect(plan(again, at(9)).map((a) => a.kind), [AlarmKind.taskEnd]);
  });

  test('a repeat is computed with exceptions and an end date', () {
    final rule = WeeklyRule(
      id: 7,
      label: 'زیست',
      startMinute: 9 * 60,
      endMinute: 10 * 60,
      weekdays: {0, 2}, // Saturday, Monday
      from: today,
      until: untilForWeeks(today, 2),
      excluded: {Day(2026, 10, 12)},
    );
    expect(rule.until, Day(2026, 10, 23));
    final days = rule
        .occurrences(today, today.addDays(30), zone)
        .map((i) => '${zone.dayOf(i.start)}');
    expect(days, ['2026-10-10', '2026-10-17', '2026-10-19']);
  });

  test('a repeat has no 180 day limit', () {
    final rule = WeeklyRule(
      id: 7,
      label: 'x',
      startMinute: 0,
      endMinute: 60,
      weekdays: {0, 1, 2, 3, 4, 5, 6},
      from: today,
    );
    final far = today.addDays(1000);
    expect(rule.occurrences(far, far, zone), hasLength(1));
  });

  test('sleep before 05:00 is at the end of its day', () {
    WeeklyRule sleep(int start) => WeeklyRule(
      id: 1,
      kind: ItemKind.habit,
      label: 'خواب',
      startMinute: start,
      endMinute: 8 * 60,
      weekdays: {0},
      from: today,
      sleep: true,
    );
    Item only(int start) => sleep(start).occurrences(today, today, zone).single;

    expect(only(60).start, at(1, 0, today.addDays(1)));
    expect(only(60).end, at(8, 0, today.addDays(1)));
    expect(only(5 * 60).start, at(5));
    expect(only(23 * 60).start, at(23));
    expect(only(23 * 60).end, at(8, 0, today.addDays(1)));
  });

  test('yesterday\'s overnight repeat still ends this morning', () {
    final rule = WeeklyRule(
      id: 1,
      kind: ItemKind.habit,
      label: 'خواب',
      startMinute: 23 * 60,
      endMinute: 7 * 60,
      weekdays: {6}, // Friday
      from: today.addDays(-1),
      sleep: true,
    );
    final alarms = plan(AlarmData(rules: [rule]), at(6));
    expect(times(alarms, AlarmKind.taskEnd), ['07:00']);
    expect(alarms.single.wakeUpRing, 1);
  });

  group('the wake-up alarm', () {
    const settings = AlarmSettings();
    final wake = plan(
      AlarmData(items: [item(at(0), at(7), kind: ItemKind.habit, sleep: true)]),
      at(6),
    ).single;

    test('rings three times when ignored: 07:00, 07:20, 07:40', () {
      final rings = <Alarm>[wake];
      while (true) {
        final ring = rings.last;
        final end = ring.at + ringDurationMs(ring, settings)!;
        final next = nextWakeUpRing(ring, end);
        if (next == null) break;
        rings.add(next);
      }
      expect(rings.map((a) => clock(a.at)), ['07:00', '07:20', '07:40']);
      expect(rings.map((a) => a.wakeUpRing), [1, 2, 3]);
    });

    test('lasts 10 minutes; other alarms use the setting', () {
      final other = plan(AlarmData(items: [item(at(9), at(11))]), at(9)).first;
      expect(ringDurationMs(wake, settings), 10 * minuteMs);
      expect(ringDurationMs(other, settings), 120 * 1000);
    });

    test('a snooze starts a new series', () {
      final third = nextWakeUpRing(
        nextWakeUpRing(wake, at(7, 10))!,
        at(7, 30),
      )!;
      final snoozed = snooze(third, at(7, 41), settings);
      expect(clock(snoozed.at), '07:51');
      expect(snoozed.wakeUpRing, 1);
    });

    test('wins over an alarm due at the same moment', () {
      final alarms = plan(
        AlarmData(
          items: [
            item(at(0), at(7), kind: ItemKind.habit, sleep: true),
            item(at(6), at(7), id: '2'),
            item(at(7), at(8), id: '3'),
          ],
        ),
        at(7),
      );
      final due = alarms.where((a) => a.at == at(7)).toList();
      for (final order in [due, due.reversed.toList()]) {
        final result = resolveDue(order);
        expect(result.ring!.wakeUpRing, 1);
        expect(result.notify, hasLength(2));
        expect(result.notify, isNot(contains(result.ring)));
      }
    });
  });

  test('a snooze due while the device was off still rings', () {
    final alarm = plan(AlarmData(items: [item(at(9), at(11))]), at(11)).single;
    final snoozed = snooze(alarm, at(11, 1), const AlarmSettings());
    expect(clock(snoozed.at), '11:11');
    final later = plan(AlarmData(pending: [snoozed]), at(15));
    expect(later.single.key, snoozed.key);
  });
}
