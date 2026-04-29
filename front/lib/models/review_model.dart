class Review {
  final String id;
  final String? clientName;
  final String? text;
  final int rating;
  final String? reviewType; // 'studio' | 'photographer'
  final String? photographerName;
  final String? studioName;
  final String? diskTitle;
  final String? diskSlug;
  final bool isPublished;
  final DateTime? createdAt;

  Review({
    required this.id,
    this.clientName,
    this.text,
    required this.rating,
    this.reviewType,
    this.photographerName,
    this.studioName,
    this.diskTitle,
    this.diskSlug,
    this.isPublished = false,
    this.createdAt,
  });

  factory Review.fromJson(Map<String, dynamic> json) {
    final disk = json['disk'];
    final photographer = json['photographer'];
    final created = json['createdAt'];
    return Review(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      clientName: json['clientName']?.toString(),
      text: json['text']?.toString(),
      rating: (json['rating'] is num) ? (json['rating'] as num).toInt() : 5,
      reviewType: json['reviewType']?.toString(),
      photographerName:
          photographer is Map ? photographer['name']?.toString() : null,
      studioName: json['studioName']?.toString(),
      diskTitle: disk is Map ? disk['title']?.toString() : null,
      diskSlug: disk is Map ? disk['slug']?.toString() : null,
      isPublished: json['isPublished'] == true,
      createdAt: created is String
          ? (DateTime.tryParse(created)?.toLocal())
          : null,
    );
  }
}
