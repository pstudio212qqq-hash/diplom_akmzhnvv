import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../../config/api_config.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../services/api_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';

class LocationsManagementScreen extends StatefulWidget {
  const LocationsManagementScreen({super.key});

  @override
  State<LocationsManagementScreen> createState() =>
      _LocationsManagementScreenState();
}

class _LocationsManagementScreenState
    extends State<LocationsManagementScreen> {
  final ApiService _api = ApiService();
  final ImagePicker _picker = ImagePicker();
  bool _loading = true;
  String? _error;
  String? _studioId;
  List<Map<String, dynamic>> _locations = [];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final studioRes = await _api.get('/studios/mine');
      final studio = studioRes.data;
      if (studio is Map) {
        _studioId = studio['_id']?.toString() ?? studio['id']?.toString();
        final locs = studio['locations'];
        if (locs is List) {
          _locations = locs.whereType<Map<String, dynamic>>().toList();
        }
      }
      if (!mounted) return;
      setState(() => _loading = false);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http')) return url;
    return '${ApiConfig.socketUrl}$url';
  }

  Future<void> _pickAndUpload() async {
    final auth = context.read<AuthProvider>();
    final t = context.read<LanguageProvider>().t;
    if (_studioId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Студия не найдена'))),
      );
      return;
    }
    final picked = await _picker.pickImage(source: ImageSource.gallery);
    if (picked == null) return;
    try {
      final bytes = await picked.readAsBytes();
      final request = http.MultipartRequest(
        'POST',
        Uri.parse('${ApiConfig.baseUrl}/studios/$_studioId/locations/upload'),
      );
      request.headers['Authorization'] = 'Bearer ${auth.token}';
      request.files.add(
        http.MultipartFile.fromBytes('file', bytes, filename: picked.name),
      );
      final streamed = await request.send();
      final response = await http.Response.fromStream(streamed);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(t('Фото загружено'))),
        );
        await _load();
      } else {
        throw Exception(response.body);
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Ошибка загрузки: {error}', {'error': '$e'}))),
      );
    }
  }

  Future<void> _deleteLocation(String locationId) async {
    final t = context.read<LanguageProvider>().t;
    if (_studioId == null) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text(t('Удалить фото?')),
        content: Text(t('Это действие нельзя отменить.')),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(t('Отмена')),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.siteDanger,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(t('Удалить')),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await _api.delete('/studios/$_studioId/locations/$locationId');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Фото удалено'))),
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Ошибка: {error}', {'error': '$e'}))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;
    return Scaffold(
      appBar: AppBar(
        title: Text(t('Локации и интерьер')),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
      ),
      body: SiteBackground(
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null
                ? Center(
                    child: GlassCard(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.error_outline,
                              color: AppTheme.siteDanger, size: 48),
                          const SizedBox(height: 12),
                          Text(t('Ошибка загрузки')),
                          const SizedBox(height: 12),
                          GoldButton(
                            label: t('Повторить'),
                            onPressed: _load,
                            fullWidth: false,
                          ),
                        ],
                      ),
                    ),
                  )
                : RefreshIndicator(
                    onRefresh: _load,
                    child: _locations.isEmpty
                        ? ListView(
                            padding: const EdgeInsets.all(24),
                            children: [
                              const SizedBox(height: 60),
                              const Icon(
                                Icons.villa_outlined,
                                size: 80,
                                color: AppTheme.siteMuted,
                              ),
                              const SizedBox(height: 12),
                              Text(
                                t('Добавьте фотографии локаций и интерьера'),
                                textAlign: TextAlign.center,
                                style: const TextStyle(color: AppTheme.siteMuted),
                              ),
                            ],
                          )
                        : GridView.builder(
                            padding: const EdgeInsets.all(16),
                            gridDelegate:
                                const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              crossAxisSpacing: 12,
                              mainAxisSpacing: 12,
                              childAspectRatio: 0.85,
                            ),
                            itemCount: _locations.length,
                            itemBuilder: (context, index) {
                              final loc = _locations[index];
                              final url = _resolveUrl(loc['url']?.toString());
                              final locId = loc['id']?.toString() ?? '';
                              return ClipRRect(
                                borderRadius: BorderRadius.circular(16),
                                child: Stack(
                                  fit: StackFit.expand,
                                  children: [
                                    url.isNotEmpty
                                        ? Image.network(
                                            url,
                                            fit: BoxFit.cover,
                                            errorBuilder:
                                                (context, _, __) => Container(
                                              color: AppTheme.sitePaper,
                                              child: const Icon(
                                                  Icons.broken_image_outlined),
                                            ),
                                          )
                                        : Container(
                                            color: AppTheme.sitePaper,
                                            child: const Icon(
                                                Icons.broken_image_outlined),
                                          ),
                                    Positioned(
                                      top: 8,
                                      right: 8,
                                      child: Material(
                                        color: Colors.black
                                            .withValues(alpha: 0.5),
                                        borderRadius: BorderRadius.circular(999),
                                        child: InkWell(
                                          borderRadius:
                                              BorderRadius.circular(999),
                                          onTap: () =>
                                              _deleteLocation(locId),
                                          child: Container(
                                            padding: const EdgeInsets.all(6),
                                            child: const Icon(
                                              Icons.delete_outline,
                                              color: Colors.white,
                                              size: 20,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _pickAndUpload,
        icon: const Icon(Icons.add_a_photo_outlined),
        label: Text(t('Добавить фото')),
      ),
    );
  }
}

