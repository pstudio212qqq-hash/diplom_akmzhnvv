import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import '../config/api_config.dart';
import '../models/gallery_model.dart';

class GalleryService {
  Future<List<GalleryPhoto>> fetchGallery() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/gallery'),
      headers: {'Content-Type': 'application/json'},
    );

    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((json) => GalleryPhoto.fromJson(json)).toList();
    }

    throw Exception('Failed to load gallery: ${response.body}');
  }

  Future<List<GalleryPhoto>> fetchMyGallery(String token) async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/gallery/mine'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );

    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((json) => GalleryPhoto.fromJson(json)).toList();
    }

    throw Exception('Failed to load gallery: ${response.body}');
  }

  Future<GalleryPhoto> uploadPhoto(
    String token,
    List<int> bytes,
    String filename,
  ) async {
    final request = http.MultipartRequest(
      'POST',
      Uri.parse('${ApiConfig.baseUrl}/gallery'),
    );
    request.headers['Authorization'] = 'Bearer $token';
    final ext = filename.toLowerCase().split('.').last;
    final mediaType = ext == 'png' ? MediaType('image', 'png') : MediaType('image', 'jpeg');
    request.files.add(
      http.MultipartFile.fromBytes('file', bytes, filename: filename, contentType: mediaType),
    );

    final streamed = await request.send();
    final response = await http.Response.fromStream(streamed);

    if (response.statusCode == 201) {
      return GalleryPhoto.fromJson(jsonDecode(response.body));
    }

    throw Exception('Failed to upload photo: ${response.body}');
  }

  Future<void> deletePhoto(String token, String photoId) async {
    final response = await http.delete(
      Uri.parse('${ApiConfig.baseUrl}/gallery/$photoId'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
    );
    if (response.statusCode != 200 && response.statusCode != 204) {
      throw Exception('Failed to delete photo: ${response.body}');
    }
  }

  Future<bool> toggleFavorite({
    required String slug,
    required String photoId,
  }) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/disks/$slug/favorite/$photoId'),
      headers: {'Content-Type': 'application/json'},
    );

    if (response.statusCode >= 200 && response.statusCode < 300) {
      final data = jsonDecode(response.body);
      return data['isFavorite'] == true;
    }

    throw Exception('Failed to toggle favorite: ${response.body}');
  }
}
