import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'alarm_log_page.dart';

const buildNumber = String.fromEnvironment(
  'BUILD_NUMBER',
  defaultValue: 'local',
);

const alarmChannel = MethodChannel('zk/alarm');

/// The first moment after [now] at which the clock shows [time].
DateTime nextTimeOfDay(TimeOfDay time, DateTime now) {
  final today = DateTime(now.year, now.month, now.day, time.hour, time.minute);
  return today.isAfter(now)
      ? today
      : DateTime(now.year, now.month, now.day + 1, time.hour, time.minute);
}

/// Temporary screen for the alarm spike (plan step 1b).
class AlarmTestPage extends StatefulWidget {
  const AlarmTestPage({super.key});

  @override
  State<AlarmTestPage> createState() => _AlarmTestPageState();
}

class _AlarmTestPageState extends State<AlarmTestPage> {
  Map<String, Object?>? _status;
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: _refresh);
    _refresh();
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    if (defaultTargetPlatform != TargetPlatform.android) return;
    final status = await alarmChannel.invokeMapMethod<String, Object?>(
      'status',
    );
    if (mounted) setState(() => _status = status);
  }

  Future<void> _call(String method, [Object? argument]) async {
    await alarmChannel.invokeMethod<void>(method, argument);
    await _refresh();
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.now(),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
        child: child!,
      ),
    );
    if (picked == null) return;
    await _call(
      'scheduleAt',
      nextTimeOfDay(picked, DateTime.now()).millisecondsSinceEpoch,
    );
  }

  Widget _appLaunchStep(bool confirmed) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Icon(
                  confirmed ? Icons.check_circle : Icons.error,
                  color: confirmed ? Colors.green : Colors.red,
                ),
                const SizedBox(width: 12),
                const Expanded(
                  child: Text('لازم برای Honor و Huawei: App launch'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            const Text(
              'تنظیمات ← باتری ← App launch ← زمان خالص: '
              'مدیریت دستی (Manage manually) و هر سه کلید روشن:\n'
              'Auto-launch، Secondary launch، Run in background\n'
              'بدون این، آلارم بعد از روشن‌شدن دوباره‌ی گوشی زنگ نمی‌زند.',
            ),
            const SizedBox(height: 8),
            OutlinedButton(
              onPressed: () => _call('fix', 'appLaunch'),
              child: const Text('باز کردن تنظیمات'),
            ),
            CheckboxListTile(
              value: confirmed,
              onChanged: (value) => _call('confirmAppLaunch', value),
              title: const Text('هر سه کلید را روشن کردم'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _permission(String key, String label) {
    final granted = _status![key] as bool;
    return ListTile(
      leading: Icon(
        granted ? Icons.check_circle : Icons.error,
        color: granted ? Colors.green : Colors.red,
      ),
      title: Text(label),
      trailing: granted
          ? null
          : TextButton(
              onPressed: () => _call('fix', key),
              child: const Text('درست کن'),
            ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final status = _status;
    return Scaffold(
      appBar: AppBar(
        title: const Text('آزمایش آلارم · ساخت $buildNumber'),
        actions: [
          IconButton(
            onPressed: _refresh,
            tooltip: 'تازه کردن',
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: status == null
          ? const Center(child: Text('این آزمایش فقط روی اندروید است.'))
          : ListView(
              padding:
                  const EdgeInsets.all(16) +
                  EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom),
              children: [
                _permission('notifications', 'اجازه‌ی اعلان'),
                _permission('exactAlarms', 'آلارم دقیق'),
                _permission('fullScreen', 'نمایش تمام‌صفحه'),
                if (status['appLaunch'] case final bool confirmed)
                  _appLaunchStep(confirmed),
                OutlinedButton(
                  onPressed: () => _call('fix', 'appSettings'),
                  child: const Text('تنظیمات برنامه در گوشی'),
                ),
                const SizedBox(height: 16),
                for (final (minutes, label) in const [
                  (1, 'آلارم ۱ دقیقه دیگر'),
                  (5, 'آلارم ۵ دقیقه دیگر'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: FilledButton(
                      onPressed: () => _call('schedule', minutes),
                      child: Text(label),
                    ),
                  ),
                FilledButton(
                  onPressed: _pickTime,
                  child: const Text('آلارم در ساعت دلخواه'),
                ),
                TextButton(
                  onPressed: () => _call('cancel'),
                  child: const Text('لغو آلارم'),
                ),
                ListTile(
                  title: Text(
                    status['due'] == null
                        ? 'آلارمی در انتظار نیست'
                        : 'آلارم بعدی: ${status['due']}',
                  ),
                ),
                const Divider(),
                OutlinedButton(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const AlarmLogPage(),
                    ),
                  ),
                  child: const Text('گزارش آلارم'),
                ),
              ],
            ),
    );
  }
}
