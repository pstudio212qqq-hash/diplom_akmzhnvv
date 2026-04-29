from pathlib import Path
from typing import List, Optional
from uuid import uuid4

import shutil
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status, Request
from pydantic import BaseModel

from app.database import get_database
from app.deps import get_current_user, require_roles
from app.utils.serializers import serialize_document, to_object_id, utc_now
from app.email_service import send_email
from app.utils.cloudinary_upload import upload_file_to_cloudinary

router = APIRouter(prefix="/disks", tags=["disks"])

BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_ROOT = BASE_DIR / "uploads" / "disks"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}

class DiskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    coverUrl: Optional[str] = None
    photos: Optional[List[dict]] = None
    settings: Optional[dict] = None
    pinCode: Optional[str] = None

def _resolve_extension(file: UploadFile) -> str:
    extension = Path(file.filename or "").suffix.lower()
    if extension in ALLOWED_EXTENSIONS:
        return extension
    if file.content_type == "image/jpeg":
        return ".jpg"
    if file.content_type == "image/png":
        return ".png"
    return ""

async def _get_disk_or_404(db, order_id: str):
    disk = await db.disks.find_one({"orderId": to_object_id(order_id)})
    if not disk:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Диск не найден")
    return disk

@router.get("/order/{order_id}")
async def get_disk_by_order(order_id: str, user=Depends(require_roles("photographer", "director", "manager", "superadmin"))):
    db = get_database()
    order = await db.orders.find_one({"_id": to_object_id(order_id)})
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Заказ не найден")
    
    if user["role"] == "photographer" and str(order["photographerId"]) != str(user["_id"]):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа")
    if user["role"] in ["director", "manager"]:
        if user["role"] == "director":
            studio = await db.studios.find_one({"ownerId": user["_id"]})
            if not studio or str(order["studioId"]) != str(studio["_id"]):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа")
        else:
            if str(order["studioId"]) != str(user.get("studioId")):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа")

    disk = await db.disks.find_one({"orderId": order["_id"]})
    if not disk:
        # Create empty disk if it doesn't exist
        disk = {
            "orderId": order["_id"],
            "photographerId": order["photographerId"],
            "clientId": order["clientId"],
            "slug": uuid4().hex[:12],
            "title": order.get("serviceName", "Новый проект"),
            "description": "",
            "coverUrl": None,
            "photos": [],
            "settings": {"layout": "grid", "theme": "dark"},
            "createdAt": utc_now(),
            "updatedAt": utc_now()
        }
        await db.disks.insert_one(disk)
    
    return serialize_document(disk)

@router.put("/order/{order_id}")
async def update_disk(order_id: str, payload: DiskUpdate, user=Depends(require_roles("photographer", "director", "manager", "superadmin"))):
    db = get_database()
    order = await db.orders.find_one({"_id": to_object_id(order_id)})
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Заказ не найден")
    
    if user["role"] == "photographer" and str(order["photographerId"]) != str(user["_id"]):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа")
    if user["role"] in ["director", "manager"]:
        if user["role"] == "director":
            studio = await db.studios.find_one({"ownerId": user["_id"]})
            if not studio or str(order["studioId"]) != str(studio["_id"]):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа")
        else:
            if str(order["studioId"]) != str(user.get("studioId")):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа")

    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    updates["updatedAt"] = utc_now()

    await db.disks.update_one(
        {"orderId": order["_id"]},
        {"$set": updates},
        upsert=True
    )
    
    disk = await db.disks.find_one({"orderId": order["_id"]})
    return serialize_document(disk)

@router.post("/upload/{order_id}")
async def upload_disk_photo(
    order_id: str,
    file: UploadFile = File(...),
    isCover: bool = False,
    user=Depends(require_roles("photographer", "director", "manager", "superadmin"))
):
    try:
        extension = _resolve_extension(file)
        if not extension:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Разрешены только JPG и PNG")

        db = get_database()
        order = await db.orders.find_one({"_id": to_object_id(order_id)})
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Заказ не найден")

        # Проверка доступа
        user_id_str = str(user["_id"])
        
        if user["role"] == "photographer":
            p_id = order.get("photographerId")
            print(f"DEBUG AUTH: Photographer {user_id_str} trying to access order {order_id}. Assigned: {str(p_id)}")
            if not p_id or str(p_id) != user_id_str:
                # Если вдруг фотограф не совпадает, даем шанс, если заказ "новый" и он его видит (на всякий случай)
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа к этому заказу")
        
        elif user["role"] in ["director", "manager"]:
            order_studio_id = str(order["studioId"])
            if user["role"] == "director":
                studio = await db.studios.find_one({"ownerId": user["_id"]})
                if not studio or order_studio_id != str(studio["_id"]):
                    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа (не ваша студия)")
            else:
                user_studio_id = str(user.get("studioId"))
                if order_studio_id != user_studio_id:
                    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа (другая студия)")

        content = await file.read()
        if not content:
             raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Файл пустой")

        print(f"DEBUG: Processing upload for order {order_id}, isCover={isCover}")
        cloudinary_url = upload_file_to_cloudinary(content, folder=f"disks/{order_id}")
        
        now = utc_now()
        disk_filter = {"orderId": order["_id"]}
        
        if isCover:
            await db.disks.update_one(
                disk_filter,
                {"$set": {"coverUrl": cloudinary_url, "updatedAt": now}},
                upsert=True
            )
        else:
            new_photo = {
                "id": uuid4().hex,
                "url": cloudinary_url,
                "name": file.filename,
                "createdAt": now
            }
            
            # Обновляем или создаем диск
            await db.disks.update_one(
                disk_filter,
                {
                    "$setOnInsert": {
                        "photographerId": order.get("photographerId"),
                        "clientId": order.get("clientId"),
                        "slug": uuid4().hex[:12],
                        "title": order.get("serviceName", "Новый проект"),
                        "description": "",
                        "settings": {"layout": "grid", "theme": "dark"},
                        "createdAt": now
                    },
                    "$push": {"photos": new_photo},
                    "$set": {"updatedAt": now}
                },
                upsert=True
            )
        
        print(f"DEBUG: Disk update successful for order {order_id}")
        return {"url": cloudinary_url}
    except HTTPException:
        raise
    except Exception as e:
        print(f"CRITICAL DISK UPLOAD ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")

