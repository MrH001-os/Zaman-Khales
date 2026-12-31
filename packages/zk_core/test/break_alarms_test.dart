import 'package:test/test.dart';
import 'package:zk_core/zk_core.dart';

import 'support.dart';

const study = Group(id: 1, name: 'درس');
const limited = Group(id: 1, name: 'درس', breakMinutes: 15);

List<Alarm> breaks(AlarmData data, int now) => plan(
  data,
  now,
  settings: noLongRun,
).where((a) => a.kind == AlarmKind.breakEnd).toList();

FlexRule block({int breakMinutes = 10}) => FlexRule(
  id: 3,
  label: 'کتاب',
  weekdays: {0},
  from: today,
  count: 2,
  lengthMinutes: 90,
  breakCount: 2,
  breakMinutes: breakMinutes,
);

void main() {
  final task = item(at(9), at(12), breakMinutes: 10, breakCount: 2);

  test('a task break limit rings ten times in total', () {
    final data = AlarmData(items: [task], running: rest(at(10)));
    final clocks = breaks(data, at(10)).map((a) => clock(a.at)).toList();
    expect(clocks, hasLength(10));
    expect(clocks.first, '10:10');
    expect(clocks[1], '10:13');
    expect(clocks.last, '10:37');
  });

  test('alarms that rang count towards the ten', () {
    final data = AlarmData(items: [task], running: rest(at(10)));
    final rang = breaks(data, at(10)).take(2).toList();
    // Planned again while the second ring is still within the grace period.
    final left = breaks(
      AlarmData(items: [task], running: rest(at(10)), rang: rang),
      at(10, 13),
    );
    expect(left, hasLength(8));
    expect(clock(left.first.at), '10:16');
  });

  test('messages: inside the allowance, outside it, and repeats', () {
    final first = breaks(
      AlarmData(items: [task], running: rest(at(10))),
      at(10),
    );
    expect(first[0].body, 'زیست — استراحت 1 از 2 تموم شد');
    expect(first[1].body, contains('هنوز داری استراحت'));

    final third = breaks(
      AlarmData(
        items: [task],
        running: rest(at(10)),
        segments: [
          rest(at(9, 10), end: at(9, 15)),
          rest(at(9, 30), end: at(9, 35)),
        ],
      ),
      at(10),
    );
    expect(third[0].body, 'زیست — این استراحت از سهمیه‌ی تسک بیرونه');
  });

  test('events and habits do not change the break alarm', () {
    final data = AlarmData(
      items: [
        task,
        item(at(9, 30), at(11), id: '2', kind: ItemKind.event),
        item(at(9, 45), at(11), id: '3', kind: ItemKind.habit),
      ],
      running: rest(at(10)),
    );
    expect(clock(breaks(data, at(10)).first.at), '10:10');
  });

  test('without a task or block break limit the group limit applies', () {
    final data = AlarmData(
      groups: [limited],
      items: [item(at(9), at(12))],
      flex: [block()],
      running: rest(at(10), flex: 3),
      segments: [work(at(9), end: at(10), flex: 3)],
    );
    final alarms = breaks(data, at(10));
    expect(times(alarms, AlarmKind.breakEnd).take(3), [
      '10:15',
      '10:20',
      '10:25',
    ]);
    expect(alarms.first.body, startsWith('درس — استراحت از 15 دقیقه گذشت'));
  });

  test('a flex block break limit applies when no task covers the break', () {
    final data = AlarmData(flex: [block()], running: rest(at(10), flex: 3));
    final alarms = breaks(data, at(10));
    expect(clock(alarms.first.at), '10:10');
    expect(alarms.first.body, 'کتاب — استراحت 1 از 2 تموم شد');
  });

  test('no limit anywhere means no alarm', () {
    final data = AlarmData(groups: [study], running: rest(at(10)));
    expect(breaks(data, at(10)), isEmpty);
  });

  test('a snooze holds back the repeats until it has rung', () {
    AlarmData data({
      List<Alarm> rang = const [],
      List<Alarm> pending = const [],
    }) => AlarmData(
      items: [task],
      running: rest(at(10)),
      rang: rang,
      pending: pending,
    );
    final first = breaks(data(), at(10)).first;
    final snoozed = snooze(first, at(10, 11), const AlarmSettings());
    final held = breaks(data(rang: [first], pending: [snoozed]), at(10, 11));
    expect(times(held, AlarmKind.breakEnd).take(3), [
      '10:21',
      '10:24',
      '10:27',
    ]);
    // The snoozed ring does not use up one of the ten.
    final after = breaks(data(rang: [first, snoozed]), at(10, 22));
    expect(after, hasLength(9));
    expect(clock(after.first.at), '10:24');
  });

  test('a snoozed break alarm is dropped when the break has ended', () {
    final first = breaks(
      AlarmData(items: [task], running: rest(at(10))),
      at(10),
    ).first;
    final snoozed = snooze(first, at(10, 11), const AlarmSettings());
    final working = AlarmData(pending: [snoozed], running: work(at(10, 15)));
    final otherBreak = AlarmData(pending: [snoozed], running: rest(at(10, 18)));
    expect(breaks(working, at(10, 15)), isEmpty);
    expect(breaks(otherBreak, at(10, 18)), isEmpty);
  });
}
