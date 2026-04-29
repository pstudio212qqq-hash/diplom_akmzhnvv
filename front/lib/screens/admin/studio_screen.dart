import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../providers/studio_provider.dart';
import '../../widgets/language_toggle.dart';

class StudioScreen extends StatefulWidget {
  const StudioScreen({super.key});

  @override
  State<StudioScreen> createState() => _StudioScreenState();
}

class _StudioScreenState extends State<StudioScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _cityController = TextEditingController();
  final _addressController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _phoneController = TextEditingController();
  final _emailController = TextEditingController();
  final _workdayStartController = TextEditingController(text: '09:00');
  final _workdayEndController = TextEditingController(text: '20:00');
  final _slotStepController = TextEditingController(text: '30');

  bool _initialized = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadStudio();
    });
  }

  Future<void> _loadStudio() async {
    final auth = context.read<AuthProvider>();
    final studioProvider = context.read<StudioProvider>();
    try {
      await studioProvider.fetchMyStudio(auth.token!);
      final studio = studioProvider.myStudio;
      if (studio != null) {
        _nameController.text = studio.name;
        _cityController.text = studio.city;
        _addressController.text = studio.address;
        _descriptionController.text = studio.description;
        _phoneController.text = studio.phone ?? '';
        _emailController.text = studio.email ?? '';
        _workdayStartController.text = studio.workdayStart;
        _workdayEndController.text = studio.workdayEnd;
        _slotStepController.text = studio.slotStepMinutes.toString();
      }
    } catch (e) {
      if (mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(t('Ошибка загрузки: {error}', {'error': '$e'}))),
        );
      }
    } finally {
      if (mounted) setState(() => _initialized = true);
    }
  }

  Future<void> _saveStudio() async {
    if (!_formKey.currentState!.validate()) return;
    final auth = context.read<AuthProvider>();
    final studioProvider = context.read<StudioProvider>();

    final payload = {
      'name': _nameController.text.trim(),
      'city': _cityController.text.trim(),
      'address': _addressController.text.trim(),
      'description': _descriptionController.text.trim(),
      'phone': _phoneController.text.trim(),
      'email': _emailController.text.trim(),
      'workdayStart': _workdayStartController.text.trim(),
      'workdayEnd': _workdayEndController.text.trim(),
      'slotStepMinutes': int.tryParse(_slotStepController.text.trim()) ?? 30,
    };

    try {
      await studioProvider.saveStudio(auth.token!, payload);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(context.read<LanguageProvider>().t('Данные студии сохранены'))),
      );
    } catch (e) {
      if (!mounted) return;
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Ошибка сохранения: {error}', {'error': '$e'}))),
      );
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _cityController.dispose();
    _addressController.dispose();
    _descriptionController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _workdayStartController.dispose();
    _workdayEndController.dispose();
    _slotStepController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final studioProvider = context.watch<StudioProvider>();
    final t = context.watch<LanguageProvider>().t;

    return Scaffold(
      appBar: AppBar(
        title: Text(t('Профиль студии')),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
      ),
      body: _initialized == false && studioProvider.isLoading
          ? const Center(child: CircularProgressIndicator())
          : Form(
              key: _formKey,
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  Text(
                    t('Данные фотостудии'),
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    t(
                      'Заполните информацию, чтобы клиенты могли бронировать услуги.',
                    ),
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                  const SizedBox(height: 20),
                  _buildTextField(
                    t('Название студии'),
                    _nameController,
                    requiredField: true,
                  ),
                  _buildTextField(
                    t('Город'),
                    _cityController,
                    requiredField: true,
                  ),
                  _buildTextField(
                    t('Адрес'),
                    _addressController,
                    requiredField: true,
                  ),
                  _buildTextField(
                    t('Описание'),
                    _descriptionController,
                    maxLines: 3,
                  ),
                  _buildTextField(t('Телефон'), _phoneController),
                  _buildTextField(t('Email'), _emailController),
                  Row(
                    children: [
                      Expanded(
                        child: _buildTextField(
                          t('Начало работы'),
                          _workdayStartController,
                          hintText: '09:00',
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _buildTextField(
                          t('Конец работы'),
                          _workdayEndController,
                          hintText: '20:00',
                        ),
                      ),
                    ],
                  ),
                  _buildTextField(
                    t('Шаг слота (мин)'),
                    _slotStepController,
                    keyboardType: TextInputType.number,
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: studioProvider.isLoading ? null : _saveStudio,
                      child: Text(t('Сохранить')),
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  Widget _buildTextField(
    String label,
    TextEditingController controller, {
    bool requiredField = false,
    String? hintText,
    int maxLines = 1,
    TextInputType keyboardType = TextInputType.text,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16.0),
      child: TextFormField(
        controller: controller,
        maxLines: maxLines,
        keyboardType: keyboardType,
        decoration: InputDecoration(
          labelText: label,
          hintText: hintText,
        ),
        validator: (value) {
          if (requiredField && (value == null || value.trim().isEmpty)) {
            return context.watch<LanguageProvider>().t('Поле обязательно');
          }
          return null;
        },
      ),
    );
  }
}
