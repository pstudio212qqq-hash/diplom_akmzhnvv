// photostudio_app/lib/screens/client/my_orders_screen.dart

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../models/order_model.dart';
import '../../providers/language_provider.dart';
import '../../providers/order_provider.dart';
import '../../services/chat_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';
import 'order_details_screen.dart';

class MyOrdersScreen extends StatefulWidget {
  const MyOrdersScreen({super.key});

  @override
  MyOrdersScreenState createState() => MyOrdersScreenState();
}

class MyOrdersScreenState extends State<MyOrdersScreen> {
  late Future<void> _loadDataFuture;
  String _currentStatusFilter = 'all';
  int _navIndex = 1;
  Map<String, int> _unreadCounts = {};

  @override
  void initState() {
    super.initState();
    _loadDataFuture = _loadAfterBuild();
  }

  void _onNavTap(int index) {
    if (_navIndex == index) return;
    setState(() => _navIndex = index);
    switch (index) {
      case 0:
        Navigator.pushReplacementNamed(context, '/home');
        break;
      case 1:
        break;
      case 2:
        Navigator.pushReplacementNamed(context, '/client/gallery');
        break;
      case 3:
        Navigator.pushReplacementNamed(context, '/client-profile');
        break;
    }
  }

  Future<void> _loadAfterBuild() {
    final completer = Completer<void>();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      try {
        await _loadData();
        await _loadUnread();
        completer.complete();
      } catch (e) {
        completer.completeError(e);
      }
    });
    return completer.future;
  }

  Future<void> _loadUnread() async {
    try {
      final counts = await ChatService().fetchUnreadCounts();
      if (mounted) setState(() => _unreadCounts = counts);
    } catch (_) {}
  }

  Future<void> _loadData() async {
    try {
      if (!mounted) return;
      await context.read<OrderProvider>().fetchOrders();
    } catch (e) {
      if (mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(t('Ошибка загрузки данных: {error}', {'error': '$e'})),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    }
  }


  Color _getStatusColor(String status) {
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

  Widget _buildStatusChip(BuildContext context, String status) {
    String statusText;
    final t = context.watch<LanguageProvider>().t;

    switch (status.toLowerCase()) {
      case 'waiting_payment':
        statusText = t('Ожидает оплаты');
        break;
      case 'paid':
        statusText = t('Оплачен');
        break;
      case 'assigned':
        statusText = t('Назначен');
        break;
      case 'in_progress':
        statusText = t('В работе');
        break;
      case 'completed':
        statusText = t('Завершён');
        break;
      case 'cancelled':
        statusText = t('Отменён');
        break;
      default:
        statusText = status;
    }

    return SiteStatusChip(status: status, label: statusText);
  }

  Widget _buildInfoRow(Widget icon, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8.0),
      child: Row(
        children: [
          icon,
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: Theme.of(context).colorScheme.onSurface,
                    fontSize: 14,
                  ),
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
    final theme = Theme.of(context);
    final t = context.watch<LanguageProvider>().t;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.person_outline),
          onPressed: () => Navigator.pushNamed(context, '/client-profile'),
          tooltip: t('Профиль'),
        ),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t('Мои заказы'),
                style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w600,
                    color: Theme.of(context).colorScheme.onSurface)),
            Text(t('Клиент'),
                style: TextStyle(
                    fontSize: 14, color: Colors.grey.shade600)),
          ],
        ),
      ),
      body: SiteBackground(
        child: FutureBuilder(
          future: _loadDataFuture,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Center(child: CircularProgressIndicator());
            }
            return Consumer<OrderProvider>(
              builder: (context, provider, child) {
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
                            style: theme.textTheme.titleMedium,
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
                              const Icon(Icons.inbox_outlined, size: 64, color: AppTheme.siteMuted),
                              const SizedBox(height: 16),
                              Text(t('Нет заказов'), style: theme.textTheme.titleLarge),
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
                            padding: const EdgeInsets.fromLTRB(16, 8, 16, 90),
                            itemCount: filteredOrders.length,
                            itemBuilder: (context, index) {
                              final order = filteredOrders[index];
                              return FadeSlideIn(
                                delay: Duration(milliseconds: 70 * (index % 5)),
                                child: _buildOrderCard(order, _unreadCounts[order.id] ?? 0),
                              );
                            },
                          ),
                        ),
                      ),
                  ],
                );
              },
            );
          },
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => Navigator.pushNamed(context, '/booking'),
        icon: const Icon(Icons.add),
        label: Text(t('Забронировать')),
      ),
      bottomNavigationBar: GlassBottomNavBar(
        currentIndex: _navIndex,
        onTap: _onNavTap,
        items: [
          BottomNavigationBarItem(icon: const Icon(Icons.home_outlined), label: t('Главная')),
          BottomNavigationBarItem(icon: const Icon(Icons.receipt_long_outlined), label: t('Заказы')),
          BottomNavigationBarItem(icon: const Icon(Icons.photo_library_outlined), label: t('Галерея')),
          BottomNavigationBarItem(icon: const Icon(Icons.person_outline), label: t('Профиль')),
        ],
      ),
    );
  }

  Widget _buildOrderCard(Order order, int unreadCount) {
    final t = context.watch<LanguageProvider>().t;
    final photographerName = order.photographer?.name ?? t('Не назначен');
    final borderColor = _getStatusColor(order.status);
    final dateTime = order.startDateTime;
    final dateLabel = dateTime != null
        ? DateFormat('yyyy-MM-dd HH:mm', 'ru_RU').format(dateTime)
        : order.date;

    return GestureDetector(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => OrderDetailsScreen(order: order),
          ),
        ).then((_) => _loadUnread());
      },
      child: GlassCard(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(16),
        child: Container(
          decoration: BoxDecoration(
            border: Border(left: BorderSide(color: borderColor, width: 2.5)),
          ),
          padding: const EdgeInsets.only(left: 10),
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
              _buildInfoRow(
                const Icon(Icons.camera_alt_outlined,
                    size: 18, color: Color(0xFF717182)),
                photographerName,
              ),
              _buildInfoRow(
                const Icon(Icons.calendar_today_outlined,
                    size: 18, color: Color(0xFF717182)),
                dateLabel,
              ),
              _buildInfoRow(
                const Icon(Icons.storefront_outlined,
                    size: 18, color: Color(0xFF717182)),
                order.studio?.name ?? t('Студия'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
