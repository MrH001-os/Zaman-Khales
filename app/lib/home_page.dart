import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:zk_core/zk_core.dart';
import 'package:zk_data/zk_data.dart';

import 'alarm_test_page.dart';
import 'app_model.dart';
import 'groups_page.dart';
import 'items_page.dart';
import 'settings_page.dart';

/// The timer and the way to the other screens.
class HomePage extends StatefulWidget {
  const HomePage({super.key, required this.model});

  final AppModel model;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  late final AppLifecycleListener _lifecycle;
  late final Timer _tick;

  AppModel get _model => widget.model;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: _model.refresh);
    _tick = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_model.db.running() != null) setState(() {});
    });
    _model.refresh();
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    _tick.cancel();
    super.dispose();
  }

  Widget _link(String label, IconData icon, Widget Function() page) => ListTile(
    leading: Icon(icon),
    title: Text(label),
    onTap: () =>
        Navigator.of(context)
            .push(MaterialPageRoute<void>(builder: (_) => page())),
  );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('زمان خالص')),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: _model,
          builder: (context, _) => ListView(
            padding: const EdgeInsets.all(16),
            children: [
              ..._timer(),
              const Divider(height: 32),
              _link(
                'تسک‌ها، رویدادها و عادت‌ها',
                Icons.event,
                () => ItemsPage(model: _model),
              ),
              _link('گروه‌ها', Icons.folder, () => GroupsPage(model: _model)),
              _link(
                'تنظیمات آلارم',
                Icons.tune,
                () => SettingsPage(model: _model),
              ),
              _link(
                'اجازه‌ها، آزمایش و گزارش آلارم',
                Icons.alarm,
                () => AlarmTestPage(model: _model),
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _timer() {
    final db = _model.db;
    final groups = db.groups();
    final running = db.running();
    final selected = db.selectedGroupId ?? groups.first.id;
    final working = running?.type == SegmentType.work;
    var elapsed = '';
    if (running != null) {
      final seconds = (_model.now - running.start) ~/ 1000;
      elapsed =
          '${seconds ~/ 3600}:'
          '${'${seconds ~/ 60 % 60}'.padLeft(2, '0')}:'
          '${'${seconds % 60}'.padLeft(2, '0')}';
    }
    return [
      DropdownButton<int>(
        isExpanded: true,
        value: selected,
        items: [
          for (final group in groups)
            DropdownMenuItem(value: group.id, child: Text(group.name)),
        ],
        onChanged: (id) =>
            _model.change((db) => db.selectGroup(id!, _model.now)),
      ),
      const SizedBox(height: 16),
      Text(
        running == null ? 'متوقف' : '${working ? 'کار' : 'استراحت'} $elapsed',
        textAlign: TextAlign.center,
        style: Theme.of(context).textTheme.headlineMedium,
      ),
      const SizedBox(height: 16),
      if (!working)
        FilledButton(
          onPressed: () => _model.change((db) => db.startWork(_model.now)),
          child: Text(running == null ? 'شروع' : 'ادامه'),
        ),
      if (working)
        FilledButton(
          onPressed: () => _model.change((db) => db.startBreak(_model.now)),
          child: const Text('استراحت'),
        ),
      if (running != null)
        OutlinedButton(
          onPressed: () => _model.change((db) => db.endSession(_model.now)),
          child: const Text('پایان'),
        ),
    ];
  }
}
