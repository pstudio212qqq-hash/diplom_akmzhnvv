import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../providers/report_provider.dart';
import '../../providers/language_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';

class PhotographerPaymentsScreen extends StatefulWidget {
  const PhotographerPaymentsScreen({super.key});

  @override
  State<PhotographerPaymentsScreen> createState() =>
      _PhotographerPaymentsScreenState();
}

class _PhotographerPaymentsScreenState
    extends State<PhotographerPaymentsScreen> {
  DateTime? _startDate;
  DateTime? _endDate;
  double _percentage = 70.0;
  bool _isLoaded = false;

  @override
  void initState() {
    super.initState();
    // Устанавливаем дату по умолчанию - текущий месяц
    final now = DateTime.now();
    _startDate = DateTime(now.year, now.month, 1);
    // Устанавливаем конец диапазона на сегодня или последний день месяца (что раньше)
    final lastDayOfMonth = DateTime(now.year, now.month + 1, 0);
    _endDate = now.isBefore(lastDayOfMonth) ? now : lastDayOfMonth;

    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadPayments();
    });
  }

  Future<void> _loadPayments() async {
    try {
      await context.read<ReportProvider>().fetchPhotographerPayments(
            startDate: _startDate?.toIso8601String(),
            endDate: _endDate?.toIso8601String(),
            percentage: _percentage,
          );
      setState(() => _isLoaded = true);
    } catch (e) {
      if (mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(t('Ошибка загрузки: {error}', {'error': '$e'}))),
        );
      }
    }
  }

  Future<void> _selectDateRange() async {
    final now = DateTime.now();

    // Убедимся, что initialDateRange не выходит за пределы lastDate
    DateTimeRange? initialRange;
    if (_startDate != null && _endDate != null) {
      final safeEndDate = _endDate!.isAfter(now)
          ? DateTime(now.year, now.month, now.day)
          : _endDate!;
      initialRange = DateTimeRange(start: _startDate!, end: safeEndDate);
    }

    final picked = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2020),
      lastDate: now,
      initialDateRange: initialRange,
    );

    if (picked != null) {
      setState(() {
        _startDate = picked.start;
        _endDate = picked.end;
      });
      _loadPayments();
    }
  }

  Future<void> _selectPercentage() async {
    final controller =
        TextEditingController(text: _percentage.toStringAsFixed(0));
    final result = await showDialog<double>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(context.read<LanguageProvider>().t('Процент выплаты')),
        content: TextField(
          controller: controller,
          keyboardType: TextInputType.number,
          decoration: InputDecoration(
            labelText: context.read<LanguageProvider>().t('Процент (%)'),
            hintText: context.read<LanguageProvider>().t('Например: 70'),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(context.read<LanguageProvider>().t('Отмена')),
          ),
          ElevatedButton(
            onPressed: () {
              final value = double.tryParse(controller.text);
              if (value != null && value > 0 && value <= 100) {
                Navigator.pop(context, value);
              } else {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content:
                        Text(context.read<LanguageProvider>().t('Введите число от 1 до 100')),
                  ),
                );
              }
            },
            child: const Text('OK'),
          ),
        ],
      ),
    );

    if (result != null) {
      setState(() => _percentage = result);
      _loadPayments();
    }
  }

  @override
  Widget build(BuildContext context) {
    final numberFormat = NumberFormat.currency(
      locale: context.watch<LanguageProvider>().languageCode == 'kk'
          ? 'kk_KZ'
          : 'ru_RU',
      symbol: '₸',
      decimalDigits: 0,
    );
    final t = context.watch<LanguageProvider>().t;

    return Scaffold(
      appBar: AppBar(
        title: Text(t('Выплаты фотографам')),
        actions: [
          const Padding(
            padding: EdgeInsets.only(right: 8),
            child: LanguageToggle(compact: true),
          ),
          IconButton(
            icon: const Icon(Icons.calendar_month),
            onPressed: _selectDateRange,
            tooltip: t('Выбрать период'),
          ),
          IconButton(
            icon: const Icon(Icons.percent),
            onPressed: _selectPercentage,
            tooltip: t('Изменить процент'),
          ),
        ],
      ),
      body: SiteBackground(
        child: Consumer<ReportProvider>(
        builder: (context, reportProvider, child) {
          if (reportProvider.isLoadingPayments) {
            return const Center(child: CircularProgressIndicator());
          }

          if (!_isLoaded) {
            return Center(child: Text(t('Загрузка данных...')));
          }

          final data = reportProvider.photographerPayments;
          final summary = data['summary'] ?? {};
          final payments = (data['payments'] ?? []) as List;

          if (payments.isEmpty) {
            return Center(
              child: GlassCard(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.payments_outlined,
                        size: 80, color: AppTheme.siteMuted),
                    const SizedBox(height: 16),
                    Text(t('Нет данных за выбранный период')),
                    const SizedBox(height: 16),
                    GoldButton(
                      label: t('Изменить период'),
                      icon: Icons.calendar_month,
                      onPressed: _selectDateRange,
                      fullWidth: false,
                    ),
                  ],
                ),
              ),
            );
          }

          return RefreshIndicator(
            onRefresh: _loadPayments,
            child: Column(
              children: [
                // Фильтры и сводка
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                  child: GlassCard(
                  child: Column(
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            t('Период:'),
                            style: const TextStyle(color: AppTheme.siteMuted),
                          ),
                          Text(
                            '${DateFormat('dd.MM.yyyy').format(_startDate!)} - ${DateFormat('dd.MM.yyyy').format(_endDate!)}',
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            t('Процент выплаты:'),
                            style: const TextStyle(color: AppTheme.siteMuted),
                          ),
                          Text(
                            '${_percentage.toStringAsFixed(0)}%',
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                        ],
                      ),
                      const Divider(height: 24),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                t('Фотографов'),
                                style: TextStyle(
                                    fontSize: 12, color: AppTheme.siteMuted),
                              ),
                              Text(
                                '${summary['totalPhotographers'] ?? 0}',
                                style: const TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ],
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(
                                t('Общая выручка'),
                                style: TextStyle(
                                    fontSize: 12, color: AppTheme.siteMuted),
                              ),
                              Text(
                                numberFormat
                                    .format(summary['totalRevenue'] ?? 0),
                                style: const TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.bold,
                                  color: AppTheme.siteInk,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppTheme.siteAccent.withValues(alpha: 0.18),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              t('Итого к выплате:'),
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            Text(
                              numberFormat
                                  .format(summary['totalPayments'] ?? 0),
                              style: const TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.bold,
                                color: AppTheme.siteInk,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  ),
                ),

                // Список выплат
                Expanded(
                  child: ListView.builder(
                    padding: const EdgeInsets.all(16),
                    itemCount: payments.length,
                    itemBuilder: (context, index) {
                      final payment = payments[index];
                      return FadeSlideIn(
                        delay: Duration(milliseconds: 45 * (index % 6)),
                        child: GlassCard(
                        margin: const EdgeInsets.only(bottom: 12),
                        child: ListTile(
                          leading: CircleAvatar(
                            backgroundColor: AppTheme.siteAccent.withValues(alpha: 0.2),
                            child: Text(
                              (payment['name'] ?? '?')
                                  .substring(0, 1)
                                  .toUpperCase(),
                              style: const TextStyle(
                                  fontWeight: FontWeight.bold),
                            ),
                          ),
                          title: Text(
                            payment['name'] ?? t('Неизвестно'),
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                          subtitle: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(payment['email'] ?? ''),
                              if (payment['phone'] != null &&
                                  payment['phone'].toString().isNotEmpty)
                                Text(
                                  payment['phone'],
                                  style: const TextStyle(color: AppTheme.siteMuted),
                                ),
                              const SizedBox(height: 4),
                              Text(
                                t(
                                  'Заказов: {orders} • Выручка: {revenue}',
                                  {
                                    'orders': '${payment['totalOrders']}',
                                    'revenue': numberFormat.format(
                                      payment['totalRevenue'],
                                    ),
                                  },
                                ),
                                style: TextStyle(
                                  fontSize: 12,
                                  color: AppTheme.siteMuted,
                                ),
                              ),
                            ],
                          ),
                          trailing: Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 6),
                            decoration: BoxDecoration(
                              color: AppTheme.siteAccent.withValues(alpha: 0.16),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(
                                  color: AppTheme.siteAccent.withValues(alpha: 0.4)),
                            ),
                            child: Text(
                              numberFormat.format(payment['payment']),
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                color: AppTheme.siteInk,
                                fontSize: 16,
                              ),
                            ),
                          ),
                        ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          );
        },
      ),
      ),
    );
  }
}
