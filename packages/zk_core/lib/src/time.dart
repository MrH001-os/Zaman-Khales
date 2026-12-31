/// A calendar date without a clock time or time zone.
class Day implements Comparable<Day> {
  Day(int year, int month, int day) : _date = DateTime.utc(year, month, day);

  final DateTime _date;

  int get year => _date.year;
  int get month => _date.month;
  int get day => _date.day;

  /// Saturday is 0 and Friday is 6.
  int get weekday => (_date.weekday + 1) % 7;

  Day addDays(int days) => Day(year, month, day + days);

  int daysUntil(Day other) => other._date.difference(_date).inDays;

  bool operator <(Day other) => compareTo(other) < 0;
  bool operator <=(Day other) => compareTo(other) <= 0;
  bool operator >(Day other) => compareTo(other) > 0;
  bool operator >=(Day other) => compareTo(other) >= 0;

  @override
  int compareTo(Day other) => _date.compareTo(other._date);

  @override
  bool operator ==(Object other) => other is Day && other._date == _date;

  @override
  int get hashCode => _date.hashCode;

  @override
  String toString() => _date.toIso8601String().substring(0, 10);
}

/// Converts between epoch milliseconds and wall clock time.
abstract interface class TimeZone {
  Day dayOf(int time);

  /// The moment [minutes] after midnight on the wall clock of [day].
  int at(Day day, [int minutes = 0]);
}

/// The time zone of the device.
class LocalTimeZone implements TimeZone {
  const LocalTimeZone();

  @override
  Day dayOf(int time) {
    final local = DateTime.fromMillisecondsSinceEpoch(time);
    return Day(local.year, local.month, local.day);
  }

  @override
  int at(Day day, [int minutes = 0]) =>
      DateTime(day.year, day.month, day.day, 0, minutes).millisecondsSinceEpoch;
}

const minuteMs = 60 * 1000;

/// The days from [first] to [last], both included.
Iterable<Day> daysBetween(Day first, Day last) sync* {
  for (var day = first; day <= last; day = day.addDays(1)) {
    yield day;
  }
}
