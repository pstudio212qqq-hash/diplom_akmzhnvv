from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status

from app.database import get_database
from app.deps import get_current_user, require_roles
from app.schemas import OrderCreate, OrderUpdate
from app.utils.serializers import normalize_status, serialize_document, to_object_id, utc_now

router = APIRouter(prefix="/orders", tags=["orders"])

BLOCKING_STATUSES = {
    "new",
    "waiting_payment",
    "paid",
    "not_started",
    "assigned",
    "in_progress",
    "completed",
}

PHOTOGRAPHER_VISIBLE_STATUSES = {
    "new",
    "waiting_payment",
    "paid",
    "not_started",
    "assigned",
    "in_progress",
    "completed",
}


def _parse_time(value: str) -> int:
    if not value or ":" not in value:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректное время")
    parts = value.split(":")
    if len(parts) != 2:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректное время")
    try:
        hours = int(parts[0])
        minutes = int(parts[1])
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректное время") from exc
    if hours < 0 or hours > 23 or minutes < 0 or minutes > 59:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректное время")
    return hours * 60 + minutes


def _format_time(value: int) -> str:
    hours = value // 60
    minutes = value % 60
    return f"{hours:02d}:{minutes:02d}"


def _overlaps(start_a: int, end_a: int, start_b: int, end_b: int) -> bool:
    return start_a < end_b and start_b < end_a


async def _hydrate_orders(db, orders: List[dict]) -> List[dict]:
    user_ids = set()
    service_ids = set()
    studio_ids = set()

    for order in orders:
        if order.get("clientId"):
            user_ids.add(order["clientId"])
        if order.get("photographerId"):
            user_ids.add(order["photographerId"])
        if order.get("serviceId"):
            service_ids.add(order["serviceId"])
        if order.get("studioId"):
            studio_ids.add(order["studioId"])

    users = []
    services = []
    studios = []
    if user_ids:
        users = await db.users.find({"_id": {"$in": list(user_ids)}}).to_list(None)
    if service_ids:
        services = await db.services.find({"_id": {"$in": list(service_ids)}}).to_list(None)
    if studio_ids:
        studios = await db.studios.find({"_id": {"$in": list(studio_ids)}}).to_list(None)

    user_map = {
        user["_id"]: {
            "_id": str(user["_id"]),
            "name": user.get("name"),
            "email": user.get("email"),
            "phone": user.get("phone"),
            "role": user.get("role"),
        }
        for user in users
    }

    service_map = {
        service["_id"]: {
            "_id": str(service["_id"]),
            "name": service.get("name"),
            "price": service.get("price"),
            "duration": service.get("duration"),
            "description": service.get("description"),
        }
        for service in services
    }

    studio_map = {
        studio["_id"]: {
            "_id": str(studio["_id"]),
            "name": studio.get("name"),
            "city": studio.get("city"),
            "address": studio.get("address"),
        }
        for studio in studios
    }

    hydrated = []
    for order in orders:
        order_data = serialize_document(order) or {}
        order_data["client"] = user_map.get(order.get("clientId"))
        order_data["photographer"] = user_map.get(order.get("photographerId"))
        order_data["service"] = service_map.get(order.get("serviceId"))
        order_data["studio"] = studio_map.get(order.get("studioId"))
        hydrated.append(order_data)

    return hydrated


async def _get_user_studio_id(db, user):
    studio_id = user.get("studioId")
    if studio_id:
        return studio_id
    if user.get("role") == "director":
        studio = await db.studios.find_one({"_id": studio_id})
        if studio:
            return studio["_id"]
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Студия не настроена")


