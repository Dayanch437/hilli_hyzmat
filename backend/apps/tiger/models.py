from django.db import models


class TigerAccess(models.Model):
    """Virtual model registering custom Logo Tiger module permissions for Baslyk."""

    class Meta:
        managed = False
        default_permissions = ()
        permissions = (
            ("view_cashflow", "Can view Logo Tiger cashflow and cashbox balances"),
            ("view_sales", "Can view Logo Tiger sales and profit reports"),
            ("view_stock", "Can view Logo Tiger live warehouse stock and prices"),
            ("view_clients", "Can view Logo Tiger customer and supplier balances"),
            ("view_alerts", "Can view Logo Tiger stock and cashbox audit alerts"),
            ("view_staff", "Can view Logo Tiger staff payroll and salespeople"),
        )
