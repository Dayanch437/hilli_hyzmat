from ..client import fetch_all, get_firm_nr, lg_table


def get_alerts(limit: int = 50) -> dict:
    firm_int = int(get_firm_nr())
    items = lg_table("ITEMS")
    gntotst = lg_table("GNTOTST", period=True)

    neg_count_rows = fetch_all(
        f"""
        SELECT COUNT(*) AS cnt
        FROM {gntotst} G WITH (NOLOCK)
        INNER JOIN {items} I WITH (NOLOCK) ON I.LOGICALREF = G.STOCKREF
        WHERE G.INVENNO >= 0 AND G.ONHAND < 0 AND I.ACTIVE = 0
        """,
        cache_prefix="alerts_negative_stock_count",
    )
    negative_stock = fetch_all(
        f"""
        SELECT TOP (%s)
            I.LOGICALREF AS item_ref,
            I.CODE AS item_code,
            I.NAME AS item_name,
            G.INVENNO AS warehouse_nr,
            ISNULL(W.NAME, CONCAT('WH ', G.INVENNO)) AS warehouse_name,
            G.ONHAND AS onhand
        FROM {gntotst} G WITH (NOLOCK)
        INNER JOIN {items} I WITH (NOLOCK) ON I.LOGICALREF = G.STOCKREF
        LEFT JOIN dbo.L_CAPIWHOUSE W WITH (NOLOCK) ON W.FIRMNR = %s AND W.NR = G.INVENNO
        WHERE G.INVENNO >= 0 AND G.ONHAND < 0 AND I.ACTIVE = 0
        ORDER BY G.ONHAND ASC
        """,
        (limit, firm_int),
        cache_prefix="alerts_negative_stock",
    )

    kasa_count_rows = fetch_all(
        "SELECT COUNT(*) AS cnt FROM dbo.KASA_ISLEM_KONTROL WITH (NOLOCK)",
        cache_prefix="alerts_kasa_count",
    )
    cashbox_errors = fetch_all(
        """
        SELECT TOP (%s)
            TARIH AS date,
            KASA_ADI AS cashbox,
            FIS_NO AS fiche_no,
            SATIR_ACIKLAMA AS description,
            ISLEM_DOVIZ AS currency_check,
            MUHASEBELESEN AS accounted,
            ISYERI AS branch
        FROM dbo.KASA_ISLEM_KONTROL WITH (NOLOCK)
        ORDER BY TARIH DESC, FIS_NO DESC
        """,
        (limit,),
        cache_prefix="alerts_kasa_rows",
    )

    return {
        "negative_stock_count": neg_count_rows[0]["cnt"] if neg_count_rows else 0,
        "negative_stock": negative_stock,
        "cashbox_errors_count": kasa_count_rows[0]["cnt"] if kasa_count_rows else 0,
        "cashbox_errors": cashbox_errors,
    }
