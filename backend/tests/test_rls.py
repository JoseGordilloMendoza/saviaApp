from django.db import connection

from nucleo.rls import activar_rls


def test_sin_postgresql_no_hace_nada():
    assert connection.vendor == "sqlite"
    assert activar_rls(connection) == 0


class _Cursor:
    def __init__(self):
        self.sentencias = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, sql):
        self.sentencias.append(sql)

    def fetchall(self):
        return [("pacientes_paciente",), ("auth_group",)]


class _ConexionPostgres:
    vendor = "postgresql"

    class ops:
        @staticmethod
        def quote_name(nombre):
            return f'"{nombre}"'

    def __init__(self):
        self.cursor_falso = _Cursor()

    def cursor(self):
        return self.cursor_falso


def test_en_postgresql_activa_rls_sin_politicas_en_cada_tabla_publica():
    conexion = _ConexionPostgres()
    assert activar_rls(conexion) == 2
    sentencias = conexion.cursor_falso.sentencias
    assert 'ALTER TABLE public."pacientes_paciente" ENABLE ROW LEVEL SECURITY' in sentencias
    assert not any("POLICY" in s.upper() for s in sentencias)
