import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../l10n/app_strings.dart';

class LanguageProvider extends ChangeNotifier {
  static const String _storageKey = 'app_language';
  String _languageCode = AppStrings.defaultLanguage;

  String get languageCode => _languageCode;
  Locale get locale => Locale(_languageCode);

  String t(String key, [Map<String, String>? params]) {
    var value = AppStrings.translate(key, _languageCode);
    if (params != null) {
      params.forEach((placeholder, replacement) {
        value = value.replaceAll('{$placeholder}', replacement);
      });
    }
    return value;
  }

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final stored = prefs.getString(_storageKey);
    if (stored != null && AppStrings.supportedLanguages.contains(stored)) {
      _languageCode = stored;
      notifyListeners();
    }
  }

  Future<void> setLanguage(String code) async {
    if (!AppStrings.supportedLanguages.contains(code)) return;
    if (_languageCode == code) return;
    _languageCode = code;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_storageKey, _languageCode);
    notifyListeners();
  }

  Future<void> toggle() async {
    final next = _languageCode == 'kk' ? 'ru' : 'kk';
    await setLanguage(next);
  }
}
