import '../models/review_model.dart';
import 'api_service.dart';

class ReviewService {
  final ApiService _api = ApiService();

  Future<List<Review>> fetchPublic({String? studioId}) async {
    final query = studioId != null ? '?studioId=$studioId' : '';
    final res = await _api.get('/reviews/public$query');
    final data = res.data;
    if (data is List) {
      return data
          .whereType<Map>()
          .map((e) => Review.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    }
    return <Review>[];
  }

  /// For director / manager / photographer.
  Future<List<Review>> fetchAll() async {
    final res = await _api.get('/reviews');
    final data = res.data;
    if (data is List) {
      return data
          .whereType<Map>()
          .map((e) => Review.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    }
    return <Review>[];
  }

  Future<bool> togglePublish(String reviewId) async {
    final res = await _api.patch('/reviews/$reviewId/publish');
    final data = res.data;
    if (data is Map && data['isPublished'] is bool) {
      return data['isPublished'] as bool;
    }
    return false;
  }
}
