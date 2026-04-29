import 'package:flutter/material.dart';
import '../models/gallery_model.dart';
import '../services/gallery_service.dart';

class GalleryProvider with ChangeNotifier {
  final GalleryService _galleryService = GalleryService();
  List<GalleryPhoto> _photos = [];
  List<GalleryPhoto> _myPhotos = [];
  bool _isLoading = false;

  List<GalleryPhoto> get photos => _photos;
  List<GalleryPhoto> get myPhotos => _myPhotos;
  bool get isLoading => _isLoading;

  Future<void> fetchGallery() async {
    _isLoading = true;
    notifyListeners();
    try {
      _photos = await _galleryService.fetchGallery();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> fetchMyGallery(String token) async {
    _isLoading = true;
    notifyListeners();
    try {
      _myPhotos = await _galleryService.fetchMyGallery(token);
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> uploadPhoto(
    String token,
    List<int> bytes,
    String filename,
  ) async {
    _isLoading = true;
    notifyListeners();
    try {
      final uploaded = await _galleryService.uploadPhoto(
        token,
        bytes,
        filename,
      );
      _myPhotos = [uploaded, ..._myPhotos];
      _photos = [uploaded, ..._photos];
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> deletePhoto(String token, String photoId) async {
    await _galleryService.deletePhoto(token, photoId);
    _myPhotos = _myPhotos.where((p) => p.id != photoId).toList();
    _photos = _photos.where((p) => p.id != photoId).toList();
    notifyListeners();
  }

  Future<void> toggleFavorite({
    required String slug,
    required String photoId,
  }) async {
    final photoIndex = _photos.indexWhere((p) => p.id == photoId);
    if (photoIndex == -1) return;

    final current = _photos[photoIndex];
    final optimisticValue = !current.isFavorite;

    _photos[photoIndex] = GalleryPhoto(
      id: current.id,
      studioId: current.studioId,
      uploaderId: current.uploaderId,
      url: current.url,
      studioName: current.studioName,
      originalName: current.originalName,
      contentType: current.contentType,
      createdAt: current.createdAt,
      isFavorite: optimisticValue,
      diskSlug: current.diskSlug,
    );
    notifyListeners();

    try {
      final serverValue = await _galleryService.toggleFavorite(
        slug: slug,
        photoId: photoId,
      );

      final fresh = _photos[photoIndex];
      _photos[photoIndex] = GalleryPhoto(
        id: fresh.id,
        studioId: fresh.studioId,
        uploaderId: fresh.uploaderId,
        url: fresh.url,
        studioName: fresh.studioName,
        originalName: fresh.originalName,
        contentType: fresh.contentType,
        createdAt: fresh.createdAt,
        isFavorite: serverValue,
        diskSlug: fresh.diskSlug,
      );
      notifyListeners();
    } catch (_) {
      final fresh = _photos[photoIndex];
      _photos[photoIndex] = GalleryPhoto(
        id: fresh.id,
        studioId: fresh.studioId,
        uploaderId: fresh.uploaderId,
        url: fresh.url,
        studioName: fresh.studioName,
        originalName: fresh.originalName,
        contentType: fresh.contentType,
        createdAt: fresh.createdAt,
        isFavorite: current.isFavorite,
        diskSlug: fresh.diskSlug,
      );
      notifyListeners();
      rethrow;
    }
  }
}
