import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:zaman_khales/alarm_test_page.dart';
import 'package:zaman_khales/app_model.dart';
import 'package:zaman_khales/main.dart';
import 'package:zk_data/zk_data.dart';

void main() {
  late ZkDatabase db;
  late List<String> calls;
  late List<Object?> events;
  late List<Map<String, Object?>> list;
  late List<String> applied;

  setUp(() {
    db = ZkDatabase.memory();
    calls = [];
    events = [];
    list = [];
    applied = [];
    // The Android side of the channel does not exist in a Dart test.
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(alarmChannel, (call) async {
          calls.add('${call.method} ${call.arguments}');
          switch (call.method) {
            case 'events':
              return jsonEncode(events);
            case 'replace':
              final arguments = call.arguments as Map;
              applied = (arguments['applied'] as List).cast();
              list = (jsonDecode(arguments['list'] as String) as List).cast();
              return null;
            case 'status':
              return {
                'notifications': false,
                'exactAlarms': true,
                'fullScreen': true,
                'appLaunch': false,
                'log': 'sound started',
              };
          }
          return null;
        });
  });
  tearDown(() => db.close());

  Future<void> tapText(WidgetTester tester, String text) async {
    final finder = find.text(text);
    await tester.scrollUntilVisible(
      finder,
      100,
      scrollable: find.byType(Scrollable).last,
    );
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  Future<void> pumpApp(WidgetTester tester) async {
    await tester.pumpWidget(ZamanKhalesApp(model: AppModel(db)));
    await tester.pumpAndSettle();
  }

  test('a picked time that has passed means tomorrow', () {
    final now = DateTime(2026, 12, 31, 22, 0);
    expect(
      nextTimeOfDay(const TimeOfDay(hour: 7, minute: 30), now),
      DateTime(2027, 1, 1, 7, 30),
    );
    expect(
      nextTimeOfDay(const TimeOfDay(hour: 23, minute: 0), now),
      DateTime(2026, 12, 31, 23),
    );
  });

  test('events from Android are applied before the new list is sent', () async {
    final due = DateTime.now().millisecondsSinceEpoch + 60000;
    final model = AppModel(db);
    await model.setTestAlarm(DateTime.fromMillisecondsSinceEpoch(due));
    expect(list.first['key'], 'test:$due');

    events = [
      {'id': 'e1', 'type': 'fired', 'alarm': list.first, 'at': due},
    ];
    await model.refresh();
    expect(applied, ['e1']);
    expect(model.testAlarm, isNull);
    expect(list.single['refresh'], true);
  });

  testWidgets('the timer schedules the forgotten-timer alarm', (tester) async {
    await pumpApp(tester);
    expect(
      Directionality.of(tester.element(find.text('شروع'))),
      TextDirection.rtl,
    );

    await tapText(tester, 'شروع');
    expect(db.running(), isNotNull);
    expect(list.first['kind'], 'longRun');

    await tapText(tester, 'پایان');
    expect(db.running(), isNull);
    expect(list.single['refresh'], true);
  });

  testWidgets('a new task is saved and scheduled', (tester) async {
    await pumpApp(tester);
    await tapText(tester, 'تسک‌ها، رویدادها و عادت‌ها');
    await tester.tap(find.byType(FloatingActionButton));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'زیست');
    await tapText(tester, 'ذخیره');

    expect(db.items(endingFrom: 0).single.label, 'زیست');
    expect(list.map((e) => e['kind']), contains('taskEnd'));
  });

  testWidgets('permissions, test alarm and log', (tester) async {
    await pumpApp(tester);
    await tapText(tester, 'اجازه‌ها، آزمایش و گزارش آلارم');
    expect(find.text('درست کن'), findsOneWidget);
    await tapText(tester, 'باز کردن تنظیمات');
    expect(calls, contains('fix appLaunch'));

    await tapText(tester, 'آلارم ۱ دقیقه دیگر');
    expect(list.first['title'], 'آلارم آزمایشی');
    await tapText(tester, 'لغو آلارم آزمایشی');
    expect(list.single['refresh'], true);

    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') {
          copied = (call.arguments as Map)['text'] as String;
        }
        return null;
      },
    );
    await tapText(tester, 'گزارش آلارم');
    await tapText(tester, 'Copy log');
    expect(copied, 'build local\nsound started');
  });
}
