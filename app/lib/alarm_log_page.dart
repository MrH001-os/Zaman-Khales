import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'alarm_test_page.dart';

class AlarmLogPage extends StatefulWidget {
  const AlarmLogPage({super.key});

  @override
  State<AlarmLogPage> createState() => _AlarmLogPageState();
}

class _AlarmLogPageState extends State<AlarmLogPage> {
  String _log = '';

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  Future<void> _refresh() async {
    final status = await alarmChannel.invokeMapMethod<String, Object?>(
      'status',
    );
    if (mounted) setState(() => _log = status!['log'] as String);
  }

  Future<void> _copy() async {
    await _refresh();
    await Clipboard.setData(ClipboardData(text: 'build $buildNumber\n$_log'));
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('گزارش کپی شد')));
  }

  Future<void> _clear() async {
    await alarmChannel.invokeMethod<void>('clearLog');
    await _refresh();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('گزارش آلارم'),
        actions: [
          IconButton(
            onPressed: _refresh,
            tooltip: 'تازه کردن',
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            onPressed: _clear,
            tooltip: 'پاک کردن',
            icon: const Icon(Icons.delete_outline),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.all(8),
              child: FilledButton.icon(
                onPressed: _copy,
                icon: const Icon(Icons.copy),
                label: const Text('Copy log'),
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(12),
                child: SizedBox(
                  width: double.infinity,
                  child: SelectableText(
                    _log,
                    textDirection: TextDirection.ltr,
                    style: const TextStyle(fontSize: 12),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
