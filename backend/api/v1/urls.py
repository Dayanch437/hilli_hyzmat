from django.urls import include, path

urlpatterns = [
    path('users/', include('api.v1.users.urls')),
    path('hr/', include('api.v1.hr.urls')),
    path('crm/', include('api.v1.crm.urls')),
    path('chat/', include('api.v1.chat.urls')),
]
