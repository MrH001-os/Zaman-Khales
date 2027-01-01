import 'package:zk_core/zk_core.dart';

import 'database.dart';
import 'settings.dart';

Segment _segment(Map<String, Object?> row) => Segment(
  type: SegmentType.values.byName(row['type'] as String),
  start: row['started_at'] as int,
  end: row['ended_at'] as int?,
  sessionId: row['session_id'] as int,
  groupId: row['group_id'] as int?,
  flexId: row['flex_id'] as int?,
);

/// The work and break timer.
extension TimerStore on ZkDatabase {
  Segment? running() {
    final rows = select('SELECT * FROM segments WHERE ended_at IS NULL');
    return rows.isEmpty ? null : _segment(rows.first);
  }

  /// Finished segments that ended at or after [endingFrom], oldest first, and
  /// all segments of the running session.
  List<Segment> finishedSegments({required int endingFrom}) => [
    for (final row in select(
      'SELECT * FROM segments WHERE ended_at IS NOT NULL AND (ended_at >= ? '
      'OR session_id IN (SELECT session_id FROM segments '
      'WHERE ended_at IS NULL)) ORDER BY started_at',
      [endingFrom],
    ))
      _segment(row),
  ];

  int? get selectedGroupId {
    final value = setting('selected_group');
    return value == null ? null : int.parse(value);
  }

  /// While working this starts a new segment in the same session.
  void selectGroup(int groupId, int now) => transaction(() {
    setSetting('selected_group', '$groupId');
    final current = running();
    if (current?.type == SegmentType.work && current!.groupId != groupId) {
      startWork(now);
    }
  });

  /// Starts work, or continues it after a break.
  void startWork(int now) => transaction(() {
    final group =
        selectedGroupId ??
        select('SELECT min(id) FROM groups').first.values.first as int;
    _switchTo(SegmentType.work, now, group);
  });

  void startBreak(int now) => transaction(() {
    if (running() != null) _switchTo(SegmentType.rest, now, null);
  });

  void endSession(int now) => transaction(() {
    final current = running();
    if (current == null) return;
    _close(now);
    // A session whose segments were all too short is no session.
    execute(
      'DELETE FROM sessions WHERE id = ?1 AND NOT EXISTS '
      '(SELECT 1 FROM segments WHERE session_id = ?1)',
      [current.sessionId],
    );
    execute(
      'UPDATE sessions SET '
      'started_at = (SELECT min(started_at) FROM segments WHERE session_id = ?1), '
      'ended_at = (SELECT max(ended_at) FROM segments WHERE session_id = ?1) '
      'WHERE id = ?1',
      [current.sessionId],
    );
  });

  void _switchTo(SegmentType type, int now, int? groupId) {
    final current = running();
    final session =
        current?.sessionId ??
        insert('INSERT INTO sessions (started_at) VALUES (?)', [now]);
    _close(now);
    execute(
      'INSERT INTO segments (type, started_at, session_id, group_id, flex_id) '
      'VALUES (?, ?, ?, ?, ?)',
      [type.name, now, session, groupId, current?.flexId],
    );
  }

  /// Segments shorter than one second are dropped.
  void _close(int now) {
    execute(
      'DELETE FROM segments WHERE ended_at IS NULL AND ? - started_at < 1000',
      [now],
    );
    execute('UPDATE segments SET ended_at = ? WHERE ended_at IS NULL', [now]);
  }
}
