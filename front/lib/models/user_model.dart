class User {
  final String id;
  final String name;
  final String email;
  final String role;
  final String? phone;
  final bool isActive;
  final String? studioId;
  final String? availabilityStatus;

  User({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    this.phone,
    this.isActive = true,
    this.studioId,
    this.availabilityStatus,
  });

  static String _parseId(dynamic value) {
    if (value is String) return value;
    if (value is Map && value['\$oid'] is String) return value['\$oid'];
    return '';
  }

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: _parseId(json['_id'] ?? json['id']),
      name: (json['name'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      role: (json['role'] ?? 'photographer').toString(),
      phone: json['phone'],
      isActive: json['isActive'] ?? true,
      studioId: json['studioId'],
      availabilityStatus: json['availabilityStatus'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': id,
      'name': name,
      'email': email,
      'role': role,
      'phone': phone,
      'isActive': isActive,
      'studioId': studioId,
      'availabilityStatus': availabilityStatus,
    };
  }
}
