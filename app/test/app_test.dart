import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:zaman_khales/main.dart';

void main() {
  testWidgets('starts in Persian, right to left', (tester) async {
    await tester.pumpWidget(const ZamanKhalesApp());
    await tester.pumpAndSettle();

    final title = find.text('زمان خالص');
    expect(title, findsOneWidget);
    expect(Directionality.of(tester.element(title)), TextDirection.rtl);
  });
}
