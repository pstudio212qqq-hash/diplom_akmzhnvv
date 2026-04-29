import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../models/review_model.dart';
import '../../providers/language_provider.dart';
import '../../services/review_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/language_toggle.dart';
import '../../widgets/midnight_ui.dart';

/// Витрина публичных отзывов студии (только опубликованные).
/// Доступна клиентам и гостям — без модерации, только красивый просмотр.
class StudioReviewsScreen extends StatefulWidget {
  final String? studioId;
  const StudioReviewsScreen({super.key, this.studioId});

  @override
  State<StudioReviewsScreen> createState() => _StudioReviewsScreenState();
}

class _StudioReviewsScreenState extends State<StudioReviewsScreen> {
  final ReviewService _service = ReviewService();
  bool _loading = true;
  String? _error;
  List<Review> _reviews = [];
  String _searchQuery = '';

  List<Review> get _filteredReviews {
    if (_searchQuery.trim().isEmpty) return _reviews;
    final q = _searchQuery.toLowerCase();
    return _reviews.where((r) {
      final studio = (r.studioName ?? '').toLowerCase();
      final author = (r.clientName ?? '').toLowerCase();
      final text = (r.text ?? '').toLowerCase();
      return studio.contains(q) || author.contains(q) || text.contains(q);
    }).toList();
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
      final data = await _service.fetchPublic(studioId: widget.studioId);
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

  double get _avgRating {
    if (_reviews.isEmpty) return 0;
    final sum = _reviews.fold<int>(0, (s, r) => s + r.rating);
    return sum / _reviews.length;
  }

  Map<int, int> get _ratingDistribution {
    final map = <int, int>{};
    for (final r in _reviews) {
      map[r.rating] = (map[r.rating] ?? 0) + 1;
    }
    return map;
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;

    return Scaffold(
      appBar: AppBar(
        title: SizedBox(
          height: 40,
          child: TextField(
            onChanged: (v) => setState(() => _searchQuery = v),
            style: const TextStyle(color: AppTheme.siteInk, fontSize: 14),
            decoration: InputDecoration(
              hintText: t('Поиск по студии, автору…'),
              hintStyle: const TextStyle(color: AppTheme.siteMuted, fontSize: 13),
              filled: true,
              fillColor: AppTheme.sitePaper,
              contentPadding: const EdgeInsets.symmetric(horizontal: 12),
              prefixIcon: const Icon(Icons.search, size: 18, color: AppTheme.siteMuted),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide.none,
              ),
            ),
          ),
        ),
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
      return ListView(
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 48),
          Center(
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
          ),
        ],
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
                    t('Пока нет опубликованных отзывов'),
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
      children: [
        _buildStatsHeader(t),
        const SizedBox(height: 20),
        if (_filteredReviews.isEmpty && _searchQuery.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 32),
            child: Center(
              child: Text(
                t('Ничего не найдено'),
                style: const TextStyle(color: AppTheme.siteMuted),
              ),
            ),
          )
        else
          ..._filteredReviews.asMap().entries.map((entry) {
            final index = entry.key;
            final review = entry.value;
            return FadeSlideIn(
              delay: Duration(milliseconds: (55 * (index % 7)).toInt()),
              child: _ReviewCard(review: review),
            );
          }),
      ],
    );
  }

  Widget _buildStatsHeader(String Function(String, [Map<String, String>?]) t) {
    final avg = _avgRating;
    final dist = _ratingDistribution;
    final total = _reviews.length;
    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 72,
                height: 72,
                decoration: BoxDecoration(
                  color: AppTheme.siteAccent.withValues(alpha: 0.18),
                  borderRadius: BorderRadius.circular(16),
                ),
                alignment: Alignment.center,
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      avg.toStringAsFixed(1),
                      style: const TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.siteAccent,
                      ),
                    ),
                    _Stars(rating: avg.round(), size: 14),
                  ],
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      t('Рейтинг студии'),
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: AppTheme.siteInk,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      t('Всего отзывов: {count}', {'count': '$total'}),
                      style: const TextStyle(
                        color: AppTheme.siteMuted,
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 8),
                    ...List.generate(5, (i) {
                      final star = 5 - i;
                      final count = dist[star] ?? 0;
                      final pct = total > 0 ? count / total : 0.0;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 3),
                        child: Row(
                          children: [
                            Text(
                              '$star',
                              style: const TextStyle(
                                fontSize: 11,
                                color: AppTheme.siteMuted,
                              ),
                            ),
                            const SizedBox(width: 4),
                            const Icon(Icons.star_rounded,
                                size: 11, color: AppTheme.siteMuted),
                            const SizedBox(width: 8),
                            Expanded(
                              child: LinearProgressIndicator(
                                value: pct,
                                minHeight: 4,
                                backgroundColor:
                                    AppTheme.siteMuted.withValues(alpha: 0.15),
                                valueColor: const AlwaysStoppedAnimation(
                                    AppTheme.siteAccent),
                                borderRadius: BorderRadius.circular(999),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              '$count',
                              style: const TextStyle(
                                fontSize: 11,
                                color: AppTheme.siteMuted,
                              ),
                            ),
                          ],
                        ),
                      );
                    }),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ReviewCard extends StatelessWidget {
  final Review review;
  const _ReviewCard({required this.review});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;
    final dateText = review.createdAt != null
        ? DateFormat('d MMM y', 'ru_RU').format(review.createdAt!)
        : '';
    final author = (review.clientName?.trim().isNotEmpty ?? false)
        ? review.clientName!
        : t('Клиент');
    final isPhoto = review.reviewType == 'photographer';
    final typeLabel = isPhoto ? t('Фотограф') : t('Студия');
    final typeIcon = isPhoto ? Icons.person_outline_rounded : Icons.home_work_outlined;
    final typeColor = isPhoto ? const Color(0xFF6C8EFF) : AppTheme.siteAccent;
    final detailName = isPhoto
        ? review.photographerName
        : review.studioName;

    return GlassCard(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Category badge strip
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: typeColor.withValues(alpha: 0.08),
              borderRadius: const BorderRadius.vertical(top: Radius.circular(12)),
              border: Border(
                bottom: BorderSide(color: typeColor.withValues(alpha: 0.15)),
              ),
            ),
            child: Row(
              children: [
                Icon(typeIcon, size: 14, color: typeColor),
                const SizedBox(width: 6),
                Text(
                  typeLabel,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: typeColor,
                    letterSpacing: 0.4,
                  ),
                ),
                if (detailName != null) ...[
                  const SizedBox(width: 6),
                  Text('·',
                      style: TextStyle(color: typeColor.withValues(alpha: 0.5))),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      detailName,
                      style: TextStyle(
                        fontSize: 12,
                        color: typeColor.withValues(alpha: 0.85),
                        fontWeight: FontWeight.w500,
                      ),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
                const Spacer(),
                _Stars(rating: review.rating, size: 14),
              ],
            ),
          ),
          // Body
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 18,
                      backgroundColor: AppTheme.siteAccent.withValues(alpha: 0.15),
                      child: Text(
                        author.substring(0, 1).toUpperCase(),
                        style: const TextStyle(
                          color: AppTheme.siteAccent,
                          fontWeight: FontWeight.bold,
                          fontSize: 14,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        author,
                        style: const TextStyle(
                          color: AppTheme.siteInk,
                          fontWeight: FontWeight.w600,
                          fontSize: 14,
                        ),
                      ),
                    ),
                    if (dateText.isNotEmpty)
                      Text(
                        dateText,
                        style: const TextStyle(
                          color: AppTheme.siteMuted,
                          fontSize: 11,
                        ),
                      ),
                  ],
                ),
                if ((review.text ?? '').trim().isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text(
                    review.text!,
                    style: const TextStyle(
                      color: AppTheme.siteInk,
                      height: 1.45,
                      fontSize: 14,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Stars extends StatelessWidget {
  final int rating;
  final double size;
  const _Stars({required this.rating, this.size = 18});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: List.generate(5, (i) {
        final filled = i < rating;
        return Icon(
          filled ? Icons.star_rounded : Icons.star_border_rounded,
          color: AppTheme.siteAccent,
          size: size,
        );
      }),
    );
  }
}
