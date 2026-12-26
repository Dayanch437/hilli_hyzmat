from django.db import models


class Roles(models.TextChoices):
    BASLYK = 'Baslyk', 'Baslyk'
    SATYN_ALMA = 'Satyn Alma', 'Satyn Alma'
    KOMMERSIAL_DIREKTOR = 'Kommersial Direktor', 'Kommersial Direktor'
    SSM = 'SSM', 'SSM'
    SATYJY = 'Satyjy', 'Satyjy'
    YUKCI = 'Yukci', 'Yukci'
    SURUJI = 'Suruji', 'Suruji'
    BASH_BUGALTER = 'Bash Bugalter', 'Bash Bugalter'
    KASSIR = 'Kassir', 'Kassir'
    ISGARLER_BOLUMI = 'Isgarler Bolumi', 'Isgarler Bolumi'
    MATERYALNI_BUGALTER = 'Materyalni Bugalter', 'Materyalni Bugalter'
    HOJALYK_BOLUMI = 'Hojalyk Bolumi', 'Hojalyk Bolumi'
    OPERATOR_TIGER = 'Operator Tiger', 'Operator Tiger'
    OPERATOR_ONUMCULIK = 'Operator Onumculik', 'Operator Onumculik'
    SKLADCY = 'Skladcy', 'Skladcy'
    LOGISTIKACY = 'Logistikacy', 'Logistikacy'


class Panel(models.TextChoices):
    """App panels. Values match the frontend `UserRole` codes."""

    BOSS = 'BOSS', 'Baslyk'
    KOMMERSIYA_DIR = 'KOMMERSIYA_DIR', 'Kommersial Direktor'
    LOGISTIKACY = 'LOGISTIKACY', 'Logistika'
    SKLADCY = 'SKLADCY', 'Sklad'
    SATYJY = 'SATYJY', 'Satyjy'
    KASSIR = 'KASSIR', 'Kassir'
    BUHGALTER = 'BUHGALTER', 'Buhgalter'
    ELTIP_BERIJI = 'ELTIP_BERIJI', 'Eltip beriji'
    HR = 'HR', 'Kadrlar'
    TIGER_OPERATOR = 'TIGER_OPERATOR', 'Logo Tiger operator'
    UPJUNCILIK = 'UPJUNCILIK', 'Satyn alyş'


class AccessKey(models.TextChoices):
    """The permission switches Baslyk controls. Values match the frontend keys."""

    SALES_ORDERS = 'salesOrders', 'Sales & orders'
    PRICES_DISCOUNTS = 'pricesDiscounts', 'Prices & discounts'
    LOGO_TIGER_ERP = 'logoTigerErp', 'Logo Tiger ERP'
    WAREHOUSE_STOCK = 'warehouseStock', 'Warehouse stock'
    CASH_REGISTER = 'cashRegister', 'Cash register'
    ACCOUNTING_PAYROLL = 'accountingPayroll', 'Accounting & payroll'
    CREATE_EDIT = 'createEdit', 'Create & edit'
    EXPORT_EXCEL_PDF = 'exportExcelPdf', 'Export Excel / PDF'
    DELETE_DATA = 'deleteData', 'Delete data'
    CREATE_PANEL = 'createPanel', 'Create panels'


# Switches that expose company money: only Baslyk may hand out a role that has them.
FINANCE_ACCESS_KEYS = (AccessKey.CASH_REGISTER, AccessKey.ACCOUNTING_PAYROLL)
FINANCE_ROLES = (Roles.KASSIR, Roles.BASH_BUGALTER, Roles.MATERYALNI_BUGALTER)
