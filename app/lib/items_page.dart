import 'package:material_ui/material_ui.dart';
import 'package:zk_core/zk_core.dart';
import 'package:zk_data/zk_data.dart';

import 'app_model.dart';
import 'format.dart';
import 'item_form.dart';

const kindNames = {
  ItemKind.task: 'تسک',
  ItemKind.event: 'رویداد',
  ItemKind.habit: 'عادت ثابت',
};

/// Coming items and weekly repeats.
class ItemsPage extends StatelessWidget {
  const ItemsPage({super.key, required this.model});

  final AppModel model;

  Future<void> _open(BuildContext context, [Item? item]) async {
    final result = await Navigator.of(context).push(
      MaterialPageRoute<ItemFormResult>(builder: (_) => ItemForm(item: item)),
    );
    if (result == null) return;
    await model.change((db) {
      if (result.item case final item?) db.saveItem(item);
      if (result.rule case final rule?) db.addRule(rule);
      if (result.delete) db.deleteItem(item!.id);
    });
  }

  /// Items that have not ended, with repeats of the next seven days.
  List<Item> _coming() {
    const zone = LocalTimeZone();
    final now = model.now;
    final today = zone.dayOf(now);
    return [
      ...model.db.items(endingFrom: now),
      for (final rule in model.db.rules())
        ...rule
            .occurrences(today.addDays(-1), today.addDays(6), zone)
            .where((item) => item.end >= now),
    ]..sort((a, b) => a.start.compareTo(b.start));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('تسک‌ها، رویدادها و عادت‌ها')),
      floatingActionButton: FloatingActionButton(
        onPressed: () => _open(context),
        child: const Icon(Icons.add),
      ),
      body: ListenableBuilder(
        listenable: model,
        builder: (context, _) {
          final today = const LocalTimeZone().dayOf(model.now);
          final rules = model.db.rules().where(
            (rule) => rule.until == null || rule.until! >= today,
          );
          return ListView(
            padding: const EdgeInsets.only(bottom: 88),
            children: [
              for (final item in _coming())
                ListTile(
                  title: Text(
                    '${item.label} · ${_kind(item.kind, item.sleep)}',
                  ),
                  subtitle: Text(
                    '${formatTime(item.start)} → ${formatTime(item.end)}',
                    textDirection: TextDirection.ltr,
                    textAlign: TextAlign.right,
                  ),
                  onTap: () => _open(context, item),
                ),
              if (rules.isNotEmpty) const ListTile(title: Text('تکرارها')),
              for (final rule in rules)
                ListTile(
                  title: Text(
                    '${rule.label} · ${_kind(rule.kind, rule.sleep)}',
                  ),
                  subtitle: Text(
                    '${[for (var d = 0; d < 7; d++)
                      if (rule.weekdays.contains(d)) weekdayNames[d]].join('، ')} '
                    '${formatMinute(rule.startMinute)} تا '
                    '${formatMinute(rule.endMinute)}',
                  ),
                  trailing: IconButton(
                    tooltip: 'حذف تکرار',
                    icon: const Icon(Icons.delete_outline),
                    onPressed: () =>
                        model.change((db) => db.deleteRule(rule.id, today)),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }

  String _kind(ItemKind kind, bool sleep) => sleep ? 'خواب' : kindNames[kind]!;
}
