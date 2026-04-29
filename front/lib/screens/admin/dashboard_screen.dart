// photostudio_app/lib/screens/admin/dashboard_screen.dart

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../widgets/language_toggle.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  Future<void> _logout(BuildContext context) async {
    // Показываем диалог подтверждения
    final t = context.read<LanguageProvider>().t;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('Выход')),
        content: Text(t('Вы уверены, что хотите выйти?')),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(t('Отмена')),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFEF4444),
            ),
            child: Text(t('Выйти')),
          ),
        ],
      ),
    );

    if (confirmed == true && context.mounted) {
      await context.read<AuthProvider>().logout();
      if (context.mounted) {
        Navigator.of(context).pushNamedAndRemoveUntil(
          '/login',
          (route) => false,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final t = context.watch<LanguageProvider>().t;
    final role = auth.role ?? 'director';

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: false,
        title: Text(
          role == 'superadmin'
              ? t('Панель суперадмина')
              : t('Панель директора'),
          style: const TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.w600,
          ),
        ),
        actions: [
          const Padding(
            padding: EdgeInsets.only(right: 8),
            child: LanguageToggle(compact: true),
          ),
          if (role == 'director')
            IconButton(
              icon: const Icon(Icons.person_outline),
              onPressed: () => Navigator.pushNamed(context, '/director/profile'),
              tooltip: t('Профиль'),
            )
          else
            IconButton(
              icon: const Icon(Icons.logout_outlined),
              onPressed: () => _logout(context),
              tooltip: t('Выйти'),
            ),
        ],
      ),
      body: _buildDashboardGrid(context),
    );
  }

  Widget _buildDashboardGrid(BuildContext context) {
    final theme = Theme.of(context);
    final user = context.watch<AuthProvider>().user;
    final role = context.watch<AuthProvider>().role ?? '';
    final t = context.watch<LanguageProvider>().t;

    final cards = <_DashboardCard>[
      if (role == 'superadmin') ...[
        _DashboardCard(
          title: t('Директора'),
          icon: Icons.people_alt_outlined,
          route: '/admin/users',
        ),
      ] else ...[
        _DashboardCard(
          title: t('Заказы'),
          icon: Icons.receipt_long_outlined,
          route: '/admin/orders',
        ),
        _DashboardCard(
          title: t('Отчеты'),
          icon: Icons.bar_chart_outlined,
          route: '/admin/reports',
        ),
        _DashboardCard(
          title: t('Услуги'),
          icon: Icons.work_outline,
          route: '/admin/services',
        ),
        _DashboardCard(
          title: t('Сотрудники'),
          icon: Icons.people_alt_outlined,
          route: '/admin/users',
        ),
        _DashboardCard(
          title: t('Студия'),
          icon: Icons.storefront_outlined,
          route: '/admin/studio',
        ),
        _DashboardCard(
          title: t('Галерея'),
          icon: Icons.photo_library_outlined,
          route: '/admin/gallery',
        ),
        _DashboardCard(
          title: t('Локации'),
          icon: Icons.villa_outlined,
          route: '/admin/locations',
        ),
        _DashboardCard(
          title: t('Отзывы'),
          icon: Icons.star_border_rounded,
          route: '/admin/reviews',
        ),
      ],
    ];

    return SingleChildScrollView(
      padding: const EdgeInsets.all(24.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('Добро пожаловать,'),
            style: theme.textTheme.bodyLarge?.copyWith(
              color: theme.colorScheme.secondary,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            user?.name ?? t('Администратор'),
            style: theme.textTheme.headlineMedium,
          ),
          const SizedBox(height: 24),
          GridView.count(
            physics: const NeverScrollableScrollPhysics(),
            shrinkWrap: true,
            crossAxisCount: 2,
            crossAxisSpacing: 16,
            mainAxisSpacing: 16,
            children: cards
                .map(
                  (card) => _buildDashboardCard(
                    context,
                    card.title,
                    card.icon,
                    () => Navigator.pushNamed(context, card.route),
                  ),
                )
                .toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildDashboardCard(
    BuildContext context,
    String title,
    IconData icon,
    VoidCallback onTap,
  ) {
    final theme = Theme.of(context);

    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(16.0),
        onTap: onTap,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 40, color: theme.colorScheme.primary),
            const SizedBox(height: 16),
            Text(
              title,
              style: theme.textTheme.titleMedium,
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

class _DashboardCard {
  final String title;
  final IconData icon;
  final String route;

  _DashboardCard({
    required this.title,
    required this.icon,
    required this.route,
  });
}
