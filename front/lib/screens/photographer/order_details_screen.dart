import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../models/order_model.dart';
import '../../providers/language_provider.dart';
import '../../providers/order_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';
import '../shared/chat_screen.dart';

class PhotographerOrderDetailsScreen extends StatelessWidget {
  final Order order;

  const PhotographerOrderDetailsScreen({super.key, required this.order});

  Future<void> _updateStatus(BuildContext context, String status) async {
    try {
      await context.read<OrderProvider>().updateOrder(
        order.id,
        {'status': status},
      );

      if (context.mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(t('Статус обновлён')),
            backgroundColor: AppTheme.siteInk,
          ),
        );
        Navigator.pop(context);
      }
    } catch (e) {
      if (context.mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(t('Ошибка: {error}', {'error': '$e'})),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    }
  }

  Future<void> _completeOrder(BuildContext context) async {
    final resultController = TextEditingController();
    final t = context.read<LanguageProvider>().t;

    final result = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('Завершить заказ')),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(t('Добавьте ссылку на результат работы:')),
            const SizedBox(height: 16),
            TextField(
              controller: resultController,
              decoration: InputDecoration(
                labelText: t('Ссылка на Google Drive / Яндекс.Диск'),
                hintText: 'https://drive.google.com/...',
                border: const OutlineInputBorder(),
              ),
              maxLines: 3,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(t('Отмена')),
          ),
          ElevatedButton(
            onPressed: () {
              if (resultController.text.trim().isEmpty) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(t('Добавьте ссылку на результат')),
                    backgroundColor: Theme.of(context).colorScheme.error,
                  ),
                );
                return;
              }
              Navigator.pop(context, resultController.text.trim());
            },
            child: Text(t('Завершить')),
          ),
        ],
      ),
    );

    if (result != null && context.mounted) {
      try {
        await context.read<OrderProvider>().updateOrder(
          order.id,
          {
            'status': 'completed',
            'result': result,
          },
        );

        if (context.mounted) {
          final t = context.read<LanguageProvider>().t;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(t('Заказ завершён!')),
              backgroundColor: AppTheme.siteInk,
            ),
          );
          Navigator.pop(context);
        }
      } catch (e) {
        if (context.mounted) {
          final t = context.read<LanguageProvider>().t;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(t('Ошибка: {error}', {'error': '$e'})),
              backgroundColor: Theme.of(context).colorScheme.error,
            ),
          );
        }
      }
    }
  }

  String _getStatusText(String status) {
    switch (status) {
      case 'waiting_payment':
        return 'Ожидает оплаты';
      case 'paid':
        return 'Оплачен';
      case 'assigned':
        return 'Назначен';
      case 'in_progress':
        return 'В работе';
      case 'completed':
        return 'Завершен';
      case 'cancelled':
        return 'Отменен';
      default:
        return status;
    }
  }

  Color _getStatusColor(String status) {
    const success = Color(0xFF6F7C5E);
    const danger = Color(0xFFB26B61);
    switch (status) {
      case 'waiting_payment':
        return AppTheme.siteAccent;
      case 'paid':
        return AppTheme.siteInk;
      case 'assigned':
        return AppTheme.siteMuted;
      case 'in_progress':
        return AppTheme.siteInk;
      case 'completed':
        return success;
      case 'cancelled':
        return danger;
      default:
        return AppTheme.siteMuted;
    }
  }

  String _getPaymentText(String status) {
    switch (status) {
      case 'waiting_payment':
        return 'Ожидается оплата';
      case 'paid':
        return 'Оплачено';
      case 'cancelled':
        return 'Отмена оплаты';
      default:
        return status;
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final t = context.watch<LanguageProvider>().t;
    final clientName = order.client?.name ?? t('Неизвестный клиент');
    final clientPhone = order.client?.phone;
    final clientEmail = order.client?.email;
    final dateTime = order.startDateTime;
    final dateLabel = dateTime != null
        ? DateFormat(
            'dd.MM.yyyy HH:mm',
            context.watch<LanguageProvider>().languageCode == 'kk'
                ? 'kk_KZ'
                : 'ru_RU',
          ).format(dateTime)
        : order.date;

    return Scaffold(
      appBar: AppBar(
        title: Text(t('Детали заказа')),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
      ),
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: _getStatusColor(order.status).withValues(alpha: 0.1),
                border: Border(
                  bottom: BorderSide(
                    color: _getStatusColor(order.status),
                    width: 3,
                  ),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    t('Статус заказа'),
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: AppTheme.siteMuted,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: _getStatusColor(order.status),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      t(_getStatusText(order.status)),
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    t('Услуга'),
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: AppTheme.siteMuted,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    order.displayServiceName,
                    style: theme.textTheme.headlineSmall?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 24),
                  Text(
                    t('Информация о клиенте'),
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 12),
                  _buildInfoCard(
                    context,
                    [
                      _InfoRow(
                        icon: Icons.person_outline,
                        label: t('Клиент'),
                        value: clientName,
                      ),
                      if (clientPhone != null && clientPhone.isNotEmpty)
                        _InfoRow(
                          icon: Icons.phone,
                          label: t('Телефон'),
                          value: clientPhone,
                        ),
                      if (clientEmail != null && clientEmail.isNotEmpty)
                        _InfoRow(
                          icon: Icons.email_outlined,
                          label: t('Email'),
                          value: clientEmail,
                        ),
                    ],
                  ),
                  const SizedBox(height: 24),
                    Text(
                      t('Детали заказа'),
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  const SizedBox(height: 12),
                  _buildInfoCard(
                    context,
                    [
                      _InfoRow(
                        icon: Icons.calendar_today_outlined,
                        label: t('Дата и время'),
                        value: dateLabel,
                      ),
                      _InfoRow(
                        icon: Icons.storefront_outlined,
                        label: t('Студия'),
                        value: order.studio?.name ?? t('Студия'),
                      ),
                      _InfoRow(
                        icon: Icons.attach_money,
                        label: t('Цена'),
                        value: '${order.price.toStringAsFixed(0)} ₸',
                      ),
                      _InfoRow(
                        icon: Icons.payments_outlined,
                        label: t('Оплата'),
                        value: t(_getPaymentText(order.paymentStatus)),
                      ),
                    ],
                  ),
                  if (order.comment != null && order.comment!.isNotEmpty) ...[
                    const SizedBox(height: 24),
                    Text(
                      t('Комментарий клиента'),
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppTheme.sitePaper,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppTheme.siteBorder),
                      ),
                      child: Text(
                        order.comment!,
                        style: theme.textTheme.bodyMedium,
                      ),
                    ),
                  ],
                  if (order.result != null && order.result!.isNotEmpty) ...[
                    const SizedBox(height: 24),
                    Text(
                      t('Результат работы'),
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppTheme.siteAccent.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(12),
                        border:
                            Border.all(color: AppTheme.siteAccent.withValues(alpha: 0.4)),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.link,
                              size: 20, color: AppTheme.siteInk),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              order.result!,
                              style: TextStyle(
                                color: AppTheme.siteInk,
                                decoration: TextDecoration.underline,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 24),
                  GoldButton(
                    label: context.watch<LanguageProvider>().t('Открыть чат'),
                    icon: Icons.forum_outlined,
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => ChatScreen(
                          orderId: order.id,
                          title: context
                              .read<LanguageProvider>()
                              .t('Чат с клиентом'),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 24),
                  _buildActionButtons(context),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInfoCard(BuildContext context, List<_InfoRow> rows) {
    return Container(
      decoration: BoxDecoration(
        color: AppTheme.sitePaper,
        borderRadius: BorderRadius.circular(12),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: rows.map((row) {
          return Padding(
            padding: const EdgeInsets.all(16.0),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(row.icon, size: 24, color: AppTheme.siteMuted),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        row.label,
                        style: TextStyle(
                          fontSize: 12,
                          color: AppTheme.siteMuted,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        row.value,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildActionButtons(BuildContext context) {
    switch (order.status) {
      case 'paid':
      case 'assigned':
        return SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            onPressed: () => _updateStatus(context, 'in_progress'),
            icon: const Icon(Icons.play_arrow_rounded),
            label: Text(context.watch<LanguageProvider>().t('Начать работу')),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              backgroundColor: Theme.of(context).colorScheme.primary,
              foregroundColor: Theme.of(context).colorScheme.onPrimary,
            ),
          ),
        );
      case 'in_progress':
        return SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            onPressed: () => _completeOrder(context),
            icon: const Icon(Icons.link_rounded),
            label:
                Text(context.watch<LanguageProvider>().t('Добавить ссылку в Диск')),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              backgroundColor: Theme.of(context).colorScheme.primary,
              foregroundColor: Theme.of(context).colorScheme.onPrimary,
            ),
          ),
        );
      default:
        return const SizedBox.shrink();
    }
  }
}

class _InfoRow {
  final IconData icon;
  final String label;
  final String value;

  _InfoRow({
    required this.icon,
    required this.label,
    required this.value,
  });
}
