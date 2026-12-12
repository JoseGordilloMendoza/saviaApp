"""Módulos 1.1 a 1.5 y resumen de la consulta (historia 2)."""

from django.utils import timezone

from nutricion.planes.models import ComidaPlan, ItemPlan, PlanAlimentacion

BASE = "/api/v1/consultas"


def _url(espacio, modulo):
    return f"{BASE}/{espacio.consulta.pk}/{modulo}/"


def _patch(espacio, modulo, **datos):
    version = espacio.cliente.get(_url(espacio, modulo)).data["version"]
    return espacio.cliente.patch(
        _url(espacio, modulo), {"version": version, **datos}, format="json"
    )


# ----- 1.1 Signos vitales -----


def test_signos_vitales_se_guardan(espacio_a):
    r = _patch(
        espacio_a,
        "signos-vitales",
        presion_sistolica=120,
        presion_diastolica=80,
        glucosa_capilar=95.5,
        frecuencia_cardiaca=70,
    )
    assert r.status_code == 200
    assert r.data["glucosa_capilar"] == 95.5


def test_diastolica_debe_ser_menor_que_sistolica(espacio_a):
    r = _patch(espacio_a, "signos-vitales", presion_sistolica=80, presion_diastolica=120)
    assert r.status_code == 400 and "presion_diastolica" in r.data["campos"]


def test_valores_fuera_de_rango_se_rechazan(espacio_a):
    assert _patch(espacio_a, "signos-vitales", presion_sistolica=900).status_code == 400
    assert _patch(espacio_a, "signos-vitales", glucosa_capilar=5).status_code == 400


# ----- 1.2 Historia clínica -----


def test_historia_clinica_reemplaza_las_listas_solo_si_vienen(espacio_a):
    r = _patch(
        espacio_a,
        "historia-clinica",
        motivo="Control",
        cirugias=[{"nombre": "Cesárea", "anio": 2015}, {"nombre": "Apendicectomía"}],
        antecedentes_familiares=[{"condicion": "Diabetes mellitus tipo 2", "parentesco": "madre"}],
        condiciones=[{"condicion": "Hipertensión arterial", "anio_diagnostico": 2021}],
    )
    assert r.status_code == 200
    assert [c["nombre"] for c in r.data["cirugias"]] == ["Cesárea", "Apendicectomía"]
    r = _patch(espacio_a, "historia-clinica", motivo="Otro motivo")
    assert len(r.data["cirugias"]) == 2  # no vinieron: no se tocan
    r = _patch(espacio_a, "historia-clinica", cirugias=[])
    assert r.data["cirugias"] == [] and r.data["motivo"] == "Otro motivo"


def test_historia_clinica_valida_parentesco_y_anios(espacio_a):
    malo = [{"condicion": "Asma", "parentesco": "vecino"}]
    assert _patch(espacio_a, "historia-clinica", antecedentes_familiares=malo).status_code == 400
    futuro = [{"condicion": "Asma", "anio_diagnostico": 2999}]
    assert _patch(espacio_a, "historia-clinica", condiciones=futuro).status_code == 400


def test_condiciones_incluyen_las_tres_pedidas_en_fr_017(espacio_a):
    nombres = {c["nombre"] for c in espacio_a.cliente.get("/api/v1/condiciones/").data}
    assert {
        "Aparentemente sano/a",
        "Gastritis activa sin Helicobacter pylori",
        "Gastritis activa con Helicobacter pylori",
    } <= nombres


def test_autocompletado_sin_acentos_ni_mayusculas(espacio_a):
    r = espacio_a.cliente.get("/api/v1/condiciones/?q=hipertension&tipo=enfermedad")
    assert [c["nombre"] for c in r.data] == ["Hipertensión arterial"]
    r = espacio_a.cliente.get("/api/v1/condiciones/?q=cesarea&tipo=cirugía")
    assert [c["nombre"] for c in r.data] == ["Cesárea"]


def test_agregar_una_condicion_poco_frecuente_queda_en_el_espacio(espacio_a, espacio_b):
    r = espacio_a.cliente.post(
        "/api/v1/condiciones/", {"nombre": "Lupus eritematoso", "tipo": "enfermedad"}, format="json"
    )
    assert r.status_code == 201 and r.data["propia"] is True
    en_b = espacio_b.cliente.get("/api/v1/condiciones/?q=lupus").data
    assert en_b == []
    assert len(espacio_a.cliente.get("/api/v1/condiciones/?q=lupus").data) == 1


