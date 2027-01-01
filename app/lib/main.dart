import 'dart:ui';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:zk_data/zk_data.dart';

import 'app_model.dart';
import 'home_page.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (hasAndroidAlarms) {
    PlatformDispatcher.instance.onError = (error, stack) {
      alarmChannel.invokeMethod<void>('log', 'error in app: $error | $stack');
      return false;
    };
  }
  final model = AppModel(ZkDatabase.open(await databasePath()));
  runApp(ZamanKhalesApp(model: model));
}

/// Run by Android without a screen after an alarm or a restart.
@pragma('vm:entry-point')
Future<void> alarmSync() async {
  WidgetsFlutterBinding.ensureInitialized();
  const planner = MethodChannel('zk/planner');
  try {
    final db = ZkDatabase.open(await databasePath());
    try {
      await syncAlarms(db);
    } finally {
      db.close();
    }
    await planner.invokeMethod<void>('done');
  } catch (e, stack) {
    // Reported to the on-device log; there is no screen to show it on.
    await planner.invokeMethod<void>('error', '$e | $stack');
    rethrow;
  }
}

class ZamanKhalesApp extends StatelessWidget {
  const ZamanKhalesApp({super.key, required this.model});

  final AppModel model;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'زمان خالص',
      locale: const Locale('fa'),
      supportedLocales: const [Locale('fa')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      theme: ThemeData(fontFamily: 'Vazirmatn', brightness: Brightness.dark),
      home: HomePage(model: model),
    );
  }
}
