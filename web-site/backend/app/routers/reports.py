from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse

from app.database import get_database
from app.deps import require_roles
from app.utils.reports import generate_csv, generate_pdf
from app.utils.serializers import serialize_document, to_object_id

router = APIRouter(prefix="/reports", tags=["reports"])


def _parse_date(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value)
    except ValueError:
        return None


def _status_filter(status: Optional[str]) -> Optional[str]:
    return status.lower() if status else None


async def _get_user_studio_id(db, user):
    studio_id = user.get("studioId")
    if studio_id:
        return studio_id
    if user.get("role") == "director":
        studio = await db.studios.find_one({"ownerId": user["_id"]})
        if studio:
            return studio["_id"]
    return None


async def _hydrate_orders_with_people(db, orders: list[dict]) -> list[dict]:
    user_ids = set()
    for order in orders:
        if order.get("clientId"):
            user_ids.add(order["clientId"])
        if order.get("photographerId"):
            user_ids.add(order["photographerId"])

    users = []
    if user_ids:
        users = await db.users.find({"_id": {"$in": list(user_ids)}}).to_list(None)
    user_map = {
        user["_id"]: {
            "_id": str(user["_id"]),
            "name": user.get("name"),
            "email": user.get("email"),
            "phone": user.get("phone"),
        }
        for user in users
    }

    hydrated = []
    for order in orders:
        order_data = serialize_document(order) or {}
        order_data["client"] = user_map.get(order.get("clientId"))
        order_data["photographer"] = user_map.get(order.get("photographerId"))
        hydrated.append(order_data)

    return hydrated


@router.get("/summary")
async def get_summary(user=Depends(require_roles("superadmin", "director", "manager"))):
    db = get_database()

    filter_query = {"status": {"$ne": "cancelled"}}
    studio_id = await _get_user_studio_id(db, user)
    if studio_id and user.get("role") != "superadmin":
        filter_query["studioId"] = studio_id

    total_orders = await db.orders.count_documents(filter_query)
    revenue_pipeline = [
        {"$match": filter_query},
        {"$group": {"_id": None, "total": {"$sum": "$price"}}},
    ]
    revenue_result = await db.orders.aggregate(revenue_pipeline).to_list(1)
    total_revenue = revenue_result[0]["total"] if revenue_result else 0

    orders_by_status = await db.orders.aggregate([
        {"$match": filter_query},
        {"$group": {"_id": "$status", "count": {"$sum": 1}}},
    ]).to_list(None)
    orders_by_status_map = {item["_id"]: item["count"] for item in orders_by_status}

    user_stats_filter = {}
    if studio_id and user.get("role") != "superadmin":
        user_stats_filter["studioId"] = studio_id

    user_stats = await db.users.aggregate([
        {"$match": user_stats_filter} if user_stats_filter else {"$match": {}},
        {"$group": {"_id": "$role", "count": {"$sum": 1}}},
    ]).to_list(None)
    user_stats_map = {item["_id"]: item["count"] for item in user_stats}

    top_photographers_orders_pipeline = [
        {"$match": {**filter_query, "photographerId": {"$ne": None}}},
        {"$group": {"_id": "$photographerId", "orderCount": {"$sum": 1}}},
        {"$sort": {"orderCount": -1}},
        {"$limit": 5},
        {
            "$lookup": {
                "from": "users",
                "localField": "_id",
                "foreignField": "_id",
                "as": "photographer",
            }
        },
        {"$unwind": "$photographer"},
        {
            "$project": {
                "_id": 1,
                "name": "$photographer.name",
                "email": "$photographer.email",
                "orderCount": 1,
            }
        },
    ]

    top_photographers_orders = await db.orders.aggregate(top_photographers_orders_pipeline).to_list(None)
    for item in top_photographers_orders:
        if item.get("_id") is not None:
            item["_id"] = str(item["_id"])


    six_months_ago = datetime.utcnow() - timedelta(days=180)
    orders_by_month = await db.orders.aggregate([
        {"$match": {**filter_query, "createdAt": {"$gte": six_months_ago}}},
        {
            "$group": {
                "_id": {
                    "year": {"$year": "$createdAt"},
                    "month": {"$month": "$createdAt"},
                },
                "count": {"$sum": 1},
                "revenue": {"$sum": "$price"},
            }
        },
        {"$sort": {"_id.year": 1, "_id.month": 1}},
    ]).to_list(None)

    orders_by_month_formatted = [
        {
            "month": f"{item['_id']['year']}-{str(item['_id']['month']).zfill(2)}",
            "count": item.get("count", 0),
            "revenue": item.get("revenue", 0),
        }
        for item in orders_by_month
    ]

    recent_orders = await db.orders.find(filter_query).sort("createdAt", -1).limit(10).to_list(None)
    recent_orders = await _hydrate_orders_with_people(db, recent_orders)

    avg_order_price = total_revenue / total_orders if total_orders else 0
    completed_orders = await db.orders.count_documents({**filter_query, "status": "completed"})
    completion_rate = (completed_orders / total_orders) * 100 if total_orders else 0

    return {
        "totalOrders": total_orders,
        "totalRevenue": total_revenue,
        "avgOrderPrice": round(avg_order_price),
        "completionRate": round(completion_rate, 1),
        "userStats": user_stats_map,
        "ordersByStatus": orders_by_status_map,
        "topPhotographersByOrders": top_photographers_orders,
        "ordersByMonth": orders_by_month_formatted,
        "recentOrders": recent_orders,
    }


