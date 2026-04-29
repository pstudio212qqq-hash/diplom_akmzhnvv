import os
from datetime import datetime, timedelta
from dotenv import load_dotenv
from pymongo import MongoClient
from bson import ObjectId

def add_demo_order():
    load_dotenv()
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017/photostudio")
    db_name = os.getenv("MONGODB_DB", "photostudio")
    client = MongoClient(uri)
    db = client[db_name]

    # Find Жанар Аскарова
    photographer = db.users.find_one({"email": "photo.director.qala1@gmail.com"})
    if not photographer:
        print("Photographer not found")
        return

    # Find a studio and service
    studio = db.studios.find_one({"_id": photographer["studioId"]})
    service = db.services.find_one({"studioId": studio["_id"]})
    
    # Find a client
    client_user = db.users.find_one({"role": "client"})
    if not client_user:
        print("Client not found")
        return

    now = datetime.utcnow()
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

    result = db.orders.insert_one(order)
    print(f"Order created with ID: {result.inserted_id}")

if __name__ == "__main__":
    add_demo_order()
