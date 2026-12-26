"""Sellers, categories, customers and costs for the commercial director."""

from ..client import fetch_all, get_firm_nr, lg_table

# Returns count as negative sales everywhere, the same as in sales.py
NET = "CASE WHEN STL.TRCODE IN (2, 3) THEN -STL.LINENET ELSE STL.LINENET END"
COST = (
    "CASE WHEN STL.TRCODE IN (2, 3) THEN -(STL.AMOUNT * STL.OUTCOST) "
    "ELSE (STL.AMOUNT * STL.OUTCOST) END"
)


def _sales_lines() -> str:
    return f"""
        FROM {lg_table("STLINE", period=True)} STL WITH (NOLOCK)
        INNER JOIN {lg_table("INVOICE", period=True)} INV WITH (NOLOCK)
            ON INV.LOGICALREF = STL.INVOICEREF
    """


SOLD = """
    STL.TRCODE IN (2, 3, 7, 8, 9) AND STL.LINETYPE IN (0, 4) AND STL.BILLED = 1
    AND STL.CANCELLED = 0 AND INV.CANCELLED = 0 AND STL.DATE_ >= %s AND STL.DATE_ <= %s
"""


def get_sales_by_seller(active_since: str, date_from: str, date_to: str) -> list[dict]:
    """Sellers with any sale since `active_since`; the figures cover date_from..date_to."""
    in_range = "STL.DATE_ >= %s"
    return fetch_all(
        f"""
        SELECT
            STL.SALESMANREF AS ref, ISNULL(M.CODE, '') AS code, ISNULL(M.DEFINITION_, '') AS name,
            ISNULL(SUM(CASE WHEN {in_range} THEN {NET} END), 0) AS net_revenue,
            COUNT(DISTINCT CASE WHEN {in_range} THEN STL.INVOICEREF END) AS invoice_count
        {_sales_lines()}
        LEFT JOIN dbo.LG_SLSMAN M WITH (NOLOCK)
            ON M.LOGICALREF = STL.SALESMANREF AND M.FIRMNR = %s
        WHERE {SOLD}
        GROUP BY STL.SALESMANREF, M.CODE, M.DEFINITION_
        ORDER BY net_revenue DESC
        """,
        (date_from, date_from, int(get_firm_nr()), active_since, date_to),
        cache_prefix="commercial_sellers",
    )


def get_sales_by_category(date_from: str, date_to: str) -> list[dict]:
    """
    Product groups; services on sales invoices come back with an empty group.
    Tiger fills costs in later, so `costed_revenue` tells how much of the revenue has one.
    """
    return fetch_all(
        f"""
        SELECT
            ISNULL(I.STGRPCODE, '') AS category,
            ISNULL(SUM({NET}), 0) AS net_revenue, ISNULL(SUM({COST}), 0) AS total_cost,
            ISNULL(SUM(CASE WHEN STL.OUTCOST > 0 THEN {NET} END), 0) AS costed_revenue,
            COUNT(DISTINCT STL.INVOICEREF) AS invoice_count,
            ISNULL(SUM(CASE WHEN STL.LINETYPE <> 0 THEN 0
                WHEN STL.TRCODE IN (2, 3) THEN -STL.AMOUNT ELSE STL.AMOUNT END), 0) AS pieces
        {_sales_lines()}
        LEFT JOIN {lg_table("ITEMS")} I WITH (NOLOCK)
            ON I.LOGICALREF = STL.STOCKREF AND STL.LINETYPE = 0
        WHERE {SOLD}
        GROUP BY ISNULL(I.STGRPCODE, '')
        ORDER BY net_revenue DESC
        """,
        (date_from, date_to),
        cache_prefix="commercial_categories",
    )


def get_item_costs() -> dict[str, float]:
    """Unit cost of each product at its latest sale. Never sold or without cost: absent."""
    rows = fetch_all(
        f"""
        SELECT I.CODE AS code, L.OUTCOST AS cost
        FROM (
            SELECT STL.STOCKREF, STL.OUTCOST, ROW_NUMBER() OVER (
                PARTITION BY STL.STOCKREF ORDER BY STL.DATE_ DESC, STL.LOGICALREF DESC) AS n
            FROM {lg_table("STLINE", period=True)} STL WITH (NOLOCK)
            WHERE STL.TRCODE IN (7, 8) AND STL.LINETYPE = 0 AND STL.CANCELLED = 0
              AND STL.OUTCOST > 0
        ) L
        INNER JOIN {lg_table("ITEMS")} I WITH (NOLOCK) ON I.LOGICALREF = L.STOCKREF
        WHERE L.n = 1
        """,
        cache_prefix="commercial_costs",
        cache_ttl=300,
    )
    return {row["code"]: row["cost"] for row in rows}


def get_customers(date_from: str, date_to: str) -> list[dict]:
    """
    Every customer account (120.*), latest buyers first. `month_sales` covers
    date_from..date_to; the other figures cover the whole Tiger period.
    """
    invoice = lg_table("INVOICE", period=True)
    signed = "CASE WHEN INV.TRCODE IN (2, 3) THEN -INV.NETTOTAL ELSE INV.NETTOTAL END"
    return fetch_all(
        f"""
        SELECT
            C.LOGICALREF AS ref, C.CODE AS code, C.DEFINITION_ AS name,
            ISNULL(C.TELNRS1, '') AS phone, ISNULL(C.CITY, '') AS city,
            CONVERT(varchar(10), C.CAPIBLOCK_CREADEDDATE, 120) AS created,
            ISNULL(S.total, 0) AS total_sales, ISNULL(S.month_total, 0) AS month_sales,
            ISNULL(S.invoices, 0) AS invoice_count,
            CONVERT(varchar(10), S.last_date, 120) AS last_date,
            ISNULL(M.DEFINITION_, '') AS seller
        FROM {lg_table("CLCARD")} C WITH (NOLOCK)
        LEFT JOIN (
            SELECT INV.CLIENTREF, SUM({signed}) AS total,
                SUM(CASE WHEN INV.DATE_ >= %s AND INV.DATE_ <= %s THEN {signed} END) AS month_total,
                SUM(CASE WHEN INV.TRCODE IN (7, 8, 9) THEN 1 ELSE 0 END) AS invoices,
                MAX(CASE WHEN INV.TRCODE IN (7, 8, 9) THEN INV.DATE_ END) AS last_date,
                MAX(CASE WHEN INV.TRCODE IN (7, 8, 9) THEN INV.LOGICALREF END) AS last_ref
            FROM {invoice} INV WITH (NOLOCK)
            WHERE INV.CANCELLED = 0 AND INV.TRCODE IN (2, 3, 7, 8, 9)
            GROUP BY INV.CLIENTREF
        ) S ON S.CLIENTREF = C.LOGICALREF
        LEFT JOIN {invoice} L WITH (NOLOCK) ON L.LOGICALREF = S.last_ref
        LEFT JOIN dbo.LG_SLSMAN M WITH (NOLOCK) ON M.LOGICALREF = L.SALESMANREF AND M.FIRMNR = %s
        WHERE C.ACTIVE = 0 AND C.CODE LIKE '120.%%'
          AND CHARINDEX('GRUP', ISNULL(C.SPECODE, '')) = 0
        ORDER BY S.last_date DESC, C.LOGICALREF DESC
        """,
        (date_from, date_to, int(get_firm_nr())),
        cache_prefix="commercial_customers",
    )
