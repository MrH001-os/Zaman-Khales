import 'package:material_ui/material_ui.dart';
import 'package:zk_core/zk_core.dart';
import 'package:zk_data/zk_data.dart';

import 'app_model.dart';
import 'fields.dart';

class SettingsPage extends StatefulWidget {
  const SettingsPage({super.key, required this.model});

  final AppModel model;

  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> {
  late final _settings = widget.model.db.alarmSettings();
  late final _work = numberController(_settings.longWorkMinutes);
  late final _break = numberController(_settings.longBreakMinutes);
  late final _repeat = numberController(_settings.longRepeatMinutes);
  late final _ring = numberController(_settings.maxRingSeconds);
  late final _snooze = numberController(_settings.snoozeMinutes);

  Future<void> _save() async {
    final snooze = numberIn(_snooze) ?? 0;
    final settings = AlarmSettings(
      longWorkMinutes: numberIn(_work) ?? 0,
      longBreakMinutes: numberIn(_break) ?? 0,
      longRepeatMinutes: numberIn(_repeat) ?? 0,
      maxRingSeconds: numberIn(_ring) ?? 0,
      snoozeMinutes: snooze > 0 ? snooze : _settings.snoozeMinutes,
    );
    Navigator.of(context).pop();
    await widget.model.change((db) => db.saveAlarmSettings(settings));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('تنظیمات آلارم')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          NumberField(_work, '«هنوز اینجایی؟» بعد از کار (دقیقه، ۰ = خاموش)'),
          NumberField(_break, 'بعد از استراحت (دقیقه، ۰ = خاموش)'),
          NumberField(_repeat, 'تکرار آن (دقیقه)'),
          NumberField(_ring, 'مدت زنگ (ثانیه، ۰ = تا توقف)'),
          NumberField(_snooze, 'تعویق (دقیقه)'),
          const SizedBox(height: 16),
          FilledButton(onPressed: _save, child: const Text('ذخیره')),
        ],
      ),
    );
  }
}
