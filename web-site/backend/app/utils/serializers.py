from datetime import datetime
from typing import Any, Dict, Iterable, Optional

from bson import ObjectId


class InvalidObjectId(ValueError):
    pass


def to_object_id(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except Exception as exc:
        raise InvalidObjectId("Invalid id") from exc


def _serialize_value(value: Any) -> Any:
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, list):
        return [_serialize_value(item) for item in value]
    if isinstance(value, dict):
        return {key: _serialize_value(val) for key, val in value.items()}
    return value


def serialize_document(doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if doc is None:
        return None
    doc = dict(doc)
    return {key: _serialize_value(value) for key, value in doc.items()}


def serialize_user(doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    data = serialize_document(doc)
    if not data:
        return data
    data.pop("password", None)
    return data


def serialize_order(order: Dict[str, Any]) -> Dict[str, Any]:
    order = serialize_document(order) or {}
    for key in ("clientId", "photographerId", "serviceId"):
        if key in order and isinstance(order[key], ObjectId):
            order[key] = str(order[key])
    return order


def normalize_status(status: Optional[str]) -> Optional[str]:
    if status is None:
        return None
    return status.strip().lower()


def utc_now() -> datetime:
    return datetime.utcnow()


def chunked(items: Iterable[ObjectId], size: int = 500) -> Iterable[list[ObjectId]]:
    bucket: list[ObjectId] = []
    for item in items:
        bucket.append(item)
        if len(bucket) >= size:
            yield bucket
            bucket = []
    if bucket:
        yield bucket
