import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';
import '../models/studio_model.dart';
import '../models/user_model.dart';

class StudioService {
  Future<List<Studio>> fetchStudios() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/studios'),
      headers: {'Content-Type': 'application/json'},
    );

    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((json) => Studio.fromJson(json)).toList();
    }
    throw Exception('Failed to load studios: ${response.body}');
  }

  Future<Studio?> fetchMyStudio(String token) async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/studios/mine'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );

    if (response.statusCode == 200) {
      return Studio.fromJson(jsonDecode(response.body));
    }

    if (response.statusCode == 404) {
      return null;
    }

    throw Exception('Failed to load studio: ${response.body}');
  }

  Future<Studio> createStudio(String token, Map<String, dynamic> data) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/studios'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode(data),
    );

    if (response.statusCode == 201) {
      return Studio.fromJson(jsonDecode(response.body));
    }

    throw Exception('Failed to create studio: ${response.body}');
  }

  Future<Studio> updateStudio(
    String token,
    String studioId,
    Map<String, dynamic> data,
  ) async {
    final response = await http.put(
      Uri.parse('${ApiConfig.baseUrl}/studios/$studioId'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode(data),
    );

    if (response.statusCode == 200) {
      return Studio.fromJson(jsonDecode(response.body));
    }

    throw Exception('Failed to update studio: ${response.body}');
  }

  Future<List<String>> fetchCities() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/studios/cities'),
      headers: {'Content-Type': 'application/json'},
    );
    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((e) => e.toString()).toList();
    }
    return [];
  }

  Future<List<dynamic>> getAvailability({
    required String date,
    required String serviceName,
    String? city,
  }) async {
    final params = <String, String>{
      'date': date,
      'serviceName': serviceName,
    };
    if (city != null && city.isNotEmpty) params['city'] = city;
    final uri = Uri.parse('${ApiConfig.baseUrl}/studios/availability')
        .replace(queryParameters: params);

    final response = await http.get(
      uri,
      headers: {'Content-Type': 'application/json'},
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body) as List<dynamic>;
    }

    throw Exception('Failed to load availability: ${response.body}');
  }

  Future<List<User>> getAvailablePhotographers({
    required String studioId,
    required String serviceId,
    required String date,
    required String startTime,
  }) async {
    final uri = Uri.parse(
      '${ApiConfig.baseUrl}/studios/$studioId/available-photographers',
    ).replace(
      queryParameters: {
        'serviceId': serviceId,
        'date': date,
        'startTime': startTime,
      },
    );

    final response = await http.get(
      uri,
      headers: {'Content-Type': 'application/json'},
    );

    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((json) => User.fromJson(json)).toList();
    }

    throw Exception('Failed to load photographers: ${response.body}');
  }
}
