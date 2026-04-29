import random
import smtplib
from email.message import EmailMessage

from starlette.concurrency import run_in_threadpool

from app.config import get_settings

settings = get_settings()


def generate_verification_code() -> str:
    return str(random.randint(100000, 999999))


def _send_message(message: EmailMessage) -> None:
    if not settings.smtp_host or not settings.smtp_user:
        print("=== MOCK EMAIL SENDER ===")
        print(f"Subject: {message['Subject']}")
        print(f"To: {message['To']}")
        print("=========================")
        return

    if settings.smtp_secure:
        server = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port)
    else:
        server = smtplib.SMTP(settings.smtp_host, settings.smtp_port)
    try:
        if not settings.smtp_secure:
            server.starttls()
        if settings.smtp_user:
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(message)
    finally:
        server.quit()


async def send_email(subject: str, html: str, recipient: str) -> None:
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = f"{settings.smtp_from_name} <{settings.smtp_user}>"
    message["To"] = recipient
    message.set_content("", subtype="plain")
    message.add_alternative(html, subtype="html")
    await run_in_threadpool(_send_message, message)


async def send_verification_email(email: str, code: str) -> None:
    html = f"""
    <div style=\"font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;\">
      <h2 style=\"color: #333;\">Подтверждение регистрации</h2>
      <p>Здравствуйте!</p>
      <p>Ваш код подтверждения:</p>
      <div style=\"background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0;\">
        {code}
      </div>
      <p>Код действителен в течение 5 минут.</p>
      <p style=\"color: #666; font-size: 14px;\">Если вы не регистрировались на нашем сайте, проигнорируйте это письмо.</p>
    </div>
    """
    await send_email("Подтверждение регистрации", html, email)


async def send_password_reset_email(email: str, code: str) -> None:
    html = f"""
    <div style=\"font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;\">
      <h2 style=\"color: #333;\">Сброс пароля</h2>
      <p>Здравствуйте!</p>
      <p>Вы запросили сброс пароля. Ваш код подтверждения:</p>
      <div style=\"background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0;\">
        {code}
      </div>
      <p>Код действителен в течение 5 минут.</p>
      <p style=\"color: #666; font-size: 14px;\">Если вы не запрашивали сброс пароля, проигнорируйте это письмо.</p>
    </div>
    """
    await send_email("Сброс пароля", html, email)
