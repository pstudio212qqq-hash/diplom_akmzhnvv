from datetime import date
from typing import Optional
from uuid import uuid4
import os
import aiofiles

from fastapi import APIRouter, Depends, HTTPException, Query, status, UploadFile, File

from app.database import get_database
from app.deps import require_roles
from app.schemas import StudioCreate, StudioUpdate
from app.utils.serializers import serialize_document, to_object_id, utc_now
from app.utils.cloudinary_upload import upload_file_to_cloudinary

router = APIRouter(prefix="/studios", tags=["studios"])

BLOCKING_STATUSES = {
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


async def _get_director_studio(db, director_id):
    studio = await db.studios.find_one({"ownerId": director_id})
    if not studio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Сначала заполните данные фотостудии",
        )
    return studio


async def _get_services_map(db, studio_ids):
    services = await db.services.find({
        "studioId": {"$in": list(studio_ids)},
        "isActive": True,
    }).to_list(None)
    services_map = {}
    for service in services:
        services_map.setdefault(service["studioId"], []).append(serialize_document(service))
    return services_map


@router.get("")
async def get_studios(serviceName: Optional[str] = None):
    db = get_database()
    filter_query = {}

    studio_ids = None
    if serviceName:
        services = await db.services.find({
            "name": serviceName,
            "isActive": True,
        }).to_list(None)
        studio_ids = {service["studioId"] for service in services}
        if not studio_ids:
            return []
        filter_query["_id"] = {"$in": list(studio_ids)}

    studios = await db.studios.find(filter_query).sort("createdAt", -1).to_list(None)
    studios_data = [serialize_document(studio) for studio in studios]

    if studios_data:
        services_map = await _get_services_map(db, {to_object_id(s["_id"]) for s in studios_data})
        for studio in studios_data:
            studio_id = to_object_id(studio["_id"])
            studio["services"] = services_map.get(studio_id, [])

    return studios_data


@router.get("/mine")
async def get_my_studio(user=Depends(require_roles("director"))):
    db = get_database()
    studio = await db.studios.find_one({"ownerId": user["_id"]})
    if not studio:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Студия не найдена")
    studio_data = serialize_document(studio)
    services = await db.services.find({"studioId": studio["_id"], "isActive": True}).to_list(None)
    studio_data["services"] = [serialize_document(item) for item in services]
    return studio_data


@router.get("/cities")
async def get_cities():
    db = get_database()
    cities = await db.studios.distinct("city")
    return sorted([c for c in cities if c])


@router.get("/availability")
async def get_availability(
    dateValue: date = Query(..., alias="date"),
    serviceName: Optional[str] = None,
    serviceId: Optional[str] = None,
    studioId: Optional[str] = None,
    city: Optional[str] = None,
):
    db = get_database()

    if not serviceName and not serviceId:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Укажите услугу")

    if serviceId:
        service_query = {"_id": to_object_id(serviceId), "isActive": True}
    else:
        service_query = {"name": serviceName, "isActive": True}
        if studioId:
            service_query["studioId"] = to_object_id(studioId)

    services = await db.services.find(service_query).to_list(None)
    if not services:
        return []

    studio_filter: dict = {"_id": {"$in": [service["studioId"] for service in services]}}
    if city:
        studio_filter["city"] = city
    studios = await db.studios.find(studio_filter).to_list(None)
    studios_map = {studio["_id"]: studio for studio in studios}

    response = []
    date_key = dateValue.isoformat()
    for service in services:
        studio = studios_map.get(service["studioId"])
        if not studio:
            continue

        studio_id = studio["_id"]
        slot_step = int(studio.get("slotStepMinutes") or 30)
        if slot_step <= 0:
            slot_step = 30
        duration = int(service.get("duration") or 0)
        if duration <= 0:
            continue

        work_start = _parse_time(studio.get("workdayStart", "09:00"))
        work_end = _parse_time(studio.get("workdayEnd", "20:00"))

        photographers = await db.users.find({
            "studioId": studio_id,
            "role": "photographer",
            "isActive": True,
            "availabilityStatus": {"$ne": "unavailable"},
        }).to_list(None)

        candidate_ids = {p["_id"] for p in photographers}
        assigned_ids = set(service.get("photographerIds") or [])
        if assigned_ids:
            candidate_ids = candidate_ids.intersection(assigned_ids)

        if not candidate_ids:
            response.append({
                "studio": serialize_document(studio),
                "service": serialize_document(service),
                "slots": [],
            })
            continue

        busy_orders = await db.orders.find({
            "studioId": studio_id,
            "date": date_key,
            "status": {"$in": list(BLOCKING_STATUSES)},
            "photographerId": {"$in": list(candidate_ids)},
        }).to_list(None)

        busy_map = {}
        for order in busy_orders:
            busy_map.setdefault(order["photographerId"], []).append(order)

        slots = []
        current = work_start
        while current + duration <= work_end:
            slot_start = current
            slot_end = current + duration
            available_count = 0

            for photographer_id in candidate_ids:
                overlaps = False
                for order in busy_map.get(photographer_id, []):
                    existing_start = _parse_time(order.get("startTime"))
                    existing_end = _parse_time(order.get("endTime"))
                    if _overlaps(slot_start, slot_end, existing_start, existing_end):
                        overlaps = True
                        break
                if not overlaps:
                    available_count += 1

            slots.append({
                "startTime": _format_time(slot_start),
                "endTime": _format_time(slot_end),
                "availableCount": available_count,
                "isAvailable": available_count > 0,
            })

            current += slot_step

        response.append({
            "studio": serialize_document(studio),
            "service": serialize_document(service),
            "slots": slots,
        })

    return response


