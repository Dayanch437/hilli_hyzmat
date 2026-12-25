import time

from tiger.client import tiger_cursor


def tiger_latency_ms() -> int:
    """Ask Tiger one trivial question; raises TigerConnectionError when it is unreachable."""
    started = time.monotonic()
    with tiger_cursor() as cursor:
        cursor.execute("SELECT 1 AS ok")
        cursor.fetchall()
    return round((time.monotonic() - started) * 1000)
