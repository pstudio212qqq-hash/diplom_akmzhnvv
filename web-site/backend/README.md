# StudioFlow Backend (FastAPI)

Backend для системы управления фотостудией на FastAPI + MongoDB.

## Технологии

- Python 3.10+
- FastAPI
- MongoDB (Motor)
- JWT (access + refresh)
- SMTP для email подтверждения и сброса пароля
- PDF/CSV отчеты

## Установка и запуск

```bash
cd web-site/backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Создайте .env по примеру
cp .env.example .env

# Запуск
uvicorn app.main:app --reload --host 0.0.0.0 --port 8080
```

Сервер запустится на `http://localhost:8080`.

## Docker

```bash
cd web-site
cp backend/.env.example backend/.env
docker compose up --build backend
```

## Тестовые данные (Казахстан)

```bash
cd web-site/backend
python scripts/seed_kz.py --reset
```

Скрипт создаст суперадмина, директоров, сотрудников, клиентов, студии, услуги и брони.

### Docker seed

```bash
cd web-site
docker compose up --build
```

Seed запускается автоматически и пропускается, если суперадмин уже существует. Для полного пересоздания:

```bash
docker compose run --rm seed python scripts/seed_kz.py --reset
```

## Переменные окружения

Минимальные настройки в `.env`:

```
MONGODB_URI=mongodb://localhost:27017/photostudio
JWT_SECRET=your_jwt_secret
JWT_REFRESH_SECRET=your_refresh_secret
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_FROM_NAME=StudioFlow
CORS_ORIGINS=http://localhost:3000
```

## API Endpoints

- `POST /api/auth/register` - Регистрация
- `POST /api/auth/verify-email` - Подтверждение email
- `POST /api/auth/login` - Вход
- `POST /api/auth/refresh` - Обновление токена
- `GET /api/orders` - Список заказов
- `POST /api/orders` - Создать заказ
- `GET /api/services` - Список услуг
- `GET /api/users` - Список пользователей (admin)
- `GET /api/reports/summary` - Статистика (admin)
- `GET /api/reports/export/pdf` - PDF отчет (admin)
- `GET /api/reports/export/csv` - CSV отчет (admin)
