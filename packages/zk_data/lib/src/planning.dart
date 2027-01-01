import 'package:zk_core/zk_core.dart';

import 'database.dart';

/// Groups, calendar items and their weekly repeats.
extension Planning on ZkDatabase {
  List<Group> groups() => [
    for (final row in select('SELECT * FROM groups ORDER BY id'))
      Group(
        id: row['id'] as int,
        name: row['name'] as String,
        direction: GroupDirection.values.byName(row['direction'] as String),
        noLongRun: row['no_long_run'] == null ? null : row['no_long_run'] == 1,
        longRunMinutes: row['long_run_minutes'] as int?,
        breakMinutes: row['break_minutes'] as int?,
        breakRepeatMinutes: row['break_repeat_minutes'] as int?,
      ),
  ];

  /// Adds the group when [group] has id 0, otherwise changes it.
  void saveGroup(Group group) {
    final values = [
      group.name,
      group.direction.name,
      group.noLongRun == null ? null : (group.noLongRun! ? 1 : 0),
      group.longRunMinutes,
      group.breakMinutes,
      group.breakRepeatMinutes,
    ];
    if (group.id == 0) {
      execute(
        'INSERT INTO groups (name, direction, no_long_run, long_run_minutes, '
        'break_minutes, break_repeat_minutes) VALUES (?, ?, ?, ?, ?, ?)',
        values,
      );
    } else {
      execute(
        'UPDATE groups SET name = ?, direction = ?, no_long_run = ?, '
        'long_run_minutes = ?, break_minutes = ?, break_repeat_minutes = ? '
        'WHERE id = ?',
        [...values, group.id],
      );
    }
  }

  List<Item> items({required int endingFrom}) => [
    for (final row in select(
      'SELECT * FROM items WHERE ended_at >= ? ORDER BY started_at',
      [endingFrom],
    ))
      Item(
        id: '${row['id']}',
        kind: ItemKind.values.byName(row['kind'] as String),
        label: row['label'] as String,
        start: row['started_at'] as int,
        end: row['ended_at'] as int,
        breakCount: row['break_count'] as int,
        breakMinutes: row['break_minutes'] as int,
        sleep: row['sleep'] == 1,
      ),
  ];

  /// Saves [item]. An empty id adds it; the id of an occurrence of a repeat
  /// detaches that day from the rule.
  void saveItem(Item item) => transaction(() {
    final values = [
      item.kind.name,
      item.label,
      item.start,
      item.end,
      item.breakCount,
      item.breakMinutes,
      item.sleep ? 1 : 0,
    ];
    final id = int.tryParse(item.id);
    if (id == null) {
      if (item.id.isNotEmpty) _excludeOccurrence(item.id);
      execute(
        'INSERT INTO items (kind, label, started_at, ended_at, break_count, '
        'break_minutes, sleep) VALUES (?, ?, ?, ?, ?, ?, ?)',
        values,
      );
    } else {
      execute(
        'UPDATE items SET kind = ?, label = ?, started_at = ?, ended_at = ?, '
        'break_count = ?, break_minutes = ?, sleep = ? WHERE id = ?',
        [...values, id],
      );
    }
  });

  /// Deletes one item, or one day of a repeat.
  void deleteItem(String id) {
    final stored = int.tryParse(id);
    if (stored == null) {
      _excludeOccurrence(id);
    } else {
      execute('DELETE FROM items WHERE id = ?', [stored]);
    }
  }

  /// Occurrence ids are `r<rule>:<day>`.
  void _excludeOccurrence(String id) {
    final [rule, day] = id.substring(1).split(':');
    execute('INSERT OR IGNORE INTO rule_exceptions VALUES (?, ?)', [
      int.parse(rule),
      day,
    ]);
  }

  List<WeeklyRule> rules() {
    final excluded = <int, Set<Day>>{};
    for (final row in select('SELECT * FROM rule_exceptions')) {
      (excluded[row['rule_id'] as int] ??= {}).add(
        parseDay(row['day'] as String),
      );
    }
    return [
      for (final row in select('SELECT * FROM rules ORDER BY start_minute'))
        WeeklyRule(
          id: row['id'] as int,
          kind: ItemKind.values.byName(row['kind'] as String),
          label: row['label'] as String,
          startMinute: row['start_minute'] as int,
          endMinute: row['end_minute'] as int,
          weekdays: weekdaysOf(row['weekdays'] as int),
          from: parseDay(row['first_day'] as String),
          until: parseDayOrNull(row['last_day']),
          excluded: excluded[row['id']] ?? const {},
          breakCount: row['break_count'] as int,
          breakMinutes: row['break_minutes'] as int,
          sleep: row['sleep'] == 1,
        ),
    ];
  }

  /// Rules cannot be edited, only added and deleted.
  void addRule(WeeklyRule rule) => execute(
    'INSERT INTO rules (kind, label, start_minute, end_minute, weekdays, '
    'first_day, last_day, break_count, break_minutes, sleep) '
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      rule.kind.name,
      rule.label,
      rule.startMinute,
      rule.endMinute,
      weekdayMask(rule.weekdays),
      '${rule.from}',
      rule.until?.toString(),
      rule.breakCount,
      rule.breakMinutes,
      rule.sleep ? 1 : 0,
    ],
  );

  /// Ends the repeat before [today]; past days stay.
  void deleteRule(int id, Day today) => transaction(() {
    final last = '${today.addDays(-1)}';
    execute('DELETE FROM rules WHERE id = ? AND first_day > ?', [id, last]);
    execute('UPDATE rules SET last_day = ? WHERE id = ?', [last, id]);
  });
}
