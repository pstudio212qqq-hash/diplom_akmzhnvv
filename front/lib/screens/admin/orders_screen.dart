import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../models/order_model.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../providers/order_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';

class AdminOrdersScreen extends StatefulWidget {
  const AdminOrdersScreen({super.key});

  @override
  State<AdminOrdersScreen> createState() => _AdminOrdersScreenState();
}

class _AdminOrdersScreenState extends State<AdminOrdersScreen> {
  String _currentStatusFilter = 'all';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        final role = context.read<AuthProvider>().role ?? '';
        if (role != 'superadmin') {
          _loadData();
        }
      }
    });
  }

  Future<void> _loadData() async {
    try {
      await context.read<OrderProvider>().fetchOrders();
    } catch (e) {
      if (mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(t('Ошибка загрузки: {error}', {'error': '$e'})),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    }
  }

  void _showOrderDetails(Order order) {
    final t = context.read<LanguageProvider>().t;
    final role = context.read<AuthProvider>().role ?? '';
    final clientName = order.client?.name ?? t('Неизвестный клиент');
    final clientPhone = order.client?.phone ?? t('Нет телефона');
    final photographerName = order.photographer?.name ?? t('Не назначен');
    final dateTime = order.startDateTime;
    final dateLabel = dateTime != null
        ? DateFormat(
            'yyyy-MM-dd HH:mm',
            context.read<LanguageProvider>().languageCode == 'kk'
                ? 'kk_KZ'
                : 'ru_RU',
          ).format(dateTime)
        : order.date;

    String statusValue = order.status;
    String paymentValue = order.paymentStatus;
    final isDirector = role == 'director';
    final canUpdateStatus = role == 'superadmin';
    final canUpdatePayment = role == 'manager' || role == 'superadmin';
    final canUpdateAny = canUpdateStatus || canUpdatePayment;
    final isReadOnly = isDirector || !canUpdateAny;
    final statusItems = [
      DropdownMenuItem(
        value: 'new',
        child: Text(t('Бронь')),
      ),
      DropdownMenuItem(
        value: 'waiting_payment',
        child: Text(t('Ожидает оплаты')),
      ),
      DropdownMenuItem(
        value: 'paid',
        child: Text(t('Оплачен')),
      ),
      DropdownMenuItem(
        value: 'not_started',
        child: Text(t('Не начат')),
      ),
      DropdownMenuItem(
        value: 'assigned',
        child: Text(t('Назначен')),
      ),
      DropdownMenuItem(
        value: 'in_progress',
        child: Text(t('В работе')),
      ),
      DropdownMenuItem(
        value: 'completed',
        child: Text(t('Завершен')),
      ),
      DropdownMenuItem(
        value: 'cancelled',
        child: Text(t('Отменен')),
      ),
      DropdownMenuItem(
        value: 'archived',
        child: Text(t('Архив')),
      ),
    ];
    final statusInitialValue =
        statusItems.any((item) => item.value == statusValue) ? statusValue : null;
    final paymentItems = [
      DropdownMenuItem(
        value: 'waiting_payment',
        child: Text(t('Ожидает оплаты')),
      ),
      DropdownMenuItem(
        value: 'paid',
        child: Text(t('Оплачено')),
      ),
      DropdownMenuItem(
        value: 'cancelled',
        child: Text(t('Отменено')),
      ),
    ];
    final paymentInitialValue =
        paymentItems.any((item) => item.value == paymentValue) ? paymentValue : null;

    showDialog(
      context: context,
      barrierColor: Colors.black.withAlpha(128),
      builder: (context) => Dialog(
        backgroundColor: AppTheme.sitePaper,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
        clipBehavior: Clip.antiAlias,
        child: Container(
          constraints: BoxConstraints(
            maxWidth: 520,
            maxHeight: MediaQuery.of(context).size.height * 0.85,
          ),
          color: AppTheme.sitePaper,
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      '${t('Заказ')}: ${t(order.displayServiceName)}',
                      style: const TextStyle(
                          fontSize: 20, fontWeight: FontWeight.w600),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Expanded(
                child: SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _buildDetailRow(Icons.person_outline, t('Клиент'), clientName),
                      _buildDetailRow(Icons.phone_outlined, t('Телефон'), clientPhone),
                      _buildDetailRow(
                        Icons.camera_alt_outlined,
                        t('Фотограф'),
                        photographerName,
                      ),
                      _buildDetailRow(
                        Icons.storefront_outlined,
                        t('Студия'),
                        order.studio?.name ?? t('Студия'),
                      ),
                      _buildDetailRow(Icons.calendar_today_outlined, t('Дата'), dateLabel),
                      if (order.displayTimeRange.isNotEmpty)
                        _buildDetailRow(
                          Icons.schedule_outlined,
                          t('Время'),
                          order.displayTimeRange,
                        ),
                      _buildDetailRow(
                        Icons.credit_card_outlined,
                        t('Цена'),
                        '${order.price.toStringAsFixed(0)} ₸',
                      ),
                      if (order.comment != null && order.comment!.isNotEmpty)
                        _buildDetailRow(
                          Icons.comment_outlined,
                          t('Комментарий'),
                          order.comment!,
                        ),
                      const SizedBox(height: 16),
                      const Divider(),
                      const SizedBox(height: 16),
                      Text(t('Статусы'),
                          style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 12),
                      if (canUpdateStatus)
                        DropdownButtonFormField<String>(
                          initialValue: statusInitialValue,
                          items: statusItems,
                          onChanged: isReadOnly
                              ? null
                              : (value) {
                                  if (value != null) statusValue = value;
                                },
                          decoration:
                              InputDecoration(labelText: t('Статус заказа')),
                        )
                      else
                        _buildReadOnlyStatus(context, statusValue),
                      const SizedBox(height: 12),
                      if (canUpdatePayment)
                        DropdownButtonFormField<String>(
                          initialValue: paymentInitialValue,
                          items: paymentItems,
                          onChanged: isReadOnly
                              ? null
                              : (value) {
                                  if (value != null) paymentValue = value;
                                },
                          decoration:
                              InputDecoration(labelText: t('Статус оплаты')),
                        )
                      else
                        _buildReadOnlyPayment(context, paymentValue),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.pop(context),
                      child: Text(t('Закрыть')),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: isReadOnly
                          ? null
                          : () async {
                        try {
                          final updates = <String, dynamic>{};
                          if (canUpdateStatus) {
                            updates['status'] = statusValue;
                          }
                          if (canUpdatePayment) {
                            updates['paymentStatus'] = paymentValue;
                          }
                          if (updates.isEmpty) {
                            return;
                          }
                          await context.read<OrderProvider>().updateOrder(
                                order.id,
                                updates,
                              );
                          if (context.mounted) {
                            Navigator.pop(context);
                          }
                        } catch (e) {
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                  t('Ошибка: {error}', {'error': '$e'}),
                                ),
                              ),
                            );
                          }
                        }
                      },
                      child: Text(t('Сохранить')),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDetailRow(IconData icon, String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16.0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: AppTheme.siteMuted),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(fontSize: 12, color: AppTheme.siteMuted),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Color _getStatusColor(String status) {
    const success = Color(0xFF6F7C5E);
    const danger = Color(0xFFB26B61);
    switch (status.toLowerCase()) {
      case 'new':
        return AppTheme.siteAccent;
      case 'waiting_payment':
        return AppTheme.siteAccent;
      case 'paid':
        return AppTheme.siteInk;
      case 'not_started':
        return AppTheme.siteMuted;
      case 'assigned':
        return AppTheme.siteMuted;
      case 'in_progress':
        return AppTheme.siteInk;
      case 'completed':
        return success;
      case 'cancelled':
        return danger;
      case 'archived':
        return AppTheme.siteMuted;
      default:
        return AppTheme.siteMuted;
    }
  }

  Widget _buildStatusChip(BuildContext context, String status) {
    Color chipColor;
    String statusText;
    final t = context.watch<LanguageProvider>().t;

    switch (status.toLowerCase()) {
      case 'new':
        chipColor = AppTheme.siteAccent.withValues(alpha: 0.18);
        statusText = t('Бронь');
        break;
      case 'waiting_payment':
        chipColor = AppTheme.siteAccent.withValues(alpha: 0.18);
        statusText = t('Ожидает оплаты');
        break;
      case 'paid':
        chipColor = AppTheme.siteInk.withValues(alpha: 0.12);
        statusText = t('Оплачен');
        break;
      case 'not_started':
        chipColor = AppTheme.siteBorder;
        statusText = t('Не начат');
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
      case 'archived':
        chipColor = AppTheme.siteBorder;
        statusText = t('Архив');
        break;
      default:
        chipColor = AppTheme.siteBorder;
        statusText = status;
    }

    return Chip(
      label: Text(statusText),
      labelStyle: const TextStyle(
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

  Widget _buildReadOnlyStatus(BuildContext context, String status) {
    final t = context.watch<LanguageProvider>().t;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('Статус заказа'),
          style: Theme.of(context)
              .textTheme
              .labelSmall
              ?.copyWith(color: AppTheme.siteMuted),
        ),
        const SizedBox(height: 8),
        _buildStatusChip(context, status),
      ],
    );
  }

  Widget _buildReadOnlyPayment(BuildContext context, String status) {
    final t = context.watch<LanguageProvider>().t;
    Color chipColor;
    String label;

    switch (status.toLowerCase()) {
      case 'waiting_payment':
        chipColor = AppTheme.siteAccent.withValues(alpha: 0.18);
        label = t('Ожидает оплаты');
        break;
      case 'paid':
        chipColor = AppTheme.siteInk.withValues(alpha: 0.12);
        label = t('Оплачено');
        break;
      case 'cancelled':
        chipColor = const Color(0xFFB26B61).withValues(alpha: 0.18);
        label = t('Отменено');
        break;
      default:
        chipColor = AppTheme.siteBorder;
        label = status;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('Статус оплаты'),
          style: Theme.of(context)
              .textTheme
              .labelSmall
              ?.copyWith(color: AppTheme.siteMuted),
        ),
        const SizedBox(height: 8),
        Chip(
          label: Text(label),
          labelStyle: const TextStyle(
            color: AppTheme.siteInk,
            fontWeight: FontWeight.w500,
            fontSize: 12,
          ),
          backgroundColor: chipColor,
          side: BorderSide.none,
          padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 0),
          visualDensity: VisualDensity.compact,
        ),
      ],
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
      'completed': t('Завершён'),
      'cancelled': t('Отменён'),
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
    final role = context.watch<AuthProvider>().role ?? '';
    final t = context.watch<LanguageProvider>().t;
    if (role == 'superadmin') {
      return Scaffold(
        appBar: AppBar(
          automaticallyImplyLeading: false,
          title: Text(
            t('Управление заказами'),
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
          ),
          actions: const [
            Padding(
              padding: EdgeInsets.only(right: 8),
              child: LanguageToggle(compact: true),
            ),
          ],
        ),
        body: Center(
          child: Text(
            t('Раздел заказов доступен только директору и менеджеру'),
            style: const TextStyle(fontSize: 16),
            textAlign: TextAlign.center,
          ),
        ),
      );
    }
    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: role != 'manager',
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t('Управление заказами'),
                style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600)),
            Text(t('Менеджер / директор'),
                style: const TextStyle(fontSize: 14, color: AppTheme.siteMuted)),
          ],
        ),
        actions: [
          const Padding(
            padding: EdgeInsets.only(right: 8),
            child: LanguageToggle(compact: true),
          ),
          if (role == 'manager')
            IconButton(
              icon: const Icon(Icons.person_outline),
              onPressed: () => Navigator.pushNamed(context, '/manager/profile'),
              tooltip: t('Профиль'),
            ),
          if (role == 'director')
            IconButton(
              icon: const Icon(Icons.person_outline),
              onPressed: () => Navigator.pushNamed(context, '/director/profile'),
              tooltip: t('Профиль'),
            ),
        ],
      ),
      body: Consumer<OrderProvider>(
        builder: (context, provider, child) {
          if (provider.isLoading && provider.orders.isEmpty) {
            return const Center(child: CircularProgressIndicator());
          }

          final baseOrders = role == 'director'
              ? provider.orders.where((order) {
                  final statusValue = order.status.toLowerCase();
                  final paymentValue = order.paymentStatus.toLowerCase();
                  return paymentValue == 'paid' || statusValue == 'paid';
                })
              : provider.orders;

          final filteredOrders = baseOrders.where((order) {
            if (_currentStatusFilter == 'all') return true;
            final statusValue = order.status.toLowerCase();
            final paymentValue = order.paymentStatus.toLowerCase();
            if (_currentStatusFilter == 'waiting_payment' ||
                _currentStatusFilter == 'paid') {
              return paymentValue == _currentStatusFilter;
            }
            if (_currentStatusFilter == 'cancelled') {
              return statusValue == 'cancelled' || paymentValue == 'cancelled';
            }
            return statusValue == _currentStatusFilter;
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
                      style:
                          const TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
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
                        const Icon(Icons.inbox_outlined, size: 64, color: Colors.grey),
                        const SizedBox(height: 16),
                        Text(t('Заказы не найдены'),
                            style: Theme.of(context).textTheme.titleLarge),
                      ],
                    ),
                  ),
                )
              else
                Expanded(
                  child: RefreshIndicator(
                    onRefresh: _loadData,
                    child: ListView.builder(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                      itemCount: filteredOrders.length,
                      itemBuilder: (context, index) {
                        final order = filteredOrders[index];
                        return _buildOrderCard(order);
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

  Widget _buildOrderCard(Order order) {
    final t = context.watch<LanguageProvider>().t;
    final clientName = order.client?.name ?? t('Неизвестный клиент');
    final photographerName = order.photographer?.name ?? t('Не назначен');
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

    return InkWell(
      onTap: () => _showOrderDetails(order),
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
                ],
              ),
              const SizedBox(height: 12),
              _buildInfoRow(
                Icons.person_outline,
                '${t('Клиент')}: $clientName',
              ),
              _buildInfoRow(
                Icons.camera_alt_outlined,
                '${t('Фотограф')}: $photographerName',
              ),
              _buildInfoRow(Icons.calendar_today_outlined, dateLabel),
              _buildInfoRow(
                Icons.storefront_outlined,
                order.studio?.name ?? t('Студия'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
