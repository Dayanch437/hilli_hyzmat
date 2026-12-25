from django.conf import settings
from django.core.files.storage import FileSystemStorage


def private_storage() -> FileSystemStorage:
    """Files that are served only by views that check who is asking."""
    return FileSystemStorage(location=settings.PRIVATE_MEDIA_ROOT, base_url=None)
