import 'package:test/test.dart';
import 'package:zk_core/zk_core.dart';

import 'support.dart';

List<String> longRuns(
  Segment running, {
  Group group = const Group(id: 1, name: 'درس'),
  List<Item> items = const [],
}) => times(
  plan(
    AlarmData(groups: [group], running: running, items: items),
    running.start,
  ),
  AlarmKind.longRun,
);

FlexRule flexRule({
  int id = 3,
  bool habit = false,
  String label = 'کتاب',
  int? byMinute,
  int count = 2,
  int length = 45,
}) => FlexRule(
  id: id,
  habit: habit,
  label: label,
  weekdays: {0, 1, 2, 3, 4, 5, 6},
  from: today.addDays(-30),
  byMinute: byMinute,
  count: count,
  lengthMinutes: length,
);

Counter counter({double target = 70, Day? validFrom, Day? validUntil}) =>
    Counter(
      id: 1,
      label: 'ریاضی',
      unit: 'صفحه',
      target: target,
      from: Day(2026, 10, 8),
      until: Day(2026, 10, 14),
      validFrom: validFrom ?? Day(2026, 10, 8),
      validUntil: validUntil,
    );

final entries = {
  (1, Day(2026, 10, 8)): 8.0,
  (1, Day(2026, 10, 9)): 7.0,
  (1, today): 4.0,
};

void main() {
  group('are you still there?', () {
    test('work from 08:00 rings at 11:00 and every 30 minutes', () {
      expect(longRuns(work(at(8))).take(3), ['11:00', '11:30', '12:00']);
    });

    test('a break has its own limit', () {
      expect(longRuns(rest(at(8))).take(2), ['09:00', '09:30']);
    });

    test('a group limit is also the repeat interval', () {
      const own = Group(id: 1, name: 'درس', longRunMinutes: 45);
      expect(longRuns(work(at(8)), group: own).take(3), [
        '08:45',
        '09:30',
        '10:15',
      ]);
    });

    test('neutral groups are silent unless turned on', () {
      const sleep = Group(
        id: 1,
        name: 'خواب',
        direction: GroupDirection.neutral,
      );
      const on = Group(
        id: 1,
        name: 'خواب',
        direction: GroupDirection.neutral,
        noLongRun: false,
      );
      expect(longRuns(work(at(8)), group: sleep), isEmpty);
      expect(longRuns(work(at(8)), group: on), isNotEmpty);
    });

    test('a sleep habit does not silence it', () {
      final habit = item(at(8), at(16), kind: ItemKind.habit, sleep: true);
      expect(longRuns(work(at(8)), items: [habit]), isNotEmpty);
    });
  });

  group('flex blocks', () {
    test('2 × 45 minutes from 09:00 rings at 09:45 and 10:30', () {
      final data = AlarmData(flex: [flexRule()], running: work(at(9), flex: 3));
      final alarms = plan(data, at(9), settings: noLongRun);
      expect(times(alarms, AlarmKind.taskEnd), ['09:45', '10:30']);
      expect(alarms.first.body, 'کتاب — بلوک 1 از 2');
    });

    test('earlier work today counts; old completions do not ring again', () {
      final data = AlarmData(
        flex: [flexRule()],
        segments: [work(at(7), end: at(8), flex: 3)],
        running: work(at(9), flex: 3),
      );
      final alarms = plan(data, at(9), settings: noLongRun);
      expect(times(alarms, AlarmKind.taskEnd), ['09:30']);
    });

    test('reminders: at "before" time and one combined at 21:00', () {
      final data = AlarmData(
        flex: [
          flexRule(id: 1, label: 'ورزش', habit: true, byMinute: 20 * 60),
          flexRule(id: 2, label: 'زبان', habit: true),
          flexRule(id: 3),
        ],
      );
      final alarms = plan(data, at(19)).where((a) => a.at <= at(21));
      expect(alarms.map((a) => '${clock(a.at)} ${a.title}'), [
        '20:00 ترجیحاً تا الان',
        '21:00 هنوز 2 مورد مونده',
      ]);
      expect(alarms.last.body, 'زبان، کتاب');
    });

    test('finished habits and blocks get no reminder', () {
      final data = AlarmData(
        flex: [flexRule(id: 1, habit: true), flexRule(id: 3)],
        flexDone: {(1, today)},
        segments: [work(at(9), end: at(11), flex: 3)],
      );
      final alarms = plan(data, at(19));
      expect(times(alarms, AlarmKind.flexRemind), isEmpty);
    });
  });

  group('counters', () {
    test('quota is the rest divided by the days left', () {
      final progress = counterProgress(counter(), entries, today);
      expect(progress, (total: 19.0, today: 4.0, quota: 11));
    });

    test('each day uses the version in force', () {
      final old = counter(validUntil: Day(2026, 10, 9));
      final edited = counter(target: 100, validFrom: today);
      expect(countersOn([old, edited], today).single.target, 100);
      expect(counterProgress(edited, entries, today).quota, 17);
      expect(countersOn([old, edited], Day(2026, 10, 9)).single.target, 70);
    });

    test('the reminder at 21:00 uses Persian digits', () {
      final data = AlarmData(counters: [counter()], counterEntries: entries);
      final alarm = plan(data, at(20)).single;
      expect(clock(alarm.at), '21:00');
      expect(alarm.title, 'سهمیه‌ی امروز');
      expect(alarm.body, '۷ صفحه از سهمیه‌ی «ریاضی» مونده');
    });

    test('a met quota or a deleted counter is silent', () {
      final met = AlarmData(
        counters: [counter()],
        counterEntries: {...entries, (1, today): 11.0},
      );
      final deleted = AlarmData(
        counters: [counter(validUntil: Day(2026, 10, 9))],
      );
      expect(plan(met, at(20)), isEmpty);
      expect(plan(deleted, at(20)), isEmpty);
    });
  });
}
