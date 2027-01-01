import 'package:sqlite3/sqlite3.dart';
import 'package:zk_core/zk_core.dart';

import 'schema.dart';

/// The app's data. Several processes or isolates may open the same file.
class ZkDatabase {
  ZkDatabase._(this._db) {
    _db.execute('PRAGMA busy_timeout = 5000');
    _db.execute('PRAGMA foreign_keys = ON');
    _migrate();
  }

  factory ZkDatabase.open(String path) => ZkDatabase._(sqlite3.open(path));
  factory ZkDatabase.memory() => ZkDatabase._(sqlite3.openInMemory());

  final Database _db;

  void close() => _db.close();

  void _migrate() {
    transaction(() {
      final version = _db.select('PRAGMA user_version').first.values.first;
      for (var next = version as int; next < migrations.length; next++) {
        migrations[next].forEach(_db.execute);
        _db.execute('PRAGMA user_version = ${next + 1}');
      }
    });
  }

  T transaction<T>(T Function() action) {
    if (!_db.autocommit) return action();
    _db.execute('BEGIN IMMEDIATE');
    try {
      final result = action();
      _db.execute('COMMIT');
      return result;
    } catch (_) {
      _db.execute('ROLLBACK');
      rethrow;
    }
  }

  ResultSet select(String sql, [List<Object?> values = const []]) =>
      _db.select(sql, values);

  void execute(String sql, [List<Object?> values = const []]) =>
      _db.execute(sql, values);

  int insert(String sql, List<Object?> values) {
    _db.execute(sql, values);
    return _db.lastInsertRowId;
  }
}

int weekdayMask(Set<int> days) =>
    days.fold(0, (mask, day) => mask | (1 << day));

Set<int> weekdaysOf(int mask) => {
  for (var day = 0; day < 7; day++)
    if (mask & (1 << day) != 0) day,
};

Day parseDay(String text) {
  final date = DateTime.parse(text);
  return Day(date.year, date.month, date.day);
}

Day? parseDayOrNull(Object? text) =>
    text == null ? null : parseDay(text as String);
