import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/gestures.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:web_socket_channel/web_socket_channel.dart';
import 'package:web_socket_channel/status.dart' as ws_status;

import '../../models/chat_message.dart';
import '../../providers/auth_provider.dart';
import '../../providers/language_provider.dart';
import '../../services/chat_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/midnight_ui.dart';
import 'web_preview_screen.dart';

class ChatScreen extends StatefulWidget {
  final String orderId;
  final String? title;

  const ChatScreen({super.key, required this.orderId, this.title});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final ChatService _service = ChatService();
  final ScrollController _scrollController = ScrollController();
  final TextEditingController _input = TextEditingController();

  WebSocketChannel? _channel;
  StreamSubscription? _sub;

  final List<ChatMessage> _messages = [];
  String? _typingUser;
  Timer? _typingTimer;
  DateTime _lastTypingSent = DateTime.fromMillisecondsSinceEpoch(0);

  bool _loading = true;
  bool _wsConnected = false;
  String? _error;
  double _messagesOpacity = 1.0;

  String get _userId => context.read<AuthProvider>().userId ?? '';
  String get _userName => context.read<AuthProvider>().user?.name ?? '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _bootstrap());
  }

  Future<void> _bootstrap() async {
    await _loadHistory();
    _connectWs();
    _markRead();
  }

  Future<void> _loadHistory() async {
    try {
      final list = await _service.fetchMessages(widget.orderId);
      if (!mounted) return;
      setState(() {
        _messages
          ..clear()
          ..addAll(list);
        _loading = false;
      });
      _scrollToBottom(jumpFirst: true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = e.toString();
      });
    }
  }

  void _connectWs() {
    final uid = _userId;
    if (uid.isEmpty) return;
    try {
      final uri = _service.buildWsUri(orderId: widget.orderId, userId: uid);
      _channel = WebSocketChannel.connect(uri);
      _wsConnected = true;
      _sub = _channel!.stream.listen(
        _onWsData,
        onError: (_) => setState(() => _wsConnected = false),
        onDone: () => setState(() => _wsConnected = false),
        cancelOnError: false,
      );
    } catch (_) {
      _wsConnected = false;
    }
  }

  void _onWsData(dynamic raw) {
    try {
      final data = raw is String ? jsonDecode(raw) : raw;
      if (data is! Map) return;
      final type = data['type'];
      final senderId = (data['senderId'] ?? '').toString();
      if (type == 'typing') {
        if (senderId.isEmpty || senderId == _userId) return;
        final name = data['senderName']?.toString();
        setState(() => _typingUser = name);
        _typingTimer?.cancel();
        _typingTimer = Timer(const Duration(milliseconds: 2200), () {
          if (mounted) setState(() => _typingUser = null);
        });
      } else if (type == 'message') {
        final msg = ChatMessage(
          senderId: senderId,
          senderName: data['senderName']?.toString(),
          text: (data['text'] ?? '').toString(),
          createdAt: DateTime.tryParse((data['createdAt'] ?? '').toString())
                  ?.toLocal() ??
              DateTime.now(),
        );
        setState(() {
          _messages.add(msg);
          if (senderId != _userId) _typingUser = null;
        });
        _scrollToBottom();
        if (senderId != _userId) _markRead();
      }
    } catch (_) {}
  }

  Future<void> _markRead() async {
    try {
      await _service.markAsRead(widget.orderId);
    } catch (_) {}
  }

  Future<void> _confirmClearChat() async {
    final t = context.read<LanguageProvider>().t;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        title: Text(t('Очистить чат?')),
        content: Text(t('Все сообщения будут удалены. Это действие нельзя отменить.')),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(t('Отмена')),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.siteDanger,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(t('Очистить')),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await _service.clearChat(widget.orderId);
      if (!mounted) return;
      setState(() => _messagesOpacity = 0.0);
      await Future.delayed(const Duration(milliseconds: 280));
      if (!mounted) return;
      setState(() {
        _messages.clear();
        _messagesOpacity = 1.0;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Чат очищен'))),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _messagesOpacity = 1.0);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(t('Ошибка: {error}', {'error': '$e'}))),
      );
    }
  }

  void _send() {
    final text = _input.text.trim();
    if (text.isEmpty) return;
    if (_channel == null || !_wsConnected) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(context.read<LanguageProvider>().t(
            'Нет соединения с чатом. Проверьте интернет.',
          )),
          backgroundColor: AppTheme.siteDanger,
        ),
      );
      return;
    }
    final payload = {
      'type': 'message',
      'text': text,
      'senderName': _userName,
      'senderId': _userId,
    };
    try {
      _channel!.sink.add(jsonEncode(payload));
      _input.clear();
    } catch (_) {}
  }

  void _onTyping(String _) {
    final now = DateTime.now();
    if (_channel == null ||
        !_wsConnected ||
        now.difference(_lastTypingSent).inMilliseconds < 1500) {
      return;
    }
    _lastTypingSent = now;
    final payload = {
      'type': 'typing',
      'senderName': _userName,
      'senderId': _userId,
    };
    try {
      _channel!.sink.add(jsonEncode(payload));
    } catch (_) {}
  }

  void _scrollToBottom({bool jumpFirst = false}) {
    Future.delayed(const Duration(milliseconds: 80), () {
      if (!_scrollController.hasClients) return;
      final position = _scrollController.position.maxScrollExtent;
      if (jumpFirst) {
        _scrollController.jumpTo(position);
      } else {
        _scrollController.animateTo(
          position,
          duration: const Duration(milliseconds: 240),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  void dispose() {
    _typingTimer?.cancel();
    _sub?.cancel();
    _channel?.sink.close(ws_status.normalClosure);
    _scrollController.dispose();
    _input.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title ?? t('Чат заказа')),
        actions: [
          IconButton(
            tooltip: t('Очистить чат'),
            icon: const Icon(Icons.delete_sweep_outlined),
            onPressed: _confirmClearChat,
          ),
        ],
      ),
      body: SiteBackground(
        child: SafeArea(
          child: Column(
            children: [
              Expanded(child: _buildBody(t)),
              _buildComposer(t),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBody(String Function(String, [Map<String, String>?]) t) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null && _messages.isEmpty) {
      return Center(
        child: GlassCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline,
                  color: AppTheme.siteDanger, size: 48),
              const SizedBox(height: 12),
              Text(t('Не удалось загрузить чат')),
              const SizedBox(height: 12),
              GoldButton(
                label: t('Повторить'),
                fullWidth: false,
                onPressed: () {
                  setState(() {
                    _loading = true;
                    _error = null;
                  });
                  _loadHistory();
                },
              ),
            ],
          ),
        ),
      );
    }

    return AnimatedOpacity(
      opacity: _messagesOpacity,
      duration: const Duration(milliseconds: 250),
      child: ListView.builder(
        controller: _scrollController,
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
        itemCount: _messages.length + (_typingUser != null ? 1 : 0),
        itemBuilder: (context, index) {
          if (index == _messages.length) {
            return _TypingBubble(name: _typingUser ?? '');
          }
          final msg = _messages[index];
          final mine = msg.senderId == _userId;
          return _MessageBubble(message: msg, mine: mine);
        },
      ),
    );
  }

  Widget _buildComposer(String Function(String, [Map<String, String>?]) t) {
    return ClipRRect(
      borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
      child: Container(
        decoration: BoxDecoration(
          color: AppTheme.siteGlass,
          border: Border(
            top: BorderSide(color: AppTheme.siteAccent.withValues(alpha: 0.18)),
          ),
        ),
        padding: EdgeInsets.fromLTRB(
          12,
          10,
          12,
          10 + MediaQuery.of(context).viewInsets.bottom * 0,
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              child: TextField(
                controller: _input,
                onChanged: _onTyping,
                minLines: 1,
                maxLines: 4,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => _send(),
                style: const TextStyle(color: AppTheme.siteInk),
                decoration: InputDecoration(
                  hintText: t('Напишите сообщение…'),
                  hintStyle: const TextStyle(color: AppTheme.siteMuted),
                  filled: true,
                  fillColor: AppTheme.siteBg.withValues(alpha: 0.4),
                  contentPadding: const EdgeInsets.symmetric(
                      horizontal: 14, vertical: 12),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: BorderSide(
                      color: AppTheme.siteAccent.withValues(alpha: 0.18),
                    ),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: BorderSide(
                      color: AppTheme.siteAccent.withValues(alpha: 0.18),
                    ),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: const BorderSide(
                      color: AppTheme.siteAccent,
                      width: 1.4,
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 8),
            _SendButton(onTap: _send),
          ],
        ),
      ),
    );
  }
}

class _MessageBubble extends StatelessWidget {
  final ChatMessage message;
  final bool mine;
  const _MessageBubble({required this.message, required this.mine});

  @override
  Widget build(BuildContext context) {
    final time = DateFormat('HH:mm').format(message.createdAt);
    final align = mine ? Alignment.centerRight : Alignment.centerLeft;
    final bg = mine
        ? AppTheme.siteAccent
        : AppTheme.siteGlassHover.withValues(alpha: 0.85);
    final fg = mine ? const Color(0xFF08080E) : AppTheme.siteInk;

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Align(
        alignment: align,
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxWidth: MediaQuery.of(context).size.width * 0.78,
          ),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: bg,
              borderRadius: BorderRadius.only(
                topLeft: const Radius.circular(18),
                topRight: const Radius.circular(18),
                bottomLeft: Radius.circular(mine ? 18 : 4),
                bottomRight: Radius.circular(mine ? 4 : 18),
              ),
              border: mine
                  ? null
                  : Border.all(
                      color: AppTheme.siteAccent.withValues(alpha: 0.18),
                    ),
              boxShadow: mine
                  ? [
                      BoxShadow(
                        color: AppTheme.siteAccentGlow,
                        blurRadius: 14,
                        offset: const Offset(0, 6),
                      ),
                    ]
                  : null,
            ),
            child: Column(
              crossAxisAlignment:
                  mine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
              children: [
                if (!mine && (message.senderName?.isNotEmpty ?? false))
                  Padding(
                    padding: const EdgeInsets.only(bottom: 2),
                    child: Text(
                      message.senderName!,
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: AppTheme.siteAccent.withValues(alpha: 0.9),
                      ),
                    ),
                  ),
                _LinkifiedText(
                  text: message.text,
                  baseStyle: TextStyle(
                    color: fg,
                    fontSize: 14,
                    height: 1.35,
                  ),
                  linkColor: mine ? const Color(0xFF08080E) : AppTheme.siteAccent,
                  onLinkTap: (url) => _openLink(context, url),
                ),
                const SizedBox(height: 4),
                Text(
                  time,
                  style: TextStyle(
                    fontSize: 10,
                    color: mine
                        ? const Color(0xFF08080E).withValues(alpha: 0.55)
                        : AppTheme.siteMuted,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _TypingBubble extends StatelessWidget {
  final String name;
  const _TypingBubble({required this.name});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Align(
        alignment: Alignment.centerLeft,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            color: AppTheme.siteGlassHover.withValues(alpha: 0.7),
            borderRadius: const BorderRadius.only(
              topLeft: Radius.circular(18),
              topRight: Radius.circular(18),
              bottomLeft: Radius.circular(4),
              bottomRight: Radius.circular(18),
            ),
            border: Border.all(
              color: AppTheme.siteAccent.withValues(alpha: 0.16),
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                name.isEmpty
                    ? t('Печатает…')
                    : t('{name} печатает', {'name': name}),
                style: const TextStyle(
                  color: AppTheme.siteMuted,
                  fontStyle: FontStyle.italic,
                  fontSize: 12,
                ),
              ),
              const SizedBox(width: 8),
              const _TypingDots(),
            ],
          ),
        ),
      ),
    );
  }
}

class _TypingDots extends StatefulWidget {
  const _TypingDots();
  @override
  State<_TypingDots> createState() => _TypingDotsState();
}

class _TypingDotsState extends State<_TypingDots>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..repeat();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _ctrl,
      builder: (_, __) {
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: List.generate(3, (i) {
            final phase = (_ctrl.value + i * 0.2) % 1.0;
            final scale = 0.6 + 0.6 * (1 - (phase - 0.5).abs() * 2).clamp(0, 1);
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: 1.5),
              child: Transform.scale(
                scale: scale,
                child: Container(
                  width: 5,
                  height: 5,
                  decoration: const BoxDecoration(
                    color: AppTheme.siteAccent,
                    shape: BoxShape.circle,
                  ),
                ),
              ),
            );
          }),
        );
      },
    );
  }
}