def test_agregar_algo_que_ya_existe_devuelve_lo_que_hay(espacio_a):
    r = espacio_a.cliente.post(
        "/api/v1/condiciones/", {"nombre": "asma", "tipo": "enfermedad"}, format="json"
    )
    assert r.status_code == 200 and r.data["propia"] is False


# ----- 1.3 Medicamentos y suplementos -----


def test_crear_editar_y_borrar_medicamentos(espacio_a):
    url = _url(espacio_a, "medicamentos")
    r = espacio_a.cliente.post(
        url,
        {
            "nombre_generico": "Losartán",
            "marca": "X",
            "dosis": "50 mg",
            "frecuencia": "1 al día",
            "horario": "mañana",
            "tiempo_uso": "2 años",
        },
        format="json",
    )
    assert r.status_code == 201
    item = f"{url}{r.data['id']}/"
    assert (
        espacio_a.cliente.patch(item, {"version": 1, "dosis": "100 mg"}, format="json").status_code
        == 200
    )
    assert espacio_a.cliente.delete(item).status_code == 204
    nombres = [m["nombre_generico"] for m in espacio_a.cliente.get(url).data]
    assert nombres == ["Metformina"]


def test_medicamento_exige_nombre_generico(espacio_a):
    r = espacio_a.cliente.post(_url(espacio_a, "medicamentos"), {"marca": "X"}, format="json")
    assert r.status_code == 400 and "nombre_generico" in r.data["campos"]


def test_suplementos(espacio_a):
    r = espacio_a.cliente.post(
        _url(espacio_a, "suplementos"), {"tipo": "Omega 3", "cantidad": "2 cápsulas"}, format="json"
    )
    assert r.status_code == 201


# ----- 1.5 Estilo de vida -----


def test_estilo_de_vida_estandar_devuelve_factor_provisional_segun_el_sexo(espacio_a):
    r = _patch(espacio_a, "estilo-vida", modo="estandar", nivel="moderadamente_activo")
    factor = r.data["calculo"]["factor"]
    assert float(factor["valor"]) == 1.55 and factor["provisional"] is True
    assert r.data["calculo"]["pendiente"] == "P-03"
    assert len(r.data["calculo"]["niveles"]) == 6


def test_estilo_de_vida_especifico_suma_y_avisa_las_horas(espacio_a):
    r = _patch(
        espacio_a,
        "estilo-vida",
        modo="especifico",
        actividades=[{"tipo": "Dormir", "horas": 8}, {"tipo": "Caminar", "horas": 14.5}],
    )
    assert r.data["calculo"]["suma_horas"] == 22.5
    assert r.data["calculo"]["faltan_horas"] == 1.5
    assert r.data["calculo"]["factor"] is None


def test_estilo_de_vida_rechaza_horas_que_no_son_media_hora(espacio_a):
    r = _patch(espacio_a, "estilo-vida", actividades=[{"tipo": "Correr", "horas": 1.3}])
    assert r.status_code == 400
    r = _patch(espacio_a, "estilo-vida", actividades=[{"tipo": "", "horas": 1}])
    assert r.status_code == 400


def test_estilo_de_vida_valida_las_respuestas_con_el_esquema(espacio_a):
    bueno = {
        "nivel_educativo": "universitario",
        "ocupacion": "Docente",
        "estres": {"valor": 7, "comentario": "Examenes"},
        "sueno": {"horas": 6.5, "comentario": ""},
        "motivacion": {"valor": 9},
        "alcohol": {"tipo": "Cerveza", "cantidad": "2", "frecuencia": "mensual"},
    }
    assert _patch(espacio_a, "estilo-vida", respuestas=bueno).status_code == 200
    assert _patch(espacio_a, "estilo-vida", respuestas={"estres": {"valor": 11}}).status_code == 400
    assert _patch(espacio_a, "estilo-vida", respuestas={"inventado": 1}).status_code == 400


def test_nivel_desconocido_se_rechaza(espacio_a):
    assert _patch(espacio_a, "estilo-vida", nivel="volador").status_code == 400


# ----- Notas -----


