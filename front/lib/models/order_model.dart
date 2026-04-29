class PersonInfo {
  final String id;
  final String? name;
  final String? email;
  final String? phone;
  final String? role;

  PersonInfo({
    required this.id,
    this.name,
    this.email,
    this.phone,
    this.role,
  });

  factory PersonInfo.fromJson(Map<String, dynamic> json) {
    return PersonInfo(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      name: json['name']?.toString(),
      email: json['email']?.toString(),
      phone: json['phone']?.toString(),
      role: json['role']?.toString(),
    );
  }
}

class ServiceInfo {
  final String id;
  final String? name;
  final double? price;
  final int? duration;
  final String? description;

  ServiceInfo({
    required this.id,
    this.name,
    this.price,
    this.duration,
    this.description,
  });

  factory ServiceInfo.fromJson(Map<String, dynamic> json) {
    return ServiceInfo(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      name: json['name']?.toString(),
      price: (json['price'] as num?)?.toDouble(),
      duration: (json['duration'] as num?)?.toInt(),
      description: json['description']?.toString(),
    );
  }
}

class StudioInfo {
  final String id;
  final String? name;
  final String? city;
  final String? address;

  StudioInfo({
    required this.id,
    this.name,
    this.city,
    this.address,
  });

  factory StudioInfo.fromJson(Map<String, dynamic> json) {
    return StudioInfo(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      name: json['name']?.toString(),
      city: json['city']?.toString(),
      address: json['address']?.toString(),
    );
  }
}

class Order {
  final String id;
  final String studioId;
  final String serviceId;
  final String clientId;
  final String photographerId;
  final String date; // YYYY-MM-DD
  final String startTime;
  final String endTime;
  final String status;
  final String paymentStatus;
  final double price;
  final String? serviceName;
  final String? result;
  final String? comment;
  final PersonInfo? client;
  final PersonInfo? photographer;
  final ServiceInfo? service;
  final StudioInfo? studio;

  Order({
    required this.id,
    required this.studioId,
    required this.serviceId,
    required this.clientId,
    required this.photographerId,
    required this.date,
    required this.startTime,
    required this.endTime,
    required this.status,
    required this.paymentStatus,
    required this.price,
    this.serviceName,
    this.result,
    this.comment,
    this.client,
    this.photographer,
    this.service,
    this.studio,
  });

  DateTime? get dateValue => DateTime.tryParse(date);

  DateTime? get startDateTime {
    final baseDate = dateValue;
    if (baseDate == null) return null;
    if (startTime.isEmpty || !startTime.contains(':')) {
      return baseDate;
    }
    final parts = startTime.split(':');
    if (parts.length != 2) return baseDate;
    final hour = int.tryParse(parts[0]);
    final minute = int.tryParse(parts[1]);
    if (hour == null || minute == null) return baseDate;
    return DateTime(baseDate.year, baseDate.month, baseDate.day, hour, minute);
  }

  String get displayServiceName {
    return service?.name ?? serviceName ?? 'Услуга';
  }

  String get displayTimeRange {
    if (startTime.isEmpty && endTime.isEmpty) return '';
    if (endTime.isEmpty) return startTime;
    return '$startTime - $endTime';
  }

  factory Order.fromJson(Map<String, dynamic> json) {
    String? extractId(dynamic field) {
      if (field == null) return null;
      if (field is String) return field;
      if (field is Map) return field['_id'];
      return null;
    }

    return Order(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      studioId: extractId(json['studioId']) ?? '',
      serviceId: extractId(json['serviceId']) ?? '',
      clientId: extractId(json['clientId']) ?? '',
      photographerId: extractId(json['photographerId']) ?? '',
      date: json['date']?.toString() ?? '',
      startTime: json['startTime'] ?? '',
      endTime: json['endTime'] ?? '',
      status: json['status'] ?? 'waiting_payment',
      paymentStatus: json['paymentStatus'] ?? 'waiting_payment',
      price: (json['price'] as num?)?.toDouble() ?? 0.0,
      serviceName: json['serviceName'],
      result: json['result'],
      comment: json['comment'],
      client: json['client'] != null ? PersonInfo.fromJson(json['client']) : null,
      photographer: json['photographer'] != null ? PersonInfo.fromJson(json['photographer']) : null,
      service: json['service'] != null ? ServiceInfo.fromJson(json['service']) : null,
      studio: json['studio'] != null ? StudioInfo.fromJson(json['studio']) : null,
    );
  }
}
