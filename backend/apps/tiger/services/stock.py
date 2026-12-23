from ..client import fetch_all, get_firm_nr, lg_table


def get_stock_list(
    search: str | None = None,
    warehouse: int | None = None,
    in_stock_only: bool = False,
    limit: int = 50,
    offset: int = 0,
) -> dict:
    firm_int = int(get_firm_nr())
    items = lg_table("ITEMS")
    barcode = lg_table("UNITBARCODE")
    unitsetl = lg_table("UNITSETL")
    prclist = lg_table("PRCLIST")
    gntotst = lg_table("GNTOTST", period=True)

    warehouses = fetch_all(
        """
        SELECT NR AS nr, NAME AS name
        FROM dbo.L_CAPIWHOUSE WITH (NOLOCK)
        WHERE FIRMNR = %s
        ORDER BY NR
        """,
        (firm_int,),
        cache_prefix="warehouses",
        cache_ttl=300,
    )

    where_parts = ["I.ACTIVE = 0"]
    params: list = [firm_int]

    if warehouse is not None:
        where_parts.append("G.INVENNO = %s")
        params.append(warehouse)
    else:
        where_parts.append("G.INVENNO >= 0")

    if in_stock_only:
        where_parts.append("G.ONHAND > 0")

    if search:
        like = f"%{search}%"
        where_parts.append("(I.CODE LIKE %s OR I.NAME LIKE %s OR UB.BARCODE LIKE %s)")
        params.extend([like, like, like])

    where_sql = " AND ".join(where_parts)

    results = fetch_all(
        f"""
        SELECT
            I.LOGICALREF AS item_ref,
            I.CODE AS item_code,
            I.NAME AS item_name,
            ISNULL(UB.BARCODE, '') AS barcode,
            ISNULL(U.CODE, '') AS unit,
            (
                SELECT TOP 1 P.PRICE
                FROM {prclist} P WITH (NOLOCK)
                WHERE P.CARDREF = I.LOGICALREF
                  AND P.PTYPE = 2
                  AND P.ACTIVE = 0
                ORDER BY P.LOGICALREF DESC
            ) AS price,
            G.INVENNO AS warehouse_nr,
            ISNULL(W.NAME, CONCAT('WH ', G.INVENNO)) AS warehouse_name,
            ISNULL(G.ONHAND, 0) AS onhand
        FROM {items} I WITH (NOLOCK)
        INNER JOIN {gntotst} G WITH (NOLOCK) ON G.STOCKREF = I.LOGICALREF
        LEFT JOIN dbo.L_CAPIWHOUSE W WITH (NOLOCK) ON W.FIRMNR = %s AND W.NR = G.INVENNO
        LEFT JOIN {barcode} UB WITH (NOLOCK) ON UB.ITEMREF = I.LOGICALREF AND UB.LINENR = 1
        LEFT JOIN {unitsetl} U WITH (NOLOCK) ON U.UNITSETREF = I.UNITSETREF AND U.MAINUNIT = 1
        WHERE {where_sql}
        ORDER BY I.CODE, G.INVENNO
        OFFSET %s ROWS FETCH NEXT %s ROWS ONLY
        """,
        [*params, offset, limit],
        cache_prefix="stock_list",
    )

    return {
        "warehouses": warehouses,
        "limit": limit,
        "offset": offset,
        "count": len(results),
        "results": results,
    }
