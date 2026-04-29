class Studio {
  final String id;
  final String? ownerId;
  final String name;
  final String city;
  final String address;
  final String description;
  final String? phone;
  final String? email;
  final List<String> photos;
  final String workdayStart;
  final String workdayEnd;
  final int slotStepMinutes;
  final List<dynamic> services;

  Studio({
    required this.id,
    this.ownerId,
    required this.name,
    required this.city,
    required this.address,
    required this.description,
    this.phone,
    this.email,
    this.photos = const [],
    this.workdayStart = '09:00',
    this.workdayEnd = '20:00',
    this.slotStepMinutes = 30,
    this.services = const [],
  });

  factory Studio.fromJson(Map<String, dynamic> json) {
    return Studio(
      id: json['_id'],
      ownerId: json['ownerId'],
      name: json['name'] ?? '',
      city: json['city'] ?? '',
      address: json['address'] ?? '',
      description: json['description'] ?? '',
      phone: json['phone'],
      email: json['email'],
      photos: (json['photos'] as List?)?.map((item) => item.toString()).toList() ?? [],
      workdayStart: json['workdayStart'] ?? '09:00',
      workdayEnd: json['workdayEnd'] ?? '20:00',
      slotStepMinutes: json['slotStepMinutes'] ?? 30,
      services: json['services'] as List? ?? const [],
    );
  }
}
