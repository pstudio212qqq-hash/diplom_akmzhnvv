import logging
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from app.database import get_database
from app.deps import get_current_user, require_roles
from app.schemas import ReviewCreate
from app.utils.serializers import serialize_document, to_object_id, utc_now

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/reviews", tags=["reviews"])

@router.post("", status_code=status.HTTP_201_CREATED)
async def create_review(payload: ReviewCreate):
    db = get_database()
    review_doc = payload.model_dump()
    review_doc["diskId"] = to_object_id(review_doc["diskId"])
    if review_doc.get("studioId"):
        review_doc["studioId"] = to_object_id(review_doc["studioId"])
    if review_doc.get("photographerId"):
        review_doc["photographerId"] = to_object_id(review_doc["photographerId"])
    
    # If no studioId provided, try to get it from the disk
    if not review_doc.get("studioId"):
        disk = await db.disks.find_one({"_id": review_doc["diskId"]})
        if disk and disk.get("studioId"):
            review_doc["studioId"] = disk["studioId"]
    
    review_doc["createdAt"] = utc_now()
    review_doc["isPublished"] = False
    
    result = await db.reviews.insert_one(review_doc)
    created = await db.reviews.find_one({"_id": result.inserted_id})
    return serialize_document(created)

@router.get("/public")
async def get_public_reviews(studioId: Optional[str] = None):
    """Public endpoint - returns only published reviews"""
    db = get_database()
    filter_query = {"isPublished": True}
    filtered_studio_name: Optional[str] = None
    if studioId:
        try:
            sid = to_object_id(studioId)
            # Cache studio name for all reviews in this request
            studio_doc = await db.studios.find_one({"_id": sid})
            if studio_doc:
                filtered_studio_name = studio_doc.get("name", "")
            # Find all orders belonging to this studio
            orders_cursor = db.orders.find({"studioId": sid})
            orders = await orders_cursor.to_list(None)
            order_ids = [o["_id"] for o in orders]
            
            # Find all disks belonging to these orders
            disks_cursor = db.disks.find({"orderId": {"$in": order_ids}})
            disks = await disks_cursor.to_list(None)
            disk_ids = [d["_id"] for d in disks]
            
            filter_query["$or"] = [
                {"studioId": sid},
                {"diskId": {"$in": disk_ids}}
            ]
        except Exception:
            pass
    reviews = await db.reviews.find(filter_query).sort("createdAt", -1).limit(50).to_list(None)
    result = []
    for r in reviews:
        doc = serialize_document(r)
        
        disk = None
        if r.get("diskId"):
            disk = await db.disks.find_one({"_id": r["diskId"]})
            
        if disk:
            doc["disk"] = {"title": disk.get("title"), "slug": disk.get("slug")}
            
        if r.get("photographerId"):
            photographer = await db.users.find_one({"_id": r["photographerId"]})
            if photographer:
                doc["photographer"] = {"name": photographer.get("name")}

        if r.get("studioId"):
            studio = await db.studios.find_one({"_id": r["studioId"]})
            if studio:
                doc["studioName"] = studio.get("name", "")
        elif filtered_studio_name and not doc.get("studioName"):
            # Review linked via disk — inherit studio name from the filter
            doc["studioName"] = filtered_studio_name

        if not doc.get("clientName") and disk:
            order = await db.orders.find_one({"_id": disk.get("orderId")})
            if order:
                client = await db.users.find_one({"_id": order.get("clientId")})
                if client:
                    doc["clientName"] = client.get("name", "")

        result.append(doc)
    return result

@router.get("")
async def get_reviews(user=Depends(require_roles("superadmin", "director", "photographer"))):
    db = get_database()
    filter_query = {}
    role = user.get("role")
    user_id = user["_id"]
    
    logger.info(f"GET /reviews - role={role}, user_id={user_id}")
    
    if role in ("director", "manager"):
        # Director: studio.ownerId == user._id
        # Manager: user.studioId -> studio
        studio = None
        if role == "director":
            studio = await db.studios.find_one({"ownerId": user_id})
        if not studio and user.get("studioId"):
            studio = await db.studios.find_one({"_id": user["studioId"]})
        
        if studio:
            studio_id = studio["_id"]
            logger.info(f"Found studio {studio_id} for user {user_id}")
            
            # Get all disk IDs belonging to this studio
            disks_cursor = db.disks.find({"studioId": studio_id})
            disks = await disks_cursor.to_list(None)
            disk_ids = [d["_id"] for d in disks]
            
            # Also get disk IDs from orders belonging to this studio
            orders_cursor = db.orders.find({"studioId": studio_id})
            orders = await orders_cursor.to_list(None)
            order_ids = [o["_id"] for o in orders]
            
            order_disks = await db.disks.find({"orderId": {"$in": order_ids}}).to_list(None)
            order_disk_ids = [d["_id"] for d in order_disks]
            
            all_disk_ids = list(set(disk_ids + order_disk_ids))
            
            filter_query = {
                "$or": [
                    {"studioId": studio_id},
                    {"diskId": {"$in": all_disk_ids}},
                    {"reviewType": "studio", "diskId": {"$in": all_disk_ids}},
                ]
            }
            logger.info(f"Filter: studio_id={studio_id}, disk_ids count={len(all_disk_ids)}")
        else:
            logger.warning(f"No studio found for user {user_id} role={role}")
            
    elif role == "photographer":
        filter_query = {
            "$or": [
                {"photographerId": user_id},
                {"reviewType": "photographer", "photographerId": user_id},
            ]
        }
        
    reviews = await db.reviews.find(filter_query).sort("createdAt", -1).limit(100).to_list(None)
    logger.info(f"Found {len(reviews)} reviews")
    
    result = []
    for r in reviews:
        doc = serialize_document(r)
        
        # Get disk info
        disk = None
        if r.get("diskId"):
            disk = await db.disks.find_one({"_id": r["diskId"]})
        if disk:
            doc["disk"] = {"title": disk.get("title"), "slug": disk.get("slug")}
        
        # Get photographer name
        if r.get("photographerId"):
            photographer = await db.users.find_one({"_id": r["photographerId"]})
            if photographer:
                doc["photographer"] = {"name": photographer.get("name")}

        # Get client name from disk -> order -> client
        if not doc.get("clientName") and disk:
            order = await db.orders.find_one({"_id": disk.get("orderId")})
            if order:
                client = await db.users.find_one({"_id": order.get("clientId")})
                if client:
                    doc["clientName"] = client.get("name", "")
                
        result.append(doc)
        
    return result

@router.patch("/{review_id}/publish")
async def toggle_publish(review_id: str, user=Depends(require_roles("director", "superadmin"))):
    db = get_database()
    review = await db.reviews.find_one({"_id": to_object_id(review_id)})
    if not review:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
    new_val = not review.get("isPublished", False)
    await db.reviews.update_one({"_id": to_object_id(review_id)}, {"$set": {"isPublished": new_val}})
    return {"isPublished": new_val}
