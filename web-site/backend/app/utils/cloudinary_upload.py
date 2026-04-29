import io
import cloudinary
import cloudinary.uploader
from app.config import get_settings


def configure_cloudinary() -> None:
    """Call this once at application startup."""
    settings = get_settings()
    cloudinary.config(
        cloud_name=settings.cloudinary_cloud_name,
        api_key=settings.cloudinary_api_key,
        api_secret=settings.cloudinary_api_secret,
        secure=True,
    )


def upload_file_to_cloudinary(
    file_bytes: bytes,
    folder: str,
    resource_type: str = "auto",
    public_id: str | None = None,
) -> str:
    """
    Upload raw bytes to Cloudinary and return the secure URL.

    Args:
        file_bytes:    Raw file content.
        folder:        Cloudinary folder name (e.g. 'gallery', 'locations', 'disks').
        resource_type: 'image', 'video', or 'auto'.
        public_id:     Optional custom public ID inside the folder.

    Returns:
        Secure HTTPS URL of the uploaded asset.
    """
    upload_kwargs: dict = {
        "folder": folder,
        "resource_type": resource_type,
    }
    if public_id:
        upload_kwargs["public_id"] = public_id

    print(f"DEBUG: Starting Cloudinary upload to folder: {folder}")
    
    # ПРОВЕРКА РАЗМЕРА (Cloudinary Free limit ~10MB)
    MAX_SIZE = 10 * 1024 * 1024  # 10MB
    if len(file_bytes) > MAX_SIZE:
        print(f"DEBUG: File too large ({len(file_bytes)} bytes). Compressing...")
        from PIL import Image
        
        # Загружаем изображение
        img = Image.open(io.BytesIO(file_bytes))
        
        # Если это RGBA (PNG), конвертируем в RGB для сохранения в JPEG (он легче)
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")
            
        # Сжимаем
        buffer = io.BytesIO()
        img.save(buffer, format="JPEG", quality=85, optimize=True)
        
        # Если всё еще больше 10Мб, сжимаем сильнее
        if buffer.tell() > MAX_SIZE:
            buffer = io.BytesIO()
            img.save(buffer, format="JPEG", quality=70, optimize=True)
            
        file_bytes = buffer.getvalue()
        print(f"DEBUG: Compression done. New size: {len(file_bytes)} bytes")

    result = cloudinary.uploader.upload(io.BytesIO(file_bytes), **upload_kwargs)
    
    if "secure_url" not in result:
        print(f"DEBUG: Cloudinary upload failed! Result: {result}")
        raise Exception(f"Cloudinary error: {result.get('error', {}).get('message', 'Unknown error')}")
    
    print(f"DEBUG: Cloudinary upload success: {result['secure_url']}")
    return result["secure_url"]
