from ..client import fetch_all, get_firm_nr, lg_table
from .common import default_date_range


def get_recent_sales_invoices(
    date_from: str | None = None,
    date_to: str | None = None,
    search: str | None = None,
    branch: int | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[dict]:
    start, end = default_date_range(date_from, date_to)
    firm_int = int(get_firm_nr())
    invoice = lg_table("INVOICE", period=True)
    clcard = lg_table("CLCARD")

    where_parts = [
        "INV.CANCELLED = 0",
        "INV.TRCODE IN (7, 8, 9)",
        "INV.DATE_ >= %s",
        "INV.DATE_ <= %s",
    ]
    params: list = [firm_int, start, end]

    if branch is not None:
        where_parts.append("INV.BRANCH = %s")
        params.append(branch)

    if search:
        like = f"%{search}%"
        where_parts.append(
            "(INV.FICHENO LIKE %s OR C.CODE LIKE %s OR C.DEFINITION_ LIKE %s OR C.TELNRS1 LIKE %s)"
        )
        params.extend([like, like, like, like])

    where_sql = " AND ".join(where_parts)

    return fetch_all(
        f"""
        SELECT
            INV.LOGICALREF AS invoice_ref,
            INV.FICHENO AS fiche_no,
            CONVERT(varchar(10), INV.DATE_, 120) AS date,
            INV.TRCODE AS trcode,
            INV.BRANCH AS branch_nr,
            ISNULL(D.NAME, CONCAT('Branch ', INV.BRANCH)) AS branch_name,
            INV.CLIENTREF AS client_ref,
            ISNULL(C.CODE, '') AS client_code,
            ISNULL(C.DEFINITION_, '') AS client_name,
            LTRIM(RTRIM(CONCAT(ISNULL(C.TELNRS1, ''), ' ', ISNULL(C.TELNRS2, '')))) AS client_phone,
            ISNULL(C.ADDR1, '') AS client_address,
            ISNULL(INV.NETTOTAL, 0) AS net_total
        FROM {invoice} INV WITH (NOLOCK)
        LEFT JOIN {clcard} C WITH (NOLOCK) ON C.LOGICALREF = INV.CLIENTREF
        LEFT JOIN dbo.L_CAPIDIV D WITH (NOLOCK) ON D.FIRMNR = %s AND D.NR = INV.BRANCH
        WHERE {where_sql}
        ORDER BY INV.DATE_ DESC, INV.LOGICALREF DESC
        OFFSET %s ROWS FETCH NEXT %s ROWS ONLY
        """,
        [*params, offset, limit],
        cache_prefix="tiger_sales_invoices",
    )


def get_sales_invoice_detail(invoice_ref: int) -> dict | None:
    firm_int = int(get_firm_nr())
    invoice = lg_table("INVOICE", period=True)
    stline = lg_table("STLINE", period=True)
    clcard = lg_table("CLCARD")
    items_tbl = lg_table("ITEMS")
    srvcard = lg_table("SRVCARD")
    unitsetl = lg_table("UNITSETL")

    headers = fetch_all(
        f"""
        SELECT
            INV.LOGICALREF AS invoice_ref,
            INV.FICHENO AS fiche_no,
            CONVERT(varchar(10), INV.DATE_, 120) AS date,
            INV.TRCODE AS trcode,
            INV.BRANCH AS branch_nr,
            ISNULL(D.NAME, CONCAT('Branch ', INV.BRANCH)) AS branch_name,
            INV.CLIENTREF AS client_ref,
            ISNULL(C.CODE, '') AS client_code,
            ISNULL(C.DEFINITION_, '') AS client_name,
            LTRIM(RTRIM(CONCAT(ISNULL(C.TELNRS1, ''), ' ', ISNULL(C.TELNRS2, '')))) AS client_phone,
            ISNULL(C.ADDR1, '') AS client_address,
            ISNULL(INV.NETTOTAL, 0) AS net_total
        FROM {invoice} INV WITH (NOLOCK)
        LEFT JOIN {clcard} C WITH (NOLOCK) ON C.LOGICALREF = INV.CLIENTREF
        LEFT JOIN dbo.L_CAPIDIV D WITH (NOLOCK) ON D.FIRMNR = %s AND D.NR = INV.BRANCH
        WHERE INV.LOGICALREF = %s AND INV.CANCELLED = 0
        """,
        (firm_int, invoice_ref),
        cache_prefix="tiger_invoice_header",
    )
    if not headers:
        return None

    lines = fetch_all(
        f"""
        SELECT
            STL.INVOICELNNO AS line_no,
            ISNULL(I.CODE, ISNULL(SRV.CODE, '')) AS item_code,
            ISNULL(I.NAME, ISNULL(SRV.DEFINITION_, '')) AS item_name,
            ISNULL(STL.AMOUNT, 0) AS quantity,
            ISNULL(U.CODE, '') AS unit,
            ISNULL(STL.PRICE, 0) AS price,
            ISNULL(STL.LINENET, 0) AS line_net,
            STL.SOURCEINDEX AS warehouse_nr,
            ISNULL(W.NAME, CONCAT('WH ', STL.SOURCEINDEX)) AS warehouse_name
        FROM {stline} STL WITH (NOLOCK)
        LEFT JOIN {items_tbl} I WITH (NOLOCK) ON I.LOGICALREF = STL.STOCKREF AND STL.LINETYPE = 0
        LEFT JOIN {srvcard} SRV WITH (NOLOCK) ON SRV.LOGICALREF = STL.STOCKREF AND STL.LINETYPE = 4
        LEFT JOIN {unitsetl} U WITH (NOLOCK) ON U.UNITSETREF = I.UNITSETREF AND U.MAINUNIT = 1
        LEFT JOIN dbo.L_CAPIWHOUSE W WITH (NOLOCK) ON W.FIRMNR = %s AND W.NR = STL.SOURCEINDEX
        WHERE STL.INVOICEREF = %s
          AND STL.CANCELLED = 0
          AND STL.LINETYPE IN (0, 4)
        ORDER BY STL.INVOICELNNO, STL.LOGICALREF
        """,
        (firm_int, invoice_ref),
        cache_prefix="tiger_invoice_lines",
    )

    header = headers[0]
    header["items"] = lines
    return header
