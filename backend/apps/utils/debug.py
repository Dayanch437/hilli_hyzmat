from django.views.debug import SafeExceptionReporterFilter


class CarefulFilter(SafeExceptionReporterFilter):
    """
    With DEBUG on, Django hides secrets only in the settings list. This hides them in the
    variables of every step of a traceback too, by name: passwords, tokens and keys.
    """

    def is_active(self, request):
        return True

    def get_traceback_frame_variables(self, request, tb_frame):
        shown = super().get_traceback_frame_variables(request, tb_frame)
        return [(name, self.cleanse_setting(name, value)) for name, value in shown]