@router.get("/view/{slug}")
async def view_disk(slug: str, pin: Optional[str] = None):
    db = get_database()
    disk = await db.disks.find_one({"slug": slug})
    if not disk:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Диск не найден")
    
    if disk.get("pinCode"):
        if pin != disk.get("pinCode"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="require_pin")
            
    return serialize_document(disk)

@router.post("/share/{order_id}")
async def share_disk(order_id: str, request: Request, user=Depends(require_roles("photographer"))):
    db = get_database()
    order = await db.orders.find_one({"_id": to_object_id(order_id)})
    disk = await db.disks.find_one({"orderId": to_object_id(order_id)})
    
    if not order or not disk:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Данные не найдены")

    client = await db.users.find_one({"_id": order["clientId"]})
    if not client or not client.get("email"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email клиента не найден")

    origin = request.headers.get("origin", "http://localhost:3000")
    share_url = f"{origin}/disk/{disk['slug']}"
    
    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #c8a55c;">Ваши фотографии готовы! ✨</h2>
      <p>Здравствуйте, {client.get('name', 'Клиент')}!</p>
      <p>Фотограф {user.get('name')} загрузил ваши фотографии с фотосессии "{disk.get('title')}".</p>
      <div style="margin: 30px 0; text-align: center;">
        <a href="{share_url}" style="background-color: #c8a55c; color: #fff; padding: 15px 30px; text-decoration: none; border-radius: 99px; font-weight: bold; display: inline-block;">Смотреть фотографии</a>
      </div>
      <p>Наслаждайтесь результатом!</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="font-size: 12px; color: #999;">Это автоматическое уведомление от PhotoStudio.</p>
    </div>
    """
    
    try:
        await send_email("Ваши фотографии готовы! ✨", html, client["email"])
        return {"message": "Ссылка отправлена клиенту"}
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Ошибка отправки email")

@router.post("/debug/seed-order")
async def debug_seed_order():
    db = get_database()
    photographer = await db.users.find_one({"email": "photo.director.qala1@gmail.com"})
    if not photographer: return {"error": "Photographer not found"}
    studio = await db.studios.find_one({"_id": photographer["studioId"]})
    service = await db.services.find_one({"studioId": studio["_id"]})
    client_user = await db.users.find_one({"role": "client"})
    if not client_user: return {"error": "Client not found"}

    now = utc_now()
    order = {
        "studioId": studio["_id"],
        "serviceId": service["_id"],
        "serviceName": service["name"],
        "clientId": client_user["_id"],
        "photographerId": photographer["_id"],
        "date": now.strftime("%Y-%m-%d"),
        "startTime": "10:00",
        "endTime": "11:00",
        "price": service["price"],
        "status": "in_progress",
        "paymentStatus": "paid",
        "comment": "Тестовый заказ для проверки Диска",
        "result": None,
        "createdAt": now,
        "updatedAt": now,
    }
    await db.orders.insert_one(order)
    return {"message": "Order seeded successfully"}


@router.post("/{slug}/favorite/{photo_id}")
async def toggle_favorite(slug: str, photo_id: str):
    db = get_database()
    disk = await db.disks.find_one({"slug": slug})
    if not disk:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Диск не найден")
    
    photos = disk.get("photos", [])
    photo = next((p for p in photos if p["id"] == photo_id), None)
    if not photo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Фото не найдено")
    
    new_status = not photo.get("isFavorite", False)
    
    await db.disks.update_one(
        {"slug": slug, "photos.id": photo_id},
        {"$set": {"photos.$.isFavorite": new_status, "updatedAt": utc_now()}}
    )
    
    return {"message": "Статус обновлен", "isFavorite": new_status}
