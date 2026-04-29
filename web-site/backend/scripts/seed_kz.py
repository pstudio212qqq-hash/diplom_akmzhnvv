import argparse
import os
from datetime import datetime, timedelta
from typing import Dict

from dotenv import load_dotenv
from passlib.context import CryptContext
from pymongo import MongoClient
from pymongo.uri_parser import parse_uri

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def load_database():
    load_dotenv()
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017/photostudio")
    db_name = os.getenv("MONGODB_DB")
    if not db_name:
        parsed = parse_uri(uri)
        db_name = parsed.get("database") or "photostudio"
    client = MongoClient(uri)
    return client[db_name]


def make_user(name: str, email: str, role: str, phone: str, password: str, studio_id=None, created_by=None):
    now = datetime.utcnow()
    return {
        "name": name,
        "email": email,
        "password": hash_password(password),
        "role": role,
        "phone": phone,
        "studioId": studio_id,
        "createdBy": created_by,
        "isActive": True,
        "availabilityStatus": "available",
        "emailVerified": True,
        "createdAt": now,
        "updatedAt": now,
    }


def make_studio(owner_id, data: Dict):
    now = datetime.utcnow()
    return {
        "name": data["name"],
        "city": data["city"],
        "address": data["address"],
        "description": data["description"],
        "phone": data["phone"],
        "email": data["email"],
        "photos": data.get("photos", []),
        "workdayStart": data.get("workdayStart", "09:00"),
        "workdayEnd": data.get("workdayEnd", "20:00"),
        "slotStepMinutes": data.get("slotStepMinutes", 30),
        "ownerId": owner_id,
        "createdAt": now,
        "updatedAt": now,
    }


def minutes_to_time(value: int) -> str:
    hours = value // 60
    minutes = value % 60
    return f"{hours:02d}:{minutes:02d}"


def time_to_minutes(value: str) -> int:
    hours, minutes = value.split(":")
    return int(hours) * 60 + int(minutes)


def make_order(studio_id, service, photographer_id, client_id, date_str, start_time, status, payment_status, comment=""):
    start_minutes = time_to_minutes(start_time)
    end_time = minutes_to_time(start_minutes + int(service["duration"]))
    now = datetime.utcnow()
    return {
        "studioId": studio_id,
        "serviceId": service["_id"],
        "serviceName": service["name"],
        "clientId": client_id,
        "photographerId": photographer_id,
        "date": date_str,
        "startTime": start_time,
        "endTime": end_time,
        "price": service["price"],
        "status": status,
        "paymentStatus": payment_status,
        "comment": comment,
        "result": None,
        "createdAt": now,
        "updatedAt": now,
    }


