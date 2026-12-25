"""
Actions the app shows that cannot be done yet. Each answers 409 with a reason.
The app's export calls expect only a file name and never download a file.
"""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema

from users.enums import Panel

from .common import UnavailableView

NO_FILE = "Faýl ýüklemek heniz birikdirilmedi."
NO_RULES = "Bonus düzgünleri heniz girizilmedi."


@extend_schema(tags=["App: Not available yet"], responses={409: OpenApiTypes.OBJECT})
class GetView(UnavailableView):
    def get(self, request, *args, **kwargs):
        return self.refuse(request)


@extend_schema(tags=["App: Not available yet"], request=None, responses={409: OpenApiTypes.OBJECT})
class PostView(UnavailableView):
    def post(self, request, *args, **kwargs):
        return self.refuse(request)


class SellerBonusPdf(GetView):
    panel, reason = Panel.SATYJY, NO_RULES


class CashierBonusPdf(GetView):
    panel, reason = Panel.KASSIR, NO_RULES


class DriverBonusPdf(GetView):
    panel, reason = Panel.ELTIP_BERIJI, NO_RULES


class CommercialReportExport(GetView):
    panel, reason = Panel.KOMMERSIYA_DIR, NO_FILE


class CashierTigerExport(GetView):
    panel, reason = Panel.KASSIR, NO_FILE


class WarehouseTigerExport(GetView):
    panel, reason = Panel.SKLADCY, NO_FILE


class Waybill(GetView):
    panel, reason = Panel.SKLADCY, NO_FILE


class PrinterTest(PostView):
    panel, reason = Panel.KASSIR, "Çek printeri serwere birikdirilmedi."


class RouteOptimize(PostView):
    panel, reason = Panel.ELTIP_BERIJI, "Salgylaryň kartadaky ýeri girizilmedi."


class AccountantTigerExport(PostView):
    panel, reason = Panel.BUHGALTER, NO_FILE


class AccountantBackup(PostView):
    panel, reason = Panel.BUHGALTER, "Ätiýaçlyk nusga programmadan döredilmeýär."
