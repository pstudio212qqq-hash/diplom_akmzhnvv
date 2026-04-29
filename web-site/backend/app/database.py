from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import OperationFailure
from pymongo.uri_parser import parse_uri

from app.config import get_settings

settings = get_settings()

_client = AsyncIOMotorClient(settings.mongodb_uri)


def _resolve_db_name() -> str:
    if settings.mongodb_db:
        return settings.mongodb_db
    parsed = parse_uri(settings.mongodb_uri)
    return parsed.get("database") or "photostudio"


def get_database():
    return _client[_resolve_db_name()]


async def ensure_indexes() -> None:
    db = get_database()
    await db.users.create_index("email", unique=True)
    await db.users.create_index("role")
    await db.users.create_index("studioId")
    await db.verificationcodes.create_index("email")
    try:
        await db.verificationcodes.create_index("expiresAt", expireAfterSeconds=0)
    except OperationFailure as exc:
        if exc.code == 85:
            try:
                await db.verificationcodes.drop_index("expiresAt_1")
                await db.verificationcodes.create_index("expiresAt", expireAfterSeconds=0)
            except Exception:
                pass
        else:
            raise
    await db.studios.create_index("ownerId", unique=True)
    await db.services.create_index("studioId")
    await db.services.create_index("isActive")
    await db.orders.create_index("studioId")
    await db.orders.create_index("photographerId")
    await db.orders.create_index("date")
    await db.gallery.create_index("studioId")
    await db.gallery.create_index("uploaderId")
    await db.gallery.create_index("createdAt")
    await db.disks.create_index("orderId", unique=True)
    await db.disks.create_index("slug", unique=True)
    await db.disks.create_index("clientId")
    await db.disks.create_index("photographerId")
    # Chat indexes
    await db.messages.create_index("orderId")
    await db.messages.create_index("senderId")
    await db.messages.create_index("createdAt")
    await db.messages.create_index([("orderId", 1), ("isRead", 1)])
