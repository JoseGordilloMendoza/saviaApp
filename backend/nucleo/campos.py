"""Campos de serializador comunes."""

from rest_framework import serializers


class NumeroDecimal(serializers.DecimalField):
    """Decimal que viaja como número JSON (no como texto), para gráficas y cálculos del portal."""

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("coerce_to_string", False)
        super().__init__(*args, **kwargs)