async def _ensure_photographer_available(
    db,
    photographer_id,
    date_value,
    start_time,
    end_time,
    exclude_order_id=None,
):
    filter_query = {
        "photographerId": photographer_id,
        "date": date_value,
        "status": {"$in": list(BLOCKING_STATUSES)},
    }
    if exclude_order_id:
        filter_query["_id"] = {"$ne": exclude_order_id}
    orders = await db.orders.find(filter_query).to_list(None)

    new_start = _parse_time(start_time)
    new_end = _parse_time(end_time)
    for order in orders:
        existing_start = _parse_time(order.get("startTime"))
        existing_end = _parse_time(order.get("endTime"))
        if _overlaps(new_start, new_end, existing_start, existing_end):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Выбранное время занято")


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_order(payload: OrderCreate, user=Depends(require_roles("client"))):
    db = get_database()

    studio = await db.studios.find_one({"_id": to_object_id(payload.studioId)})
    if not studio:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Студия не найдена")

    service = await db.services.find_one({
        "_id": to_object_id(payload.serviceId),
        "studioId": studio["_id"],
        "isActive": True,
    })
    if not service:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Услуга не найдена")

    photographer = await db.users.find_one({
        "_id": to_object_id(payload.photographerId),
        "role": "photographer",
        "studioId": studio["_id"],
        "isActive": True,
    })
    if not photographer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Фотограф не найден")

    if photographer.get("availabilityStatus") == "unavailable":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Фотограф недоступен")

    assigned_photographers = service.get("photographerIds") or []
    if assigned_photographers and photographer["_id"] not in assigned_photographers:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Фотограф не назначен на услугу")

    start_minutes = _parse_time(payload.startTime)
    duration = int(service.get("duration") or 0)
    if duration <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректная длительность услуги")

    end_minutes = start_minutes + duration
    end_time = payload.endTime or _format_time(end_minutes)
    if payload.endTime and _parse_time(payload.endTime) < end_minutes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Длительность меньше услуги")

    workday_start = _parse_time(studio.get("workdayStart", "09:00"))
    workday_end = _parse_time(studio.get("workdayEnd", "20:00"))
    if start_minutes < workday_start or _parse_time(end_time) > workday_end:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Время вне рабочего графика")

    date_value = payload.date.isoformat()
    await _ensure_photographer_available(db, photographer["_id"], date_value, payload.startTime, end_time)

    order_doc = {
        "studioId": studio["_id"],
        "serviceId": service["_id"],
        "serviceName": service.get("name"),
        "clientId": user["_id"],
        "photographerId": photographer["_id"],
        "date": date_value,
        "startTime": payload.startTime,
        "endTime": end_time,
        "price": service.get("price", 0),
        "status": "new",
        "paymentStatus": "waiting_payment",
        "comment": payload.comment or "",
        "result": None,
    }

    now = utc_now()
    order_doc["createdAt"] = now
    order_doc["updatedAt"] = now

    result = await db.orders.insert_one(order_doc)
    order = await db.orders.find_one({"_id": result.inserted_id})
    hydrated = await _hydrate_orders(db, [order])
    return hydrated[0] if hydrated else serialize_document(order)


@router.get("")
async def get_orders(status: Optional[str] = None, user=Depends(get_current_user)):
    db = get_database()
    filter_query = {}

    role = user.get("role")
    if role == "photographer":
        filter_query["photographerId"] = user["_id"]
    elif role == "client":
        filter_query["clientId"] = user["_id"]
    elif role in {"director", "manager"}:
        filter_query["studioId"] = await _get_user_studio_id(db, user)

    if role == "photographer":
        if status:
            normalized = normalize_status(status)
            if normalized not in PHOTOGRAPHER_VISIBLE_STATUSES:
                return []
            filter_query["status"] = normalized
        else:
            filter_query["$or"] = [
                {"paymentStatus": "paid"},
                {"status": {"$in": list(PHOTOGRAPHER_VISIBLE_STATUSES)}},
            ]
    elif status:
        filter_query["status"] = normalize_status(status)

    orders = await db.orders.find(filter_query).sort("createdAt", -1).to_list(None)
    return await _hydrate_orders(db, orders)


