import 'package:flutter/material.dart';
import '../models/studio_model.dart';
import '../models/user_model.dart';
import '../services/studio_service.dart';

class StudioProvider with ChangeNotifier {
  final StudioService _studioService = StudioService();
  List<Studio> _studios = [];
  List<dynamic> _availability = [];
  List<String> _cities = [];
  Studio? _myStudio;
  bool _isLoading = false;

  List<Studio> get studios => _studios;
  List<dynamic> get availability => _availability;
  List<String> get cities => _cities;
  Studio? get myStudio => _myStudio;
  bool get isLoading => _isLoading;

  Future<void> fetchStudios() async {
    _isLoading = true;
    notifyListeners();
    try {
      _studios = await _studioService.fetchStudios();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> fetchMyStudio(String token) async {
    _isLoading = true;
    notifyListeners();
    try {
      _myStudio = await _studioService.fetchMyStudio(token);
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> saveStudio(String token, Map<String, dynamic> data) async {
    _isLoading = true;
    notifyListeners();
    try {
      if (_myStudio == null) {
        _myStudio = await _studioService.createStudio(token, data);
      } else {
        _myStudio = await _studioService.updateStudio(
          token,
          _myStudio!.id,
          data,
        );
      }
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> fetchCities() async {
    _cities = await _studioService.fetchCities();
    notifyListeners();
  }

  Future<void> fetchAvailability({
    required String date,
    required String serviceName,
    String? city,
  }) async {
    _isLoading = true;
    notifyListeners();
    try {
      _availability = await _studioService.getAvailability(
        date: date,
        serviceName: serviceName,
        city: city,
      );
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<List<User>> fetchAvailablePhotographers({
    required String studioId,
    required String serviceId,
    required String date,
    required String startTime,
  }) {
    return _studioService.getAvailablePhotographers(
      studioId: studioId,
      serviceId: serviceId,
      date: date,
      startTime: startTime,
    );
  }

  void clearAvailability() {
    _availability = [];
    notifyListeners();
  }
}
