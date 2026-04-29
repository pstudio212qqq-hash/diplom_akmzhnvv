class ApiConfig {
  // ─── Локальная разработка ──────────────────────────────────────────────
  // По умолчанию приложение бьётся в локальный backend.
  // Меняй под своё окружение:
  //   • Web (Chrome/Edge), Windows desktop:   http://localhost:8080/api
  //   • Android-эмулятор:                     http://10.0.2.2:8080/api
  //   • Реальное Android-устройство в LAN:    http://<IP-машины>:8080/api
  // Если у тебя Express-бэкенд (back/server.js) — порт 5000:
  //   http://localhost:5000/api
  static const String baseUrl = 'http://localhost:8080/api';

  // Socket.IO/WS host (если используется отдельный сервер). Для чата
  // в FastAPI это не нужно — ChatService строит WS-URI из baseUrl.
  static const String socketUrl = 'http://localhost:8080';

  // ─── Прод (Railway) — отключено, включим позже ─────────────────────────
  // static const String baseUrl =
  //     'https://dastand-production.up.railway.app/api';
}
