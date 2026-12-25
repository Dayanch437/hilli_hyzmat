from ..client import fetch_all, get_firm_nr, lg_table

IN_TRANSIT_WAREHOUSE = 9  # "YOLDA": goods on the road cannot be sold yet


def get_products(search: str | None = None, code: str | None = None, limit: int = 500) -> list[dict]:
    """
    One row per product with its latest sales price and stock summed over warehouses.
    Without `search` or `code` only products in stock are returned.
    """
    items = lg_table("ITEMS")
    gntotst = lg_table("GNTOTST", period=True)
    prclist = lg_table("PRCLIST")
    unitsetl = lg_table("UNITSETL")
    barcode = lg_table("UNITBARCODE")

    where = ["I.ACTIVE = 0", "I.CARDTYPE <> 22"]
    params: list = [limit, IN_TRANSIT_WAREHOUSE, int(get_firm_nr())]
    having = ""
    if code is not None:
        where.append("I.CODE = %s")
        params.append(code)
    elif search:
        like = f"%{search}%"
        where.append(
            f"(I.CODE LIKE %s OR I.NAME LIKE %s OR I.STGRPCODE LIKE %s OR EXISTS ("
            f"SELECT 1 FROM {barcode} UB WITH (NOLOCK) "
            f"WHERE UB.ITEMREF = I.LOGICALREF AND UB.BARCODE LIKE %s))"
        )
        params.extend([like] * 4)
    else:
        having = "HAVING ISNULL(SUM(G.ONHAND), 0) > 0"

    return fetch_all(
        f"""
        SELECT TOP (%s)
            I.CODE AS code,
            I.NAME AS name,
            I.STGRPCODE AS category,
            (
                SELECT TOP 1 U.CODE FROM {unitsetl} U WITH (NOLOCK)
                WHERE U.UNITSETREF = I.UNITSETREF AND U.MAINUNIT = 1
            ) AS unit,
            (
                SELECT TOP 1 P.PRICE FROM {prclist} P WITH (NOLOCK)
                WHERE P.CARDREF = I.LOGICALREF AND P.PTYPE = 2 AND P.ACTIVE = 0
                ORDER BY P.LOGICALREF DESC
            ) AS price,
            ISNULL(SUM(G.ONHAND), 0) AS stock,
            ISNULL(SUM(CASE WHEN W.NAME LIKE '%%MAG%%' THEN G.ONHAND END), 0) AS shop_stock
        FROM {items} I WITH (NOLOCK)
        LEFT JOIN {gntotst} G WITH (NOLOCK)
            ON G.STOCKREF = I.LOGICALREF AND G.INVENNO >= 0 AND G.INVENNO <> %s
        LEFT JOIN dbo.L_CAPIWHOUSE W WITH (NOLOCK) ON W.FIRMNR = %s AND W.NR = G.INVENNO
        WHERE {" AND ".join(where)}
        GROUP BY I.LOGICALREF, I.CODE, I.NAME, I.STGRPCODE, I.UNITSETREF
        {having}
        ORDER BY I.NAME, I.CODE
        """,
        params,
        cache_prefix="products",
    )


def get_product(code: str) -> dict | None:
    rows = get_products(code=code, limit=1)
    return rows[0] if rows else None
