import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:zaman_khales/alarm_test_page.dart';
import 'package:zaman_khales/main.dart';

void main() {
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

  testWidgets('shows alarm status right to left and schedules', (tester) async {
    // The Android side of the channel does not exist in a Dart test.
    final calls = <String>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      alarmChannel,
      (call) async {
        calls.add('${call.method} ${call.arguments}');
        if (call.method != 'status') return null;
        return {
          'notifications': false,
          'exactAlarms': true,
          'fullScreen': true,
          'appLaunch': false,
          'due': null,
          'log': 'sound started',
        };
      },
    );

    await tester.pumpWidget(const ZamanKhalesApp());
    await tester.pumpAndSettle();

    expect(find.text('درست کن'), findsOneWidget);
    await tester.tap(find.text('باز کردن تنظیمات'));
    await tester.pumpAndSettle();
    expect(calls, contains('fix appLaunch'));

    final button = find.text('آلارم ۱ دقیقه دیگر');
    await tester.scrollUntilVisible(button, 100);
    await tester.pumpAndSettle();
    expect(Directionality.of(tester.element(button)), TextDirection.rtl);

    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(calls, contains('schedule 1'));

    final pick = find.text('آلارم در ساعت دلخواه');
    await tester.scrollUntilVisible(pick, 100);
    await tester.pumpAndSettle();
    await tester.tap(pick);
    await tester.pumpAndSettle();
    final ok = MaterialLocalizations.of(
      tester.element(find.byType(TimePickerDialog)),
    ).okButtonLabel;
    await tester.tap(find.text(ok));
    await tester.pumpAndSettle();
    expect(calls.where((c) => c.startsWith('scheduleAt ')), hasLength(1));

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
    await tester.scrollUntilVisible(find.text('گزارش آلارم'), 100);
    await tester.tap(find.text('گزارش آلارم'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Copy log'));
    await tester.pumpAndSettle();
    expect(copied, 'build local\nsound started');
  });
}
