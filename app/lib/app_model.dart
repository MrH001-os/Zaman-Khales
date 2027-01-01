import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:zk_core/zk_core.dart';
import 'package:zk_data/zk_data.dart';

const buildNumber = String.fromEnvironment(
  'BUILD_NUMBER',
  defaultValue: 'local',
);

const alarmChannel = MethodChannel('zk/alarm');

bool get hasAndroidAlarms => defaultTargetPlatform == TargetPlatform.android;

Future<String> databasePath() async {
  if (hasAndroidAlarms) {
    return (await alarmChannel.invokeMethod<String>('databasePath'))!;
  }
  final home = Platform.environment['HOME']!;
  final data = Platform.environment['XDG_DATA_HOME'] ?? '$home/.local/share';
  Directory('$data/zaman-khales').createSync(recursive: true);
  return '$data/zaman-khales/zk.db';
}

/// Records what Android did with alarms, then hands it the new list.
Future<void> syncAlarms(ZkDatabase db) async {
  if (!hasAndroidAlarms) return;
  final events =
      jsonDecode((await alarmChannel.invokeMethod<String>('events'))!) as List;
  for (final event in events.cast<Map<String, Object?>>()) {
    db.applyAlarmEvent(
      AlarmEvent(
        AlarmEventType.values.byName(event['type'] as String),
        alarmFromJson(event['alarm'] as Map<String, Object?>),
        event['at'] as int,
      ),
    );
  }
  final list = db.buildSchedule(
    DateTime.now().millisecondsSinceEpoch,
    const LocalTimeZone(),
  );
  await alarmChannel.invokeMethod<void>('replace', {
    'applied': [for (final event in events) (event as Map)['id'] as String],
    'list': jsonEncode(list),
  });
}

/// The database, plus the rule that every change rebuilds the alarm list.
class AppModel extends ChangeNotifier {
  AppModel(this.db);

  final ZkDatabase db;

  Future<void> change(void Function(ZkDatabase db) action) async {
    action(db);
    notifyListeners();
    await refresh();
  }

  /// Also picks up what happened while the app was closed.
  Future<void> refresh() async {
    await syncAlarms(db);
    notifyListeners();
  }

  int get now => DateTime.now().millisecondsSinceEpoch;

  Alarm? get testAlarm => db
      .pendingAlarms()
      .where((alarm) => alarm.key.contains(testAlarmPrefix))
      .firstOrNull;

  /// Replaces any earlier test alarm.
  Future<void> setTestAlarm(DateTime due) => change(
    (db) => db
      ..removeTestAlarms()
      ..addPending(
        Alarm(
          key: '$testAlarmPrefix${due.millisecondsSinceEpoch}',
          kind: AlarmKind.taskEnd,
          at: due.millisecondsSinceEpoch,
          title: 'آلارم آزمایشی',
          body: 'زمان خالص',
          urgency: Urgency.critical,
        ),
      ),
  );
}
