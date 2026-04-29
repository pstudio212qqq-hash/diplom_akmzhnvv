import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:fl_chart/fl_chart.dart';
import '../../providers/report_provider.dart';
import '../../services/report_service.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';
import 'photographer_payments_screen.dart';

class AdminReportsScreen extends StatefulWidget {
  const AdminReportsScreen({super.key});

  @override
  State<AdminReportsScreen> createState() => _AdminReportsScreenState();
}

class _AdminReportsScreenState extends State<AdminReportsScreen> {
  bool _isRefreshing = false;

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
    await context.read<ReportProvider>().fetchSummary();
  }

  Future<void> _refresh() async {
    if (!mounted) return;
    setState(() => _isRefreshing = true);
    await _loadData();
    if (mounted) {
      setState(() => _isRefreshing = false);
    }
  }

  Future<void> _downloadReport(String format) async {
    final token = context.read<AuthProvider>().token;
    final reportService = ReportService(token);
    final scaffoldMessenger = ScaffoldMessenger.of(context);
    final t = context.read<LanguageProvider>().t;
    final theme = Theme.of(context);

    try {
      await reportService.downloadReport(format);
      if (!mounted) return;
      scaffoldMessenger.showSnackBar(
        SnackBar(
          content: Text(t('Загрузка отчета началась...')),
          backgroundColor: AppTheme.siteInk,
        ),
      );
    } catch (e) {
      if (!mounted) return;
      scaffoldMessenger.showSnackBar(
        SnackBar(
          content: Text(t('Ошибка загрузки отчета: {error}', {'error': '$e'})),
          backgroundColor: theme.colorScheme.error,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final language = context.watch<LanguageProvider>();
    final t = language.t;
    final role = context.watch<AuthProvider>().role ?? '';
    final reportProvider = context.watch<ReportProvider>();

    if (role == 'superadmin') {
      return Scaffold(
        appBar: AppBar(
          title: Text(t('Отчеты и Статистика')),
          actions: const [
            Padding(
              padding: EdgeInsets.only(right: 8),
              child: LanguageToggle(compact: true),
            ),
          ],
        ),
        body: Center(
          child: Text(
            t('Раздел отчетов доступен только директору и менеджеру'),
            style: const TextStyle(fontSize: 16),
            textAlign: TextAlign.center,
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(t('Отчеты и Статистика')),
        actions: [
          const Padding(
            padding: EdgeInsets.only(right: 8),
            child: LanguageToggle(compact: true),
          ),
          IconButton(
            icon: _isRefreshing
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.refresh),
            onPressed: _isRefreshing ? null : _refresh,
          ),
        ],
      ),
      body: SiteBackground(
        child: Builder(
        builder: (context) {
          if (reportProvider.isLoading && reportProvider.summary.isEmpty) {
            return const Center(child: CircularProgressIndicator());
          }

          final summary = reportProvider.summary;
          if (summary.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.analytics_outlined,
                      size: 64, color: theme.disabledColor),
                  const SizedBox(height: 16),
                  Text(
                    t('Нет данных для отображения'),
                    style: theme.textTheme.titleMedium,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    t('Создайте заказы для просмотра статистики'),
                    style: theme.textTheme.bodySmall,
                  ),
                ],
              ),
            );
          }

          final totalRevenue = summary['totalRevenue'] ?? 0;
          final totalOrders = summary['totalOrders'] ?? 0;
          final avgOrderPrice = summary['avgOrderPrice'] ?? 0;
          final completionRate = summary['completionRate'] ?? 0.0;
          final userStats = summary['userStats'] ?? {};
          final ordersByStatus = summary['ordersByStatus'] ?? {};
          final topPhotographersByOrders =
              summary['topPhotographersByOrders'] ?? [];
          final ordersByMonth = summary['ordersByMonth'] ?? [];

          final numberFormat = NumberFormat.currency(
            locale: language.languageCode == 'kk' ? 'kk_KZ' : 'ru_RU',
            symbol: '₸',
            decimalDigits: 0,
          );

          return RefreshIndicator(
            onRefresh: _refresh,
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                      // Ключевые метрики
                      Text(
                        t('Ключевые метрики'),
                        style: theme.textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 16),
                      _buildKeyMetricsGrid(
                        context,
                        totalOrders,
                        totalRevenue,
                        avgOrderPrice,
                        completionRate,
                        userStats,
                        numberFormat,
                      ),

                      const SizedBox(height: 24),
                      const Divider(),
                      const SizedBox(height: 24),

                      // График заказов по месяцам
                      if (ordersByMonth.isNotEmpty) ...[
                        Text(
                          t('Динамика заказов'),
                          style: theme.textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 16),
                        _buildMonthlyChart(context, ordersByMonth),
                        const SizedBox(height: 24),
                        const Divider(),
                        const SizedBox(height: 24),
                      ],

                      // Статистика по статусам
                      if (ordersByStatus.isNotEmpty) ...[
                        Text(
                          t('Распределение заказов по статусам'),
                          style: theme.textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 16),
                        _buildStatusDistribution(context, ordersByStatus),
                        const SizedBox(height: 24),
                        const Divider(),
                        const SizedBox(height: 24),
                      ],

                      // Топ фотографов
                      if (topPhotographersByOrders.isNotEmpty) ...[
                        Text(
                          t('Топ фотографов по заказам'),
                          style: theme.textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 16),
                        _buildTopPhotographers(
                            context, topPhotographersByOrders, true),
                        const SizedBox(height: 24),
                      ],

                      const Divider(),
                      const SizedBox(height: 24),

                      // Выплаты фотографам
                      Text(
                        t('Выплаты фотографам'),
                        style: theme.textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 16),
                      GlassCard(
                        padding: EdgeInsets.zero,
                        child: ListTile(
                          leading:
                              const Icon(Icons.payments, color: AppTheme.siteAccent),
                          title: Text(t('Расчет выплат')),
                          subtitle:
                              Text(t('Просмотр ведомости выплат фотографам')),
                          trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                          onTap: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (context) => const PhotographerPaymentsScreen(),
                              ),
                            );
                          },
                        ),
                      ),

                      const SizedBox(height: 24),
                      const Divider(),
                      const SizedBox(height: 24),

                      // Экспорт отчетов
                      Text(
                        t('Экспорт отчетов'),
                        style: theme.textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 16),
                      _buildExportButtons(context),

                  const SizedBox(height: 32),
                ],
              ),
            ),
          );
        },
      ),
      ),
    );
  }

  Widget _buildKeyMetricsGrid(
    BuildContext context,
    int totalOrders,
    num totalRevenue,
    num avgOrderPrice,
    double completionRate,
    Map<String, dynamic> userStats,
    NumberFormat numberFormat,
  ) {
    final t = context.watch<LanguageProvider>().t;
    const success = Color(0xFF6F7C5E);
    const warn = Color(0xFF8C7B6A);
    const danger = Color(0xFFB26B61);
    return GridView.count(
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      crossAxisCount: 2,
      crossAxisSpacing: 12,
      mainAxisSpacing: 12,
      childAspectRatio: 1.3,
      children: [
        _buildMetricCard(
          context,
          t('Всего заказов'),
          totalOrders.toString(),
          Icons.shopping_bag_outlined,
          AppTheme.siteInk,
        ),
        _buildMetricCard(
          context,
          t('Общий доход'),
          numberFormat.format(totalRevenue),
          Icons.monetization_on_outlined,
          AppTheme.siteAccent,
        ),
        _buildMetricCard(
          context,
          t('Средний чек'),
          numberFormat.format(avgOrderPrice),
          Icons.receipt_long_outlined,
          warn,
        ),
        _buildMetricCard(
          context,
          t('Завершенность'),
          '${completionRate.toStringAsFixed(1)}%',
          Icons.check_circle_outline,
          success,
        ),
        _buildMetricCard(
          context,
          t('Клиентов'),
          (userStats['client'] ?? 0).toString(),
          Icons.person_outline,
          AppTheme.siteMuted,
        ),
        _buildMetricCard(
          context,
          t('Фотографов'),
          (userStats['photographer'] ?? 0).toString(),
          Icons.camera_alt_outlined,
          danger,
        ),
      ],
    );
  }

  Widget _buildMetricCard(
    BuildContext context,
    String title,
    String value,
    IconData icon,
    Color color,
  ) {
    final theme = Theme.of(context);
    return GlassCard(
      padding: const EdgeInsets.all(16.0),
      child: Padding(
        padding: EdgeInsets.zero,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Icon(icon, size: 32, color: color),
            const SizedBox(height: 4),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  style: theme.textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: color,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Text(
                  title,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: color.withValues(alpha: 0.8),
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMonthlyChart(BuildContext context, List<dynamic> ordersByMonth) {
    if (ordersByMonth.isEmpty) return const SizedBox.shrink();

    final theme = Theme.of(context);
    final spots = <FlSpot>[];

    for (int i = 0; i < ordersByMonth.length; i++) {
      final month = ordersByMonth[i];
      spots.add(FlSpot(i.toDouble(), (month['count'] ?? 0).toDouble()));
    }

    return GlassCard(
      padding: const EdgeInsets.all(20.0),
      child: Column(
        children: [
          SizedBox(
            height: 200,
              child: LineChart(
                LineChartData(
                  gridData: FlGridData(
                    show: true,
                    drawVerticalLine: false,
                    horizontalInterval: 1,
                    getDrawingHorizontalLine: (value) {
                      return FlLine(
                        color: theme.dividerColor,
                        strokeWidth: 1,
                      );
                    },
                  ),
                  titlesData: FlTitlesData(
                    leftTitles: AxisTitles(
                      sideTitles: SideTitles(
                        showTitles: true,
                        reservedSize: 40,
                        getTitlesWidget: (value, meta) {
                          return Text(
                            value.toInt().toString(),
                            style: theme.textTheme.bodySmall,
                          );
                        },
                      ),
                    ),
                    bottomTitles: AxisTitles(
                      sideTitles: SideTitles(
                        showTitles: true,
                        reservedSize: 30,
                        getTitlesWidget: (value, meta) {
                          if (value.toInt() >= 0 &&
                              value.toInt() < ordersByMonth.length) {
                            final month = ordersByMonth[value.toInt()]['month']
                                .toString()
                                .split('-')[1];
                            return Padding(
                              padding: const EdgeInsets.only(top: 8.0),
                              child: Text(
                                month,
                                style: theme.textTheme.bodySmall,
                              ),
                            );
                          }
                          return const Text('');
                        },
                      ),
                    ),
                    rightTitles: const AxisTitles(
                        sideTitles: SideTitles(showTitles: false)),
                    topTitles: const AxisTitles(
                        sideTitles: SideTitles(showTitles: false)),
                  ),
                  borderData: FlBorderData(show: false),
                  lineBarsData: [
                    LineChartBarData(
                      spots: spots,
                      isCurved: true,
                      color: AppTheme.siteAccent,
                      barWidth: 3,
                      isStrokeCapRound: true,
                      dotData: FlDotData(
                        show: true,
                        getDotPainter: (spot, percent, barData, index) {
                          return FlDotCirclePainter(
                            radius: 4,
                            color: AppTheme.siteAccent,
                            strokeWidth: 2,
                            strokeColor: AppTheme.siteInk,
                          );
                        },
                      ),
                      belowBarData: BarAreaData(
                        show: true,
                        color: AppTheme.siteAccent.withValues(alpha: 0.12),
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildStatusDistribution(
      BuildContext context, Map<String, dynamic> ordersByStatus) {
    final theme = Theme.of(context);
    final t = context.watch<LanguageProvider>().t;
    final statusTranslate = {
      'new': t('Новые'),
      'assigned': t('Назначены'),
      'in_progress': t('В работе'),
      'completed': t('Завершены'),
      'cancelled': t('Отменены'),
      'archived': t('Архив'),
    };

    const success = Color(0xFF6F7C5E);
    const warn = Color(0xFF8C7B6A);
    const danger = Color(0xFFB26B61);
    final statusColors = {
      'new': AppTheme.siteAccent,
      'assigned': warn,
      'in_progress': AppTheme.siteInk,
      'completed': success,
      'cancelled': danger,
      'archived': AppTheme.siteMuted,
    };

    final total = ordersByStatus.values.fold<num>(0, (sum, val) => sum + val);

    return GlassCard(
      padding: const EdgeInsets.all(16.0),
      child: Column(
        children: ordersByStatus.entries.map((entry) {
            final status = entry.key;
            final count = entry.value as num;
            final percentage = total > 0 ? (count / total * 100) : 0.0;
            final statusName = statusTranslate[status] ?? status;
            final color = statusColors[status] ?? AppTheme.siteMuted;

            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 8.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 12,
                            height: 12,
                            decoration: BoxDecoration(
                              color: color,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            statusName,
                            style: theme.textTheme.bodyMedium?.copyWith(
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                      Text(
                        '$count (${percentage.toStringAsFixed(1)}%)',
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: color,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: LinearProgressIndicator(
                      value: total > 0 ? count / total : 0,
                      backgroundColor: color.withValues(alpha: 0.2),
                      color: color,
                      minHeight: 8,
                    ),
                  ),
                ],
              ),
            );
          }).toList(),
      ),
    );
  }

  Widget _buildTopPhotographers(
      BuildContext context, List<dynamic> photographers, bool byOrders) {
    final theme = Theme.of(context);
    final t = context.watch<LanguageProvider>().t;

    return GlassCard(
      padding: EdgeInsets.zero,
      child: ListView.separated(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        itemCount: photographers.length,
        separatorBuilder: (context, index) => const Divider(height: 1),
        itemBuilder: (context, index) {
          final photographer = photographers[index];
          final name = photographer['name'] ?? t('Неизвестно');
          final email = photographer['email'] ?? '';
          final orderCount = photographer['orderCount'];

          return ListTile(
            contentPadding:
                const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            leading: CircleAvatar(
              backgroundColor: _getMedalColor(index),
              child: Text(
                '${index + 1}',
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
            title: Text(
              name,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            subtitle: Text(
              email,
              style: theme.textTheme.bodySmall,
            ),
            trailing: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                if (byOrders && orderCount != null)
                    Container(
                      padding:
                          const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                      decoration: BoxDecoration(
                      color: AppTheme.siteInk.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      t(
                        '{count} заказов',
                        {'count': '$orderCount'},
                      ),
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: AppTheme.siteInk,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                if (!byOrders && orderCount != null)
                  Text(
                    t(
                      '{count} заказов',
                      {'count': '$orderCount'},
                    ),
                    style: theme.textTheme.bodySmall,
                  ),
              ],
            ),
          );
        },
      ),
    );
  }

  Color _getMedalColor(int index) {
    switch (index) {
      case 0:
        return AppTheme.siteInk;
      case 1:
        return AppTheme.siteAccent;
      case 2:
        return AppTheme.siteMuted;
      default:
        return AppTheme.siteBorder;
    }
  }

  Widget _buildExportButtons(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;
    return Row(
      children: [
        Expanded(
          child: ElevatedButton.icon(
            icon: const Icon(Icons.picture_as_pdf_outlined),
            label: Text(t('Скачать PDF')),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            onPressed: () => _downloadReport('pdf'),
          ),
        ),
        const SizedBox(width: 16),
        Expanded(
          child: ElevatedButton.icon(
            icon: const Icon(Icons.table_chart_outlined),
            label: Text(t('Скачать CSV')),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            onPressed: () => _downloadReport('csv'),
          ),
        ),
      ],
    );
  }
}
