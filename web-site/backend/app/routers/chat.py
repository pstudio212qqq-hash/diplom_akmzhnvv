from fastapi import APIRouter, Depends, HTTPException, status
from app.database import get_database
from app.deps import get_current_user
from app.utils.serializers import serialize_document, to_object_id, utc_now
from typing import List

router = APIRouter(prefix="/chat", tags=["chat"])

@router.get("/{order_id}")
async def get_chat_messages(order_id: str, user=Depends(get_current_user)):
    db = get_database()
    # Проверяем доступ к заказу
    order = await db.orders.find_one({"_id": to_object_id(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Заказ не найден")
    
    # Только участники (клиент, фотограф) или менеджеры студии могут видеть чат
    user_id_str = str(user["_id"])
    if user["role"] not in ["superadmin", "manager", "director"]:
        if str(order["clientId"]) != user_id_str and str(order["photographerId"]) != user_id_str:
            raise HTTPException(status_code=403, detail="Нет доступа к чату")

    messages = await db.messages.find({
        "orderId": to_object_id(order_id),
        "text": {"$ne": None, "$exists": True, "$not": {"$size": 0}} # Фильтруем пустые
    }).sort("createdAt", 1).to_list(None)
    
    # Дополнительная фильтрация на случай пустых строк
    messages = [m for m in messages if m.get("text") and str(m.get("text")).strip()]
    
    return [serialize_document(m) for m in messages]

@router.post("/{order_id}/read")
async def mark_messages_as_read(order_id: str, user=Depends(get_current_user)):
    db = get_database()
    # Помечаем все сообщения в этом чате, отправленные НЕ текущим пользователем, как прочитанные
    await db.messages.update_many(
        {
            "orderId": to_object_id(order_id),
            "senderId": {"$ne": user["_id"]},
            "isRead": False
        },
        {"$set": {"isRead": True}}
    )
    return {"status": "ok"}

@router.delete("/{order_id}")
async def clear_chat(order_id: str, user=Depends(get_current_user)):
    """Удаляет всю переписку чата заказа. Доступно участникам чата
    (клиент / фотограф) и сотрудникам студии (manager / director / superadmin)."""
    db = get_database()
    order = await db.orders.find_one({"_id": to_object_id(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Заказ не найден")

    user_id_str = str(user["_id"])
    if user["role"] not in ["superadmin", "manager", "director"]:
        if str(order.get("clientId")) != user_id_str and str(order.get("photographerId")) != user_id_str:
            raise HTTPException(status_code=403, detail="Нет доступа к чату")

    result = await db.messages.delete_many({"orderId": to_object_id(order_id)})
    return {"deleted": result.deleted_count}


@router.get("/unread/counts")
async def get_unread_counts(user=Depends(get_current_user)):
    db = get_database()
    # Ищем все непрочитанные сообщения, где отправитель — НЕ текущий пользователь
    pipeline = [
        {
            "$match": {
                "senderId": {"$ne": user["_id"]},
                "isRead": False
            }
        },
        {
            "$group": {
                "_id": "$orderId",
                "count": {"$sum": 1}
            }
        }
    ]
    results = await db.messages.aggregate(pipeline).to_list(None)
    # Возвращаем объект {order_id: count}
    return {str(res["_id"]): res["count"] for res in results}
