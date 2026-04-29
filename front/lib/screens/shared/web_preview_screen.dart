import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../providers/language_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/midnight_ui.dart';

/// Открывает произвольный URL внутри приложения через WebView.
/// На вебе/desktop, где WebView не поддержан, делегирует во внешний браузер.
class WebPreviewScreen extends StatefulWidget {
  final String url;
  final String? title;

  const WebPreviewScreen({super.key, required this.url, this.title});

  @override
  State<WebPreviewScreen> createState() => _WebPreviewScreenState();
}

class _WebPreviewScreenState extends State<WebPreviewScreen> {
  WebViewController? _controller;
  double _progress = 0;

  bool get _supported {
    if (kIsWeb) return false;
    return defaultTargetPlatform == TargetPlatform.android ||
        defaultTargetPlatform == TargetPlatform.iOS;
  }

  @override
  void initState() {
    super.initState();
    if (_supported) {
      _controller = WebViewController()
        ..setJavaScriptMode(JavaScriptMode.unrestricted)
        ..setBackgroundColor(AppTheme.siteBg)
        ..setNavigationDelegate(
          NavigationDelegate(
            onProgress: (p) => setState(() => _progress = p / 100),
          ),
        )
        ..loadRequest(Uri.parse(widget.url));
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) async {
        final uri = Uri.tryParse(widget.url);
        if (uri != null) {
          await launchUrl(uri, mode: LaunchMode.externalApplication);
        }
        if (mounted) Navigator.of(context).pop();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LanguageProvider>().t;
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title ?? t('Предпросмотр')),
        actions: [
          IconButton(
            icon: const Icon(Icons.open_in_new),
            tooltip: t('Открыть в браузере'),
            onPressed: () async {
              final uri = Uri.tryParse(widget.url);
              if (uri == null) return;
              await launchUrl(uri, mode: LaunchMode.externalApplication);
            },
          ),
        ],
      ),
      body: SiteBackground(
        child: !_supported || _controller == null
            ? const Center(child: CircularProgressIndicator())
            : Column(
                children: [
                  if (_progress < 1)
                    LinearProgressIndicator(
                      value: _progress,
                      minHeight: 2,
                      color: AppTheme.siteAccent,
                      backgroundColor: AppTheme.siteAccent.withValues(alpha: 0.18),
                    ),
                  Expanded(
                    child: WebViewWidget(controller: _controller!),
                  ),
                ],
              ),
      ),
    );
  }
}
