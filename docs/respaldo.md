# Copia de seguridad y restauración

La constitución (principio II) exige una copia diaria de los datos clínicos guardada fuera de
Supabase. La hace el flujo `.github/workflows/respaldo.yml`.

## Cómo funciona

- Cada día (02:17, hora de Perú) GitHub Actions ejecuta `pg_dump` contra la base de Supabase,
  cifra el archivo con AES-256 (`gpg`) y lo guarda como artefacto `respaldo-savia`
  durante 30 días.
- También se puede lanzar a mano: pestaña **Actions → Respaldo diario → Run workflow**.
- Nada secreto está en el repositorio. Hay que crear dos secretos en
  **Settings → Secrets and variables → Actions**:
  - `SUPABASE_DB_URL`: la conexión directa a PostgreSQL de Supabase.
  - `RESPALDO_CLAVE`: una frase larga para cifrar. Guárdala también en otro lugar seguro
    (gestor de contraseñas): sin ella el respaldo no se puede abrir.
- Los archivos de Supabase Storage (fotos y adjuntos, bucket `savia-archivos`) **no** entran en
  este respaldo: solo la base de datos. Quedan pendientes de definir con la clienta.

## Cómo restaurar

1. Descarga el artefacto desde **Actions → (la ejecución) → Artifacts → respaldo-savia** y descomprime.
2. Descifra:
   ```bash
   gpg --output savia.dump --decrypt savia-AAAAMMDD-HHMM.dump.gpg
   ```
   (te pide la frase `RESPALDO_CLAVE`).
3. Restaura en una base **vacía** (una nueva de Supabase o una local), nunca encima de la de producción
   sin antes haber hecho otra copia:
   ```bash
   pg_restore --no-owner --no-privileges --dbname "$DESTINO_DB_URL" savia.dump
   ```
4. Apunta `DATABASE_URL` del backend a la base restaurada y verifica con
   `python manage.py migrate --check` y entrando al portal.

## Comprobación recomendada

Una vez al mes restaura un respaldo en una base local y confirma que el número de pacientes
coincide con producción. Un respaldo que nunca se restauró no es una garantía.
