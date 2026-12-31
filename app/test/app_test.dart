import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:zaman_khales/alarm_test_page.dart';
import 'package:zaman_khales/main.dart';

void main() {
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
          'due': null,
          'log': 'sound started',
        };
      },
    );

    await tester.pumpWidget(const ZamanKhalesApp());
    await tester.pumpAndSettle();

    final button = find.text('آلارم ۱ دقیقه دیگر');
    expect(Directionality.of(tester.element(button)), TextDirection.rtl);
    expect(find.text('درست کن'), findsOneWidget);

    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(calls, contains('schedule 1'));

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
