import 'alarm.dart';
import 'time.dart';

enum GroupDirection { positive, neutral, down }

class Group {
  const Group({
    required this.id,
    required this.name,
    this.direction = GroupDirection.positive,
    this.noLongRun,
    this.longRunMinutes,
    this.breakMinutes,
    this.breakRepeatMinutes,
  });

  final int id;
  final String name;
  final GroupDirection direction;

  /// Null means the default: off for neutral groups.
  final bool? noLongRun;
  final int? longRunMinutes;
  final int? breakMinutes;
  final int? breakRepeatMinutes;

  bool get skipsLongRun => noLongRun ?? direction == GroupDirection.neutral;
}

enum SegmentType { work, rest }

/// A block of work or break. [end] is null while it is running.
class Segment {
  const Segment({
    required this.type,
    required this.start,
    this.end,
    required this.sessionId,
    this.groupId,
    this.flexId,
  });

  final SegmentType type;
  final int start;
  final int? end;
  final int sessionId;
  final int? groupId;
  final int? flexId;
}

enum ItemKind { task, event, habit }

/// A calendar item with a start and an end.
class Item {
  const Item({
    required this.id,
    this.kind = ItemKind.task,
    required this.label,
    required this.start,
    required this.end,
    this.breakCount = 0,
    this.breakMinutes = 0,
    this.sleep = false,
  });

  final String id;
  final ItemKind kind;
  final String label;
  final int start;
  final int end;
  final int breakCount;
  final int breakMinutes;
  final bool sleep;
}

/// A weekly repeat. Its items are computed, not stored. An edited or deleted
/// day is listed in [excluded]; an edited one is stored as an [Item].
class WeeklyRule {
  const WeeklyRule({
    required this.id,
    this.kind = ItemKind.task,
    required this.label,
    required this.startMinute,
    required this.endMinute,
    required this.weekdays,
    required this.from,
    this.until,
    this.excluded = const {},
    this.breakCount = 0,
    this.breakMinutes = 0,
    this.sleep = false,
  });

  final int id;
  final ItemKind kind;
  final String label;
  final int startMinute;
  final int endMinute;
  final Set<int> weekdays;
  final Day from;
  final Day? until;
  final Set<Day> excluded;
  final int breakCount;
  final int breakMinutes;
  final bool sleep;

  /// Sleep that starts before this belongs to the end of the previous day.
  static const sleepCutOffMinute = 5 * 60;

  /// The items of the rule days from [first] to [last].
  Iterable<Item> occurrences(Day first, Day last, TimeZone zone) sync* {
    for (final day in daysBetween(first, last)) {
      if (day < from || (until != null && day > until!)) continue;
      if (!weekdays.contains(day.weekday) || excluded.contains(day)) continue;
      final startsOn = sleep && startMinute < sleepCutOffMinute
          ? day.addDays(1)
          : day;
      final endsOn = endMinute > startMinute ? startsOn : startsOn.addDays(1);
      yield Item(
        id: 'r$id:$day',
        kind: kind,
        label: label,
        start: zone.at(startsOn, startMinute),
        end: zone.at(endsOn, endMinute),
        breakCount: breakCount,
        breakMinutes: breakMinutes,
        sleep: sleep,
      );
    }
  }
}

/// The last day of a repeat that lasts [weeks] weeks, counting the week of
/// [from] as the first: the Friday of the last week.
Day untilForWeeks(Day from, int weeks) =>
    from.addDays(6 - from.weekday + 7 * (weeks - 1));

/// A version of a flex block or flex habit: a daily target with no clock time.
class FlexRule {
  const FlexRule({
    required this.id,
    this.habit = false,
    required this.label,
    required this.weekdays,
    required this.from,
    this.until,
    this.byMinute,
    this.count = 1,
    this.lengthMinutes = 0,
    this.breakCount = 0,
    this.breakMinutes = 0,
  });

  final int id;
  final bool habit;
  final String label;
  final Set<int> weekdays;
  final Day from;
  final Day? until;

  /// "Preferably before" this time of day.
  final int? byMinute;
  final int count;
  final int lengthMinutes;
  final int breakCount;
  final int breakMinutes;

  int get targetMs => count * lengthMinutes * minuteMs;
}

/// A version of a counter. [from] and [until] are the counting range;
/// [validFrom] and [validUntil] say on which days this version is in force.
class Counter {
  const Counter({
    required this.id,
    required this.label,
    this.unit = '',
    required this.target,
    required this.from,
    this.until,
    required this.validFrom,
    this.validUntil,
  });

  final int id;
  final String label;
  final String unit;
  final double target;
  final Day from;
  final Day? until;
  final Day validFrom;
  final Day? validUntil;
}

/// Everything the alarm planner reads.
class AlarmData {
  const AlarmData({
    this.groups = const [],
    this.selectedGroupId,
    this.segments = const [],
    this.running,
    this.items = const [],
    this.rules = const [],
    this.flex = const [],
    this.flexDone = const {},
    this.counters = const [],
    this.counterEntries = const {},
    this.rang = const [],
    this.pending = const [],
  });

  final List<Group> groups;
  final int? selectedGroupId;

  /// Finished segments, oldest first.
  final List<Segment> segments;
  final Segment? running;
  final List<Item> items;
  final List<WeeklyRule> rules;
  final List<FlexRule> flex;
  final Set<(int flexId, Day day)> flexDone;
  final List<Counter> counters;
  final Map<(int counterId, Day day), double> counterEntries;

  /// Alarms that already rang.
  final List<Alarm> rang;

  /// Snoozes and wake-up re-rings that are waiting.
  final List<Alarm> pending;
}
