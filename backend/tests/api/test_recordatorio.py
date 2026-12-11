"""Antecedentes dietéticos, recordatorio de 24 horas y frecuencia de consumo (historia 7)."""

from nutricion.alimentos.models import Alimento


def _url(espacio, modulo):
    return f"/api/v1/consultas/{espacio.consulta.pk}/{modulo}/"


def _agregar(espacio, alimento, gramos, tiempo="Desayuno"):
    return espacio.cliente.post(
        _url(espacio, "recordatorio/items"),
        {
            "tiempo_comida": tiempo,
            "tipo": "alimento",
            "alimento": str(alimento.pk),
            "cantidad_g": gramos,
        },
        format="json",
    )


def _alimento(espacio, **valores):
    base = {"nutricionista": espacio.nutricionista, "estado": "crudo"}
    return Alimento.objects.create(**{**base, **valores})


def test_totales_y_porcentajes_del_dia(espacio_a):
    pan = _alimento(
        espacio_a,
        nombre="Pan",
        energia_kcal=250,
        proteinas_g=10,
        carbohidratos_g=50,
        grasas_g=2,
    )
    assert _agregar(espacio_a, pan, 200).status_code == 201
    r = espacio_a.cliente.get(_url(espacio_a, "recordatorio"))
    assert r.data["totales"]["energia_kcal"] == {"valor": 500.0, "unidad": "kcal"}
    assert r.data["totales"]["proteinas_g"] == {"valor": 20.0, "unidad": "g"}
    # 20 g P × 4 = 80; 100 g C × 4 = 400; 4 g G × 9 = 36 → 516 kcal de macros
    pct = r.data["porcentajes"]
    assert pct["carbohidratos_g"]["valor"] == 77.5
    assert round(sum(v["valor"] for v in pct.values())) == 100


def test_un_valor_faltante_deja_el_total_no_disponible(espacio_a):
    sin_grasas = _alimento(
        espacio_a, nombre="Té", energia_kcal=2, proteinas_g=0, carbohidratos_g=0, grasas_g=None
    )
    _agregar(espacio_a, sin_grasas, 100)
    r = espacio_a.cliente.get(_url(espacio_a, "recordatorio")).data
    assert r["totales"]["grasas_g"] == {"valor": None, "motivo": "no_disponible"}
    assert r["porcentajes"]["proteinas_g"]["valor"] is None


def test_cambiar_el_alimento_no_altera_el_item_ya_registrado(espacio_a):
    pan = _alimento(espacio_a, nombre="Pan", energia_kcal=250)
    _agregar(espacio_a, pan, 100)
    Alimento.objects.filter(pk=pan.pk).update(energia_kcal=999)
    r = espacio_a.cliente.get(_url(espacio_a, "recordatorio")).data
    assert r["totales"]["energia_kcal"]["valor"] == 250.0


def test_alimento_de_otra_nutricionista_se_rechaza(espacio_a, espacio_b):
    r = _agregar(espacio_a, espacio_b.alimento, 100)
    assert r.status_code == 400


def test_sin_cantidad_se_rechaza(espacio_a):
    r = espacio_a.cliente.post(
        _url(espacio_a, "recordatorio/items"),
        {"tiempo_comida": "Cena", "tipo": "alimento", "alimento": str(espacio_a.alimento.pk)},
        format="json",
    )
    assert r.status_code == 400 and "cantidad_g" in r.data["campos"]


def test_antecedentes_validan_el_esquema(espacio_a):
    url = _url(espacio_a, "antecedentes-dieteticos")
    espacio_a.cliente.get(url)
    ok = espacio_a.cliente.patch(
        url,
        {
            "version": 1,
            "respuestas": {
                "alergias": {"si_no": True, "comentario": "Maní"},
                "patron": [{"tiempo_comida": "Almuerzo", "donde_come": "Casa"}],
            },
        },
        format="json",
    )
    assert ok.status_code == 200
    mal = espacio_a.cliente.patch(
        url, {"version": 2, "respuestas": {"inventada": 1}}, format="json"
    )
    assert mal.status_code == 400


def test_frecuencia_valida_las_opciones_y_el_ias_esta_pendiente(espacio_a):
    url = _url(espacio_a, "frecuencia-consumo")
    espacio_a.cliente.get(url)
    mal = espacio_a.cliente.patch(
        url, {"version": 1, "respuestas": {"lacteos": "siempre"}}, format="json"
    )
    assert mal.status_code == 400
    ok = espacio_a.cliente.patch(
        url,
        {"version": 1, "respuestas": {"lacteos": "diario"}, "version_estructura": "provisional-1"},
        format="json",
    )
    assert ok.status_code == 200
    assert ok.data["ias"]["motivo"] == "pendiente_definicion"
