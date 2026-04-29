from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from app.database import get_database
from app.deps import get_current_user, require_roles
from app.schemas import ServiceCreate, ServiceUpdate
from app.utils.serializers import serialize_document, to_object_id, utc_now

router = APIRouter(prefix="/services", tags=["services"])


async def _get_user_studio(db, user):
    studio_id = user.get("studioId")
    if not studio_id:
        if user.get("role") == "director":
            studio = await db.studios.find_one({"ownerId": user["_id"]})
            if studio:
                studio_id = studio["_id"]
        if not studio_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Студия не настроена")
    return studio_id


async def _validate_photographers(db, studio_id, photographer_ids):
    if not photographer_ids:
        return []
    object_ids = [to_object_id(pid) for pid in photographer_ids]
    photographers = await db.users.find({
        "_id": {"$in": object_ids},
        "role": "photographer",
        "studioId": studio_id,
    }).to_list(None)
    if len(photographers) != len(object_ids):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректные фотографы")
    return object_ids


@router.get("")
async def get_services(user=Depends(require_roles("superadmin", "director", "manager", "photographer"))):
    db = get_database()
    filter_query = {}

    if user.get("role") != "superadmin":
        studio_id = await _get_user_studio(db, user)
        filter_query["studioId"] = studio_id

    services = await db.services.find(filter_query).sort("createdAt", -1).to_list(None)
    return [serialize_document(service) for service in services]


@router.get("/public")
async def get_public_services(studioId: Optional[str] = None):
    db = get_database()
    filter_query = {"isActive": True}
    if studioId:
        filter_query["studioId"] = to_object_id(studioId)
    services = await db.services.find(filter_query).sort("createdAt", -1).to_list(None)
    return [serialize_document(service) for service in services]


@router.get("/{service_id}")
async def get_service(service_id: str, user=Depends(get_current_user)):
    db = get_database()
    service = await db.services.find_one({"_id": to_object_id(service_id)})
    if not service:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found")

    if user.get("role") != "superadmin" and service.get("studioId") != user.get("studioId"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    return serialize_document(service)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_service(payload: ServiceCreate, user=Depends(require_roles("director"))):
    db = get_database()
    studio_id = await _get_user_studio(db, user)

    photographer_ids = await _validate_photographers(db, studio_id, payload.photographerIds or [])

    now = utc_now()
    service_doc = payload.model_dump()
    if service_doc.get("price") is not None:
        service_doc["price"] = float(service_doc["price"])
    if service_doc.get("duration") is not None:
        service_doc["duration"] = int(service_doc["duration"])
    service_doc["studioId"] = studio_id
    service_doc["photographerIds"] = photographer_ids
    service_doc["createdAt"] = now
    service_doc["updatedAt"] = now

    result = await db.services.insert_one(service_doc)
    service = await db.services.find_one({"_id": result.inserted_id})
    return serialize_document(service)


@router.put("/{service_id}")
async def update_service(service_id: str, payload: ServiceUpdate, user=Depends(require_roles("director"))):
    db = get_database()
    studio_id = await _get_user_studio(db, user)

    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "photographerIds" in updates:
        updates["photographerIds"] = await _validate_photographers(
            db,
            studio_id,
            updates.get("photographerIds") or [],
        )
    if "price" in updates:
        updates["price"] = float(updates["price"])
    if "duration" in updates:
        updates["duration"] = int(updates["duration"])

    updates["updatedAt"] = utc_now()

    result = await db.services.update_one(
        {"_id": to_object_id(service_id), "studioId": studio_id},
        {"$set": updates},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found")

    service = await db.services.find_one({"_id": to_object_id(service_id)})
    return serialize_document(service)


@router.delete("/{service_id}")
async def delete_service(service_id: str, user=Depends(require_roles("director"))):
    db = get_database()
    studio_id = await _get_user_studio(db, user)
    result = await db.services.delete_one({"_id": to_object_id(service_id), "studioId": studio_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found")
    return {"message": "Service deleted successfully"}
