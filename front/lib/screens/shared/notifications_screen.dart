// [ИСПРАВЛЕННЫЙ ФАЙЛ]
// photostudio_app/lib/screens/shared/notifications_screen.dart

import 'package:flutter/material.dart';
import 'package:photostudio_app/models/notification_model.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../providers/language_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';

// Заглушка, пока нет NotificationProvider.
final List<NotificationModel> _dummyNotifications = [
  NotificationModel(
    id: '1',
    userId: '1',
    message: 'Вам назначен новый заказ "Свадебная съемка"',
    type: 'order_assigned',
    read: false,
    createdAt: DateTime.now().subtract(const Duration(hours: 2)),
  ),
  NotificationModel(
    id: '2',
    userId: '1',
    message: 'Оплата по заказу "Портрет" подтверждена',
    type: 'payment_confirmed',
    read: false,
    createdAt: DateTime.now().subtract(const Duration(hours: 5)),
  ),
  NotificationModel(
    id: '3',
    userId: '1',
    message: 'Заказ "Портрет" был завершен',
    type: 'order_completed',
    read: true,
    createdAt: DateTime.now().subtract(const Duration(days: 1)),
  ),
];

class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  IconData _getIconForType(String type, ThemeData theme) {
    switch (type) {
      case 'order_assigned':
        return Icons.assignment_turned_in_rounded;
      case 'payment_confirmed':
        return Icons.payments_outlined;
      case 'order_completed':
        return Icons.check_circle_rounded;
      default:
        return Icons.notifications_rounded;
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final language = context.watch<LanguageProvider>();
    final t = language.t;

    return Scaffold(
      appBar: AppBar(
        title: Text(t('Уведомления')),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
      ),
      body: SiteBackground(
        child: _dummyNotifications.isEmpty
            ? Center(
                child: Text(t('Уведомлений нет'),
                    style: theme.textTheme.bodyMedium),
              )
            : ListView.builder(
                padding: const EdgeInsets.all(16.0),
                itemCount: _dummyNotifications.length,
                itemBuilder: (context, index) {
                  final notification = _dummyNotifications[index];
                  final icon = _getIconForType(notification.type, theme);

                  return FadeSlideIn(
                    delay: Duration(milliseconds: 50 * (index % 6)),
                    child: GlassCard(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 4),
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor:
                              AppTheme.siteAccent.withValues(alpha: 0.16),
                          child: Icon(icon, color: AppTheme.siteAccent),
                        ),
                        title: Text(
                          notification.message,
                          style: theme.textTheme.bodyLarge?.copyWith(
                            color: AppTheme.siteInk,
                            fontWeight: notification.read
                                ? FontWeight.w400
                                : FontWeight.w700,
                          ),
                        ),
                        subtitle: Text(
                          DateFormat(
                            'd MMM y, HH:mm',
                            language.languageCode == 'kk'
                                ? 'kk_KZ'
                                : 'ru_RU',
                          ).format(notification.createdAt),
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: AppTheme.siteMuted,
                          ),
                        ),
                        trailing: !notification.read
                            ? Container(
                                width: 10,
                                height: 10,
                                decoration: const BoxDecoration(
                                  color: AppTheme.siteAccent,
                                  shape: BoxShape.circle,
                                  boxShadow: [
                                    BoxShadow(
                                      color: AppTheme.siteAccentGlow,
                                      blurRadius: 8,
                                    ),
                                  ],
                                ),
                              )
                            : null,
                        onTap: () {},
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }
}
