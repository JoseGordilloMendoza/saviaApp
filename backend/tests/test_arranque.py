import django


def test_django_es_la_version_aprobada():
    assert django.VERSION[:2] == (5, 2)
