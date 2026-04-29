import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../models/service_model.dart';
import '../../models/user_model.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../providers/order_provider.dart';
import '../../providers/service_provider.dart';
import '../../config/api_config.dart';
import '../../providers/studio_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';

class BookingScreen extends StatefulWidget {
  const BookingScreen({super.key});

  @override
  State<BookingScreen> createState() => _BookingScreenState();
}

class _BookingScreenState extends State<BookingScreen> {
  String? _selectedServiceName;
  DateTime _selectedDate = DateTime.now();
  bool _loading = false;
  String? _selectedCity;
  String _searchQuery = '';

  Map<String, dynamic>? _bookingData;
  List<User> _availablePhotographers = [];
  String? _selectedPhotographerId;
  bool _submitting = false;
  int _navIndex = 0;
  final TextEditingController _commentController = TextEditingController();
  final TextEditingController _searchController = TextEditingController();

  @override
  void dispose() {
    _commentController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadServices();
      context.read<StudioProvider>().fetchCities();
    });
  }

  void _onNavTap(int index) {
    if (_navIndex == index) return;
    setState(() => _navIndex = index);
    switch (index) {
      case 0:
        break;
      case 1:
        Navigator.pushReplacementNamed(context, '/client/orders');
        break;
      case 2:
        Navigator.pushReplacementNamed(context, '/client/gallery');
        break;
      case 3:
        Navigator.pushReplacementNamed(context, '/client-profile');
        break;
    }
  }

  Future<void> _loadServices() async {
    final serviceProvider = context.read<ServiceProvider>();
    try {
      await serviceProvider.fetchPublicServices();
      if (!mounted) return;
      if (serviceProvider.services.isNotEmpty && _selectedServiceName == null) {
        setState(() {
          _selectedServiceName = serviceProvider.services.first.name;
        });
        await _loadAvailability();
      }
    } catch (e) {
      if (!mounted) return;
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Ошибка загрузки услуг: {error}', {'error': '$e'}))),
      );
    }
  }

  Future<void> _loadAvailability() async {
    if (_selectedServiceName == null) return;
    setState(() => _loading = true);
    try {
      await context.read<StudioProvider>().fetchAvailability(
            date: _formatApiDate(_selectedDate),
            serviceName: _selectedServiceName!,
            city: _selectedCity,
          );
    } catch (e) {
      if (mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(t('Ошибка загрузки слотов: {error}', {'error': '$e'}))),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _formatApiDate(DateTime date) {
    return DateFormat('yyyy-MM-dd').format(date);
  }

  Future<void> _selectDate() async {
    final date = await showDatePicker(
      context: context,
      initialDate: _selectedDate,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (date != null) {
      setState(() {
        _selectedDate = date;
      });
      _loadAvailability();
    }
  }

  Future<void> _handleSlotTap(Map<String, dynamic> item, Map<String, dynamic> slot) async {
    final auth = context.read<AuthProvider>();
    if (!auth.isAuthenticated) {
      _showAuthPrompt();
      return;
    }
    if (auth.role != 'client') {
      if (mounted) {
        final t = context.read<LanguageProvider>().t;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(t('Бронировать может только клиент'))),
        );
      }
      return;
    }

    setState(() {
      _bookingData = {
        'studio': item['studio'],
        'service': item['service'],
        'slot': slot,
      };
      _availablePhotographers = [];
      _selectedPhotographerId = null;
    });

    try {
      final photographers = await context.read<StudioProvider>().fetchAvailablePhotographers(
            studioId: item['studio']['_id'],
            serviceId: item['service']['_id'],
            date: _formatApiDate(_selectedDate),
            startTime: slot['startTime'],
          );
      if (!mounted) return;
      setState(() {
        _availablePhotographers = photographers;
      });
      _showBookingSheet();
    } catch (e) {
      if (!mounted) return;
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(t('Не удалось загрузить фотографов: {error}', {'error': '$e'})),
        ),
      );
    }
  }

  void _showAuthPrompt() {
    final t = context.read<LanguageProvider>().t;
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('Нужна авторизация')),
        content: Text(
          t('Чтобы забронировать слот, войдите в аккаунт или зарегистрируйтесь.'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(t('Отмена')),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              Navigator.pushNamed(context, '/login');
            },
            child: Text(t('Войти')),
          ),
        ],
      ),
    );
  }

  void _showBookingSheet() {
    if (_bookingData == null) return;
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setSheetState) {
            final t = context.watch<LanguageProvider>().t;
            final studio = _bookingData!['studio'];
            final service = _bookingData!['service'];
            final slot = _bookingData!['slot'];

            return Padding(
              padding: EdgeInsets.only(
                left: 20,
                right: 20,
                top: 20,
                bottom: MediaQuery.of(context).viewInsets.bottom + 20,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    t('Бронирование'),
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 12),
                  Text('${t('Студия')}: ${studio['name'] ?? ''}'),
                  Text('${t('Услуга')}: ${service['name'] ?? ''}'),
                  Text('${t('Дата')}: ${DateFormat('dd.MM.yyyy').format(_selectedDate)}'),
                  Text('${t('Время')}: ${slot['startTime'] ?? ''}'),
                  const SizedBox(height: 16),
                  Text(
                    t('Выберите фотографа'),
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 12),
                  if (_availablePhotographers.isEmpty)
                    Text(t('Нет свободных фотографов'))
                  else
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: _availablePhotographers.map((photographer) {
                        final isSelected = _selectedPhotographerId == photographer.id;
                        return ChoiceChip(
                          label: Text(
                            photographer.name,
                            style: TextStyle(
                              color: isSelected ? AppTheme.sitePaper : AppTheme.siteInk,
                              fontWeight: isSelected ? FontWeight.w600 : FontWeight.w400,
                            ),
                          ),
                          selected: isSelected,
                          selectedColor: AppTheme.siteInk,
                          backgroundColor: AppTheme.sitePaper,
                          showCheckmark: false,
                          side: BorderSide(
                            color: isSelected ? AppTheme.siteInk : AppTheme.siteBorder,
                          ),
                          onSelected: (_) {
                            setSheetState(() {
                              _selectedPhotographerId = photographer.id;
                            });
                          },
                        );
                      }).toList(),
                    ),
                  const SizedBox(height: 20),
                  Text(
                    t('Комментарий (необязательно)'),
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _commentController,
                    maxLines: 3,
                    maxLength: 500,
                    decoration: InputDecoration(
                      hintText: t('Расскажите о пожеланиях, референсах, стиле…'),
                      border: const OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: _submitting
                          ? null
                          : () {
                              _submitBooking();
                            },
                      child: _submitting
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : Text(t('Отправить заявку')),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _submitBooking() async {
    if (_bookingData == null) return;
    if (_selectedPhotographerId == null) {
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Выберите фотографа'))),
      );
      return;
    }

    setState(() => _submitting = true);

    try {
      final studio = _bookingData!['studio'];
      final service = _bookingData!['service'];
      final slot = _bookingData!['slot'];

      final commentText = _commentController.text.trim();
      await context.read<OrderProvider>().createOrder({
        'studioId': studio['_id'],
        'serviceId': service['_id'],
        'photographerId': _selectedPhotographerId,
        'date': _formatApiDate(_selectedDate),
        'startTime': slot['startTime'],
        if (commentText.isNotEmpty) 'comment': commentText,
      });

      if (!mounted) return;
      Navigator.pop(context);
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Бронь отправлена менеджеру'))),
      );
      _commentController.clear();
      setState(() {
        _bookingData = null;
        _availablePhotographers = [];
        _selectedPhotographerId = null;
      });
      await _loadAvailability();
    } catch (e) {
      if (!mounted) return;
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Ошибка бронирования: {error}', {'error': '$e'}))),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Widget _buildHeader() {
    final t = context.watch<LanguageProvider>().t;
    return FadeSlideIn(
      child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(t('BOOKING'), style: AppTheme.eyebrow()),
        const SizedBox(height: 8),
        Text(
          t('Бронирование'),
          style: Theme.of(context).textTheme.displaySmall,
        ),
        const SizedBox(height: 8),
        Text(
          t(
            'Выберите фотостудию и свободный слот. Менеджер свяжется с вами для подтверждения.',
          ),
          style: Theme.of(context).textTheme.bodyMedium,
        ),
      ],
      ),
    );
  }

  void _showServiceBottomSheet(List<Service> services) {
    final t = context.read<LanguageProvider>().t;
    final uniqueNames = services.map((s) => s.name).toSet().toList();
    showModalBottomSheet(
      context: context,
      backgroundColor: AppTheme.siteBg,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      isScrollControlled: true,
      builder: (ctx) => DraggableScrollableSheet(
        initialChildSize: 0.6,
        minChildSize: 0.4,
        maxChildSize: 0.9,
        expand: false,
        builder: (_, controller) => Column(
          children: [
            Container(
              margin: const EdgeInsets.only(top: 12, bottom: 8),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: AppTheme.siteBorder,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
              child: Row(
                children: [
                  Text(t('Выберите услугу'),
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                        color: AppTheme.siteInk,
                      )),
                ],
              ),
            ),
            const Divider(height: 1, color: AppTheme.siteBorder),
            Expanded(
              child: ListView.separated(
                controller: controller,
                padding: const EdgeInsets.symmetric(vertical: 8),
                separatorBuilder: (_, __) =>
                    const Divider(height: 1, indent: 20, endIndent: 20, color: AppTheme.siteBorder),
                itemCount: uniqueNames.length,
                itemBuilder: (_, i) {
                  final name = uniqueNames[i];
                  final svc = services.firstWhere((s) => s.name == name);
                  final isSelected = name == _selectedServiceName;
                  return InkWell(
                    onTap: () {
                      setState(() => _selectedServiceName = name);
                      Navigator.pop(ctx);
                      _loadAvailability();
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
                      color: isSelected
                          ? AppTheme.siteAccent.withValues(alpha: 0.08)
                          : Colors.transparent,
                      child: Row(
                        children: [
                          Container(
                            width: 36,
                            height: 36,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: isSelected
                                  ? AppTheme.siteAccent.withValues(alpha: 0.18)
                                  : AppTheme.sitePaper,
                            ),
                            child: Icon(
                              Icons.camera_alt_outlined,
                              size: 18,
                              color: isSelected ? AppTheme.siteAccent : AppTheme.siteMuted,
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  name,
                                  style: TextStyle(
                                    fontSize: 15,
                                    fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                                    color: AppTheme.siteInk,
                                  ),
                                ),
                                  Padding(
                                    padding: const EdgeInsets.only(top: 3),
                                    child: Text(
                                      '${svc.price.toStringAsFixed(0)} ₸ • ${svc.duration} мин',
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: AppTheme.siteMuted,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          if (isSelected)
                            const Icon(Icons.check_rounded,
                                size: 18, color: AppTheme.siteAccent),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildServiceSelector(List<Service> services) {
    final t = context.watch<LanguageProvider>().t;
    if (services.isEmpty) {
      return Text(t('Услуги пока не добавлены'),
          style: const TextStyle(color: AppTheme.siteMuted));
    }
    final svc = _selectedServiceName != null
        ? services.firstWhere(
            (s) => s.name == _selectedServiceName,
            orElse: () => services.first,
          )
        : null;
    return GestureDetector(
      onTap: () => _showServiceBottomSheet(services),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(
          color: AppTheme.sitePaper,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: _selectedServiceName != null
                ? AppTheme.siteAccent.withValues(alpha: 0.6)
                : AppTheme.siteBorder,
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: AppTheme.siteAccent.withValues(alpha: 0.12),
              ),
              child: const Icon(Icons.camera_alt_outlined,
                  size: 18, color: AppTheme.siteAccent),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    svc != null ? svc.name : t('Выберите услугу'),
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: svc != null ? AppTheme.siteInk : AppTheme.siteMuted,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (svc != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 3),
                      child: Text(
                        '${svc.price.toStringAsFixed(0)} ₸ • ${svc.duration} мин',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppTheme.siteMuted,
                        ),
                      ),
                    ),
                ],
              ),
            ),
            const Icon(Icons.keyboard_arrow_down_rounded,
                color: AppTheme.siteMuted, size: 22),
          ],
        ),
      ),
    );
  }

  Widget _buildAvailabilityList(List<dynamic> availability) {
    if (_loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 20),
        child: Center(child: CircularProgressIndicator()),
      );
    }

    if (availability.isEmpty) {
      final t = context.watch<LanguageProvider>().t;
      final msg = _searchQuery.isNotEmpty
          ? t('Студии по запросу "{q}" не найдены', {'q': _searchQuery})
          : _selectedServiceName == null
              ? t('Выберите услугу для поиска студий')
              : t('Нет доступных студий на выбранную дату.');
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 32),
        child: Center(
          child: Column(
            children: [
              Icon(
                _searchQuery.isNotEmpty
                    ? Icons.search_off_rounded
                    : Icons.calendar_today_outlined,
                size: 40,
                color: AppTheme.siteMuted,
              ),
              const SizedBox(height: 12),
              Text(
                msg,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: AppTheme.siteMuted,
                  fontSize: 14,
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Column(
      children: availability.map((item) {
        final studio = item['studio'];
        final service = item['service'];
        final slots = (item['slots'] ?? []) as List<dynamic>;

        return FadeSlideIn(
          delay: const Duration(milliseconds: 130),
          child: GlassCard(
            margin: const EdgeInsets.only(bottom: 16),
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        studio['name'] ?? '',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                    ),
                    InkWell(
                      borderRadius: BorderRadius.circular(20),
                      onTap: () => _showLocationsSheet(
                          Map<String, dynamic>.from(studio as Map)),
                      child: Container(
                        padding: const EdgeInsets.all(7),
                        decoration: BoxDecoration(
                          color: AppTheme.siteAccent.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Icon(Icons.villa_outlined,
                            size: 16, color: AppTheme.siteAccent),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  '${studio['city'] ?? ''}, ${studio['address'] ?? ''}',

                  style: Theme.of(context).textTheme.bodySmall,
                ),
                const SizedBox(height: 8),
                Text(
                  context.watch<LanguageProvider>().t(
                        'Стоимость: {price} ₸ • {duration} мин',
                        {
                          'price': '${service['price']}',
                          'duration': '${service['duration']}'
                        },
                      ),
                  style: Theme.of(context).textTheme.bodySmall,
                ),
                const SizedBox(height: 12),
                if (slots.isEmpty)
                  Text(context.watch<LanguageProvider>().t('Нет свободных слотов'))
                else
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: slots.map((slot) {
                      final isAvailable = slot['isAvailable'] != false;
                      return OutlinedButton(
                        onPressed: isAvailable
                            ? () => _handleSlotTap(item, slot)
                            : null,
                        child: Text(slot['startTime'] ?? ''),
                      );
                    }).toList(),
                  ),
              ],
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildCityChip(String label, String? value, List<String> cities) {
    final isSelected = _selectedCity == value;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(
          label,
          style: TextStyle(
            color: isSelected ? AppTheme.sitePaper : AppTheme.siteInk,
            fontWeight: isSelected ? FontWeight.w600 : FontWeight.w400,
            fontSize: 13,
          ),
        ),
        selected: isSelected,
        selectedColor: AppTheme.siteAccent,
        backgroundColor: AppTheme.sitePaper,
        showCheckmark: false,
        side: BorderSide(
          color: isSelected ? AppTheme.siteAccent : AppTheme.siteBorder,
        ),
        onSelected: (_) {
          setState(() => _selectedCity = value);
          _loadAvailability();
        },
      ),
    );
  }

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http')) return url;
    return '${ApiConfig.socketUrl}$url';
  }

  void _showLocationsSheet(Map<String, dynamic> studio) {
    final locations = (studio['locations'] ?? []) as List<dynamic>;
    final t = context.read<LanguageProvider>().t;
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => DraggableScrollableSheet(
        initialChildSize: 0.75,
        minChildSize: 0.45,
        maxChildSize: 0.92,
        expand: false,
        builder: (_, controller) => Container(
          decoration: BoxDecoration(
            color: AppTheme.sitePaper,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  margin: const EdgeInsets.only(top: 10),
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: AppTheme.siteMuted.withValues(alpha: 0.4),
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 16, 16, 0),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            t('Локации'),
                            style: const TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w700,
                              color: AppTheme.siteInk,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            (studio['name'] ?? '').toString().toUpperCase(),
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w500,
                              color: AppTheme.siteMuted,
                              letterSpacing: 1.2,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.pop(ctx),
                      icon: Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: AppTheme.siteMuted.withValues(alpha: 0.12),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(Icons.close_rounded,
                            size: 18, color: AppTheme.siteInk),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              Divider(color: AppTheme.siteBorder, height: 1),
              Expanded(
                child: locations.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.villa_outlined,
                                size: 48, color: AppTheme.siteMuted),
                            const SizedBox(height: 12),
                            Text(
                              t('Локации не добавлены'),
                              style: const TextStyle(color: AppTheme.siteMuted),
                            ),
                          ],
                        ),
                      )
                    : GridView.builder(
                        controller: controller,
                        padding: const EdgeInsets.all(16),
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 2,
                          crossAxisSpacing: 10,
                          mainAxisSpacing: 10,
                          childAspectRatio: 1.25,
                        ),
                        itemCount: locations.length,
                        itemBuilder: (_, i) {
                          final url =
                              _resolveUrl(locations[i]['url']?.toString());
                          return ClipRRect(
                            borderRadius: BorderRadius.circular(14),
                            child: url.isNotEmpty
                                ? Image.network(
                                    url,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => Container(
                                      color: AppTheme.siteBg,
                                      child: const Icon(
                                          Icons.broken_image_outlined,
                                          color: AppTheme.siteMuted),
                                    ),
                                  )
                                : Container(
                                    color: AppTheme.siteBg,
                                    child: const Icon(Icons.image_outlined,
                                        color: AppTheme.siteMuted),
                                  ),
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<dynamic> _applySearch(List<dynamic> availability) {
    if (_searchQuery.isEmpty) return availability;
    final q = _searchQuery.toLowerCase();
    return availability.where((item) {
      final name = (item['studio']['name'] ?? '').toString().toLowerCase();
      final city = (item['studio']['city'] ?? '').toString().toLowerCase();
      final address = (item['studio']['address'] ?? '').toString().toLowerCase();
      return name.contains(q) || city.contains(q) || address.contains(q);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final serviceProvider = context.watch<ServiceProvider>();
    final studioProvider = context.watch<StudioProvider>();
    final availability = _applySearch(studioProvider.availability);
    final cities = studioProvider.cities;
    final t = context.watch<LanguageProvider>().t;

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: false,
        title: const Text('StudioFlow'),
        actions: [
          const Padding(
            padding: EdgeInsets.only(right: 8),
            child: LanguageToggle(compact: true),
          ),
          IconButton(
            icon: const Icon(Icons.receipt_long_outlined),
            onPressed: () => Navigator.pushNamed(context, '/client/orders'),
            tooltip: t('Мои заказы'),
          ),
          IconButton(
            icon: const Icon(Icons.person_outline),
            onPressed: () => Navigator.pushNamed(context, '/client-profile'),
            tooltip: t('Профиль'),
          ),
        ],
      ),
      body: SiteBackground(
        child: RefreshIndicator(
          onRefresh: _loadAvailability,
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              _buildHeader(),
              const SizedBox(height: 16),
              GlassCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(t('Услуга'), style: Theme.of(context).textTheme.labelSmall),
                    const SizedBox(height: 8),
                    _buildServiceSelector(serviceProvider.services),
                    const SizedBox(height: 16),
                    Text(t('Дата'), style: Theme.of(context).textTheme.labelSmall),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      onPressed: _selectDate,
                      icon: const Icon(Icons.calendar_today_outlined),
                      label: Text(DateFormat('dd.MM.yyyy').format(_selectedDate)),
                    ),
                    if (cities.isNotEmpty) ...[
                      const SizedBox(height: 16),
                      Text(t('Город'), style: Theme.of(context).textTheme.labelSmall),
                      const SizedBox(height: 8),
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            _buildCityChip(t('Все'), null, cities),
                            ...cities.map((c) => _buildCityChip(c, c, cities)),
                          ],
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                    TextField(
                      controller: _searchController,
                      onChanged: (v) => setState(() => _searchQuery = v),
                      style: const TextStyle(color: AppTheme.siteInk, fontSize: 14),
                      decoration: InputDecoration(
                        hintText: t('Поиск студии…'),
                        hintStyle: const TextStyle(color: AppTheme.siteMuted),
                        prefixIcon: const Icon(Icons.search, size: 18, color: AppTheme.siteMuted),
                        suffixIcon: _searchQuery.isNotEmpty
                            ? IconButton(
                                icon: const Icon(Icons.close, size: 16, color: AppTheme.siteMuted),
                                onPressed: () {
                                  _searchController.clear();
                                  setState(() => _searchQuery = '');
                                },
                              )
                            : null,
                        isDense: true,
                        filled: true,
                        fillColor: AppTheme.sitePaper,
                        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: const BorderSide(color: AppTheme.siteBorder),
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: const BorderSide(color: AppTheme.siteBorder),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: const BorderSide(color: AppTheme.siteAccent),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              _buildAvailabilityList(availability),
              const SizedBox(height: 90),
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