def test_buscar_en_notas_anteriores_sin_acentos(espacio_a):
    espacio_a.cliente.patch(
        _url(espacio_a, "nota"),
        {
            "version": espacio_a.nota.version,
            "contenido_html": "<p>Prefiere <strong>pescado</strong></p>",
        },
        format="json",
    )
    r = espacio_a.cliente.get(f"/api/v1/notas/?paciente={espacio_a.paciente.pk}&q=PESCADO")
    assert len(r.data) == 1 and r.data[0]["numero"] == 1
    assert (
        espacio_a.cliente.get(f"/api/v1/notas/?paciente={espacio_a.paciente.pk}&q=zzz").data == []
    )


def test_la_nota_se_limpia_de_html_peligroso(espacio_a):
    r = _patch(espacio_a, "nota", contenido_html="<p>Hola</p><script>alert(1)</script>")
    assert "script" not in r.data["contenido_html"] and "<p>Hola</p>" in r.data["contenido_html"]


# ----- Resumen -----


def test_resumen_con_datos_y_sin_datos(espacio_a):
    _patch(
        espacio_a,
        "signos-vitales",
        presion_sistolica=118,
        presion_diastolica=76,
        glucosa_capilar=92,
    )
    _patch(espacio_a, "historia-clinica", condiciones=[{"condicion": "Hipotiroidismo"}])
    _patch(espacio_a, "estilo-vida", nivel="activo")
    r = espacio_a.cliente.get(_url(espacio_a, "resumen"))
    assert r.status_code == 200
    d = r.data
    assert d["numero_consultas"] == 1 and d["cumplimiento"] is None
    assert d["peso_actual"]["valor"] is None
    assert d["signos_vitales"]["presion_sistolica"] == 118
    assert d["diagnosticos"][0]["condicion"] == "Hipotiroidismo"
    assert d["medicamentos"] == ["Metformina"] and d["suplementos"] == ["Vitamina D"]
    assert d["actividad_fisica"]["nivel"] == "Activo"


def test_resumen_trae_las_medidas_y_la_dieta_vigente_como_promedio_diario(espacio_a):
    assert espacio_a.cliente.get(_url(espacio_a, "resumen")).data["intervencion"] is None
    _patch(espacio_a, "mediciones", talla_cm=160, peso_actual=70, cintura=80)

    plan = PlanAlimentacion.objects.create(
        nutricionista=espacio_a.nutricionista,
        consulta=espacio_a.consulta,
        estado="publicado",
        publicado_en=timezone.now(),
    )
    for dia, energia in ((1, 1000), (2, 2000)):
        comida = ComidaPlan.objects.create(
            nutricionista=espacio_a.nutricionista, plan=plan, dia=dia, tiempo_comida="Almuerzo"
        )
        ItemPlan.objects.create(
            nutricionista=espacio_a.nutricionista,
            comida=comida,
            tipo="alimento",
            nombre="Ficticio",
            cantidad_g=100,
            nutrientes={
                "energia_kcal": energia,
                "proteinas_g": 50,
                "carbohidratos_g": 100,
                "grasas_g": None,
                "fibra_g": 0,
            },
        )

    datos = espacio_a.cliente.get(_url(espacio_a, "resumen")).data
    medidas = datos["antropometria"]
    assert medidas["talla"]["valor"] == 160 and medidas["cintura_medida"]["valor"] == 80
    assert medidas["porcentaje_grasa"]["valor"] == 36
    assert medidas["porcentaje_grasa"]["clasificacion"] == "Alto"

    dieta = datos["intervencion"]
    assert dieta["dias"] == 2
    assert dieta["promedio_diario"]["energia_kcal"]["valor"] == 1500
    assert dieta["promedio_diario"]["proteinas_g"]["valor"] == 50
    # Un macronutriente sin dato nunca cuenta como cero.
    assert dieta["promedio_diario"]["grasas_g"]["valor"] is None
    assert dieta["porcentajes"]["proteinas_g"]["valor"] is None


def test_resumen_muestra_la_actividad_del_modo_vigente(espacio_a):
    _patch(espacio_a, "estilo-vida", nivel="poco_activo")
    _patch(
        espacio_a,
        "estilo-vida",
        modo="especifico",
        actividades=[{"tipo": "Dormir", "horas": 8}],
    )
    actual = espacio_a.cliente.get(_url(espacio_a, "resumen")).data["actividad_fisica"]
    assert actual["nivel"] is None and actual["horas"] == 8
