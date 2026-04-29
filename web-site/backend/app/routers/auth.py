import re
from datetime import timedelta

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from passlib.context import CryptContext

from app.database import get_database
from app.deps import get_current_user
from app.email_service import generate_verification_code, send_password_reset_email
from app.schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    RefreshTokenRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.security import (
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
)
from app.utils.serializers import serialize_user, to_object_id, utc_now

router = APIRouter(prefix="/auth", tags=["auth"])

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

ROLE_VALUES = {"client", "photographer", "manager", "director", "superadmin"}


def validate_password(password: str) -> None:
    if len(password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Пароль должен содержать минимум 6 символов",
        )
    if not re.search(r"[A-ZА-ЯЁ]", password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Пароль должен начинаться с заглавной буквы",
        )
    if not re.search(r"[!@#$%^&*()_+\-=\[\]{};':\"\\|,.<>/?]", password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Пароль должен содержать специальный символ (!@#$%^&* и т.д.)",
        )


@router.post("/register")
async def register(payload: RegisterRequest):
    validate_password(payload.password)

    role = (payload.role or "client").lower()
    if role != "client":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Регистрация доступна только для клиентов",
        )
    if role not in ROLE_VALUES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Некорректная роль",
        )

    db = get_database()
    existing = await db.users.find_one({"email": payload.email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email уже используется",
        )

    hashed = pwd_context.hash(payload.password)
    now = utc_now()

    user_doc = {
        "name": payload.name,
        "email": payload.email,
        "password": hashed,
        "role": role,
        "phone": payload.phone or "",
        "isActive": True,
        "availabilityStatus": "available",
        "studioId": None,
        "emailVerified": True,
        "createdAt": now,
        "updatedAt": now,
    }

    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)

    access_token = create_access_token(user_id, role)
    refresh_token = create_refresh_token(user_id)

    return {
        "message": "Регистрация успешна!",
        "accessToken": access_token,
        "refreshToken": refresh_token,
        "userId": user_id,
        "role": role,
        "name": payload.name,
        "email": payload.email,
        "studioId": None,
    }


@router.post("/login")
async def login(payload: LoginRequest):
    db = get_database()
    user = await db.users.find_one({"email": payload.email})
    if not user or not pwd_context.verify(payload.password, user.get("password")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный email или пароль",
        )

    if not user.get("isActive", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Аккаунт деактивирован",
        )

    user_id = str(user["_id"])
    access_token = create_access_token(user_id, user["role"])
    refresh_token = create_refresh_token(user_id)

    return {
        "accessToken": access_token,
        "refreshToken": refresh_token,
        "role": user.get("role"),
        "userId": user_id,
        "name": user.get("name"),
        "email": user.get("email"),
        "studioId": str(user.get("studioId")) if user.get("studioId") else None,
    }


@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest):
    db = get_database()
    user = await db.users.find_one({"email": payload.email})
    if not user:
        return {
            "message": "Если указанный email зарегистрирован, на него отправлен код для сброса пароля"
        }

    code = generate_verification_code()
    expires_at = utc_now() + timedelta(minutes=5)

    await db.verificationcodes.delete_many({
        "email": payload.email,
        "type": "password_reset",
    })

    await db.verificationcodes.insert_one({
        "email": payload.email,
        "code": code,
        "type": "password_reset",
        "expiresAt": expires_at,
        "isUsed": False,
        "createdAt": utc_now(),
    })

    await send_password_reset_email(payload.email, code)

    return {
        "message": "Если указанный email зарегистрирован, на него отправлен код для сброса пароля"
    }


@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest):
    validate_password(payload.newPassword)

    db = get_database()
    code_doc = await db.verificationcodes.find_one({
        "email": payload.email,
        "code": payload.code,
        "type": "password_reset",
        "isUsed": False,
    })

    if not code_doc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неверный код подтверждения",
        )

    if utc_now() > code_doc.get("expiresAt"):
        await db.verificationcodes.delete_one({"_id": code_doc["_id"]})
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Код подтверждения истек",
        )

    user = await db.users.find_one({"email": payload.email})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Пользователь не найден",
        )

    hashed = pwd_context.hash(payload.newPassword)
    await db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {"password": hashed, "updatedAt": utc_now()}},
    )
    await db.verificationcodes.delete_one({"_id": code_doc["_id"]})

    return {"message": "Пароль успешно изменен"}


@router.post("/refresh")
async def refresh_token(payload: RefreshTokenRequest):
    try:
        decoded = decode_refresh_token(payload.refreshToken)
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid refresh token")

    user_id = decoded.get("id")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid refresh token")

    db = get_database()
    user = await db.users.find_one({"_id": to_object_id(user_id)})
    if not user:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid refresh token")

    access_token = create_access_token(str(user["_id"]), user["role"])

    return {
        "accessToken": access_token,
        "refreshToken": payload.refreshToken,
        "role": user.get("role"),
        "userId": str(user["_id"]),
        "name": user.get("name"),
        "email": user.get("email"),
        "studioId": str(user.get("studioId")) if user.get("studioId") else None,
    }


@router.get("/me")
async def me(current_user=Depends(get_current_user)):
    return serialize_user(current_user)
