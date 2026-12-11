def test_el_autor_del_cambio_queda_en_el_historial(espacio_a):
    consulta = espacio_a.consulta
    r = espacio_a.cliente.patch(
        f"/api/v1/consultas/{consulta.pk}/",
        {"version": consulta.version, "fecha": "2026-03-01"},
        format="json",
    )
    assert r.status_code == 200
    ultimo = consulta.history.first()
    assert ultimo.history_user == espacio_a.nutricionista.usuario
    assert ultimo.history_date is not None


def test_el_alta_tambien_guarda_autor(espacio_a):
    r = espacio_a.cliente.post(
        f"/api/v1/pacientes/{espacio_a.paciente.pk}/consultas/", {}, format="json"
    )
    assert r.status_code == 201
    from consultas.models import Consulta

    nueva = Consulta.objects.get(pk=r.data["id"])
    assert nueva.history.last().history_user == espacio_a.nutricionista.usuario
