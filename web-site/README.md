# 🌐 StudioFlow Web Application

Полноценное веб-приложение для управления фотостудией.

## 📚 Структура проекта

```
web-site/
├── backend/         # FastAPI Backend
│   ├── app/
│   ├── requirements.txt
│   └── README.md
│
└── frontend/        # React + Tailwind Frontend
    ├── src/
    ├── package.json
    └── README.md
```

## 🛠 Технологии

### Backend
- **Python 3.10+**
- **FastAPI**
- **JWT** (access + refresh)
- **MongoDB** (та же база что и в мобильном приложении)
- **SMTP** для email подтверждения и сброса пароля
- **PDF/CSV** отчеты

### Frontend
- **React 18**
- **Vite**
- **Tailwind CSS**
- **React Router**
- **Axios**
- **Recharts** для графиков

## 🚀 Быстрый старт

### Docker (полная дипломка)

```bash
cd web-site
cp backend/.env.example backend/.env
docker compose up --build
```

Frontend будет доступен на `http://localhost:3000`, backend на `http://localhost:8080`.

### Backend

```bash
cd backend

# Установите зависимости
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Настройте .env
# MONGODB_URI, JWT_SECRET, JWT_REFRESH_SECRET, SMTP_*

# Запустите
uvicorn app.main:app --reload --host 0.0.0.0 --port 8080
```

Backend запустится на `http://localhost:8080`

### Frontend

```bash
cd frontend

# Установите зависимости
npm install

# Настройте .env
# VITE_API_URL=http://localhost:8080/api

# Запустите dev сервер
npm run dev
```

Frontend запустится на `http://localhost:3000`

## 📊 Особенности

- ✅ JWT аутентификация с refresh tokens
- ✅ Роли: CLIENT, PHOTOGRAPHER, ADMIN
- ✅ Управление заказами
- ✅ Email подтверждение и сброс пароля
- ✅ Статистика и отчеты (PDF, CSV)
- ✅ Адаптивный дизайн
- ✅ Material Design UI

## 🔗 API Endpoints

- `POST /api/auth/login` - Вход
- `POST /api/auth/register` - Регистрация
- `GET /api/orders` - Список заказов
- `POST /api/orders` - Создать заказ
- `GET /api/reports/summary` - Статистика
- И другие...

## 🗄️ База данных

Использует ту же MongoDB что и мобильное приложение. Коллекции:
- `users`
- `orders`
- `reviews`
- `schedules`

## 📝 Лицензия

MIT

## 👥 Разработчики

StudioFlow Team

---

**Примечание:** Веб-приложение работает с той же базой данных и API логикой, что и мобильное Flutter приложение. Это позволяет клиентам использовать как веб, так и мобильную версию.
