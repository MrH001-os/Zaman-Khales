import 'package:zk_core/zk_core.dart';

import 'database.dart';

extension Settings on ZkDatabase {
  String? setting(String name) {
    final rows = select('SELECT value FROM settings WHERE name = ?', [name]);
    return rows.isEmpty ? null : rows.first['value'] as String;
  }

  void setSetting(String name, String value) => execute(
    'INSERT OR REPLACE INTO settings (name, value) VALUES (?, ?)',
    [name, value],
  );

  AlarmSettings alarmSettings() {
    const defaults = AlarmSettings();
    int read(String name, int fallback) {
      final value = setting(name);
      return value == null ? fallback : int.parse(value);
    }

    return AlarmSettings(
      longWorkMinutes: read('long_work_minutes', defaults.longWorkMinutes),
      longBreakMinutes: read('long_break_minutes', defaults.longBreakMinutes),
      longRepeatMinutes: read(
        'long_repeat_minutes',
        defaults.longRepeatMinutes,
      ),
      maxRingSeconds: read('max_ring_seconds', defaults.maxRingSeconds),
      snoozeMinutes: read('snooze_minutes', defaults.snoozeMinutes),
    );
  }

  void saveAlarmSettings(AlarmSettings settings) => transaction(() {
    setSetting('long_work_minutes', '${settings.longWorkMinutes}');
    setSetting('long_break_minutes', '${settings.longBreakMinutes}');
    setSetting('long_repeat_minutes', '${settings.longRepeatMinutes}');
    setSetting('max_ring_seconds', '${settings.maxRingSeconds}');
    setSetting('snooze_minutes', '${settings.snoozeMinutes}');
  });
}
