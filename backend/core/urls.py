from django.conf import settings
from django.contrib import admin
from django.http import HttpResponse, JsonResponse
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)
from rest_framework.permissions import AllowAny


def health_check(request):
    return JsonResponse({"status": "ok"})


def tiger_preview(request):
    preview_file = settings.BASE_DIR.parent / "frontend" / "preview.html"
    if not preview_file.exists():
        return JsonResponse({"detail": "Preview UI is disabled."}, status=404)
    return HttpResponse(preview_file.read_text(encoding="utf-8"), content_type="text/html")


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/", include("api.urls")),
    path(
        "api/schema/",
        SpectacularAPIView.as_view(permission_classes=[AllowAny]),
        name="schema",
    ),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema", permission_classes=[AllowAny]),
        name="swagger-ui",
    ),
    path(
        "api/redoc/",
        SpectacularRedocView.as_view(url_name="schema", permission_classes=[AllowAny]),
        name="redoc",
    ),
]

if settings.DEBUG or getattr(settings, "ALLOW_PREVIEW_UI", False):
    urlpatterns += [
        path("", tiger_preview, name="tiger-preview"),
        path("preview/", tiger_preview, name="tiger-preview-page"),
    ]
