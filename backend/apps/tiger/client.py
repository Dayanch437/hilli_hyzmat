import hashlib
import json
from contextlib import contextmanager
from datetime import date, datetime
from decimal import Decimal

import pymssql
from django.conf import settings
from django.core.cache import cache


class TigerConnectionError(Exception):
    """Raised when Logo Tiger SQL Server cannot be reached or queried."""


def get_tiger_config() -> dict:
    return settings.LOGO_TIGER


def get_firm_nr() -> str:
    firm = str(get_tiger_config()["FIRM_NR"]).zfill(3)
    if not firm.isdigit():
        raise ValueError(f"Invalid TIGER_FIRM_NR: {firm!r}")
    return firm


def get_period_nr() -> str:
    period = str(get_tiger_config()["PERIOD_NR"]).zfill(2)
    if not period.isdigit():
        raise ValueError(f"Invalid TIGER_PERIOD_NR: {period!r}")
    return period


def lg_table(name: str, period: bool = False) -> str:
    firm = get_firm_nr()
    if period:
        return f"dbo.LG_{firm}_{get_period_nr()}_{name}"
    return f"dbo.LG_{firm}_{name}"


def _serialize_value(value):
    if isinstance(value, Decimal):
        return round(float(value), 2)
    if isinstance(value, float):
        return round(value, 2)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, str):
        return value.strip()
    return value


def _serialize_rows(rows: list[dict]) -> list[dict]:
    return [{k: _serialize_value(v) for k, v in row.items()} for row in rows]


@contextmanager
def tiger_cursor():
    cfg = get_tiger_config()
    conn = None
    try:
        conn = pymssql.connect(
            server=cfg["HOST"],
            port=cfg["PORT"],
            user=cfg["USER"],
            password=cfg["PASSWORD"],
            database=cfg["NAME"],
            login_timeout=cfg["TIMEOUT"],
            timeout=cfg["TIMEOUT"],
            as_dict=True,
        )
        with conn.cursor() as cursor:
            yield cursor
    except pymssql.Error as exc:
        raise TigerConnectionError(f"Logo Tiger DB error: {exc}") from exc
    finally:
        if conn is not None:
            conn.close()


def _make_cache_key(prefix: str, params) -> str:
    raw = json.dumps({"prefix": prefix, "params": params}, default=str, sort_keys=True)
    digest = hashlib.sha256(raw.encode()).hexdigest()[:24]
    return f"tiger:{prefix}:{digest}"


def fetch_all(
    sql: str,
    params: tuple | list | None = None,
    *,
    cache_prefix: str | None = None,
    cache_ttl: int | None = None,
) -> list[dict]:
    ttl = get_tiger_config()["CACHE_TTL"] if cache_ttl is None else cache_ttl
    key = None
    if cache_prefix and ttl > 0:
        key = _make_cache_key(cache_prefix, params or ())
        cached = cache.get(key)
        if cached is not None:
            return cached

    with tiger_cursor() as cursor:
        cursor.execute(sql, tuple(params) if params else ())
        rows = _serialize_rows(cursor.fetchall())

    if key is not None:
        cache.set(key, rows, ttl)
    return rows
