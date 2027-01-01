import 'package:material_ui/material_ui.dart';
import 'package:zk_core/zk_core.dart';
import 'package:zk_data/zk_data.dart';

import 'app_model.dart';
import 'fields.dart';

/// Groups and their alarm limits.
class GroupsPage extends StatelessWidget {
  const GroupsPage({super.key, required this.model});

  final AppModel model;

  Future<void> _edit(BuildContext context, Group group) async {
    final saved = await Navigator.of(context)
        .push(MaterialPageRoute<Group>(builder: (_) => _GroupForm(group)));
    if (saved == null) return;
    final taken = model.db.groups().any(
      (other) => other.id != saved.id && other.name == saved.name,
    );
    if (!taken) {
      await model.change((db) => db.saveGroup(saved));
    } else if (context.mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('گروهی با این اسم هست')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('گروه‌ها')),
      floatingActionButton: FloatingActionButton(
        onPressed: () => _edit(context, const Group(id: 0, name: '')),
        child: const Icon(Icons.add),
      ),
      body: ListenableBuilder(
        listenable: model,
        builder: (context, _) => ListView(
          children: [
            for (final group in model.db.groups())
              ListTile(
                title: Text(group.name),
                onTap: () => _edit(context, group),
              ),
          ],
        ),
      ),
    );
  }
}

class _GroupForm extends StatefulWidget {
  const _GroupForm(this.group);

  final Group group;

  @override
  State<_GroupForm> createState() => _GroupFormState();
}

class _GroupFormState extends State<_GroupForm> {
  late final _name = TextEditingController(text: widget.group.name);
  late final _long = numberController(widget.group.longRunMinutes);
  late final _break = numberController(widget.group.breakMinutes);
  late final _repeat = numberController(widget.group.breakRepeatMinutes);
  late var _direction = widget.group.direction;
  late var _noLongRun = widget.group.noLongRun;

  void _save() {
    final name = _name.text.trim();
    if (name.isEmpty) return;
    // Zero means "not set", like an empty field.
    int? positive(TextEditingController field) {
      final value = numberIn(field);
      return value == 0 ? null : value;
    }

    Navigator.of(context).pop(
      Group(
        id: widget.group.id,
        name: name,
        direction: _direction,
        noLongRun: _noLongRun,
        longRunMinutes: positive(_long),
        breakMinutes: positive(_break),
        breakRepeatMinutes: positive(_repeat),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final skips = _noLongRun ?? _direction == GroupDirection.neutral;
    return Scaffold(
      appBar: AppBar(title: const Text('گروه')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            controller: _name,
            decoration: const InputDecoration(labelText: 'اسم'),
          ),
          DropdownButtonFormField<GroupDirection>(
            initialValue: _direction,
            decoration: const InputDecoration(labelText: 'نوع'),
            items: const [
              DropdownMenuItem(
                value: GroupDirection.positive,
                child: Text('مثبت'),
              ),
              DropdownMenuItem(
                value: GroupDirection.neutral,
                child: Text('خنثی'),
              ),
              DropdownMenuItem(
                value: GroupDirection.down,
                child: Text('کاهشی'),
              ),
            ],
            onChanged: (value) => setState(() => _direction = value!),
          ),
          SwitchListTile(
            title: const Text('بدون هشدار «هنوز اینجایی؟»'),
            value: skips,
            onChanged: (value) => setState(() => _noLongRun = value),
          ),
          NumberField(_long, 'حد کار برای «هنوز اینجایی؟» (دقیقه)'),
          NumberField(_break, 'حد استراحت (دقیقه)'),
          NumberField(_repeat, 'تکرار هشدار استراحت (دقیقه، خالی = ۵)'),
          const SizedBox(height: 16),
          FilledButton(onPressed: _save, child: const Text('ذخیره')),
        ],
      ),
    );
  }
}
