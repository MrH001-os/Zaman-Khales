import 'dart:io';

import 'package:test/test.dart';
import 'package:zk_core/zk_core.dart';
import 'package:zk_data/zk_data.dart';

const zone = LocalTimeZone();
final day = Day(2026, 10, 10);

int at(int hour, [int minute = 0]) => zone.at(day, hour * 60 + minute);

List<Map<String, Object?>> schedule(ZkDatabase db, int now) =>
    db.buildSchedule(now, zone).where((e) => e['refresh'] != true).toList();

Item item(int start, int end, {ItemKind kind = ItemKind.task}) => Item(
  id: '',
  kind: kind,
  label: 'زیست',
  start: start,
  end: end,
  sleep: kind == ItemKind.habit,
);

void main() {
  late ZkDatabase db;
  setUp(() => db = ZkDatabase.memory());
  tearDown(() => db.close());

  Alarm first(int now) => alarmFromJson(schedule(db, now).first);

  void fire(Alarm alarm, int now) =>
      db.applyAlarmEvent(AlarmEvent(AlarmEventType.fired, alarm, now));

  test('a new database has two groups and survives reopening', () {
    final dir = Directory.systemTemp.createTempSync();
    addTearDown(() => dir.deleteSync(recursive: true));
    final path = '${dir.path}/zk.db';
    ZkDatabase.open(path)
      ..saveItem(item(at(9), at(11)))
      ..close();
    final again = ZkDatabase.open(path);
    expect(again.groups().map((g) => g.name), ['درس', 'پروژه']);
    expect(again.items(endingFrom: 0), hasLength(1));
    again.close();
  });

  test('the timer keeps one running segment and closes sessions', () {
    db.startWork(at(9));
    db.startBreak(at(10));
    expect(db.running()!.type, SegmentType.rest);
    db.startWork(at(10, 10));
    db.endSession(at(11));
    expect(db.running(), isNull);
    expect(db.finishedSegments(endingFrom: 0), hasLength(3));
    final session = db.select('SELECT * FROM sessions').single;
    expect(session['started_at'], at(9));
    expect(session['ended_at'], at(11));
  });

  test('a session shorter than a second leaves nothing', () {
    db.startWork(at(9));
    db.endSession(at(9) + 500);
    expect(db.select('SELECT * FROM sessions'), isEmpty);
  });

  test('items and repeats become a schedule', () {
    db.saveItem(item(at(9), at(11)));
    db.addRule(
      WeeklyRule(
        id: 0,
        label: 'ریاضی',
        startMinute: 12 * 60,
        endMinute: 13 * 60,
        weekdays: {day.weekday},
        from: day,
      ),
    );
    final list = db.buildSchedule(at(8), zone);
    expect(list.map((e) => e['at']).take(4), [at(9), at(11), at(12), at(13)]);
    expect(list.last['refresh'], true);
    expect(list.first['expires'], at(9) + 60000);
  });

  test('editing or deleting one day of a repeat keeps the others', () {
    db.addRule(
      WeeklyRule(
        id: 0,
        label: 'x',
        startMinute: 60,
        endMinute: 120,
        weekdays: {0, 1},
        from: day,
      ),
    );
    final rule = db.rules().single;
    final [a, b] = rule.occurrences(day, day.addDays(1), zone).toList();
    db.deleteItem(a.id);
    db.saveItem(Item(id: b.id, label: 'y', start: b.start, end: b.end + 60000));
    expect(db.rules().single.excluded, {day, day.addDays(1)});
    expect(db.items(endingFrom: 0).single.label, 'y');
    db.deleteRule(rule.id, day.addDays(7));
    expect(db.rules().single.until, day.addDays(6));
  });

  test('a fired alarm leaves the schedule, also if applied twice', () {
    db.saveItem(item(at(9), at(11)));
    final alarm = first(at(9));
    fire(alarm, at(9));
    fire(alarm, at(9));
    expect(first(at(9)).key, isNot(alarm.key));
  });

  test('a snooze is stored until it rings', () {
    db.saveItem(item(at(9), at(11)));
    final end = first(at(11));
    fire(end, at(11));
    db.applyAlarmEvent(AlarmEvent(AlarmEventType.snoozed, end, at(11, 1)));
    final snoozed = schedule(db, at(15)).first;
    expect(snoozed['at'], at(11, 11));
    expect(snoozed['key'], 'sz:${at(11, 11)}:${end.key}');
    expect(snoozed['expires'], isNull);
    fire(alarmFromJson(snoozed), at(15));
    expect(schedule(db, at(15)), isEmpty);
  });

  test('an ignored wake-up is planned again until stopped', () {
    db.saveItem(item(at(1), at(7), kind: ItemKind.habit));
    final wake = first(at(6));
    fire(wake, at(7));
    db.applyAlarmEvent(AlarmEvent(AlarmEventType.ringStarted, wake, at(7, 10)));
    final second = first(at(7, 1));
    expect(second.key, 'wu:${at(7, 20)}:${wake.key}');
    expect(second.wakeUpRing, 2);
    db.applyAlarmEvent(AlarmEvent(AlarmEventType.stopped, wake, at(7, 2)));
    expect(schedule(db, at(7, 3)), isEmpty);
  });

  test('a snoozed break alarm goes when the break ends', () {
    db.saveItem(
      Item(id: '', label: 'x', start: at(9), end: at(12), breakMinutes: 10),
    );
    db.startWork(at(9));
    db.startBreak(at(10));
    final over = schedule(
      db,
      at(10),
    ).map(alarmFromJson).firstWhere((a) => a.kind == AlarmKind.breakEnd);
    fire(over, at(10, 10));
    db.applyAlarmEvent(AlarmEvent(AlarmEventType.snoozed, over, at(10, 11)));
    expect(db.pendingAlarms(), hasLength(1));
    db.startWork(at(10, 15));
    db.buildSchedule(at(10, 15), zone);
    expect(db.pendingAlarms(), isEmpty);
  });

  test('the wake-up alarm is last among alarms due together', () {
    db.saveItem(item(at(0), at(7), kind: ItemKind.habit));
    db.saveItem(item(at(6), at(7)));
    final due = schedule(db, at(6, 30)).where((e) => e['at'] == at(7));
    expect(due.last['wakeUpRing'], 1);
  });

  test('settings are stored', () {
    db.saveAlarmSettings(const AlarmSettings(snoozeMinutes: 3));
    expect(db.alarmSettings().snoozeMinutes, 3);
    expect(db.alarmSettings().longWorkMinutes, 180);
  });
}