@router.get("/{studio_id}")
async def get_studio(studio_id: str):
    db = get_database()
    studio = await db.studios.find_one({"_id": to_object_id(studio_id)})
    if not studio:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Студия не найдена")

    studio_data = serialize_document(studio)
    services = await db.services.find({"studioId": studio["_id"], "isActive": True}).to_list(None)
    studio_data["services"] = [serialize_document(item) for item in services]
    return studio_data


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_studio(payload: StudioCreate, user=Depends(require_roles("director"))):
    db = get_database()
    existing = await db.studios.find_one({"ownerId": user["_id"]})
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Студия уже создана")

    now = utc_now()
    studio_doc = payload.model_dump()
    if studio_doc.get("slotStepMinutes") is not None:
        studio_doc["slotStepMinutes"] = int(studio_doc["slotStepMinutes"])
    studio_doc["ownerId"] = user["_id"]
    studio_doc["createdAt"] = now
    studio_doc["updatedAt"] = now

    result = await db.studios.insert_one(studio_doc)
    studio = await db.studios.find_one({"_id": result.inserted_id})

    await db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {"studioId": studio["_id"], "updatedAt": utc_now()}},
    )

    return serialize_document(studio)


@router.put("/{studio_id}")
async def update_studio(studio_id: str, payload: StudioUpdate, user=Depends(require_roles("director", "superadmin"))):
    db = get_database()

    studio = await db.studios.find_one({"_id": to_object_id(studio_id)})
    if not studio:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Студия не найдена")

    if user.get("role") == "director" and studio.get("ownerId") != user["_id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "slotStepMinutes" in updates:
        updates["slotStepMinutes"] = int(updates["slotStepMinutes"])
    updates["updatedAt"] = utc_now()

    await db.studios.update_one({"_id": studio["_id"]}, {"$set": updates})
    updated = await db.studios.find_one({"_id": studio["_id"]})
    return serialize_document(updated)


@router.get("/{studio_id}/available-photographers")
async def get_available_photographers(
    studio_id: str,
    serviceId: str,
    dateValue: date = Query(..., alias="date"),
    startTime: str = Query(..., alias="startTime"),
):
    db = get_database()
    studio = await db.studios.find_one({"_id": to_object_id(studio_id)})
    if not studio:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Студия не найдена")

    service = await db.services.find_one({
        "_id": to_object_id(serviceId),
        "studioId": studio["_id"],
        "isActive": True,
    })
    if not service:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Услуга не найдена")

    duration = int(service.get("duration") or 0)
    if duration <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректная длительность")

    slot_start = _parse_time(startTime)
    slot_end = slot_start + duration

    photographers = await db.users.find({
        "studioId": studio["_id"],
        "role": "photographer",
        "isActive": True,
        "availabilityStatus": {"$ne": "unavailable"},
    }).to_list(None)

    candidate_ids = {p["_id"] for p in photographers}
    assigned_ids = set(service.get("photographerIds") or [])
    if assigned_ids:
        candidate_ids = candidate_ids.intersection(assigned_ids)

    if not candidate_ids:
        return []

    date_key = dateValue.isoformat()
    busy_orders = await db.orders.find({
        "studioId": studio["_id"],
        "date": date_key,
        "status": {"$in": list(BLOCKING_STATUSES)},
        "photographerId": {"$in": list(candidate_ids)},
    }).to_list(None)

    busy_map = {}
    for order in busy_orders:
        busy_map.setdefault(order["photographerId"], []).append(order)

    available = []
    for photographer in photographers:
        if photographer["_id"] not in candidate_ids:
            continue
        overlaps = False
        for order in busy_map.get(photographer["_id"], []):
            existing_start = _parse_time(order.get("startTime"))
            existing_end = _parse_time(order.get("endTime"))
            if _overlaps(slot_start, slot_end, existing_start, existing_end):
                overlaps = True
                break
        if not overlaps:
            available.append({
                "_id": str(photographer["_id"]),
                "name": photographer.get("name"),
                "email": photographer.get("email"),
            })

    return available

@router.post("/{studio_id}/locations/upload")
async def upload_location(
    studio_id: str,
    file: UploadFile = File(...),
    user=Depends(require_roles("director", "superadmin")),
):
    db = get_database()
    studio = await db.studios.find_one({"_id": to_object_id(studio_id)})
    if not studio:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Студия не найдена")

    if user.get("role") == "director" and studio.get("ownerId") != user["_id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    content = await file.read()
    studio_id_str = str(studio["_id"])
    is_video = file.content_type.startswith("video/")
    cloudinary_url = upload_file_to_cloudinary(
        content, 
        folder=f"locations/{studio_id_str}",
        resource_type="video" if is_video else "image"
    )

    location_id = uuid4().hex
    new_location = {
        "id": location_id,
        "url": cloudinary_url,
        "type": "video" if is_video else "image",
        "createdAt": utc_now()
    }
    
    await db.studios.update_one(
        {"_id": studio["_id"]},
        {"$push": {"locations": new_location}, "$set": {"updatedAt": utc_now()}}
    )
    
    return {"location": new_location}

@router.delete("/{studio_id}/locations/{location_id}")
async def delete_location(
    studio_id: str,
    location_id: str,
    user=Depends(require_roles("director", "superadmin")),
):
    db = get_database()
    studio = await db.studios.find_one({"_id": to_object_id(studio_id)})
    if not studio:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Студия не найдена")

    if user.get("role") == "director" and studio.get("ownerId") != user["_id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    await db.studios.update_one(
        {"_id": studio["_id"]},
        {"$pull": {"locations": {"id": location_id}}, "$set": {"updatedAt": utc_now()}}
    )
    
    return {"status": "ok"}
