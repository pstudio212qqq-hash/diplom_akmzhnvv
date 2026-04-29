// photostudio_app/lib/screens/admin/users_screen.dart

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../providers/user_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';
import 'create_photographer_screen.dart';

class AdminUsersScreen extends StatefulWidget {
  const AdminUsersScreen({super.key});

  @override
  State<AdminUsersScreen> createState() => _AdminUsersScreenState();
}

class _AdminUsersScreenState extends State<AdminUsersScreen> {
  String _roleFilter = 'all';

  @override
  void initState() {
    super.initState();
    final authRole = context.read<AuthProvider>().role ?? '';
    if (authRole == 'superadmin') {
      _roleFilter = 'director';
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<UserProvider>().fetchUsers();
    });
  }

  Future<void> _refreshUsers() async {
    await Provider.of<UserProvider>(context, listen: false).fetchUsers();
  }

  Future<void> _navigateToCreatePhotographer() async {
    final result = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => const CreatePhotographerScreen(),
      ),
    );

    if (result == true && mounted) {
      // Обновить список пользователей
      _refreshUsers();
    }
  }

  Future<void> _toggleUserStatus(String userId, bool currentStatus) async {
    try {
      await Provider.of<UserProvider>(context, listen: false)
          .toggleUserStatus(userId);
      if (mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(currentStatus
                ? t('Пользователь деактивирован')
                : t('Пользователь активирован')),
          ),
        );
        _refreshUsers();
      }
    } catch (e) {
      if (mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(t('Ошибка: {error}', {'error': '$e'}))),
        );
      }
    }
  }

  Future<void> _deleteUser(String userId, String userName) async {
    final t = context.read<LanguageProvider>().t;
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('Удалить пользователя?')),
        content: Text(
          t('Вы уверены, что хотите удалить "{name}"?', {'name': userName}),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(t('Отмена')),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: Text(t('Удалить')),
          ),
        ],
      ),
    );

    if (confirm == true) {
      if (!mounted) return;
      final userProvider = context.read<UserProvider>();
      try {
        await userProvider.deleteUser(userId);
        if (!mounted) return;
        if (mounted) {
          final t = context.read<LanguageProvider>().t;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(t('Пользователь удален'))),
          );
          _refreshUsers();
        }
      } catch (e) {
        if (mounted) {
          final t = context.read<LanguageProvider>().t;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(t('Ошибка: {error}', {'error': '$e'}))),
          );
        }
      }
    }
  }

  void _showUserActions(user) {
    final t = context.read<LanguageProvider>().t;
    showModalBottomSheet(
      context: context,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: Icon(
                user.isActive ? Icons.block : Icons.check_circle,
                color: user.isActive ? Colors.red : Colors.green,
              ),
              title: Text(
                user.isActive ? t('Деактивировать') : t('Активировать'),
              ),
              onTap: () {
                Navigator.pop(context);
                _toggleUserStatus(user.id, user.isActive);
              },
            ),
            ListTile(
              leading: const Icon(Icons.delete, color: Colors.red),
              title: Text(t('Удалить')),
              onTap: () {
                Navigator.pop(context);
                _deleteUser(user.id, user.name);
              },
            ),
            ListTile(
              leading: const Icon(Icons.cancel),
              title: Text(t('Отмена')),
              onTap: () => Navigator.pop(context),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRoleChip(String role) {
    Color chipColor;
    String roleText;
    IconData iconData;
    final t = context.watch<LanguageProvider>().t;

    switch (role) {
      case 'superadmin':
        chipColor = AppTheme.siteInk.withValues(alpha: 0.12);
        roleText = t('Суперадмин');
        iconData = Icons.shield_outlined;
        break;
      case 'director':
        chipColor = AppTheme.siteAccent.withValues(alpha: 0.18);
        roleText = t('Директор');
        iconData = Icons.storefront_outlined;
        break;
      case 'manager':
        chipColor = AppTheme.siteAccent.withValues(alpha: 0.12);
        roleText = t('Менеджер');
        iconData = Icons.support_agent_outlined;
        break;
      case 'photographer':
        chipColor = const Color(0xFF6F7C5E).withValues(alpha: 0.18);
        roleText = t('Фотограф');
        iconData = Icons.camera_alt_outlined;
        break;
      default:
        chipColor = AppTheme.siteBorder;
        roleText = t('Клиент');
        iconData = Icons.person_outline;
    }

    return Chip(
      avatar: Icon(
        iconData,
        size: 16,
        color: AppTheme.siteInk,
      ),
      label: Text(roleText),
      labelStyle: const TextStyle(
        fontSize: 12,
        fontWeight: FontWeight.w500,
        color: AppTheme.siteInk,
      ),
      backgroundColor: chipColor,
      side: BorderSide.none,
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 0),
      visualDensity: VisualDensity.compact,
    );
  }

  Widget _buildFilterChips() {
    final authRole = context.read<AuthProvider>().role ?? '';
    final t = context.watch<LanguageProvider>().t;
    final filters = authRole == 'superadmin'
        ? <String, String>{
            'director': t('Директора'),
          }
        : <String, String>{
            'all': t('Все'),
            if (authRole == 'director') 'manager': t('Менеджеры'),
            'photographer': t('Фотографы'),
          };

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 12.0),
      child: Row(
        children: filters.entries.map((entry) {
          final isSelected = _roleFilter == entry.key;
          return Padding(
            padding: const EdgeInsets.only(right: 8.0),
            child: ChoiceChip(
              label: Text(entry.value),
              selected: isSelected,
              onSelected: (selected) {
                if (selected) setState(() => _roleFilter = entry.key);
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
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t('Пользователи'),
                style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w600,
                    color: AppTheme.siteInk)),
            Text(t('Управление аккаунтами'),
                style: const TextStyle(
                    fontSize: 14, color: AppTheme.siteMuted)),
          ],
        ),
      ),
      body: SiteBackground(
        child: Consumer<UserProvider>(
          builder: (context, userProvider, child) {
            if (userProvider.isLoading && userProvider.users.isEmpty) {
              return const Center(child: CircularProgressIndicator());
            }

          final authProvider = context.read<AuthProvider>();
          final authRole = authProvider.role ?? '';
          final currentUserId = authProvider.userId;
          final filteredUsers = userProvider.users.where((user) {
            if (authRole == 'superadmin') {
              return user.role == 'director';
            }
            if (authRole == 'director' && currentUserId != null) {
              if (user.id == currentUserId) {
                return false;
              }
            }
            if (_roleFilter == 'all') return true;
            return user.role == _roleFilter;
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
                        'Найдено: {count}',
                        {'count': '${filteredUsers.length}'},
                      ),
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
                    ),
                    TextButton.icon(
                      icon: const Icon(Icons.refresh, size: 18),
                      label: Text(t('Обновить')),
                      onPressed: _refreshUsers,
                    ),
                  ],
                ),
              ),
              if (filteredUsers.isEmpty)
                Expanded(
                  child: Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.people_outline,
                            size: 64, color: AppTheme.siteMuted),
                        const SizedBox(height: 16),
                        Text(t('Пользователи не найдены'),
                            style: theme.textTheme.titleLarge),
                      ],
                    ),
                  ),
                )
              else
                Expanded(
                  child: RefreshIndicator(
                    onRefresh: _refreshUsers,
                    child: ListView.builder(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 80),
                      itemCount: filteredUsers.length,
                      itemBuilder: (context, index) {
                        final user = filteredUsers[index];
                        return GlassCard(
                          margin: const EdgeInsets.only(bottom: 12),
                          child: ListTile(
                            leading: Stack(
                              children: [
                                CircleAvatar(
                                  backgroundColor: AppTheme.siteAccent
                                      .withValues(alpha: 0.2),
                                  foregroundColor: AppTheme.siteInk,
                                  child: Text(
                                    user.name.substring(0, 1).toUpperCase(),
                                    style: const TextStyle(
                                        fontWeight: FontWeight.bold),
                                  ),
                                ),
                                if (!user.isActive)
                                  Positioned(
                                    right: 0,
                                    bottom: 0,
                                    child: Container(
                                      padding: const EdgeInsets.all(2),
                                      decoration: const BoxDecoration(
                                        color: AppTheme.siteDanger,
                                        shape: BoxShape.circle,
                                      ),
                                      child: const Icon(
                                        Icons.block,
                                        size: 12,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                            title: Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    user.name,
                                    style: TextStyle(
                                      fontWeight: FontWeight.w600,
                                      decoration: user.isActive
                                          ? null
                                          : TextDecoration.lineThrough,
                                    ),
                                  ),
                                ),
                                if (!user.isActive)
                                  Chip(
                                    label: Text(t('Деактивирован')),
                                    labelStyle: const TextStyle(
                                      fontSize: 10,
                                      color: AppTheme.sitePaper,
                                    ),
                                    backgroundColor: AppTheme.siteDanger,
                                    padding: EdgeInsets.zero,
                                    visualDensity: VisualDensity.compact,
                                  ),
                              ],
                            ),
                            subtitle: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(user.email),
                                if (user.phone != null && user.phone!.isNotEmpty)
                                  Text(
                                    user.phone!,
                                    style: TextStyle(
                                        fontSize: 12,
                                        color: AppTheme.siteMuted),
                                  ),
                                const SizedBox(height: 4),
                                _buildRoleChip(user.role),
                              ],
                            ),
                            trailing: IconButton(
                              icon: const Icon(Icons.more_vert),
                              onPressed: () => _showUserActions(user),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ),
            ],
            );
          },
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _navigateToCreatePhotographer,
        icon: const Icon(Icons.add_rounded),
        label: Text(
          (context.read<AuthProvider>().role == 'superadmin')
              ? t('Создать директора')
              : t('Создать сотрудника'),
        ),
      ),
    );
  }
}
