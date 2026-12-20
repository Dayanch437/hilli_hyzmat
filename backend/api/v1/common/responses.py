from django.http import JsonResponse


def success_response(data=None, message: str = "OK", status: int = 200) -> JsonResponse:
    return JsonResponse({"success": True, "message": message, "data": data}, status=status)


def error_response(message: str = "Error", errors=None, status: int = 400) -> JsonResponse:
    return JsonResponse({"success": False, "message": message, "errors": errors}, status=status)
