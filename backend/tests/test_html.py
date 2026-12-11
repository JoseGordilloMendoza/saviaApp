from nucleo.html import limpiar_html


def test_conserva_solo_el_formato_basico():
    sucio = '<p>Hola <strong>mundo</strong></p><script>alert(1)</script><a href="x">enlace</a>'
    assert limpiar_html(sucio) == "<p>Hola <strong>mundo</strong></p>enlace"


def test_quita_atributos_y_estilos():
    assert limpiar_html('<p style="color:red" onclick="x()">texto</p>') == "<p>texto</p>"


def test_listas_y_titulos_se_conservan():
    html = "<h3>Título</h3><ul><li>uno</li></ul><ol><li>dos</li></ol><em>x</em><br>"
    assert (
        limpiar_html(html)
        == "<h3>Título</h3><ul><li>uno</li></ul><ol><li>dos</li></ol><em>x</em><br>"
    )


def test_vacio_o_nulo():
    assert limpiar_html(None) == ""
    assert limpiar_html("") == ""
