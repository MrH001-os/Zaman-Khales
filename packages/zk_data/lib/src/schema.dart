/// One entry per schema version. Never edit a released entry; add a new one.
/// Times are epoch milliseconds, days are `YYYY-MM-DD`, weekdays a bit mask
/// with Saturday as bit 0.
const migrations = <List<String>>[
  [
    '''CREATE TABLE groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      direction TEXT NOT NULL DEFAULT 'positive',
      no_long_run INTEGER,
      long_run_minutes INTEGER,
      break_minutes INTEGER,
      break_repeat_minutes INTEGER)''',
    '''CREATE TABLE subgroups (
      group_id INTEGER NOT NULL REFERENCES groups ON DELETE CASCADE,
      name TEXT NOT NULL,
      PRIMARY KEY (group_id, name))''',
    '''CREATE TABLE sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at INTEGER NOT NULL,
      ended_at INTEGER)''',
    '''CREATE TABLE segments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER,
      session_id INTEGER NOT NULL REFERENCES sessions ON DELETE CASCADE,
      group_id INTEGER REFERENCES groups,
      flex_id INTEGER)''',
    '''CREATE UNIQUE INDEX one_running_segment ON segments ((1))
      WHERE ended_at IS NULL''',
    '''CREATE TABLE items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      label TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER NOT NULL,
      break_count INTEGER NOT NULL DEFAULT 0,
      break_minutes INTEGER NOT NULL DEFAULT 0,
      sleep INTEGER NOT NULL DEFAULT 0)''',
    '''CREATE TABLE rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      label TEXT NOT NULL,
      start_minute INTEGER NOT NULL,
      end_minute INTEGER NOT NULL,
      weekdays INTEGER NOT NULL,
      first_day TEXT NOT NULL,
      last_day TEXT,
      break_count INTEGER NOT NULL DEFAULT 0,
      break_minutes INTEGER NOT NULL DEFAULT 0,
      sleep INTEGER NOT NULL DEFAULT 0)''',
    '''CREATE TABLE rule_exceptions (
      rule_id INTEGER NOT NULL REFERENCES rules ON DELETE CASCADE,
      day TEXT NOT NULL,
      PRIMARY KEY (rule_id, day))''',
    '''CREATE TABLE flex_rules (
      id INTEGER NOT NULL,
      habit INTEGER NOT NULL,
      label TEXT NOT NULL,
      weekdays INTEGER NOT NULL,
      first_day TEXT NOT NULL,
      last_day TEXT,
      by_minute INTEGER,
      block_count INTEGER NOT NULL DEFAULT 1,
      length_minutes INTEGER NOT NULL DEFAULT 0,
      break_count INTEGER NOT NULL DEFAULT 0,
      break_minutes INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (id, first_day))''',
    '''CREATE TABLE flex_done (
      flex_id INTEGER NOT NULL,
      day TEXT NOT NULL,
      PRIMARY KEY (flex_id, day))''',
    '''CREATE TABLE counters (
      id INTEGER NOT NULL,
      label TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT '',
      target REAL NOT NULL,
      first_day TEXT NOT NULL,
      last_day TEXT,
      valid_from TEXT NOT NULL,
      valid_until TEXT,
      PRIMARY KEY (id, valid_from))''',
    '''CREATE TABLE counter_entries (
      counter_id INTEGER NOT NULL,
      day TEXT NOT NULL,
      amount REAL NOT NULL,
      PRIMARY KEY (counter_id, day))''',
    '''CREATE TABLE settings (
      name TEXT PRIMARY KEY,
      value TEXT NOT NULL)''',
    '''CREATE TABLE pending_alarms (
      key TEXT PRIMARY KEY,
      alarm TEXT NOT NULL)''',
    '''CREATE TABLE fired_alarms (
      key TEXT PRIMARY KEY,
      at INTEGER NOT NULL,
      alarm TEXT NOT NULL)''',
    "INSERT INTO groups (name) VALUES ('درس'), ('پروژه')",
  ],
];
