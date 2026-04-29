import '../config/api_config.dart';
import '../models/chat_message.dart';
import 'api_service.dart';

class ChatService {
  final ApiService _api = ApiService();

  Future<List<ChatMessage>> fetchMessages(String orderId) async {
    final res = await _api.get('/chat/$orderId');
    final data = res.data;
    if (data is List) {
      return data
          .whereType<Map>()
          .map((e) => ChatMessage.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    }
    return <ChatMessage>[];
  }

  Future<void> markAsRead(String orderId) async {
    await _api.post('/chat/$orderId/read');
  }

  Future<int> clearChat(String orderId) async {
    final res = await _api.delete('/chat/$orderId');
    final data = res.data;
    if (data is Map && data['deleted'] is num) {
      return (data['deleted'] as num).toInt();
    }
    return 0;
  }

  Future<Map<String, int>> fetchUnreadCounts() async {
    try {
      final res = await _api.get('/chat/unread/counts');
      final data = res.data;
      if (data is Map) {
        return data.map((k, v) => MapEntry(k.toString(), (v as num).toInt()));
      }
    } catch (_) {}
    return <String, int>{};
  }

  /// Build a websocket URI for the realtime channel of the given order.
  Uri buildWsUri({required String orderId, required String userId}) {
    final base = Uri.parse(ApiConfig.baseUrl);
    final scheme = base.scheme == 'https' ? 'wss' : 'ws';
    final basePath = base.path.endsWith('/')
        ? base.path.substring(0, base.path.length - 1)
        : base.path;
    return Uri(
      scheme: scheme,
      host: base.host,
      port: base.hasPort ? base.port : null,
      path: '$basePath/chat/ws/$orderId/$userId',
    );
  }
}
