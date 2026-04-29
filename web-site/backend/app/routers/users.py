from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from passlib.context import CryptContext
from pydantic import BaseModel

from app.database import get_database
from app.deps import get_current_user, require_roles
from app.schemas import UserCreate, UserUpdate
from app.utils.serializers import serialize_user, to_object_id, utc_now

router = APIRouter(prefix="/users", tags=["users"])

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

STAFF_ROLES = {"manager", "photographer"}


class AvailabilityUpdate(BaseModel):
    status: str


def _normalize_role(value: Optional[str]) -> Optional[str]:
    return value.lower().strip() if value else None


async def _get_director_studio(db, director_id):
    studio = await db.studios.find_one({"ownerId": director_id})
    if not studio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Сначала заполните данные фотостудии",
        )
    return studio


@router.get("")
async def get_users(role: Optional[str] = None, user=Depends(require_roles("superadmin", "director"))):
    db = get_database()
    role_value = _normalize_role(role)

    if user.get("role") == "superadmin":
        filter_query = {"role": role_value} if role_value else {}
    else:
        studio = await _get_director_studio(db, user["_id"])
        filter_query = {"studioId": studio["_id"]}
        if role_value:
            filter_query["role"] = role_value

    users = await db.users.find(filter_query).to_list(None)
    return [serialize_user(item) for item in users]


@router.get("/{user_id}")
async def get_user(user_id: str, user=Depends(get_current_user)):
    db = get_database()
    record = await db.users.find_one({"_id": to_object_id(user_id)})
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if user.get("role") == "superadmin":
        return serialize_user(record)

    if user.get("role") in {"director", "manager", "photographer"}:
        if record.get("studioId") != user.get("studioId"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        return serialize_user(record)

    if user.get("role") == "client" and record.get("_id") != user.get("_id"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    return serialize_user(record)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_user(payload: UserCreate, user=Depends(require_roles("superadmin", "director"))):
    db = get_database()
    existing = await db.users.find_one({"email": payload.email})
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email уже используется")

    role_value = _normalize_role(payload.role)
    if not role_value:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректная роль")

    studio_id = None

    if user.get("role") == "superadmin":
        if role_value != "director":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Суперадмин может создавать только директоров",
            )
    elif user.get("role") == "director":
        if role_value not in STAFF_ROLES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Директор может создавать только менеджеров и фотографов",
            )
        studio = await _get_director_studio(db, user["_id"])
        studio_id = studio["_id"]
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    now = utc_now()
    hashed = pwd_context.hash(payload.password)
    user_doc = payload.model_dump()
    user_doc["password"] = hashed
    user_doc["role"] = role_value
    user_doc["isActive"] = True
    user_doc["availabilityStatus"] = "available"
    user_doc["emailVerified"] = True
    user_doc["createdBy"] = user["_id"]
    user_doc["createdAt"] = now
    user_doc["updatedAt"] = now
    user_doc["studioId"] = studio_id

    result = await db.users.insert_one(user_doc)
    created = await db.users.find_one({"_id": result.inserted_id})
    return serialize_user(created)


@router.put("/{user_id}")
async def update_user(user_id: str, payload: UserUpdate, user=Depends(require_roles("superadmin", "director"))):
    db = get_database()
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}

    if user.get("role") == "director":
        studio = await _get_director_studio(db, user["_id"])
        target = await db.users.find_one({"_id": to_object_id(user_id)})
        if not target:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        if target.get("studioId") != studio["_id"] or target.get("role") not in STAFF_ROLES:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        if "role" in updates and updates["role"] != target.get("role"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нельзя менять роль сотрудника")
        if "studioId" in updates:
            updates.pop("studioId")

    if "email" in updates:
        existing = await db.users.find_one({"email": updates["email"], "_id": {"$ne": to_object_id(user_id)}})
        if existing:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email уже используется")

    if "password" in updates:
        updates["password"] = pwd_context.hash(updates["password"])

    updates["updatedAt"] = utc_now()

    result = await db.users.update_one(
        {"_id": to_object_id(user_id)},
        {"$set": updates},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    updated = await db.users.find_one({"_id": to_object_id(user_id)})
    return serialize_user(updated)


@router.delete("/{user_id}")
async def delete_user(user_id: str, user=Depends(require_roles("superadmin", "director"))):
    db = get_database()

    if user.get("role") == "director":
        studio = await _get_director_studio(db, user["_id"])
        target = await db.users.find_one({"_id": to_object_id(user_id)})
        if not target:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        if target.get("studioId") != studio["_id"] or target.get("role") not in STAFF_ROLES:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    result = await db.users.delete_one({"_id": to_object_id(user_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return {"message": "User deleted"}


@router.patch("/{user_id}/toggle-status")
async def toggle_user_status(user_id: str, user=Depends(require_roles("superadmin", "director"))):
    db = get_database()
    record = await db.users.find_one({"_id": to_object_id(user_id)})
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if user.get("role") == "director":
        studio = await _get_director_studio(db, user["_id"])
        if record.get("studioId") != studio["_id"] or record.get("role") not in STAFF_ROLES:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    new_status = not record.get("isActive", True)
    await db.users.update_one(
        {"_id": record["_id"]},
        {"$set": {"isActive": new_status, "updatedAt": utc_now()}},
    )

    if record.get("role") == "director":
        await db.users.update_many(
            {"createdBy": record["_id"], "role": {"$in": list(STAFF_ROLES)}},
            {"$set": {"isActive": new_status, "updatedAt": utc_now()}},
        )

    return {
        "message": "User activated" if new_status else "User deactivated",
        "user": {
            "id": str(record["_id"]),
            "name": record.get("name"),
            "email": record.get("email"),
            "isActive": new_status,
        },
    }


@router.patch("/me/availability")
async def update_availability(payload: AvailabilityUpdate, user=Depends(require_roles("photographer"))):
    status_value = payload.status.lower().strip()
    if status_value not in {"available", "unavailable"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректный статус")

    db = get_database()
    await db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {"availabilityStatus": status_value, "updatedAt": utc_now()}},
    )

    return {"message": "Статус обновлен", "availabilityStatus": status_value}
