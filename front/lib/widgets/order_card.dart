import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../providers/language_provider.dart';
import '../models/order_model.dart';

class OrderCard extends StatelessWidget {
  final Order order;
  final String? clientName;
  final String? photographerName;
  final String userRole;

  const OrderCard({
    super.key,
    required this.order,
    required this.userRole,
    this.clientName,
    this.photographerName,
  });

  Color _statusColor(String status) {
    switch (status.toLowerCase()) {
      case 'waiting_payment':
        return const Color(0xFFF59E0B);
      case 'paid':
        return const Color(0xFF2563EB);
      case 'assigned':
        return const Color(0xFF6B7280);
      case 'in_progress':
        return const Color(0xFF7C3AED);
      case 'completed':
        return const Color(0xFF16A34A);
      case 'cancelled':
        return const Color(0xFFDC2626);
      default:
        return const Color(0xFF6B7280);
    }
  }

  String _statusLabel(BuildContext context, String status) {
    final t = context.watch<LanguageProvider>().t;
    switch (status.toLowerCase()) {
      case 'waiting_payment':
        return t('Ожидает оплаты');
      case 'paid':
        return t('Оплачен');
      case 'assigned':
        return t('Назначен');
      case 'in_progress':
        return t('В работе');
      case 'completed':
        return t('Завершен');
      case 'cancelled':
        return t('Отменен');
      default:
        return status;
    }
  }

  String _paymentLabel(BuildContext context, String status) {
    final t = context.watch<LanguageProvider>().t;
    switch (status.toLowerCase()) {
      case 'waiting_payment':
        return t('Ожидается оплата');
      case 'paid':
        return t('Оплачено');
      case 'cancelled':
        return t('Отмена оплаты');
      default:
        return status;
    }
  }

  void _copyToClipboard(BuildContext context, String text) {
    final t = context.read<LanguageProvider>().t;
    Clipboard.setData(ClipboardData(text: text));
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(t('Ссылка скопирована'))),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final language = context.watch<LanguageProvider>();
    final dateTime = order.startDateTime;
    final dateLabel = dateTime != null
        ? DateFormat(
            'd MMMM y, HH:mm',
            language.languageCode == 'kk' ? 'kk_KZ' : 'ru_RU',
          ).format(dateTime)
        : order.date;

    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(12.0),
        onTap: () => _showDetails(context),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      order.displayServiceName,
                      style: theme.textTheme.titleLarge?.copyWith(fontSize: 18),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  Chip(
                    label: Text(
                      _statusLabel(context, order.status),
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    backgroundColor: _statusColor(order.status),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _buildInfoRow(context, Icons.calendar_today_outlined, dateLabel),
              if (order.displayTimeRange.isNotEmpty) ...[
                const SizedBox(height: 8),
                _buildInfoRow(
                  context,
                  Icons.schedule_outlined,
                  order.displayTimeRange,
                ),
              ],
              const SizedBox(height: 8),
              _buildInfoRow(
                context,
                Icons.storefront_outlined,
                order.studio?.name ?? context.watch<LanguageProvider>().t('Студия'),
              ),
              if (photographerName != null) ...[
                const SizedBox(height: 8),
                _buildInfoRow(
                  context,
                  Icons.camera_alt_outlined,
                  photographerName!,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  void _showDetails(BuildContext context) {
    final dateTime = order.startDateTime;
    final dateLabel = dateTime != null
        ? DateFormat(
            'd MMMM y, HH:mm',
            context.watch<LanguageProvider>().languageCode == 'kk'
                ? 'kk_KZ'
                : 'ru_RU',
          ).format(dateTime)
        : order.date;

    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(order.displayServiceName),
        content: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (userRole != 'client' && clientName != null)
                _buildInfoRow(context, Icons.person_outline, clientName!),
              if (userRole != 'photographer' && photographerName != null)
                _buildInfoRow(
                  context,
                  Icons.camera_alt_outlined,
                  photographerName!,
                ),
              const SizedBox(height: 8),
              _buildInfoRow(
                context,
                Icons.storefront_outlined,
                order.studio?.name ?? context.watch<LanguageProvider>().t('Студия'),
              ),
              _buildInfoRow(
                context,
                Icons.calendar_today_outlined,
                dateLabel,
              ),
              if (order.displayTimeRange.isNotEmpty)
                _buildInfoRow(
                  context,
                  Icons.schedule_outlined,
                  order.displayTimeRange,
                ),
              _buildInfoRow(
                context,
                Icons.monetization_on_outlined,
                '${order.price.toStringAsFixed(0)} ₸',
              ),
              _buildInfoRow(
                context,
                Icons.payments_outlined,
                _paymentLabel(context, order.paymentStatus),
              ),
              if (order.comment != null && order.comment!.isNotEmpty)
                _buildInfoRow(
                  context,
                  Icons.comment_outlined,
                  order.comment!,
                ),
              if (order.result != null && order.result!.isNotEmpty) ...[
                const SizedBox(height: 12),
                const Divider(),
                const SizedBox(height: 8),
                Text(
                  context.watch<LanguageProvider>().t('Результат работы'),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 8),
                SelectableText(order.result!),
                TextButton.icon(
                  onPressed: () => _copyToClipboard(context, order.result!),
                  icon: const Icon(Icons.copy, size: 16),
                  label:
                      Text(context.watch<LanguageProvider>().t('Скопировать ссылку')),
                ),
              ],
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(context.watch<LanguageProvider>().t('Закрыть')),
          ),
        ],
      ),
    );
  }

  Widget _buildInfoRow(BuildContext context, IconData icon, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8.0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: Theme.of(context).textTheme.bodyMedium?.color),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 15),
            ),
          ),
        ],
      ),
    );
  }
}
