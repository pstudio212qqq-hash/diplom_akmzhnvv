// photostudio_app/lib/screens/client/client_profile_screen.dart

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../providers/order_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';
import 'studio_reviews_screen.dart';

class ClientProfileScreen extends StatefulWidget {
  const ClientProfileScreen({super.key});

  @override
  State<ClientProfileScreen> createState() => _ClientProfileScreenState();
}

class _ClientProfileScreenState extends State<ClientProfileScreen> {
  int _navIndex = 3;

  @override
  void initState() {
    super.initState();
    // Загружаем заказы для статистики
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<OrderProvider>().fetchOrders();
    });
  }

  void _onNavTap(int index) {
    if (_navIndex == index) return;
    setState(() => _navIndex = index);
    switch (index) {
      case 0:
        Navigator.pushReplacementNamed(context, '/home');
        break;
      case 1:
        Navigator.pushReplacementNamed(context, '/client/orders');
        break;
      case 2:
        Navigator.pushReplacementNamed(context, '/client/gallery');
        break;
      case 3:
        break;
    }
  }

  Future<void> _logout(BuildContext context) async {
    final t = context.read<LanguageProvider>().t;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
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

  void _showChangePasswordDialog() {
    final t = context.read<LanguageProvider>().t;
    final formKey = GlobalKey<FormState>();
    final currentPasswordController = TextEditingController();
    final newPasswordController = TextEditingController();
    final confirmPasswordController = TextEditingController();
    bool obscureCurrentPassword = true;
    bool obscureNewPassword = true;
    bool obscureConfirmPassword = true;

    showDialog(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Text(t('Сменить пароль')),
          content: SingleChildScrollView(
            child: Form(
              key: formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextFormField(
                    controller: currentPasswordController,
                    obscureText: obscureCurrentPassword,
                    decoration: InputDecoration(
                      labelText: t('Текущий пароль'),
                      prefixIcon: const Icon(Icons.lock_outline),
                      suffixIcon: IconButton(
                        icon: Icon(obscureCurrentPassword
                            ? Icons.visibility_off
                            : Icons.visibility),
                        onPressed: () => setState(
                            () => obscureCurrentPassword = !obscureCurrentPassword),
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return t('Введите текущий пароль');
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: newPasswordController,
                    obscureText: obscureNewPassword,
                    decoration: InputDecoration(
                      labelText: t('Новый пароль'),
                      prefixIcon: const Icon(Icons.lock_outline),
                      suffixIcon: IconButton(
                        icon: Icon(obscureNewPassword
                            ? Icons.visibility_off
                            : Icons.visibility),
                        onPressed: () =>
                            setState(() => obscureNewPassword = !obscureNewPassword),
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return t('Введите новый пароль');
                      }
                      if (value.length < 6) {
                        return t('Пароль должен быть не менее 6 символов');
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: confirmPasswordController,
                    obscureText: obscureConfirmPassword,
                    decoration: InputDecoration(
                      labelText: t('Подтвердите пароль'),
                      prefixIcon: const Icon(Icons.lock_outline),
                      suffixIcon: IconButton(
                        icon: Icon(obscureConfirmPassword
                            ? Icons.visibility_off
                            : Icons.visibility),
                        onPressed: () => setState(
                            () => obscureConfirmPassword = !obscureConfirmPassword),
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return t('Подтвердите пароль');
                      }
                      if (value != newPasswordController.text) {
                        return t('Пароли не совпадают');
                      }
                      return null;
                    },
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: Text(t('Отмена')),
            ),
            ElevatedButton(
              onPressed: () {
                if (formKey.currentState!.validate()) {
                  Navigator.pop(context);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(t('Пароль успешно изменен')),
                      backgroundColor: const Color(0xFF10B981),
                    ),
                  );
                }
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.siteInk,
              ),
              child: Text(t('Сохранить')),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatCard(String title, String value, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.sitePaper,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(5),
            blurRadius: 4,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: color, size: 28),
          ),
          const SizedBox(height: 12),
          Text(
            value,
            style: const TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: AppTheme.siteInk,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            title,
            style: const TextStyle(
              fontSize: 13,
              color: AppTheme.siteMuted,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  Widget _buildInfoTile(IconData icon, String title, String subtitle) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.sitePaper,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.siteBorder),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(5),
            blurRadius: 4,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: AppTheme.siteAccent.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: AppTheme.siteInk, size: 22),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 13,
                    color: AppTheme.siteMuted,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  subtitle,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w500,
                    color: AppTheme.siteInk,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildActionButton(
    String label,
    IconData icon,
    VoidCallback onTap,
    Color color,
  ) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppTheme.sitePaper,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withValues(alpha: 0.3)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withAlpha(5),
              blurRadius: 4,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, color: color, size: 22),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w500,
                  color: color,
                ),
              ),
            ),
            Icon(Icons.chevron_right, color: color),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();
    final orderProvider = context.watch<OrderProvider>();
    final t = context.watch<LanguageProvider>().t;
    final user = authProvider.user;
    final orders = orderProvider.orders;

    // Статистика заказов
    final totalOrders = orders.length;
    final completedOrders =
        orders.where((o) => o.status.toLowerCase() == 'completed').length;
    final inProgressOrders = orders.where((o) {
      final status = o.status.toLowerCase();
      return status == 'waiting_payment' ||
          status == 'paid' ||
          status == 'assigned' ||
          status == 'in_progress';
    }).length;
    final cancelledOrders =
        orders.where((o) => o.status.toLowerCase() == 'cancelled').length;

    return Scaffold(
      backgroundColor: AppTheme.siteBg,
      appBar: AppBar(
        backgroundColor: AppTheme.siteBg,
        elevation: 0,
        automaticallyImplyLeading: false,
        leading: IconButton(
          icon: const Icon(Icons.home_outlined),
          onPressed: () => Navigator.pushNamed(context, '/home'),
          tooltip: t('На главную'),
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
            Text(
              t('Профиль'),
              style: const TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w600,
                color: AppTheme.siteInk,
              ),
            ),
            Text(
              t('Клиент'),
              style: const TextStyle(fontSize: 14, color: AppTheme.siteMuted),
            ),
          ],
        ),
      ),
      body: SiteBackground(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Аватар и имя
            Center(
              child: Column(
                children: [
                  Container(
                    width: 100,
                    height: 100,
                    decoration: BoxDecoration(
                      color: AppTheme.siteAccent.withValues(alpha: 0.2),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.person,
                      size: 50,
                      color: AppTheme.siteInk,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    user?.name ?? t('Пользователь'),
                    style: const TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.bold,
                      color: AppTheme.siteInk,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    user?.email ?? '',
                    style: const TextStyle(
                      fontSize: 14,
                      color: AppTheme.siteMuted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 32),

            // Информация о пользователе
            Text(
              t('Личные данные'),
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: AppTheme.siteInk,
              ),
            ),
            const SizedBox(height: 16),
            _buildInfoTile(
              Icons.email_outlined,
              t('Email'),
              user?.email ?? t('Не указан'),
            ),
            _buildInfoTile(
              Icons.phone_outlined,
              t('Телефон'),
              user?.phone ?? t('Не указан'),
            ),
            const SizedBox(height: 24),

            // Статистика заказов
            Text(
              t('Статистика заказов'),
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: AppTheme.siteInk,
              ),
            ),
            const SizedBox(height: 16),
            GridView.count(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisCount: 2,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              childAspectRatio: 1.1,
              children: [
                _buildStatCard(
                  t('Всего заказов'),
                  totalOrders.toString(),
                  Icons.shopping_bag_outlined,
                  AppTheme.siteInk,
                ),
                _buildStatCard(
                  t('Завершенных'),
                  completedOrders.toString(),
                  Icons.check_circle_outline,
                  const Color(0xFF2E7D32),
                ),
                _buildStatCard(
                  t('В работе'),
                  inProgressOrders.toString(),
                  Icons.pending_outlined,
                  AppTheme.siteAccent,
                ),
                _buildStatCard(
                  t('Отмененных'),
                  cancelledOrders.toString(),
                  Icons.cancel_outlined,
                  const Color(0xFFEF4444),
                ),
              ],
            ),
            const SizedBox(height: 24),

            // Действия
            Text(
              t('Действия'),
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: AppTheme.siteInk,
              ),
            ),
            const SizedBox(height: 16),
            _buildActionButton(
              t('Отзывы студии'),
              Icons.star_border_rounded,
              () => Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => const StudioReviewsScreen(),
                ),
              ),
              AppTheme.siteAccent,
            ),
            const SizedBox(height: 12),
            _buildActionButton(
              t('Сменить пароль'),
              Icons.lock_outline,
              _showChangePasswordDialog,
              AppTheme.siteInk,
            ),
            const SizedBox(height: 12),
            _buildActionButton(
              t('Выйти из аккаунта'),
              Icons.logout,
              () => _logout(context),
              const Color(0xFFEF4444),
            ),
            const SizedBox(height: 32),
          ],
        ),
      ),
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
}
