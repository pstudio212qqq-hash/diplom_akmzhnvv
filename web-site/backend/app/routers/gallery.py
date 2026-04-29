from pathlib import Path
from typing import Optional
from uuid import uuid4

import shutil
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status

from app.database import get_database
from app.deps import require_roles
from app.utils.serializers import serialize_document, to_object_id, utc_now
from app.utils.cloudinary_upload import upload_file_to_cloudinary

router = APIRouter(prefix="/gallery", tags=["gallery"])

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png"}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}


async def _get_director_studio(db, user):
    studio_id = user.get("studioId")
    if not studio_id:
        studio = await db.studios.find_one({"ownerId": user["_id"]})
        if studio:
            studio_id = studio["_id"]
    if not studio_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Сначала заполните данные фотостудии",
        )
    return studio_id


def _build_photo_response(photo, studio_name: Optional[str] = None):
    data = serialize_document(photo) or {}
    if studio_name:
        data["studioName"] = studio_name
    return data


@router.get("")
async def get_gallery(studioId: Optional[str] = None, limit: int = Query(150, ge=1, le=500)):
    db = get_database()
    filter_query = {}
    if studioId:
        try:
            filter_query["studioId"] = to_object_id(studioId)
        except Exception:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректная студия")

    photos = await db.gallery.find(filter_query).sort("createdAt", -1).limit(limit).to_list(None)
    if not photos:
        return []

    studio_ids = {photo["studioId"] for photo in photos if photo.get("studioId")}
    studios = await db.studios.find({"_id": {"$in": list(studio_ids)}}).to_list(None)
    studio_map = {studio["_id"]: studio.get("name") for studio in studios}

    return [_build_photo_response(photo, studio_map.get(photo.get("studioId"))) for photo in photos]


@router.get("/mine")
async def get_my_gallery(user=Depends(require_roles("director"))):
    db = get_database()
    studio_id = await _get_director_studio(db, user)
    photos = await db.gallery.find({"studioId": studio_id}).sort("createdAt", -1).to_list(None)
    return [_build_photo_response(photo) for photo in photos]


@router.post("", status_code=status.HTTP_201_CREATED)
async def upload_photo(
    file: UploadFile = File(...),
    user=Depends(require_roles("director")),
):
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Разрешены только JPG и PNG")

    db = get_database()
    studio_id = await _get_director_studio(db, user)

    content = await file.read()
    cloudinary_url = upload_file_to_cloudinary(content, folder=f"gallery/{studio_id}")

    photo_doc = {
        "studioId": studio_id,
        "uploaderId": user["_id"],
        "originalName": file.filename or "",
        "contentType": file.content_type,
        "url": cloudinary_url,
        "createdAt": utc_now(),
    }

    result = await db.gallery.insert_one(photo_doc)
    photo_doc["_id"] = result.inserted_id

    return _build_photo_response(photo_doc)

@router.delete("/{photo_id}")
async def delete_photo(photo_id: str, user=Depends(require_roles("director"))):
    db = get_database()
    studio_id = await _get_director_studio(db, user)
    
    photo = await db.gallery.find_one({"_id": to_object_id(photo_id)})
    if not photo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Фото не найдено")
        
    if str(photo.get("studioId")) != str(studio_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Нет доступа")
            
    await db.gallery.delete_one({"_id": to_object_id(photo_id)})
    return {"message": "Фото удалено"}
