from datetime import date, timedelta


def default_date_range(date_from: str | None, date_to: str | None) -> tuple[str, str]:
    today = date.today()
    start = date_from or (today - timedelta(days=30)).isoformat()
    end = date_to or today.isoformat()
    return start, end
