import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// A field for a whole number of zero or more.
class NumberField extends StatelessWidget {
  const NumberField(this.controller, this.label, {super.key});

  final TextEditingController controller;
  final String label;

  @override
  Widget build(BuildContext context) => TextField(
    controller: controller,
    keyboardType: TextInputType.number,
    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
    decoration: InputDecoration(labelText: label),
  );
}

/// Null when the field is empty.
int? numberIn(TextEditingController controller) =>
    int.tryParse(controller.text);

TextEditingController numberController(int? value) =>
    TextEditingController(text: value == null ? '' : '$value');
