from datetime import date
from typing import Optional, List

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: Optional[str] = None
    phone: Optional[str] = ""


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    code: str


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str
    newPassword: str = Field(..., min_length=6)


class RefreshTokenRequest(BaseModel):
    refreshToken: str


class OrderCreate(BaseModel):
    studioId: str
    serviceId: str
    photographerId: str
    date: date
    startTime: str
    endTime: Optional[str] = None
    comment: Optional[str] = None


class OrderUpdate(BaseModel):
    serviceId: Optional[str] = None
    photographerId: Optional[str] = None
    date: Optional[date] = None
    startTime: Optional[str] = None
    endTime: Optional[str] = None
    status: Optional[str] = None
    paymentStatus: Optional[str] = None
    result: Optional[str] = None
    comment: Optional[str] = None


class ServiceCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    price: float
    duration: int
    photographerIds: Optional[List[str]] = None
    isActive: Optional[bool] = True


class ServiceUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    duration: Optional[int] = None
    photographerIds: Optional[List[str]] = None
    isActive: Optional[bool] = None


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str
    phone: Optional[str] = ""
    studioId: Optional[str] = None


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    role: Optional[str] = None
    phone: Optional[str] = None
    studioId: Optional[str] = None
    isActive: Optional[bool] = None
    emailVerified: Optional[bool] = None
    availabilityStatus: Optional[str] = None


class StudioCreate(BaseModel):
    name: str
    city: str
    address: str
    description: Optional[str] = ""
    phone: Optional[str] = ""
    email: Optional[EmailStr] = None
    photos: Optional[List[str]] = None
    workdayStart: Optional[str] = "09:00"
    workdayEnd: Optional[str] = "20:00"
    slotStepMinutes: Optional[int] = 30


class StudioUpdate(BaseModel):
    name: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    photos: Optional[List[str]] = None
    workdayStart: Optional[str] = None
    workdayEnd: Optional[str] = None
    slotStepMinutes: Optional[int] = None


class ScheduleCreate(BaseModel):
    date: date
    startTime: str
    endTime: str
    available: Optional[bool] = True


class ScheduleUpdate(BaseModel):
    date: Optional[date] = None
    startTime: Optional[str] = None
    endTime: Optional[str] = None
    available: Optional[bool] = None


class ReviewCreate(BaseModel):
    diskId: str
    studioId: Optional[str] = None
    photographerId: Optional[str] = None
    reviewType: Optional[str] = "studio"  # "studio" or "photographer"
    rating: int = Field(..., ge=1, le=5)
    text: str

