"""RLS (seguridad por filas) de PostgreSQL activada sin políticas en todas las tablas.

Supabase expone sus tablas por una API propia (PostgREST) con los roles `anon` y
`authenticated`. Con RLS activa y sin políticas esos roles no ven nada. Django se conecta con
el rol dueño de las tablas, que no queda sujeto a RLS, así que la API sigue funcionando y
todo el acceso a datos pasa por ella (constitución II, research R-04).
"""

from django.db import connection


def activar_rls(conexion=None) -> int:
    """Activa RLS en cada tabla del esquema `public`. Devuelve cuántas tablas toca.

    En otras bases (SQLite de desarrollo y pruebas) no hace nada.
    """
    conexion = conexion or connection
    if conexion.vendor != "postgresql":
        return 0
    with conexion.cursor() as cursor:
        cursor.execute(
            "SELECT tablename FROM pg_tables "
            "WHERE schemaname = 'public' AND NOT rowsecurity ORDER BY tablename"
        )
        tablas = [fila[0] for fila in cursor.fetchall()]
        for tabla in tablas:
            cursor.execute(
                "ALTER TABLE public."
                + conexion.ops.quote_name(tabla)
                + " ENABLE ROW LEVEL SECURITY"
            )
    return len(tablas)


def activar_rls_tras_migrar(sender=None, using=None, **kwargs):
    """Se repite tras cada `migrate` para cubrir las tablas nuevas."""
    from django.db import connections

    activar_rls(connections[using] if using else connection)
