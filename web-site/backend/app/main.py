from pathlib import Path
from typing import List, Dict

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import get_settings
from app.database import ensure_indexes
from app.routers import auth, gallery, orders, reports, schedules, services, studios, users, disks, reviews, chat
from app.utils.cloudinary_upload import configure_cloudinary
from app.database import get_database
from app.utils.serializers import to_object_id, utc_now

# --- ЛОГИКА ЧАТА (WebSocket Manager) ---
class ConnectionManager:
    def __init__(self):
        # Храним активные соединения: {order_id: [list_of_websockets]}
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, order_id: str):
        await websocket.accept()
        if order_id not in self.active_connections:
            self.active_connections[order_id] = []
        self.active_connections[order_id].append(websocket)

    def disconnect(self, websocket: WebSocket, order_id: str):
        if order_id in self.active_connections:
            self.active_connections[order_id].remove(websocket)
            if not self.active_connections[order_id]:
                del self.active_connections[order_id]

    async def broadcast(self, message: dict, order_id: str):
        if order_id in self.active_connections:
            for connection in self.active_connections[order_id]:
                await connection.send_json(message)

manager = ConnectionManager()
# ---------------------------------------

settings = get_settings()

app = FastAPI(title="StudioFlow API", version="1.0.0")
base_dir = Path(__file__).resolve().parent.parent
uploads_dir = base_dir / "uploads"
uploads_dir.mkdir(parents=True, exist_ok=True)

# --- Ручной CORS (надёжно работает на любой версии starlette/python) ---
class PermissiveCORS(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        origin = request.headers.get("origin", "*")
        if request.method == "OPTIONS":
            response = Response(status_code=204)
        else:
            try:
                response = await call_next(request)
            except Exception as exc:  # pragma: no cover
                response = JSONResponse(
                    status_code=500,
                    content={"message": "Internal Server Error", "detail": str(exc)},
                )
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Vary"] = "Origin"
        response.headers["Access-Control-Allow-Methods"] = (
            "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        )
        response.headers["Access-Control-Allow-Headers"] = (
            request.headers.get("access-control-request-headers", "*") or "*"
        )
        response.headers["Access-Control-Max-Age"] = "86400"
        return response


app.add_middleware(PermissiveCORS)

@app.on_event("startup")
async def startup_event():
    configure_cloudinary()
    await ensure_indexes()

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    if isinstance(exc.detail, dict):
        content = exc.detail
    else:
        content = {"message": exc.detail}
    return JSONResponse(status_code=exc.status_code, content=content)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"GLOBAL ERROR: {str(exc)}")
    import traceback
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"message": "Internal Server Error", "detail": str(exc)}
    )

        # Измени путь и добавь user_id в аргументы функции:
@app.websocket("/api/chat/ws/{order_id}/{user_id}")
async def websocket_endpoint(websocket: WebSocket, order_id: str, user_id: str):
    await manager.connect(websocket, order_id)
    print(f"User {user_id} connected to order {order_id}") # Добавим лог для проверки
    try:
        while True:
            data = await websocket.receive_json()
            
            # Сохраняем сообщение в БД ТОЛЬКО если это тип message
            if data.get("type") == "message":
                db = get_database()
                message_doc = {
                    "orderId": to_object_id(order_id),
                    "senderId": to_object_id(user_id),
                    "text": data.get("text"),
                    "senderName": data.get("senderName"),
                    "isRead": False,
                    "createdAt": utc_now()
                }
                await db.messages.insert_one(message_doc)
            
            # Рассылаем всем в комнате (и сообщения, и статусы "печатает")
            await manager.broadcast(data, order_id)
    except WebSocketDisconnect:
        manager.disconnect(websocket, order_id)
        print(f"User {user_id} disconnected")
    except Exception as e:
        print(f"WebSocket Error: {e}")
        manager.disconnect(websocket, order_id)

# Роутеры
app.include_router(chat.router, prefix="/api")
app.include_router(disks.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(gallery.router, prefix="/api")
app.include_router(orders.router, prefix="/api")
app.include_router(services.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(schedules.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(studios.router, prefix="/api")
app.include_router(reviews.router, prefix="/api")

app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

@app.get("/api/health")
async def health_check():
    return {"status": "ok"}