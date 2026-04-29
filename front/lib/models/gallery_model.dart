class GalleryPhoto {
  final String id;
  final String? studioId;
  final String? uploaderId;
  final String? url;
  final String? studioName;
  final String? originalName;
  final String? contentType;
  final String? createdAt;
  final bool isFavorite;
  final String? diskSlug;

  GalleryPhoto({
    required this.id,
    this.studioId,
    this.uploaderId,
    this.url,
    this.studioName,
    this.originalName,
    this.contentType,
    this.createdAt,
    this.isFavorite = false,
    this.diskSlug,
  });

  factory GalleryPhoto.fromJson(Map<String, dynamic> json) {
    return GalleryPhoto(
      id: json['_id'],
      studioId: json['studioId'],
      uploaderId: json['uploaderId'],
      url: json['url'],
      studioName: json['studioName'],
      originalName: json['originalName'],
      contentType: json['contentType'],
      createdAt: json['createdAt']?.toString(),
      isFavorite: json['isFavorite'] == true,
      diskSlug: json['diskSlug']?.toString(),
    );
  }
}
