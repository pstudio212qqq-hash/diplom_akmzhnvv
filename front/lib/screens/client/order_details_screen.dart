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

class OrderDetailsScreen extends StatelessWidget {
  final Order order;

  const OrderDetailsScreen({super.key, required this.order});

  Future<void> _cancelOrder(BuildContext context) async {
    if (order.status == 'in_progress' ||
        order.status == 'completed' ||
        order.status == 'cancelled') {
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(t('Невозможно отменить заказ в текущем статусе')),
          backgroundColor: Colors.red,
        ),
      );
      return;
    }

    final t = context.read<LanguageProvider>().t;
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('Отменить заказ?')),
        content: Text(
          t(
            'Вы уверены, что хотите отменить этот заказ? Это действие нельзя отменить.',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(t('Нет')),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: Text(t('Да, отменить')),
          ),
        ],
      ),
    );

    if (confirm == true && context.mounted) {
      try {
        await context.read<OrderProvider>().updateOrder(
          order.id,
          {'status': 'cancelled'},
        );

        if (context.mounted) {
          final t = context.read<LanguageProvider>().t;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(t('Заказ отменен')),
              backgroundColor: Colors.green,
            ),
          );
          Navigator.pop(context);
        }
      } catch (e) {
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Ошибка: $e'),
              backgroundColor: Colors.red,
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
    final t = context.watch<LanguageProvider>().t;
    final numberFormat = NumberFormat.currency(
      locale: 'ru_RU',
      symbol: '₸',
      decimalDigits: 0,
    );

    final canCancel = order.status != 'in_progress' &&
        order.status != 'completed' &&
        order.status != 'cancelled';

    final dateTime = order.startDateTime;
    final dateLabel = dateTime != null
        ? DateFormat('dd MMMM yyyy, HH:mm', 'ru_RU').format(dateTime)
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
      body: SiteBackground(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
            SiteStatusChip(
              status: order.status,
              label: t(_getStatusText(order.status)),
            ),
            const SizedBox(height: 24),
            Text(
              order.displayServiceName,
              style: const TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 24),
            GlassCard(
              child: Padding(
                padding: const EdgeInsets.all(2),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildInfoRow(
                      Icons.calendar_today,
                      t('Дата'),
                      dateLabel,
                    ),
                    const Divider(height: 24),
                    _buildInfoRow(
                      Icons.storefront_outlined,
                      t('Студия'),
                      order.studio?.name ?? t('Студия'),
                    ),
                    if (order.displayTimeRange.isNotEmpty) ...[
                      const Divider(height: 24),
                      _buildInfoRow(
                        Icons.schedule_outlined,
                        t('Время'),
                        order.displayTimeRange,
                      ),
                    ],
                    const Divider(height: 24),
                    _buildInfoRow(
                      Icons.attach_money,
                      t('Стоимость'),
                      numberFormat.format(order.price),
                    ),
                    const Divider(height: 24),
                    _buildInfoRow(
                      Icons.payments_outlined,
                      t('Оплата'),
                      t(_getPaymentText(order.paymentStatus)),
                    ),
                    if (order.comment != null && order.comment!.isNotEmpty) ...[
                      const Divider(height: 24),
                      _buildInfoRow(
                        Icons.note,
                        t('Комментарий'),
                        order.comment!,
                      ),
                    ],
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            if (order.photographer != null) ...[
              Text(
                t('Фотограф'),
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 12),
              GlassCard(
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: AppTheme.siteAccent.withValues(alpha: 0.2),
                    child: Text(
                      order.photographer!.name!.substring(0, 1).toUpperCase(),
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        color: AppTheme.siteAccent,
                      ),
                    ),
                  ),
                  title: Text(
                    order.photographer!.name!,
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                  subtitle: Text(order.photographer!.phone ?? ''),
                ),
              ),
              const SizedBox(height: 16),
            ],
            if (order.result != null && order.result!.isNotEmpty) ...[
              Text(
                t('Результат'),
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 12),
              GlassCard(
                child: ListTile(
                  leading: const Icon(Icons.link, color: AppTheme.siteAccent),
                  title: Text(t('Ссылка на файлы')),
                  subtitle: Text(
                    order.result!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
              const SizedBox(height: 16),
            ],
            GoldButton(
              label: t('Открыть чат'),
              icon: Icons.forum_outlined,
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => ChatScreen(
                    orderId: order.id,
                    title: t('Чат с фотографом'),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            if (canCancel)
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.cancel, color: AppTheme.siteDanger),
                  label: Text(
                    t('Отменить заказ'),
                    style: const TextStyle(color: AppTheme.siteDanger),
                  ),
                  onPressed: () => _cancelOrder(context),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    side: const BorderSide(color: AppTheme.siteDanger),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildInfoRow(IconData icon, String label, String value) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 20, color: Colors.grey.shade600),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  color: Colors.grey.shade600,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
