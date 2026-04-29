import 'package:flutter/services.dart';

class PhoneUtils {
  static String digitsOnly(String input) {
    return input.replaceAll(RegExp(r'\D'), '');
  }

  static bool isValid(String input) {
    final digits = digitsOnly(input);
    return digits.length == 10;
  }

  static String normalizeForApi(String input) {
    final digits = digitsOnly(input);
    if (digits.isEmpty) return '';
    var trimmed = digits;
    if (trimmed.length > 10) {
      trimmed = trimmed.substring(trimmed.length - 10);
    }
    return '+7$trimmed';
  }
}

class KzPhoneInputFormatter extends TextInputFormatter {
  String _format(String digits) {
    final buffer = StringBuffer();
    for (var i = 0; i < digits.length; i += 1) {
      if (i == 3 || i == 6 || i == 8) {
        buffer.write(' ');
      }
      buffer.write(digits[i]);
    }
    return buffer.toString();
  }

  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final digits = PhoneUtils.digitsOnly(newValue.text);
    final trimmed = digits.length > 10 ? digits.substring(0, 10) : digits;
    final formatted = _format(trimmed);
    return TextEditingValue(
      text: formatted,
      selection: TextSelection.collapsed(offset: formatted.length),
    );
  }
}
