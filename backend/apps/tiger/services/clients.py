from ..client import fetch_all, lg_table


def get_client_balances(
    search: str | None = None,
    client_type: str = "all",
    non_zero_only: bool = True,
    limit: int = 50,
    offset: int = 0,
) -> dict:
    clcard = lg_table("CLCARD")
    gntotcl = lg_table("GNTOTCL", period=True)

    where_parts = ["C.ACTIVE = 0", "CHARINDEX('GRUP', ISNULL(C.SPECODE, '')) = 0"]
    params: list = []

    if client_type == "customer":
        where_parts.append("LEFT(C.CODE, 3) = '120'")
    elif client_type == "supplier":
        where_parts.append("LEFT(C.CODE, 3) = '320'")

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

    summary_rows = fetch_all(
        f"""
        SELECT
            ISNULL(SUM(CASE WHEN LEFT(C.CODE, 3) = '120' AND G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) AS receivables_tmt,
            ISNULL(SUM(CASE WHEN LEFT(C.CODE, 3) = '120' AND G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) AS receivables_usd,
            ISNULL(SUM(CASE WHEN LEFT(C.CODE, 3) = '320' AND G.TOTTYP = 1 THEN G.CREDIT - G.DEBIT END), 0) AS payables_tmt,
            ISNULL(SUM(CASE WHEN LEFT(C.CODE, 3) = '320' AND G.TOTTYP = 2 THEN G.CREDIT - G.DEBIT END), 0) AS payables_usd
        FROM {clcard} C WITH (NOLOCK)
        LEFT JOIN {gntotcl} G WITH (NOLOCK) ON G.CARDREF = C.LOGICALREF
        WHERE C.ACTIVE = 0
        """,
        cache_prefix="clients_summary",
    )

    results = fetch_all(
        f"""
        SELECT
            C.LOGICALREF AS client_ref,
            C.CODE AS code,
            C.DEFINITION_ AS name,
            LEFT(C.CODE, 3) AS group_code,
            LTRIM(RTRIM(CONCAT(ISNULL(C.TELNRS1, ''), ' ', ISNULL(C.TELNRS2, '')))) AS phone,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) AS balance_tmt,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) AS balance_usd
        FROM {clcard} C WITH (NOLOCK)
        LEFT JOIN {gntotcl} G WITH (NOLOCK) ON G.CARDREF = C.LOGICALREF
        WHERE {where_sql}
        GROUP BY C.LOGICALREF, C.CODE, C.DEFINITION_, C.TELNRS1, C.TELNRS2
        {having_sql}
        ORDER BY ABS(ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0)) DESC
        OFFSET %s ROWS FETCH NEXT %s ROWS ONLY
        """,
        [*params, offset, limit],
        cache_prefix="clients_list",
    )

    return {
        "summary": summary_rows[0] if summary_rows else {},
        "client_type": client_type,
        "limit": limit,
        "offset": offset,
        "count": len(results),
        "results": results,
    }
