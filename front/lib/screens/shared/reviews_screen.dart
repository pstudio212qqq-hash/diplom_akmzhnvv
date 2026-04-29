import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../models/review_model.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../services/review_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';

/// Универсальный экран отзывов:
/// - клиент / гость: список published отзывов студии (read-only).
/// - manager / director / photographer: входящие отзывы + публикация / снятие.
class ReviewsScreen extends StatefulWidget {
  final String? studioId;
  const ReviewsScreen({super.key, this.studioId});

  @override
  State<ReviewsScreen> createState() => _ReviewsScreenState();
}

class _ReviewsScreenState extends State<ReviewsScreen> {
  final ReviewService _service = ReviewService();
  bool _loading = true;
  String? _error;
  List<Review> _reviews = [];

  bool get _isModerator {
    final role = context.read<AuthProvider>().role ?? '';
    return role == 'director' ||
        role == 'manager' ||
        role == 'photographer' ||
        role == 'superadmin';
  }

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
      final data = _isModerator
          ? await _service.fetchAll()
          : await _service.fetchPublic(studioId: widget.studioId);
      if (!mounted) return;
      setState(() {
        _reviews = data;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _togglePublish(Review review) async {
    final t = context.read<LanguageProvider>().t;
    try {
      final newVal = await _service.togglePublish(review.id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            newVal ? t('Отзыв опубликован') : t('Отзыв скрыт'),
          ),
          backgroundColor: AppTheme.siteAccent,
        ),
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(t('Ошибка: {error}', {'error': '$e'})),
          backgroundColor: AppTheme.siteDanger,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;
    return Scaffold(
      appBar: AppBar(
        title: Text(t('Отзывы')),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 16),
            child: LanguageToggle(compact: true),
          ),
        ],
      ),
      body: SiteBackground(
        child: RefreshIndicator(
          onRefresh: _load,
          child: _buildBody(t),
        ),
      ),
    );
  }

  Widget _buildBody(String Function(String, [Map<String, String>?]) t) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: GlassCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline,
                  color: AppTheme.siteDanger, size: 48),
              const SizedBox(height: 12),
              Text(t('Не удалось загрузить отзывы')),
              const SizedBox(height: 12),
              GoldButton(
                label: t('Повторить'),
                fullWidth: false,
                onPressed: _load,
              ),
            ],
          ),
        ),
      );
    }
    if (_reviews.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 48),
          Center(
            child: GlassCard(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.star_border_rounded,
                      size: 56, color: AppTheme.siteAccent),
                  const SizedBox(height: 12),
                  Text(
                    _isModerator
                        ? t('Пока нет отзывов от клиентов')
                        : t('Здесь появятся отзывы клиентов'),
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
      itemCount: _reviews.length,
      itemBuilder: (context, index) {
        final review = _reviews[index];
        return FadeSlideIn(
          delay: Duration(milliseconds: 50 * (index % 6)),
          child: _ReviewCard(
            review: review,
            isModerator: _isModerator,
            onTogglePublish: () => _togglePublish(review),
          ),
        );
      },
    );
  }
}

class _ReviewCard extends StatelessWidget {
  final Review review;
  final bool isModerator;
  final VoidCallback onTogglePublish;
  const _ReviewCard({
    required this.review,
    required this.isModerator,
    required this.onTogglePublish,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;
    final dateText = review.createdAt != null
        ? DateFormat('d MMM y, HH:mm', 'ru_RU').format(review.createdAt!)
        : '';
    final author = (review.clientName?.trim().isNotEmpty ?? false)
        ? review.clientName!
        : t('Клиент');
    final type = review.reviewType == 'photographer'
        ? t('Фотограф')
        : t('Студия');

    return GlassCard(
      margin: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                backgroundColor: AppTheme.siteAccent.withValues(alpha: 0.18),
                child: Text(
                  author.substring(0, 1).toUpperCase(),
                  style: const TextStyle(
                    color: AppTheme.siteAccent,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      author,
                      style: const TextStyle(
                        color: AppTheme.siteInk,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '$type${review.photographerName != null ? ' · ${review.photographerName}' : ''}',
                      style: const TextStyle(
                        color: AppTheme.siteMuted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              _Stars(rating: review.rating),
            ],
          ),
          if ((review.text ?? '').trim().isNotEmpty) ...[
            const SizedBox(height: 12),
            Text(
              review.text!,
              style: const TextStyle(
                color: AppTheme.siteInk,
                height: 1.4,
              ),
            ),
          ],
          if (dateText.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              dateText,
              style: const TextStyle(
                color: AppTheme.siteMuted,
                fontSize: 11,
              ),
            ),
          ],
          if (isModerator) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: review.isPublished
                        ? AppTheme.siteAccent.withValues(alpha: 0.18)
                        : AppTheme.siteMuted.withValues(alpha: 0.18),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    review.isPublished
                        ? t('Опубликован')
                        : t('На модерации'),
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: review.isPublished
                          ? AppTheme.siteAccent
                          : AppTheme.siteMuted,
                    ),
                  ),
                ),
                const Spacer(),
                TextButton.icon(
                  onPressed: onTogglePublish,
                  icon: Icon(
                    review.isPublished
                        ? Icons.visibility_off_outlined
                        : Icons.visibility_outlined,
                    size: 18,
                    color: AppTheme.siteAccent,
                  ),
                  label: Text(
                    review.isPublished ? t('Скрыть') : t('Опубликовать'),
                    style: const TextStyle(color: AppTheme.siteAccent),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _Stars extends StatelessWidget {
  final int rating;
  const _Stars({required this.rating});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: List.generate(5, (i) {
        final filled = i < rating;
        return Icon(
          filled ? Icons.star_rounded : Icons.star_border_rounded,
          color: AppTheme.siteAccent,
          size: 18,
        );
      }),
    );
  }
}
