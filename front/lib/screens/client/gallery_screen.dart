import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../config/api_config.dart';
import '../../models/gallery_model.dart';
import '../../providers/gallery_provider.dart';
import '../../providers/language_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';

class GalleryScreen extends StatefulWidget {
  const GalleryScreen({super.key});

  @override
  State<GalleryScreen> createState() => _GalleryScreenState();
}

class _GalleryScreenState extends State<GalleryScreen> {
  int _navIndex = 2;
  Timer? _scrollTimer;
  final ScrollController _ctrl0 = ScrollController();
  final ScrollController _ctrl1 = ScrollController();
  final ScrollController _ctrl2 = ScrollController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadGallery();
      _startAutoScroll();
    });
  }

  @override
  void dispose() {
    _scrollTimer?.cancel();
    _ctrl0.dispose();
    _ctrl1.dispose();
    _ctrl2.dispose();
    super.dispose();
  }

  void _startAutoScroll() {
    _scrollTimer?.cancel();
    _scrollTimer = Timer.periodic(const Duration(milliseconds: 16), (_) {
      _autoScroll(_ctrl0, 0.6);
      _autoScroll(_ctrl1, -0.45);
      _autoScroll(_ctrl2, 0.55);
    });
  }

  void _autoScroll(ScrollController ctrl, double step) {
    if (!ctrl.hasClients) return;
    final max = ctrl.position.maxScrollExtent;
    if (max <= 0) return;
    var next = ctrl.offset + step;
    if (step > 0 && next >= max) next = 0;
    if (step < 0 && next <= 0) next = max;
    ctrl.jumpTo(next.clamp(0.0, max));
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
        break;
      case 3:
        Navigator.pushReplacementNamed(context, '/client-profile');
        break;
    }
  }

  Future<void> _loadGallery() async {
    try {
      await context.read<GalleryProvider>().fetchGallery();
    } catch (e) {
      if (!mounted) return;
      final t = context.read<LanguageProvider>().t;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Ошибка загрузки галереи: {error}', {'error': '$e'}))),
      );
    }
  }

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http')) return url;
    return '${ApiConfig.socketUrl}$url';
  }

  Widget _safeImage(String? rawUrl, {BoxFit fit = BoxFit.cover, double? height}) {
    final url = _resolveUrl(rawUrl);
    if (url.isEmpty) {
      return Container(
        height: height,
        color: AppTheme.sitePaper,
        alignment: Alignment.center,
        child: const Icon(Icons.broken_image_outlined, color: AppTheme.siteMuted),
      );
    }
    return Image.network(
      url,
      fit: fit,
      height: height,
      gaplessPlayback: true,
      errorBuilder: (context, _, __) => Container(
        height: height,
        color: AppTheme.sitePaper,
        alignment: Alignment.center,
        child: const Icon(Icons.broken_image_outlined, color: AppTheme.siteMuted),
      ),
    );
  }

  void _openPhoto(BuildContext context, GalleryPhoto photo) {
    final t = context.read<LanguageProvider>().t;
    _scrollTimer?.cancel();
    showDialog(
      context: context,
      barrierColor: Colors.black.withValues(alpha: 0.92),
      builder: (ctx) => Dialog(
        backgroundColor: Colors.transparent,
        insetPadding: const EdgeInsets.all(12),
        child: Stack(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(24),
              child: InteractiveViewer(
                minScale: 0.5,
                maxScale: 4.0,
                child: _safeImage(photo.url, fit: BoxFit.contain),
              ),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: Container(
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.bottomCenter,
                    end: Alignment.topCenter,
                    colors: [Colors.black.withValues(alpha: 0.85), Colors.transparent],
                  ),
                  borderRadius: const BorderRadius.vertical(bottom: Radius.circular(24)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (photo.studioName != null && photo.studioName!.isNotEmpty)
                      Row(
                        children: [
                          const Icon(Icons.storefront_outlined, color: AppTheme.siteAccent, size: 16),
                          const SizedBox(width: 6),
                          Text(
                            photo.studioName!,
                            style: const TextStyle(
                              color: AppTheme.siteAccent,
                              fontWeight: FontWeight.w700,
                              fontSize: 14,
                            ),
                          ),
                        ],
                      ),
                    const SizedBox(height: 4),
                    Text(
                      t('Тапните дважды чтобы увеличить'),
                      style: TextStyle(color: Colors.white.withValues(alpha: 0.6), fontSize: 11),
                    ),
                  ],
                ),
              ),
            ),
            Positioned(
              right: 8,
              top: 8,
              child: IconButton(
                onPressed: () {
                  Navigator.pop(ctx);
                  _startAutoScroll();
                },
                icon: Container(
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.5),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.close, color: Colors.white, size: 20),
                ),
              ),
            ),
          ],
        ),
      ),
    ).then((_) => _startAutoScroll());
  }

  Future<void> _toggleFavorite(GalleryPhoto photo) async {
    final t = context.read<LanguageProvider>().t;
    final slug = photo.diskSlug ?? 'public-disk';
    try {
      await context.read<GalleryProvider>().toggleFavorite(
        slug: slug,
        photoId: photo.id,
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(t('Не удалось обновить избранное: {error}', {'error': '$e'})),
        ),
      );
    }
  }

  List<GalleryPhoto> _cycleList(List<GalleryPhoto> src, int times) {
    final out = <GalleryPhoto>[];
    for (var i = 0; i < times; i++) {
      out.addAll(src);
    }
    return out;
  }

  Widget _buildColumn(List<GalleryPhoto> photos, ScrollController ctrl, {double tilt = 0.0}) {
    if (photos.isEmpty) return const SizedBox.shrink();
    final extended = _cycleList(photos, 6);
    return Transform.rotate(
      angle: tilt * (pi / 180),
      child: SizedBox(
        width: MediaQuery.of(context).size.width / 3.4,
        child: ListView.builder(
          controller: ctrl,
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsets.symmetric(horizontal: 4),
          itemCount: extended.length,
          itemBuilder: (context, index) {
            final photo = extended[index];
            final h = 140.0 + (index % 5) * 28;
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: GestureDetector(
                onTap: () => _openPhoto(context, photo),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(14),
                  child: Stack(
                    children: [
                      _safeImage(photo.url, height: h),
                      Positioned(
                        right: 6,
                        top: 6,
                        child: Material(
                          color: Colors.transparent,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(999),
                            onTap: () => _toggleFavorite(photo),
                            child: Container(
                              width: 30,
                              height: 30,
                              decoration: BoxDecoration(
                                color: Colors.black.withValues(alpha: 0.4),
                                shape: BoxShape.circle,
                              ),
                              child: Icon(
                                photo.isFavorite ? Icons.favorite : Icons.favorite_border,
                                color: photo.isFavorite ? AppTheme.siteAccent : Colors.white,
                                size: 15,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<GalleryProvider>();
    final photos = provider.photos;
    final t = context.watch<LanguageProvider>().t;

    final col0 = <GalleryPhoto>[];
    final col1 = <GalleryPhoto>[];
    final col2 = <GalleryPhoto>[];
    for (var i = 0; i < photos.length; i++) {
      if (i % 3 == 0) {
        col0.add(photos[i]);
      } else if (i % 3 == 1) {
        col1.add(photos[i]);
      } else {
        col2.add(photos[i]);
      }
    }

    return Scaffold(
      extendBodyBehindAppBar: true,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        title: Text(t('Галерея')),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
      ),
      body: Stack(
        fit: StackFit.expand,
        children: [
          SiteBackground(child: const SizedBox.expand()),
          if (provider.isLoading)
            const Center(child: CircularProgressIndicator())
          else if (photos.isEmpty)
            Center(child: Text(t('Пока нет загруженных фотографий.')))
          else
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildColumn(col0, _ctrl0, tilt: -3.5),
                _buildColumn(col1, _ctrl1, tilt: 0),
                _buildColumn(col2, _ctrl2, tilt: 3.5),
              ],
            ),
          // Gradient overlay at top for text readability
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: Container(
              height: 140,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    AppTheme.siteBg.withValues(alpha: 0.95),
                    AppTheme.siteBg.withValues(alpha: 0.0),
                  ],
                ),
              ),
            ),
          ),
          // Bottom gradient
          Positioned(
            bottom: 0,
            left: 0,
            right: 0,
            child: Container(
              height: 100,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.bottomCenter,
                  end: Alignment.topCenter,
                  colors: [
                    AppTheme.siteBg.withValues(alpha: 0.9),
                    AppTheme.siteBg.withValues(alpha: 0.0),
                  ],
                ),
              ),
            ),
          ),
        ],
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