@router.get("/{order_id}")
async def get_order(order_id: str, user=Depends(get_current_user)):
    db = get_database()
    order = await db.orders.find_one({"_id": to_object_id(order_id)})
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    role = user.get("role")
    if role == "client" and order.get("clientId") != user["_id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    if role == "photographer":
        if order.get("photographerId") != user["_id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        status_value = normalize_status(order.get("status"))
        payment_value = normalize_status(order.get("paymentStatus"))
        if payment_value != "paid" and status_value not in PHOTOGRAPHER_VISIBLE_STATUSES:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    if role in {"director", "manager"}:
        studio_id = await _get_user_studio_id(db, user)
        if str(order.get("studioId")) != str(studio_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    hydrated = await _hydrate_orders(db, [order])
    return hydrated[0] if hydrated else serialize_document(order)


@router.put("/{order_id}")
async def update_order(order_id: str, payload: OrderUpdate, user=Depends(require_roles("superadmin", "director", "manager", "photographer"))):
    db = get_database()
    order = await db.orders.find_one({"_id": to_object_id(order_id)})
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    role = user.get("role")
    if role == "director":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Директор может только просматривать заказы",
        )
    if role == "manager" and normalize_status(order.get("status")) == "in_progress":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Заказ в работе. Изменения доступны фотографу",
        )
    if role == "photographer":
        if order.get("photographerId") != user["_id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        status_value = normalize_status(order.get("status"))
        payment_value = normalize_status(order.get("paymentStatus"))
        if payment_value != "paid" and status_value not in PHOTOGRAPHER_VISIBLE_STATUSES:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    if role in {"director", "manager"}:
        studio_id = await _get_user_studio_id(db, user)
        if str(order.get("studioId")) != str(studio_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if role == "manager" and "status" in updates:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Менеджер не может менять статус заказа",
        )
    if "date" in updates and hasattr(updates["date"], "isoformat"):
        updates["date"] = updates["date"].isoformat()

    if role == "photographer":
        allowed = {"status", "result", "comment"}
        extra_fields = set(updates.keys()) - allowed
        if extra_fields:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")

    if "status" in updates:
        updates["status"] = normalize_status(updates["status"])

    if "paymentStatus" in updates:
        updates["paymentStatus"] = normalize_status(updates["paymentStatus"])
        if updates["paymentStatus"] == "paid":
            current_status = normalize_status(updates.get("status") or order.get("status"))
            if current_status in {"", "waiting_payment", "paid"}:
                updates.setdefault("status", "not_started")
        elif updates["paymentStatus"] == "cancelled":
            updates.setdefault("status", "cancelled")

    if any(key in updates for key in {"serviceId", "photographerId", "date", "startTime", "endTime"}):
        service_id = to_object_id(updates.get("serviceId", str(order.get("serviceId"))))
        service = await db.services.find_one({"_id": service_id})
        if not service:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Услуга не найдена")

        studio_id = order.get("studioId")
        if service.get("studioId") != studio_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Услуга не принадлежит студии")

        studio = await db.studios.find_one({"_id": studio_id})
        if not studio:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Студия не найдена")

        photographer_id = updates.get("photographerId") or str(order.get("photographerId"))
        photographer = await db.users.find_one({
            "_id": to_object_id(photographer_id),
            "role": "photographer",
            "studioId": studio_id,
            "isActive": True,
        })
        if not photographer:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Фотограф не найден")

        assigned_photographers = service.get("photographerIds") or []
        if assigned_photographers and photographer["_id"] not in assigned_photographers:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Фотограф не назначен на услугу")

        date_value = updates.get("date", order.get("date"))
        start_time = updates.get("startTime", order.get("startTime"))
        end_time = updates.get("endTime")
        if not end_time:
            duration = int(service.get("duration") or 0)
            end_time = _format_time(_parse_time(start_time) + duration)
            updates["endTime"] = end_time
        else:
            duration = int(service.get("duration") or 0)
            if _parse_time(end_time) < _parse_time(start_time) + duration:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Длительность меньше услуги")

        workday_start = _parse_time(studio.get("workdayStart", "09:00"))
        workday_end = _parse_time(studio.get("workdayEnd", "20:00"))
        if _parse_time(start_time) < workday_start or _parse_time(end_time) > workday_end:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Время вне рабочего графика")

        await _ensure_photographer_available(
            db,
            photographer["_id"],
            date_value,
            start_time,
            end_time,
            exclude_order_id=order["_id"],
        )

        updates["serviceId"] = service["_id"]
        updates["photographerId"] = photographer["_id"]
        updates["serviceName"] = service.get("name")
        updates["price"] = service.get("price", 0)

    updates["updatedAt"] = utc_now()

    result = await db.orders.update_one(
        {"_id": to_object_id(order_id)},
        {"$set": updates},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    order = await db.orders.find_one({"_id": to_object_id(order_id)})
    hydrated = await _hydrate_orders(db, [order])
    return hydrated[0] if hydrated else serialize_document(order)


@router.delete("/{order_id}")
async def delete_order(order_id: str, user=Depends(require_roles("superadmin"))):
    db = get_database()

    result = await db.orders.delete_one({"_id": to_object_id(order_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return {"message": "Order deleted"}