def seed(reset: bool) -> None:
    db = load_database()

    if reset:
        db.users.delete_many({})
        db.studios.delete_many({})
        db.services.delete_many({})
        db.orders.delete_many({})
        db.verificationcodes.delete_many({})
    else:
        collections_to_check = [
            "users",
            "studios",
            "services",
            "orders",
            "verificationcodes",
            "gallery",
            "schedules",
        ]
        has_data = any(db[name].find_one({}) is not None for name in collections_to_check)
        if has_data:
            print("Seed пропущен: база не пустая. Используйте --reset для пересоздания.")
            return

    password = "Qazaq!123"

    superadmin = make_user(
        name="Бекзат Админ",
        email="admin@gmail.com",
        role="superadmin",
        phone="+7 701 555 11 00",
        password=password,
    )
    superadmin_id = db.users.insert_one(superadmin).inserted_id

    studios_data = [
        {
            "name": "Qala Studio",
            "city": "Астана",
            "address": "пр. Мәңгілік Ел 45",
            "description": "Современная студия с просторными залами и естественным светом.",
            "phone": "+7 701 111 22 33",
            "email": "info@qala-studio.kz",
            "photos": ["/uploads/studios/qala-01.jpg", "/uploads/studios/qala-02.jpg"],
        },
        {
            "name": "Alatau Lens",
            "city": "Алматы",
            "address": "пр. Достык 120",
            "description": "Теплая атмосферная студия для семейных и брендовых съемок.",
            "phone": "+7 701 222 33 44",
            "email": "hello@alatau-lens.kz",
            "photos": ["/uploads/studios/alatau-01.jpg", "/uploads/studios/alatau-02.jpg"],
        },
    ]

    directors_data = [
        {
            "name": "Айдос Нуркенов",
            "email": "director.qala@gmail.com",
            "phone": "+7 701 300 11 22",
        },
        {
            "name": "Гульнур Касымова",
            "email": "director.alatau@gmail.com",
            "phone": "+7 701 300 33 44",
        },
    ]

    studios = []
    directors = []
    for data, director_info in zip(studios_data, directors_data):
        director = make_user(
            name=director_info["name"],
            email=director_info["email"],
            role="director",
            phone=director_info["phone"],
            password=password,
            created_by=superadmin_id,
        )
        director_id = db.users.insert_one(director).inserted_id

        studio = make_studio(director_id, data)
        studio_id = db.studios.insert_one(studio).inserted_id

        db.users.update_one({"_id": director_id}, {"$set": {"studioId": studio_id}})
        director["_id"] = director_id
        director["studioId"] = studio_id

        studios.append({"_id": studio_id, **data})
        directors.append(director)

    staff_by_studio = [
        {
            "manager": {"name": "Мадина Серикова", "phone": "+7 707 888 99 00"},
            "photographers": [
                {"name": "Жанар Аскарова", "phone": "+7 708 555 44 33"},
                {"name": "Ернар Сатканов", "phone": "+7 708 777 66 55"},
            ],
        },
        {
            "manager": {"name": "Алина Нурбаева", "phone": "+7 707 222 11 00"},
            "photographers": [
                {"name": "Айдана Кенжебаева", "phone": "+7 708 333 22 11"},
                {"name": "Данияр Ермеков", "phone": "+7 708 444 55 66"},
            ],
        },
    ]

    for index, director in enumerate(directors):
        studio_id = director["studioId"]
        staff = staff_by_studio[index % len(staff_by_studio)]
        manager = staff["manager"]
        photographers = staff["photographers"]

        db.users.insert_one(
            make_user(
                name=manager["name"],
                email=f"manager.{director['email'].split('@')[0]}@gmail.com",
                role="manager",
                phone=manager["phone"],
                password=password,
                studio_id=studio_id,
                created_by=director["_id"],
            )
        )

        for photo_index, photographer in enumerate(photographers, start=1):
            db.users.insert_one(
                make_user(
                    name=photographer["name"],
                    email=f"photo.{director['email'].split('@')[0]}{photo_index}@gmail.com",
                    role="photographer",
                    phone=photographer["phone"],
                    password=password,
                    studio_id=studio_id,
                    created_by=director["_id"],
                )
            )

    clients_info = [
        ("Аружан Тлеубек", "aruzhan@gmail.com", "+7 700 111 22 11"),
        ("Нурбол Сапар", "nurbol@gmail.com", "+7 700 333 44 55"),
        ("Айгерим Абдрахман", "aigerim@gmail.com", "+7 700 666 77 88"),
    ]
    clients = []
    for name, email, phone in clients_info:
        client = make_user(
            name=name,
            email=email,
            role="client",
            phone=phone,
            password=password,
        )
        client_id = db.users.insert_one(client).inserted_id
        clients.append(client_id)

    services_templates = [
        {
            "name": "Семейная фотосессия",
            "description": "Съемка до 6 человек, 60 минут, уютная атмосфера.",
            "price": 60000,
            "duration": 60,
        },
        {
            "name": "Love Story",
            "description": "Романтическая съемка в студии или на улице, 60 минут.",
            "price": 55000,
            "duration": 60,
        },
        {
            "name": "Бизнес портрет",
            "description": "Портрет для резюме или бренда, 45 минут.",
            "price": 70000,
            "duration": 45,
        },
    ]

    services_by_studio: Dict = {}
    for studio in studios:
        studio_photographers = [
            user["_id"] for user in db.users.find({
                "studioId": studio["_id"],
                "role": "photographer",
            })
        ]
        services = []
        for template in services_templates:
            service = {
                **template,
                "studioId": studio["_id"],
                "photographerIds": studio_photographers,
                "isActive": True,
                "createdAt": datetime.utcnow(),
                "updatedAt": datetime.utcnow(),
            }
            service_id = db.services.insert_one(service).inserted_id
            service["_id"] = service_id
            services.append(service)
        services_by_studio[studio["_id"]] = services

    print("Готово: добавлены тестовые данные (без заказов)")
    print("Пароль для всех пользователей:", password)
    print("Суперадмин: admin@gmail.com")
    for director in directors:
        print("Директор:", director["email"])


def main():
    parser = argparse.ArgumentParser(description="Seed demo data")
    parser.add_argument("--reset", action="store_true", help="Очистить коллекции перед заполнением")
    args = parser.parse_args()
    seed(args.reset)


if __name__ == "__main__":
    main()
