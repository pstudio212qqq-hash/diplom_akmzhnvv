import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/service_provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/user_provider.dart';
import '../../providers/language_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';
import '../../models/service_model.dart';

class ServicesScreen extends StatefulWidget {
  const ServicesScreen({super.key});

  @override
  State<ServicesScreen> createState() => _ServicesScreenState();
}

class _ServicesScreenState extends State<ServicesScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadServices();
    });
  }

  Future<void> _loadServices() async {
    final authProvider = context.read<AuthProvider>();
    final serviceProvider = context.read<ServiceProvider>();
    final userProvider = context.read<UserProvider>();
    try {
      await serviceProvider.fetchServices(authProvider.token!);
      await userProvider.fetchUsers();
    } catch (e) {
      if (!mounted) return;
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Ошибка загрузки услуг: {error}', {'error': '$e'}))),
      );
    }
  }

  void _showServiceDialog([Service? service]) {
    final t = context.read<LanguageProvider>().t;
    final nameController = TextEditingController(text: service?.name ?? '');
    final descController =
        TextEditingController(text: service?.description ?? '');
    final priceController =
        TextEditingController(text: service?.price.toString() ?? '');
    final durationController =
        TextEditingController(text: service?.duration.toString() ?? '');
    final photographers = context
        .read<UserProvider>()
        .users
        .where((user) => user.role == 'photographer')
        .toList();
    final selectedPhotographers = <String>{
      ...?service?.photographerIds,
    };

    showDialog(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setState) => AlertDialog(
          title:
              Text(service == null ? t('Новая услуга') : t('Редактировать услугу')),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: nameController,
                  decoration: InputDecoration(labelText: t('Название')),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: descController,
                  decoration: InputDecoration(labelText: t('Описание')),
                  maxLines: 3,
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: priceController,
                  decoration: InputDecoration(labelText: t('Цена (₸)')),
                  keyboardType: TextInputType.number,
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: durationController,
                  decoration: InputDecoration(
                    labelText: t('Длительность (минут)'),
                  ),
                  keyboardType: TextInputType.number,
                ),
                const SizedBox(height: 16),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    t('Фотографы для услуги'),
                    style: Theme.of(context).textTheme.labelSmall,
                  ),
                ),
                const SizedBox(height: 8),
                if (photographers.isEmpty)
                  Text(t('Нет доступных фотографов'))
                else
                  Column(
                    mainAxisSize: MainAxisSize.min,
                    children: photographers.map((photographer) {
                      final isChecked =
                          selectedPhotographers.contains(photographer.id);
                      return CheckboxListTile(
                        value: isChecked,
                        title: Text(photographer.name),
                        subtitle: Text(photographer.email),
                        onChanged: (value) {
                          setState(() {
                            if (value == true) {
                              selectedPhotographers.add(photographer.id);
                            } else {
                              selectedPhotographers.remove(photographer.id);
                            }
                          });
                        },
                        controlAffinity: ListTileControlAffinity.leading,
                      );
                    }).toList(),
                  ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: Text(t('Отмена')),
            ),
            ElevatedButton(
              onPressed: () async {
                if (nameController.text.isEmpty ||
                    priceController.text.isEmpty ||
                    durationController.text.isEmpty) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(t('Заполните все поля'))),
                  );
                  return;
                }

                final data = {
                  'name': nameController.text,
                  'description': descController.text,
                  'price': double.parse(priceController.text),
                  'duration': int.parse(durationController.text),
                  'isActive': true,
                  'photographerIds': selectedPhotographers.toList(),
                };

                try {
                  final authProvider = context.read<AuthProvider>();
                  final serviceProvider = context.read<ServiceProvider>();

                  if (service == null) {
                    await serviceProvider.createService(
                        authProvider.token!, data);
                  } else {
                    await serviceProvider.updateService(
                        authProvider.token!, service.id, data);
                  }

                  if (!mounted || !dialogContext.mounted) return;
                  Navigator.pop(dialogContext);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(service == null
                          ? t('Услуга создана')
                          : t('Услуга обновлена')),
                    ),
                  );
                } catch (e) {
                  if (!mounted) return;
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(t('Ошибка: {error}', {'error': '$e'})),
                    ),
                  );
                }
              },
              child: Text(t('Сохранить')),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _deleteService(Service service) async {
    final t = context.read<LanguageProvider>().t;
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('Удалить услугу?')),
        content: Text(
          t('Вы уверены, что хотите удалить "{name}"?', {'name': service.name}),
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

    if (confirm == true && mounted) {
      try {
        final authProvider = context.read<AuthProvider>();
        final serviceProvider = context.read<ServiceProvider>();
        await serviceProvider.deleteService(authProvider.token!, service.id);

        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(t('Услуга удалена'))),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(t('Ошибка: {error}', {'error': '$e'}))),
          );
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;
    return Scaffold(
      appBar: AppBar(
        title: Text(t('Каталог услуг')),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
      ),
      body: SiteBackground(
        child: Consumer<ServiceProvider>(
          builder: (context, serviceProvider, child) {
            if (serviceProvider.isLoading) {
              return const Center(child: CircularProgressIndicator());
            }

            if (serviceProvider.services.isEmpty) {
              return Center(
                child: GlassCard(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.inbox_outlined, size: 80, color: AppTheme.siteMuted),
                      const SizedBox(height: 16),
                      Text(t('Нет услуг в каталоге')),
                      const SizedBox(height: 16),
                      GoldButton(
                        label: t('Добавить услугу'),
                        onPressed: () => _showServiceDialog(),
                        icon: Icons.add,
                        fullWidth: false,
                      ),
                    ],
                  ),
                ),
              );
            }

            return ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: serviceProvider.services.length,
              itemBuilder: (context, index) {
                final service = serviceProvider.services[index];
                return FadeSlideIn(
                  delay: Duration(milliseconds: 55 * (index % 6)),
                  child: GlassCard(
                    margin: const EdgeInsets.only(bottom: 12),
                    child: ListTile(
                      title: Text(
                        service.name,
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      subtitle: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (service.description.isNotEmpty) Text(service.description),
                          const SizedBox(height: 4),
                          Text(
                            t(
                              '{price} ₸ • {duration} мин',
                              {
                                'price': service.price.toStringAsFixed(0),
                                'duration': '${service.duration}'
                              },
                            ),
                            style: const TextStyle(color: AppTheme.siteMuted),
                          ),
                          if (service.photographerIds.isNotEmpty)
                            Text(
                              t(
                                'Фотографов: {count}',
                                {'count': '${service.photographerIds.length}'},
                              ),
                              style: const TextStyle(color: AppTheme.siteMuted),
                            ),
                        ],
                      ),
                      trailing: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          IconButton(
                            icon: const Icon(Icons.edit, color: AppTheme.siteAccent),
                            onPressed: () => _showServiceDialog(service),
                          ),
                          IconButton(
                            icon: const Icon(Icons.delete, color: AppTheme.siteDanger),
                            onPressed: () => _deleteService(service),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            );
          },
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () => _showServiceDialog(),
        child: const Icon(Icons.add),
      ),
    );
  }
}
