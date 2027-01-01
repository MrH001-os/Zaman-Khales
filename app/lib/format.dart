/// Gregorian for now; the Jalali calendar is phase 3.
String formatTime(int time) {
  final t = DateTime.fromMillisecondsSinceEpoch(time);
  return '${t.year}-${_two(t.month)}-${_two(t.day)} '
      '${_two(t.hour)}:${_two(t.minute)}';
}

String formatMinute(int minuteOfDay) =>
    '${_two(minuteOfDay ~/ 60)}:${_two(minuteOfDay % 60)}';

String _two(int value) => '$value'.padLeft(2, '0');

/// Saturday first, as in zk_core.
const weekdayNames = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
