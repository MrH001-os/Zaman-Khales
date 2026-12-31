import 'package:material_ui/material_ui.dart';

import 'alarm_test_page.dart';

void main() => runApp(const ZamanKhalesApp());

class ZamanKhalesApp extends StatelessWidget {
  const ZamanKhalesApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'زمان خالص',
      locale: const Locale('fa'),
      supportedLocales: const [Locale('fa')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      theme: ThemeData(fontFamily: 'Vazirmatn', brightness: Brightness.dark),
      home: const AlarmTestPage(),
    );
  }
}
