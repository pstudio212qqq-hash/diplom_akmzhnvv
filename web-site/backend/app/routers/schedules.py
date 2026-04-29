from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from app.database import get_database
from app.deps import get_current_user, require_roles
from app.schemas import ScheduleCreate, ScheduleUpdate
from app.utils.serializers import serialize_document, to_object_id, utc_now

router = APIRouter(prefix="/schedule", tags=["schedule"])


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_schedule(payload: ScheduleCreate, user=Depends(require_roles("photographer"))):
    db = get_database()
    schedule_doc = payload.model_dump()
    schedule_doc["photographerId"] = user["_id"]
    schedule_doc["createdAt"] = utc_now()

    result = await db.schedules.insert_one(schedule_doc)
    schedule = await db.schedules.find_one({"_id": result.inserted_id})
    return serialize_document(schedule)


@router.get("")
async def get_schedule(photographerId: Optional[str] = None, user=Depends(get_current_user)):
    db = get_database()
    if photographerId:
        filter_query = {"photographerId": to_object_id(photographerId)}
    else:
        filter_query = {"photographerId": user["_id"]}

    schedules = await db.schedules.find(filter_query).to_list(None)
    return [serialize_document(schedule) for schedule in schedules]


@router.put("/{schedule_id}")
async def update_schedule(
    schedule_id: str,
    payload: ScheduleUpdate,
    user=Depends(require_roles("photographer")),
):
    db = get_database()
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}

    result = await db.schedules.update_one(
        {"_id": to_object_id(schedule_id)},
        {"$set": updates},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Schedule not found")

    schedule = await db.schedules.find_one({"_id": to_object_id(schedule_id)})
    return serialize_document(schedule)


@router.delete("/{schedule_id}")
async def delete_schedule(schedule_id: str, user=Depends(require_roles("photographer"))):
    db = get_database()
    result = await db.schedules.delete_one({"_id": to_object_id(schedule_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Schedule not found")
    return {"message": "Schedule deleted"}