@router.get("/statistics")
async def get_statistics(
    startDate: Optional[str] = Query(default=None),
    endDate: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    photographerId: Optional[str] = Query(default=None),
    user=Depends(require_roles("superadmin", "director", "manager")),
):
    db = get_database()
    filter_query = {}

    studio_id = await _get_user_studio_id(db, user)
    if studio_id and user.get("role") != "superadmin":
        filter_query["studioId"] = studio_id

    start_dt = _parse_date(startDate)
    end_dt = _parse_date(endDate)
    if start_dt or end_dt:
        filter_query["createdAt"] = {}
        if start_dt:
            filter_query["createdAt"]["$gte"] = start_dt
        if end_dt:
            filter_query["createdAt"]["$lte"] = end_dt

    status_value = _status_filter(status)
    if status_value:
        filter_query["status"] = status_value

    if photographerId:
        filter_query["photographerId"] = to_object_id(photographerId)

    orders = await db.orders.find(filter_query).sort("createdAt", -1).to_list(None)
    orders = await _hydrate_orders_with_people(db, orders)

    total_revenue = sum(order.get("price", 0) or 0 for order in orders)
    total_orders = len(orders)
    avg_price = total_revenue / total_orders if total_orders else 0

    return {
        "totalRevenue": total_revenue,
        "totalOrders": total_orders,
        "avgPrice": round(avg_price),
        "orders": orders,
    }


@router.get("/export/pdf")
async def export_pdf(
    startDate: Optional[str] = Query(default=None),
    endDate: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    user=Depends(require_roles("superadmin", "director", "manager")),
):
    db = get_database()
    filter_query = {}

    studio_id = await _get_user_studio_id(db, user)
    if studio_id and user.get("role") != "superadmin":
        filter_query["studioId"] = studio_id

    start_dt = _parse_date(startDate)
    end_dt = _parse_date(endDate)
    if start_dt or end_dt:
        filter_query["createdAt"] = {}
        if start_dt:
            filter_query["createdAt"]["$gte"] = start_dt
        if end_dt:
            filter_query["createdAt"]["$lte"] = end_dt

    status_value = _status_filter(status)
    if status_value:
        filter_query["status"] = status_value

    orders = await db.orders.find(filter_query).sort("createdAt", -1).to_list(None)
    orders = await _hydrate_orders_with_people(db, orders)
    pdf_data = generate_pdf(orders)

    filename = f"orders-report-{int(datetime.utcnow().timestamp())}.pdf"
    return StreamingResponse(
        iter([pdf_data]),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=\"{filename}\""},
    )


@router.get("/export/csv")
async def export_csv(
    startDate: Optional[str] = Query(default=None),
    endDate: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    user=Depends(require_roles("superadmin", "director", "manager")),
):
    db = get_database()
    filter_query = {}

    studio_id = await _get_user_studio_id(db, user)
    if studio_id and user.get("role") != "superadmin":
        filter_query["studioId"] = studio_id

    start_dt = _parse_date(startDate)
    end_dt = _parse_date(endDate)
    if start_dt or end_dt:
        filter_query["createdAt"] = {}
        if start_dt:
            filter_query["createdAt"]["$gte"] = start_dt
        if end_dt:
            filter_query["createdAt"]["$lte"] = end_dt

    status_value = _status_filter(status)
    if status_value:
        filter_query["status"] = status_value

    orders = await db.orders.find(filter_query).sort("createdAt", -1).to_list(None)
    orders = await _hydrate_orders_with_people(db, orders)
    csv_data = generate_csv(orders)

    filename = f"orders-report-{int(datetime.utcnow().timestamp())}.csv"
    return StreamingResponse(
        iter([csv_data.encode("utf-8")]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename=\"{filename}\""},
    )


@router.get("/photographer-payments")
async def get_photographer_payments(
    startDate: Optional[str] = Query(default=None),
    endDate: Optional[str] = Query(default=None),
    percentage: float = Query(default=70),
    user=Depends(require_roles("superadmin", "director", "manager")),
):
    db = get_database()
    filter_query = {
        "status": "completed",
        "photographerId": {"$ne": None},
    }

    studio_id = await _get_user_studio_id(db, user)
    if studio_id and user.get("role") != "superadmin":
        filter_query["studioId"] = studio_id

    start_dt = _parse_date(startDate)
    end_dt = _parse_date(endDate)
    if start_dt or end_dt:
        filter_query["createdAt"] = {}
        if start_dt:
            filter_query["createdAt"]["$gte"] = start_dt
        if end_dt:
            filter_query["createdAt"]["$lte"] = end_dt

    pipeline = [
        {"$match": filter_query},
        {
            "$group": {
                "_id": "$photographerId",
                "totalOrders": {"$sum": 1},
                "totalRevenue": {"$sum": "$price"},
            }
        },
        {
            "$lookup": {
                "from": "users",
                "localField": "_id",
                "foreignField": "_id",
                "as": "photographer",
            }
        },
        {"$unwind": "$photographer"},
        {"$sort": {"totalRevenue": -1}},
    ]

    payments = await db.orders.aggregate(pipeline).to_list(None)

    payments_data = []
    for item in payments:
        revenue = item.get("totalRevenue", 0) or 0
        payment_amount = round(revenue * (percentage / 100), 2)
        photographer = item.get("photographer", {})
        payments_data.append({
            "photographerId": str(item.get("_id")),
            "name": photographer.get("name"),
            "email": photographer.get("email"),
            "phone": photographer.get("phone"),
            "totalOrders": item.get("totalOrders", 0),
            "totalRevenue": revenue,
            "payment": payment_amount,
        })

    summary = {
        "totalPhotographers": len(payments_data),
        "totalRevenue": sum(item["totalRevenue"] for item in payments_data),
        "totalPayments": sum(item["payment"] for item in payments_data),
        "percentage": percentage,
    }

    return {"summary": summary, "payments": payments_data}
