import 'package:material_ui/material_ui.dart';

const buildNumber = String.fromEnvironment(
  'BUILD_NUMBER',
  defaultValue: 'local',
);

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
      home: Scaffold(
        appBar: AppBar(title: const Text('زمان خالص')),
        body: const Center(
          child: Text(
            'مرحله‌ی ۱الف\nساخت شماره‌ی $buildNumber',
            textAlign: TextAlign.center,
          ),
        ),
      ),
    );
  }
}
