import 'package:material_ui/material_ui.dart';
import 'package:zk_core/zk_core.dart';

import 'fields.dart';
import 'format.dart';
import 'items_page.dart';

class ItemFormResult {
  const ItemFormResult({this.item, this.rule, this.delete = false});

  final Item? item;
  final WeeklyRule? rule;
  final bool delete;
}

/// Adds an item or a weekly repeat, or changes one item.
class ItemForm extends StatefulWidget {
  const ItemForm({super.key, this.item});

  final Item? item;

  @override
  State<ItemForm> createState() => _ItemFormState();
}

class _ItemFormState extends State<ItemForm> {
  static const _zone = LocalTimeZone();

  late final _label = TextEditingController(text: widget.item?.label);
  late final _breakCount = numberController(widget.item?.breakCount);
  late final _breakMinutes = numberController(widget.item?.breakMinutes);
  late var _kind = widget.item?.kind ?? ItemKind.task;
  late var _sleep = widget.item?.sleep ?? false;
  late var _day = _zone.dayOf(
    widget.item?.start ?? DateTime.now().millisecondsSinceEpoch,
  );
  late var _start = _timeOf(widget.item?.start, DateTime.now());
  late var _end = _timeOf(
    widget.item?.end,
    DateTime.now().add(const Duration(hours: 1)),
  );
  final _weekdays = <int>{};

  TimeOfDay _timeOf(int? time, DateTime fallback) => TimeOfDay.fromDateTime(
    time == null ? fallback : DateTime.fromMillisecondsSinceEpoch(time),
  );

  Future<void> _pickTime(bool start) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: start ? _start : _end,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
        child: child!,
      ),
    );
    if (picked == null) return;
    setState(() => start ? _start = picked : _end = picked);
  }

  Future<void> _pickDay() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime(_day.year, _day.month, _day.day),
      firstDate: DateTime(2020),
      lastDate: DateTime(2100),
    );
    if (picked == null) return;
    setState(() => _day = Day(picked.year, picked.month, picked.day));
  }

  void _save() {
    final label = _label.text.trim();
    if (label.isEmpty) return;
    final start = _start.hour * 60 + _start.minute;
    final end = _end.hour * 60 + _end.minute;
    final sleep = _kind == ItemKind.habit && _sleep;
    final breakCount = numberIn(_breakCount) ?? 0;
    final breakMinutes = numberIn(_breakMinutes) ?? 0;

    if (_weekdays.isNotEmpty) {
      Navigator.of(context).pop(
        ItemFormResult(
          rule: WeeklyRule(
            id: 0,
            kind: _kind,
            label: label,
            startMinute: start,
            endMinute: end,
            weekdays: _weekdays,
            from: _day,
            breakCount: breakCount,
            breakMinutes: breakMinutes,
            sleep: sleep,
          ),
        ),
      );
      return;
    }
    // An end that is not after the start is on the next day.
    final endDay = end > start ? _day : _day.addDays(1);
    Navigator.of(context).pop(
      ItemFormResult(
        item: Item(
          id: widget.item?.id ?? '',
          kind: _kind,
          label: label,
          start: _zone.at(_day, start),
          end: _zone.at(endDay, end),
          breakCount: breakCount,
          breakMinutes: breakMinutes,
          sleep: sleep,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.item == null ? 'مورد جدید' : 'ویرایش')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SegmentedButton<ItemKind>(
            segments: [
              for (final MapEntry(:key, :value) in kindNames.entries)
                ButtonSegment(value: key, label: Text(value)),
            ],
            selected: {_kind},
            onSelectionChanged: (kinds) => setState(() => _kind = kinds.single),
          ),
          TextField(
            controller: _label,
            decoration: const InputDecoration(labelText: 'عنوان'),
          ),
          if (_kind == ItemKind.habit)
            SwitchListTile(
              title: const Text('این خواب است (آلارم بیدارباش)'),
              value: _sleep,
              onChanged: (value) => setState(() => _sleep = value),
            ),
          ListTile(
            title: const Text('روز'),
            trailing: Text('$_day'),
            onTap: _pickDay,
          ),
          ListTile(
            title: const Text('شروع'),
            trailing: Text(formatMinute(_start.hour * 60 + _start.minute)),
            onTap: () => _pickTime(true),
          ),
          ListTile(
            title: const Text('پایان'),
            trailing: Text(formatMinute(_end.hour * 60 + _end.minute)),
            onTap: () => _pickTime(false),
          ),
          if (_kind == ItemKind.task) ...[
            NumberField(_breakCount, 'تعداد استراحت'),
            NumberField(_breakMinutes, 'طول هر استراحت (دقیقه)'),
          ],
          if (widget.item == null) ...[
            const SizedBox(height: 16),
            const Text('تکرار هفتگی (اختیاری)'),
            Wrap(
              spacing: 8,
              children: [
                for (var day = 0; day < 7; day++)
                  FilterChip(
                    label: Text(weekdayNames[day]),
                    selected: _weekdays.contains(day),
                    onSelected: (on) => setState(
                      () => on ? _weekdays.add(day) : _weekdays.remove(day),
                    ),
                  ),
              ],
            ),
          ],
          const SizedBox(height: 16),
          FilledButton(onPressed: _save, child: const Text('ذخیره')),
          if (widget.item != null)
            TextButton(
              onPressed: () =>
                  Navigator.of(context).pop(const ItemFormResult(delete: true)),
              child: const Text('حذف'),
            ),
        ],
      ),
    );
  }
}