final RegExp _kUrlRegex = RegExp(
  r'((https?:\/\/|www\.)[^\s<>()]+[^\s<>().,!?:;])',
  caseSensitive: false,
);

Future<void> _openLink(BuildContext context, String raw) async {
  final url = raw.startsWith('http') ? raw : 'https://$raw';
  final uri = Uri.tryParse(url);
  if (uri == null) return;
  // Если ссылка ведёт на публичный диск нашего сервиса — открываем во встроенном
  // WebView, чтобы клиент не покидал приложение.
  final isDisk = uri.path.contains('/disk/');
  if (isDisk) {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => WebPreviewScreen(url: url, title: 'Public Disk'),
      ),
    );
    return;
  }
  await launchUrl(uri, mode: LaunchMode.externalApplication);
}

class _LinkifiedText extends StatelessWidget {
  final String text;
  final TextStyle? baseStyle;
  final Color linkColor;
  final void Function(String url) onLinkTap;

  const _LinkifiedText({
    required this.text,
    required this.linkColor,
    required this.onLinkTap,
    this.baseStyle,
  });

  @override
  Widget build(BuildContext context) {
    final spans = <InlineSpan>[];
    int last = 0;
    for (final match in _kUrlRegex.allMatches(text)) {
      if (match.start > last) {
        spans.add(TextSpan(text: text.substring(last, match.start)));
      }
      final url = match.group(0)!;
      spans.add(
        TextSpan(
          text: url,
          style: TextStyle(
            color: linkColor,
            decoration: TextDecoration.underline,
            fontWeight: FontWeight.w600,
          ),
          recognizer: TapGestureRecognizer()..onTap = () => onLinkTap(url),
        ),
      );
      last = match.end;
    }
    if (last < text.length) {
      spans.add(TextSpan(text: text.substring(last)));
    }
    return SelectableText.rich(
      TextSpan(style: baseStyle, children: spans),
    );
  }
}

class _SendButton extends StatelessWidget {
  final VoidCallback onTap;
  const _SendButton({required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Container(
          width: 52,
          height: 52,
          decoration: BoxDecoration(
            gradient: AppTheme.goldGradient,
            borderRadius: BorderRadius.circular(16),
            boxShadow: [
              BoxShadow(
                color: AppTheme.siteAccentGlow,
                blurRadius: 14,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          alignment: Alignment.center,
          child: const Icon(Icons.send_rounded, color: Color(0xFF08080E)),
        ),
      ),
    );
  }
}
