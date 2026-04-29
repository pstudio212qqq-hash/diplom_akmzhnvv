import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../models/order_model.dart';
import '../../providers/order_provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../services/chat_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import 'order_details_screen.dart';

class PhotographerOrdersScreen extends StatefulWidget {
  const PhotographerOrdersScreen({super.key});

  @override
  State<PhotographerOrdersScreen> createState() =>
      _PhotographerOrdersScreenState();
}

class _PhotographerOrdersScreenState extends State<PhotographerOrdersScreen> {
  String _currentStatusFilter = 'all';
  Map<String, int> _unreadCounts = {};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _loadData();
        _loadUnread();
      }
    });
  }

  Future<void> _loadUnread() async {
    try {
      final counts = await ChatService().fetchUnreadCounts();
      if (mounted) setState(() => _unreadCounts = counts);
    } catch (_) {}
  }

  Future<void> _loadData() async {
    final orderProvider = context.read<OrderProvider>();
    final scaffoldMessenger = ScaffoldMessenger.of(context);
    final t = context.read<LanguageProvider>().t;
    final theme = Theme.of(context);
    try {
      await orderProvider.fetchOrders();
    } catch (e) {
      if (!mounted) return;
      scaffoldMessenger.showSnackBar(
        SnackBar(
          content: Text(t('Ошибка загрузки данных: {error}', {'error': '$e'})),
          backgroundColor: theme.colorScheme.error,
        ),
      );
    }
  }

  Future<void> _updateStatus(String orderId, String status) async {
    final orderProvider = context.read<OrderProvider>();
    final scaffoldMessenger = ScaffoldMessenger.of(context);
    final t = context.read<LanguageProvider>().t;
    final theme = Theme.of(context);
    try {
      await orderProvider.updateOrder(orderId, {'status': status});
      if (!mounted) return;
      scaffoldMessenger.showSnackBar(
        SnackBar(
          content: Text(t('Статус обновлён')),
          backgroundColor: AppTheme.siteInk,
        ),
      );
    } catch (e) {
      if (!mounted) return;
      scaffoldMessenger.showSnackBar(
        SnackBar(
          content: Text(t('Ошибка: {error}', {'error': '$e'})),
          backgroundColor: theme.colorScheme.error,
        ),
      );
    }
  }

  Future<void> _completeOrder(String orderId) async {
    final resultController = TextEditingController();
    final theme = Theme.of(context);
    final t = context.read<LanguageProvider>().t;

    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('Завершить заказ')),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('Добавьте ссылку на результат работы:'),
              style: theme.textTheme.bodyMedium,
            ),
            const SizedBox(height: 16),
            TextField(
              controller: resultController,
              decoration: InputDecoration(
                labelText: t('Ссылка на Google Drive / Яндекс.Диск'),
                hintText: 'https://drive.google.com/...',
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
            onPressed: () async {
              final nav = Navigator.of(context);
              final scaffoldMessenger = ScaffoldMessenger.of(context);
              final orderProvider = context.read<OrderProvider>();
              final resultText = resultController.text;

              if (resultText.isEmpty) {
                scaffoldMessenger.showSnackBar(
                  SnackBar(
                    content: Text(t('Добавьте ссылку на результат')),
                    backgroundColor: theme.colorScheme.error,
                  ),
                );
                return;
              }
              nav.pop();

              try {
                await orderProvider.updateOrder(orderId, {
                  'status': 'completed',
                  'result': resultController.text,
                });
                scaffoldMessenger.showSnackBar(
                  SnackBar(
                    content: Text(t('Заказ завершён!')),
                    backgroundColor: AppTheme.siteInk,
                  ),
                );
              } catch (e) {
                scaffoldMessenger.showSnackBar(
                  SnackBar(
                    content: Text(t('Ошибка: {error}', {'error': '$e'})),
                    backgroundColor: theme.colorScheme.error,
                  ),
                );
              }
            },
            child: Text(t('Завершить')),
          ),
        ],
      ),
    );
  }

  Color _getStatusColor(String status) {
    const success = Color(0xFF6F7C5E);
    const danger = Color(0xFFB26B61);
    switch (status.toLowerCase()) {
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

  Widget _buildStatusChip(BuildContext context, String status) {
    Color chipColor;
    String statusText;
    final t = context.watch<LanguageProvider>().t;

    switch (status.toLowerCase()) {
      case 'waiting_payment':
        chipColor = AppTheme.siteAccent.withValues(alpha: 0.18);
        statusText = t('Ожидает оплаты');
        break;
      case 'paid':
        chipColor = AppTheme.siteInk.withValues(alpha: 0.12);
        statusText = t('Оплачен');
        break;
      case 'assigned':
        chipColor = AppTheme.siteBorder;
        statusText = t('Назначен');
        break;
      case 'in_progress':
        chipColor = AppTheme.siteInk.withValues(alpha: 0.12);
        statusText = t('В работе');
        break;
      case 'completed':
        chipColor = const Color(0xFF6F7C5E).withValues(alpha: 0.18);
        statusText = t('Завершён');
        break;
      case 'cancelled':
        chipColor = const Color(0xFFB26B61).withValues(alpha: 0.18);
        statusText = t('Отменён');
        break;
      default:
        chipColor = AppTheme.siteBorder;
        statusText = status;
    }

    return Chip(
      label: Text(statusText),
      labelStyle: Theme.of(context).textTheme.bodySmall?.copyWith(
            color: AppTheme.siteInk,
            fontWeight: FontWeight.w500,
            fontSize: 12,
          ),
      backgroundColor: chipColor,
      side: BorderSide.none,
      padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 0),
      visualDensity: VisualDensity.compact,
    );
  }

  Widget _buildInfoRow(IconData icon, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8.0),
      child: Row(
        children: [
          Icon(icon, size: 18, color: AppTheme.siteMuted),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(fontSize: 15, color: AppTheme.siteInk),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterChips() {
    final t = context.watch<LanguageProvider>().t;
    final filters = {
      'all': t('Все'),
      'waiting_payment': t('Ожидает оплаты'),
      'paid': t('Оплачен'),
      'in_progress': t('В работе'),
      'completed': t('Завершённые'),
    };

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 12.0),
      child: Row(
        children: filters.entries.map((entry) {
          final isSelected = _currentStatusFilter == entry.key;
          return Padding(
            padding: const EdgeInsets.only(right: 8.0),
            child: ChoiceChip(
              label: Text(entry.value),
              selected: isSelected,
              onSelected: (selected) {
                if (selected) setState(() => _currentStatusFilter = entry.key);
              },
            ),
          );
        }).toList(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final t = context.watch<LanguageProvider>().t;

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: false,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t('Мои заказы'),
                style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w600,
                    color: theme.colorScheme.onSurface)),
            Text(t('Фотограф'),
                style: TextStyle(
                    fontSize: 14, color: theme.colorScheme.onSurface)),
          ],
        ),
        actions: [
          const Padding(
            padding: EdgeInsets.only(right: 8),
            child: LanguageToggle(compact: true),
          ),
          PopupMenuButton<String>(
            icon: const Icon(Icons.circle_outlined),
            onSelected: (value) async {
              final authProvider = context.read<AuthProvider>();
              final scaffoldMessenger = ScaffoldMessenger.of(context);
              try {
                await authProvider.updateAvailabilityStatus(value);
                if (!mounted) return;
                scaffoldMessenger.showSnackBar(
                  SnackBar(
                    content: Text(
                      value == 'available'
                          ? t('Вы доступны для новых заказов')
                          : t('Вы отмечены как недоступный'),
                    ),
                  ),
                );
              } catch (e) {
                if (!mounted) return;
                scaffoldMessenger.showSnackBar(
                  SnackBar(content: Text(t('Ошибка: {error}', {'error': '$e'}))),
                );
              }
            },
            itemBuilder: (context) => [
              PopupMenuItem(
                value: 'available',
                child: Text(t('Доступен')),
              ),
              PopupMenuItem(
                value: 'unavailable',
                child: Text(t('Недоступен')),
              ),
            ],
          ),
          IconButton(
            icon: const Icon(Icons.person_outline),
            onPressed: () => Navigator.pushNamed(context, '/photographer/profile'),
            tooltip: t('Профиль'),
          ),
        ],
      ),
      body: Consumer<OrderProvider>(
        builder: (context, provider, child) {
          if (provider.isLoading && provider.orders.isEmpty) {
            return const Center(child: CircularProgressIndicator());
          }

          final filteredOrders = provider.orders.where((order) {
            if (_currentStatusFilter == 'all') return true;
            return order.status == _currentStatusFilter;
          }).toList();

          return Column(
            children: [
              _buildFilterChips(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16.0),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      t(
                        'Найдено заказов: {count}',
                        {'count': '${filteredOrders.length}'},
                      ),
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    TextButton.icon(
                      icon: const Icon(Icons.refresh, size: 18),
                      label: Text(t('Обновить')),
                      onPressed: _loadData,
                    ),
                  ],
                ),
              ),
              if (filteredOrders.isEmpty)
                Expanded(
                  child: Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(
                          Icons.inbox_outlined,
                          size: 64,
                          color: AppTheme.siteMuted,
                        ),
                        const SizedBox(height: 16),
                        Text(t('Нет заказов по данному фильтру'),
                            style: theme.textTheme.titleLarge),
                      ],
                    ),
                  ),
                )
              else
                Expanded(
                  child: RefreshIndicator(
                    onRefresh: () async {
                      await _loadData();
                      await _loadUnread();
                    },
                    child: ListView.builder(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                      itemCount: filteredOrders.length,
                      itemBuilder: (context, index) {
                        final order = filteredOrders[index];
                        return _buildOrderCard(order, _unreadCounts[order.id] ?? 0);
                      },
                    ),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildOrderCard(Order order, int unreadCount) {
    final t = context.watch<LanguageProvider>().t;
    final clientName = order.client?.name ?? t('Неизвестный клиент');
    final clientPhone = order.client?.phone;
    final clientEmail = order.client?.email;
    final borderColor = _getStatusColor(order.status);
    final dateTime = order.startDateTime;
    final dateLabel = dateTime != null
        ? DateFormat(
            'yyyy-MM-dd HH:mm',
            context.watch<LanguageProvider>().languageCode == 'kk'
                ? 'kk_KZ'
                : 'ru_RU',
          ).format(dateTime)
        : order.date;

    return GestureDetector(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => PhotographerOrderDetailsScreen(order: order),
          ),
        ).then((_) => _loadUnread());
      },
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        decoration: BoxDecoration(
          color: AppTheme.sitePaper,
          borderRadius: BorderRadius.circular(12),
          border: Border(left: BorderSide(color: borderColor, width: 4)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withAlpha(5),
              blurRadius: 4,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Padding(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      order.displayServiceName,
                      style: const TextStyle(
                          fontSize: 18, fontWeight: FontWeight.w600),
                    ),
                  ),
                  _buildStatusChip(context, order.status),
                  if (unreadCount > 0)
                    Container(
                      margin: const EdgeInsets.only(left: 8),
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: AppTheme.siteAccent,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        unreadCount > 99 ? '99+' : '$unreadCount',
                        style: const TextStyle(
                          color: Color(0xFF08080E),
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 12),
              _buildInfoRow(Icons.person_outline, clientName),
              if (clientPhone != null && clientPhone.isNotEmpty)
                _buildInfoRow(Icons.phone, clientPhone),
              if (clientEmail != null && clientEmail.isNotEmpty)
                _buildInfoRow(Icons.email_outlined, clientEmail),
              _buildInfoRow(Icons.calendar_today_outlined, dateLabel),
              _buildInfoRow(
                Icons.storefront_outlined,
                order.studio?.name ?? t('Студия'),
              ),
              const SizedBox(height: 12),
              _buildActionButtons(order),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildActionButtons(Order order) {
    switch (order.status) {
      case 'paid':
      case 'assigned':
        return SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            onPressed: () => _updateStatus(order.id, 'in_progress'),
            icon: const Icon(Icons.play_arrow_rounded, size: 20),
            label: Text(context.watch<LanguageProvider>().t('Начать работу')),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 12),
            ),
          ),
        );
      case 'in_progress':
        return SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            onPressed: () => _completeOrder(order.id),
            icon: const Icon(Icons.link_rounded, size: 20),
            label:
                Text(context.watch<LanguageProvider>().t('Добавить ссылку в Диск')),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 12),
            ),
          ),
        );
      default:
        return const SizedBox.shrink();
    }
  }
}
