class ChatMessage {
  final String? id;
  final String senderId;
  final String? senderName;
  final String text;
  final DateTime createdAt;
  final bool isRead;

  ChatMessage({
    this.id,
    required this.senderId,
    this.senderName,
    required this.text,
    required this.createdAt,
    this.isRead = false,
  });

  factory ChatMessage.fromJson(Map<String, dynamic> json) {
    final created = json['createdAt'];
    DateTime parsed;
    if (created is String) {
      parsed = DateTime.tryParse(created)?.toLocal() ?? DateTime.now();
    } else {
      parsed = DateTime.now();
    }
    return ChatMessage(
      id: json['_id']?.toString() ?? json['id']?.toString(),
      senderId: (json['senderId'] ?? '').toString(),
      senderName: json['senderName']?.toString(),
      text: (json['text'] ?? '').toString(),
      createdAt: parsed,
      isRead: json['isRead'] == true,
    );
  }
}
