import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/language_provider.dart';
import '../theme/app_theme.dart';

class LanguageToggle extends StatelessWidget {
  final bool compact;

  const LanguageToggle({super.key, this.compact = false});

  @override
  Widget build(BuildContext context) {
    final language = context.watch<LanguageProvider>();
    final isKazakh = language.languageCode == 'kk';

    return InkWell(
      onTap: () => language.toggle(),
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: EdgeInsets.symmetric(
          horizontal: compact ? 10 : 14,
          vertical: compact ? 6 : 8,
        ),
        decoration: BoxDecoration(
          color: AppTheme.sitePaper,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: AppTheme.siteBorder),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'ҚАЗ',
              style: TextStyle(
                fontSize: compact ? 11 : 12,
                fontWeight: FontWeight.w600,
                color: isKazakh ? AppTheme.siteInk : AppTheme.siteMuted,
              ),
            ),
            const SizedBox(width: 6),
            Container(
              width: 1,
              height: compact ? 12 : 14,
              color: AppTheme.siteBorder,
            ),
            const SizedBox(width: 6),
            Text(
              'РУС',
              style: TextStyle(
                fontSize: compact ? 11 : 12,
                fontWeight: FontWeight.w600,
                color: !isKazakh ? AppTheme.siteInk : AppTheme.siteMuted,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
