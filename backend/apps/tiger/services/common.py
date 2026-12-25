from datetime import timedelta

from django.utils import timezone


def default_date_range(date_from: str | None, date_to: str | None) -> tuple[str, str]:
    today = timezone.localdate()
    start = date_from or (today - timedelta(days=30)).isoformat()
    end = date_to or today.isoformat()
    return start, end
