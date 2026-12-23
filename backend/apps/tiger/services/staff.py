from ..client import fetch_all, get_firm_nr, lg_table


def get_tiger_staff(
    search: str | None = None,
    active_days: int | None = None,
    non_zero_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> dict:
    firm_int = int(get_firm_nr())
    clcard = lg_table("CLCARD")
    gntotcl = lg_table("GNTOTCL", period=True)
    clfline = lg_table("CLFLINE", period=True)

    where_parts = [
        "C.ACTIVE = 0",
        "LEFT(C.CODE, 3) = '335'",
        "C.CODE NOT IN ('335', '335.TMT.0019')",
        "CHARINDEX('GRUP', ISNULL(C.SPECODE, '')) = 0",
    ]
    params: list = []

    if active_days is not None:
        where_parts.append(
            f"""EXISTS (
                SELECT 1
                FROM {clfline} L WITH (NOLOCK)
                WHERE L.CLIENTREF = C.LOGICALREF
                  AND L.CANCELLED = 0
                  AND L.DATE_ >= DATEADD(day, -%s, GETDATE())
            )"""
        )
        params.append(active_days)

    if search:
        like = f"%{search}%"
        where_parts.append("(C.CODE LIKE %s OR C.DEFINITION_ LIKE %s OR C.TELNRS1 LIKE %s)")
        params.extend([like, like, like])

    where_sql = " AND ".join(where_parts)
    having_sql = (
        "HAVING ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) <> 0 "
        "OR ISNULL(SUM(CASE WHEN G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) <> 0"
        if non_zero_only
        else ""
    )

    results = fetch_all(
        f"""
        SELECT
            C.LOGICALREF AS tiger_ref,
            C.CODE AS account_code,
            C.DEFINITION_ AS full_name,
            LTRIM(RTRIM(ISNULL(C.TELNRS1, ''))) AS phone,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) AS balance_tmt,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) AS balance_usd,
            (
                SELECT CONVERT(varchar(10), MAX(L.DATE_), 120)
                FROM {clfline} L WITH (NOLOCK)
                WHERE L.CLIENTREF = C.LOGICALREF AND L.CANCELLED = 0
            ) AS last_payroll_date
        FROM {clcard} C WITH (NOLOCK)
        LEFT JOIN {gntotcl} G WITH (NOLOCK) ON G.CARDREF = C.LOGICALREF
        WHERE {where_sql}
        GROUP BY C.LOGICALREF, C.CODE, C.DEFINITION_, C.TELNRS1
        {having_sql}
        ORDER BY last_payroll_date DESC, C.CODE
        OFFSET %s ROWS FETCH NEXT %s ROWS ONLY
        """,
        [*params, offset, limit],
        cache_prefix="tiger_staff_list",
    )

    salespeople = fetch_all(
        """
        SELECT
            LOGICALREF AS salesman_ref,
            CODE AS code,
            DEFINITION_ AS name
        FROM dbo.LG_SLSMAN WITH (NOLOCK)
        WHERE FIRMNR = %s AND ACTIVE = 0
        ORDER BY CODE
        """,
        (firm_int,),
        cache_prefix="tiger_salespeople",
        cache_ttl=300,
    )

    return {
        "active_days": active_days,
        "limit": limit,
        "offset": offset,
        "count": len(results),
        "results": results,
        "salespeople": salespeople,
    }


def get_tiger_staff_ledger(
    account_code: str,
    date_from: str | None = None,
    date_to: str | None = None,
    limit: int | None = None,
) -> dict | None:
    clcard = lg_table("CLCARD")
    gntotcl = lg_table("GNTOTCL", period=True)
    clfline = lg_table("CLFLINE", period=True)

    card_rows = fetch_all(
        f"""
        SELECT
            C.LOGICALREF AS tiger_ref,
            C.CODE AS account_code,
            C.DEFINITION_ AS full_name,
            LTRIM(RTRIM(ISNULL(C.TELNRS1, ''))) AS phone,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) AS balance_tmt,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) AS balance_usd
        FROM {clcard} C WITH (NOLOCK)
        LEFT JOIN {gntotcl} G WITH (NOLOCK) ON G.CARDREF = C.LOGICALREF
        WHERE C.ACTIVE = 0
          AND LEFT(C.CODE, 3) = '335'
          AND C.CODE = %s
        GROUP BY C.LOGICALREF, C.CODE, C.DEFINITION_, C.TELNRS1
        """,
        (account_code,),
        cache_prefix="tiger_staff_card",
    )
    if not card_rows:
        return None

    date_filters = []
    filter_params: list = [account_code]
    if date_from:
        date_filters.append("AND L.DATE_ >= %s")
        filter_params.append(date_from)
    if date_to:
        date_filters.append("AND L.DATE_ <= %s")
        filter_params.append(date_to)
    date_sql = " ".join(date_filters)

    top_sql = "TOP (%s)" if limit is not None else ""
    entry_params = [limit, *filter_params] if limit is not None else filter_params

    entries = fetch_all(
        f"""
        SELECT {top_sql}
            CONVERT(varchar(10), L.DATE_, 120) AS date,
            L.TRCODE AS trcode,
            CASE WHEN L.SIGN = 1 THEN 'salary_accrued' ELSE 'paid_or_advance' END AS entry_type,
            L.AMOUNT AS amount_tmt,
            L.REPORTNET AS amount_usd,
            L.LINEEXP AS description
        FROM {clfline} L WITH (NOLOCK)
        INNER JOIN {clcard} C WITH (NOLOCK) ON C.LOGICALREF = L.CLIENTREF
        WHERE C.CODE = %s
          AND L.CANCELLED = 0
          {date_sql}
        ORDER BY L.DATE_ DESC, L.LOGICALREF DESC
        """,
        entry_params,
        cache_prefix="tiger_staff_ledger",
    )

    by_month = fetch_all(
        f"""
        SELECT
            LEFT(CONVERT(varchar(10), L.DATE_, 120), 7) AS month,
            ISNULL(SUM(CASE WHEN L.SIGN = 1 THEN L.AMOUNT ELSE 0 END), 0) AS salary_accrued_tmt,
            ISNULL(SUM(CASE WHEN L.SIGN = 0 THEN L.AMOUNT ELSE 0 END), 0) AS paid_or_advance_tmt,
            ISNULL(SUM(CASE WHEN L.SIGN = 1 THEN L.REPORTNET ELSE 0 END), 0) AS salary_accrued_usd,
            ISNULL(SUM(CASE WHEN L.SIGN = 0 THEN L.REPORTNET ELSE 0 END), 0) AS paid_or_advance_usd,
            COUNT(*) AS entry_count
        FROM {clfline} L WITH (NOLOCK)
        INNER JOIN {clcard} C WITH (NOLOCK) ON C.LOGICALREF = L.CLIENTREF
        WHERE C.CODE = %s
          AND L.CANCELLED = 0
          {date_sql}
        GROUP BY LEFT(CONVERT(varchar(10), L.DATE_, 120), 7)
        ORDER BY month DESC
        """,
        filter_params,
        cache_prefix="tiger_staff_ledger_monthly",
    )

    summary = {
        "total_salary_accrued_tmt": round(sum(m["salary_accrued_tmt"] for m in by_month), 2),
        "total_paid_or_advance_tmt": round(sum(m["paid_or_advance_tmt"] for m in by_month), 2),
        "total_salary_accrued_usd": round(sum(m["salary_accrued_usd"] for m in by_month), 2),
        "total_paid_or_advance_usd": round(sum(m["paid_or_advance_usd"] for m in by_month), 2),
        "total_entries": sum(m["entry_count"] for m in by_month),
    }

    return {
        "staff": card_rows[0],
        "summary": summary,
        "by_month": by_month,
        "count": len(entries),
        "entries": entries,
    }
