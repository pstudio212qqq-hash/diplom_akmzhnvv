from io import BytesIO, StringIO
from typing import Dict, List
import csv
import os
from datetime import datetime

from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas


STATUS_TRANSLATIONS = {
    "new": "Бронь",
    "waiting_payment": "Ожидает оплаты",
    "paid": "Оплачено",
    "assigned": "Назначен",
    "in_progress": "В работе",
    "completed": "Выполнен",
    "cancelled": "Отменен",
    "archived": "Архив",
}


def _register_fonts() -> Dict[str, str]:
    base_dir = os.path.dirname(os.path.dirname(__file__))
    fonts_dir = os.path.join(base_dir, "assets", "fonts")
    regular_path = os.path.join(fonts_dir, "Roboto-Regular.ttf")
    bold_path = os.path.join(fonts_dir, "Roboto-Bold.ttf")

    font_names = {
        "regular": "Helvetica",
        "bold": "Helvetica-Bold",
    }

    if os.path.exists(regular_path):
        pdfmetrics.registerFont(TTFont("Roboto", regular_path))
        font_names["regular"] = "Roboto"
    if os.path.exists(bold_path):
        pdfmetrics.registerFont(TTFont("Roboto-Bold", bold_path))
        font_names["bold"] = "Roboto-Bold"

    return font_names


def generate_csv(orders: List[Dict]) -> str:
    output = StringIO()
    writer = csv.writer(output, delimiter=";")

    writer.writerow([
        "№",
        "ID заказа",
        "Дата съемки",
        "Дата создания",
        "Клиент",
        "Email клиента",
        "Телефон клиента",
        "Фотограф",
        "Email фотографа",
        "Телефон фотографа",
        "Услуга",
        "Студия",
        "Цена (тг)",
        "Статус",
        "Комментарий",
    ])

    for index, order in enumerate(orders, start=1):
        client = order.get("client") or order.get("clientId") or {}
        photographer = order.get("photographer") or order.get("photographerId") or {}
        studio = order.get("studio") or order.get("studioId") or {}
        created_at = order.get("createdAt")
        date_value = order.get("date")
        studio_name = studio.get("name") if isinstance(studio, dict) else str(studio)

        writer.writerow([
            index,
            order.get("_id", ""),
            _format_date(date_value),
            _format_date(created_at),
            client.get("name", "—"),
            client.get("email", "—"),
            client.get("phone", "—"),
            photographer.get("name", "—") if photographer else "Не назначен",
            photographer.get("email", "—"),
            photographer.get("phone", "—"),
            order.get("serviceName") or order.get("service", "—"),
            studio_name or "—",
            order.get("price", 0),
            STATUS_TRANSLATIONS.get(order.get("status"), order.get("status", "—")),
            order.get("comment", ""),
        ])

    csv_content = output.getvalue()
    output.close()
    return "\ufeff" + csv_content


def generate_pdf(orders: List[Dict]) -> bytes:
    fonts = _register_fonts()
    buffer = BytesIO()
    doc = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    doc.setFont(fonts["bold"], 20)
    doc.drawCentredString(width / 2, height - 50, "Отчет по заказам")

    doc.setFont(fonts["regular"], 10)
    doc.drawCentredString(
        width / 2,
        height - 70,
        f"Дата формирования: {datetime.now().strftime('%d.%m.%Y')}",
    )

    total_orders = len(orders)
    total_revenue = sum(order.get("price", 0) or 0 for order in orders)
    avg_price = total_revenue / total_orders if total_orders else 0

    y = height - 110
    doc.setFont(fonts["bold"], 12)
    doc.drawString(50, y, "Сводка:")

    doc.setFont(fonts["regular"], 11)
    y -= 18
    doc.drawString(50, y, f"Всего заказов: {total_orders}")
    y -= 14
    doc.drawString(50, y, f"Общая выручка: {int(total_revenue):,} тг".replace(",", " "))
    y -= 14
    doc.drawString(50, y, f"Средний чек: {int(avg_price):,} тг".replace(",", " "))

    y -= 30
    doc.setFont(fonts["bold"], 12)
    doc.drawString(50, y, "Список заказов:")

    y -= 18
    headers = ["#", "Дата", "Клиент", "Фотограф", "Услуга", "Цена", "Статус"]
    col_widths = [24, 70, 120, 120, 100, 70, 70]

    def draw_row(values, y_pos, is_header=False):
        font = fonts["bold"] if is_header else fonts["regular"]
        size = 9 if is_header else 8
        doc.setFont(font, size)
        x = 50
        for value, width in zip(values, col_widths):
            doc.drawString(x, y_pos, str(value))
            x += width

    draw_row(headers, y, True)
    y -= 8
    doc.line(50, y, width - 50, y)
    y -= 14

    for index, order in enumerate(orders, start=1):
        if y < 80:
            doc.showPage()
            y = height - 60
            draw_row(headers, y, True)
            y -= 8
            doc.line(50, y, width - 50, y)
            y -= 14

        row = [
            index,
            _format_date(order.get("date")),
            (order.get("client") or order.get("clientId") or {}).get("name", "—"),
            (order.get("photographer") or order.get("photographerId") or {}).get("name", "—"),
            order.get("serviceName") or order.get("service", "—"),
            f"{order.get('price', 0)} тг" if order.get("price") is not None else "—",
            STATUS_TRANSLATIONS.get(order.get("status"), order.get("status", "—")),
        ]
        draw_row(row, y)
        y -= 12

    doc.save()
    pdf_data = buffer.getvalue()
    buffer.close()
    return pdf_data


def _format_date(value) -> str:
    if not value:
        return ""
    if isinstance(value, datetime):
        return value.strftime("%d.%m.%Y")
    try:
        parsed = datetime.fromisoformat(str(value))
        return parsed.strftime("%d.%m.%Y")
    except ValueError:
        return str(value)
