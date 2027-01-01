import 'dart:convert';

import 'package:zk_core/zk_core.dart';

import 'database.dart';
import 'planning.dart';
import 'settings.dart';
import 'timer.dart';

Map<String, Object?> alarmToJson(Alarm alarm) => {
  'key': alarm.key,
  'kind': alarm.kind.name,
  'at': alarm.at,
  'title': alarm.title,
  'body': alarm.body,
  'urgency': alarm.urgency.name,
  'breakStart': alarm.breakStart,
  'wakeUpRing': alarm.wakeUpRing,
  'snoozed': alarm.snoozed,
};

Alarm alarmFromJson(Map<String, Object?> json) => Alarm(
  key: json['key'] as String,
  kind: AlarmKind.values.byName(json['kind'] as String),
  at: json['at'] as int,
  title: json['title'] as String,
  body: json['body'] as String,
  urgency: Urgency.values.byName(json['urgency'] as String),
  breakStart: json['breakStart'] as int?,
  wakeUpRing: json['wakeUpRing'] as int?,
  snoozed: json['snoozed'] as bool,
);

/// Something the platform did with an alarm, possibly with the app closed.
enum AlarmEventType {
  /// Rang or was shown as a notice.
  fired,

  /// Started ringing; [AlarmEvent.at] is when the ring will end.
  ringStarted,
  stopped,
  snoozed,
}

class AlarmEvent {
  const AlarmEvent(this.type, this.alarm, this.at);

  final AlarmEventType type;
  final Alarm alarm;
  final int at;
}

const testAlarmPrefix = 'test:';

/// How often the list is rebuilt when nothing else happens.
const refreshInterval = Duration(hours: 12);

extension Alarms on ZkDatabase {
  List<Alarm> pendingAlarms() => [
    for (final row in select('SELECT alarm FROM pending_alarms'))
      alarmFromJson(jsonDecode(row['alarm'] as String)),
  ];

  void addPending(Alarm alarm) => execute(
    'INSERT OR REPLACE INTO pending_alarms (key, alarm) VALUES (?, ?)',
    [alarm.key, jsonEncode(alarmToJson(alarm))],
  );

  void _removePending(String key) =>
      execute('DELETE FROM pending_alarms WHERE key = ?', [key]);

  /// Also removes their snoozes and re-rings.
  void removeTestAlarms() => execute(
    'DELETE FROM pending_alarms WHERE instr(key, ?) > 0',
    [testAlarmPrefix],
  );

  void _removeReRings(Alarm alarm) {
    for (final other in pendingAlarms()) {
      if (other.key.startsWith('wu:') && other.key.endsWith(':${alarm.key}')) {
        _removePending(other.key);
      }
    }
  }

  List<Alarm> firedSince(int time) => [
    for (final row in select(
      'SELECT alarm FROM fired_alarms WHERE at >= ? ORDER BY at',
      [time],
    ))
      alarmFromJson(jsonDecode(row['alarm'] as String)),
  ];

  /// Applying an event twice has no further effect.
  void applyAlarmEvent(AlarmEvent event) => transaction(() {
    final alarm = event.alarm;
    switch (event.type) {
      case AlarmEventType.fired:
        _removePending(alarm.key);
        execute('INSERT OR REPLACE INTO fired_alarms VALUES (?, ?, ?)', [
          alarm.key,
          event.at,
          jsonEncode(alarmToJson(alarm)),
        ]);
      case AlarmEventType.ringStarted:
        _removeReRings(alarm);
        final next = nextWakeUpRing(alarm, event.at);
        if (next != null) addPending(next);
      case AlarmEventType.stopped:
        _removeReRings(alarm);
      case AlarmEventType.snoozed:
        _removeReRings(alarm);
        addPending(snooze(alarm, event.at, alarmSettings()));
    }
  });

  AlarmData alarmData(int now) {
    const day = 24 * 60 * minuteMs;
    return AlarmData(
      groups: groups(),
      selectedGroupId: selectedGroupId,
      segments: finishedSegments(endingFrom: now - 2 * day),
      running: running(),
      items: items(endingFrom: now - 3 * day),
      rules: rules(),
      rang: firedSince(now - 7 * day),
      pending: pendingAlarms(),
    );
  }

  /// The list for the platform: each entry is the alarm plus what the platform
  /// needs to ring it without asking again. The last entry only rebuilds it.
  List<Map<String, Object?>> buildSchedule(int now, TimeZone zone) =>
      transaction(() {
        _cleanUp(now);
        final settings = alarmSettings();
        final data = alarmData(now);
        final pending = {for (final alarm in data.pending) alarm.key};
        final refresh = now + refreshInterval.inMilliseconds;
        final planned = planAlarms(
          data,
          now: now,
          zone: zone,
          settings: settings,
        );
        return [
          for (final alarm in _ringLast(planned))
            {
              ...alarmToJson(alarm),
              'expires': pending.contains(alarm.key)
                  ? null
                  : alarm.at + settings.graceSeconds * 1000,
              'ringMs': ringDurationMs(alarm, settings),
              'snoozeMs': settings.snoozeMinutes * minuteMs,
              'rings': wakeUpRings,
              'ringGapMs': wakeUpGapMs,
            },
          {'key': 'refresh:$refresh', 'at': refresh, 'refresh': true},
        ];
      });

  /// The platform rings the last critical alarm of those due together.
  Iterable<Alarm> _ringLast(List<Alarm> planned) sync* {
    var start = 0;
    while (start < planned.length) {
      var end = start + 1;
      while (end < planned.length && planned[end].at == planned[start].at) {
        end++;
      }
      final (:ring, :notify) = resolveDue(planned.sublist(start, end));
      yield* notify;
      if (ring != null) yield ring;
      start = end;
    }
  }

  void _cleanUp(int now) {
    execute('DELETE FROM fired_alarms WHERE at < ?', [
      now - 8 * 24 * 60 * minuteMs,
    ]);
    final current = running();
    final breakStart = current?.type == SegmentType.rest
        ? current!.start
        : null;
    for (final alarm in pendingAlarms()) {
      if (alarm.breakStart != null && alarm.breakStart != breakStart) {
        _removePending(alarm.key);
      }
    }
  }
}
