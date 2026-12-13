from nutricion.calculos.diagnostico import borrador


def test_el_borrador_escribe_los_numeros_con_coma_decimal():
    pes = borrador(
        adulto=True,
        imc={"valor": 27.2, "clasificacion": "Sobrepeso"},
        cintura={"valor": 84.0, "riesgo": "aumentado"},
    )
    assert pes["signos_sintomas"] == (
        "IMC de 27,2 kg/m² (sobrepeso); cintura de 84 cm con riesgo cardiometabólico aumentado"
    )
