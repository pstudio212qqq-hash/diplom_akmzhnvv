// photostudio_app/lib/screens/admin/create_photographer_screen.dart

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import 'package:provider/provider.dart';
import '../../config/api_config.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../theme/app_theme.dart';
import '../../utils/phone_utils.dart';
import '../../widgets/language_toggle.dart';

class CreatePhotographerScreen extends StatefulWidget {
  const CreatePhotographerScreen({super.key});

  @override
  State<CreatePhotographerScreen> createState() =>
      _CreatePhotographerScreenState();
}

class _CreatePhotographerScreenState extends State<CreatePhotographerScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _phoneController = TextEditingController();
  bool _isLoading = false;
  String? _selectedRole;

  bool _isPhoneValid() {
    return PhoneUtils.isValid(_phoneController.text);
  }

  Future<void> _createPhotographer() async {
    if (!_formKey.currentState!.validate()) {
      if (!_isPhoneValid()) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(t('Телефон в формате +7 7XX XXX XX XX')),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
      return;
    }
    
    setState(() => _isLoading = true);

    try {
      final t = context.read<LanguageProvider>().t;
      final token = context.read<AuthProvider>().token;
      final role = _selectedRole;
      if (role == null) {
        throw Exception(t('Выберите роль'));
      }
      final response = await http.post(
        Uri.parse('${ApiConfig.baseUrl}/users'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: json.encode({
          'name': _nameController.text,
          'email': _emailController.text,
          'password': _passwordController.text,
          'phone': PhoneUtils.normalizeForApi(_phoneController.text),
          'role': role,
        }),
      );

      if (!mounted) return;

      if (response.statusCode == 201) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(t('Фотограф успешно создан!')),
            backgroundColor: Colors.green,
          ),
        );
        Navigator.pop(context, true);
      } else {
        final t = context.read<LanguageProvider>().t;
        throw Exception(t('Ошибка создания: {error}', {'error': response.body}));
      }
    } catch (e) {
      if (!mounted) return;
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(t('Ошибка: {error}', {'error': '$e'})),
          backgroundColor: Theme.of(context).colorScheme.error,
        ),
      );
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _phoneController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final authRole = context.read<AuthProvider>().role ?? '';
    final t = context.watch<LanguageProvider>().t;
    final availableRoles = authRole == 'superadmin'
        ? ['director']
        : ['manager', 'photographer'];

    _selectedRole ??= availableRoles.first;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          authRole == 'superadmin'
              ? t('Создать директора')
              : t('Создать сотрудника'),
        ),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
      ),
      body: Form(
        key: _formKey,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppTheme.siteAccent.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: AppTheme.siteAccent.withValues(alpha: 0.4),
                  ),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.info_outline, color: AppTheme.siteInk),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        authRole == 'superadmin'
                            ? t('Создание аккаунта директора фотостудии.')
                            : t('Создание аккаунта сотрудника студии.'),
                        style: const TextStyle(
                          fontSize: 14,
                          color: AppTheme.siteInk,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 32),

              Text(t('Имя сотрудника*'),
                  style: Theme.of(context).textTheme.labelSmall),
              const SizedBox(height: 8),
              TextFormField(
                controller: _nameController,
                decoration: const InputDecoration(
                  hintText: 'Айжан Смаилова',
                  prefixIcon: Icon(Icons.person_outline),
                ),
                validator: (v) => v!.isEmpty ? t('Введите имя') : null,
              ),
              const SizedBox(height: 20),

              Text(t('Роль*'), style: Theme.of(context).textTheme.labelSmall),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: _selectedRole,
                items: availableRoles
                    .map(
                      (role) => DropdownMenuItem(
                        value: role,
                        child: Text(
                          role == 'director'
                              ? t('Директор')
                              : role == 'manager'
                                  ? t('Менеджер')
                                  : t('Фотограф'),
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (value) => setState(() => _selectedRole = value),
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.badge_outlined),
                ),
              ),
              const SizedBox(height: 20),

              Text(t('Email*'), style: Theme.of(context).textTheme.labelSmall),
              const SizedBox(height: 8),
              TextFormField(
                controller: _emailController,
                decoration: const InputDecoration(
                  hintText: 'staff@studioflow.kz',
                  prefixIcon: Icon(Icons.email_outlined),
                ),
                keyboardType: TextInputType.emailAddress,
                validator: (v) =>
                    (v == null || !v.contains('@')) ? t('Введите Email') : null,
              ),
              const SizedBox(height: 20),

              Text(t('Телефон*'), style: Theme.of(context).textTheme.labelSmall),
              const SizedBox(height: 8),
              TextFormField(
                controller: _phoneController,
                decoration: InputDecoration(
                  hintText: '7XX XXX XX XX',
                  helperText: t('Формат: +7 7XX XXX XX XX'),
                  prefixText: '+7 ',
                  prefixStyle: TextStyle(
                      color: Theme.of(context).colorScheme.onSurface),
                  prefixIcon: const Icon(Icons.phone_outlined),
                ),
                keyboardType: TextInputType.phone,
                inputFormatters: [KzPhoneInputFormatter()],
                validator: (v) {
                  final digits = PhoneUtils.digitsOnly(v ?? '');
                  if (digits.isEmpty) return t('Введите телефон');
                  if (digits.length != 10) {
                    return t('Телефон в формате +7 7XX XXX XX XX');
                  }
                  return null;
                },
              ),
              const SizedBox(height: 20),

              Text(t('Пароль*'), style: Theme.of(context).textTheme.labelSmall),
              const SizedBox(height: 8),
              TextFormField(
                controller: _passwordController,
                decoration: InputDecoration(
                  hintText: t('Минимум 6 символов'),
                  prefixIcon: const Icon(Icons.lock_outline),
                ),
                obscureText: true,
                validator: (v) =>
                    (v == null || v.length < 6) ? t('Минимум 6 символов') : null,
              ),
              const SizedBox(height: 32),

              SizedBox(
                width: double.infinity,
                child: _isLoading
                    ? const Center(child: CircularProgressIndicator())
                    : ElevatedButton.icon(
                        onPressed: _createPhotographer,
                        icon: const Icon(Icons.add_rounded),
                        label: Text(
                          authRole == 'superadmin'
                              ? t('Создать директора')
                              : t('Создать сотрудника'),
                        ),
                        style: ElevatedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 16),
                        ),
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
