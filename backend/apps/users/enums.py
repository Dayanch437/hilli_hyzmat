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
    