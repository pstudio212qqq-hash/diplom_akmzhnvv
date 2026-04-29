class Service {
  final String id;
  final String? studioId;
  final String name;
  final String description;
  final double price;
  final int duration; // в минутах
  final List<String> photographerIds;
  final bool isActive;

  Service({
    required this.id,
    this.studioId,
    required this.name,
    required this.description,
    required this.price,
    required this.duration,
    this.photographerIds = const [],
    this.isActive = true,
  });

  factory Service.fromJson(Map<String, dynamic> json) {
    final photographers = (json['photographerIds'] as List?)
            ?.map((item) => item.toString())
            .toList() ??
        [];
    return Service(
      id: json['_id'],
      studioId: json['studioId'],
      name: json['name'],
      description: json['description'] ?? '',
      price: (json['price'] as num).toDouble(),
      duration: json['duration'] as int,
      photographerIds: photographers,
      isActive: json['isActive'] ?? true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'studioId': studioId,
      'name': name,
      'description': description,
      'price': price,
      'duration': duration,
      'photographerIds': photographerIds,
      'isActive': isActive,
    };
  }
}
