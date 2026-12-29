# Despliegue de la primera versión

## API (Render)

1. En Render: **New → Blueprint** y elige este repositorio; toma `backend/render.yaml`.
2. Escribe en el panel los valores que el archivo marca como `sync: false`
   (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `DJANGO_ALLOWED_HOSTS`,
   `CORS_ALLOWED_ORIGINS`, `PORTAL_URL` y el correo). Nada de esto va al repositorio.
3. Render construye `backend/Dockerfile`. Al arrancar corre `migrate` y luego `gunicorn`.
   Comprueba que `https://<tu-servicio>.onrender.com/api/salud/` responde `{"estado": "ok"}`.
4. Una sola vez: `python manage.py seed_demo` (datos ficticios, solo para una demostración) y crear el
   bucket privado `savia-archivos` en Supabase Storage.

Nota: el plan gratuito de Render duerme el servicio sin tráfico; la primera llamada tarda unos segundos.

## Importar alimentos y medidas caseras

Desde la raíz del repositorio, con el entorno virtual preparado y `DATABASE_URL` apuntando a la base
de destino, entra en `backend` y aplica primero las migraciones. Verifica la base antes de importar, ya que los comandos
actualizan la base común por código de alimento y por pareja de medida y alimento.

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py importar_alimentos nutricion/alimentos/datos/tpca_2023_alimentos.csv --fuente "TPCA 2023 (INS/CENAN, 11.ª ed.)"
.\.venv\Scripts\python.exe manage.py importar_medidas nutricion/alimentos/datos/tafera_2016_medidas.csv
```

Importa los alimentos antes de las medidas. Para otros CSV, pasa la ruta del archivo como primer
argumento y cita la fuente con `--fuente` al importar alimentos. Sin archivo, `importar_alimentos`
carga los alimentos ficticios de demostración e `importar_medidas` usa el CSV de TAFERA incluido.
Se pueden repetir las importaciones sin duplicar registros. Las filas de medidas requieren que el
código del alimento ya exista en la base común.

## Portal (Cloudflare Pages)

- Carpeta raíz: `web`; comando: `npm ci && npm run build`; salida: `dist`.
- Variable de compilación `VITE_API_URL` = `https://<tu-servicio>.onrender.com/api/v1`.
- `web/public/_redirects` hace que cualquier ruta del portal cargue `index.html` (SPA).
- Agrega la dirección del portal a `CORS_ALLOWED_ORIGINS` y `PORTAL_URL` en Render.

## App Android (APK de prueba)

```bash
cd mobile
flutter pub get
flutter build apk --release --dart-define=API_URL=https://<tu-servicio>.onrender.com/api/v1
```

El APK queda en `mobile/build/app/outputs/flutter-apk/app-release.apk`. Está firmado con la llave de
depuración: sirve para pruebas, **no** para publicarlo en Play Store (eso requiere una llave propia).
El permiso de Internet ya está declarado en `AndroidManifest.xml`.

## Copia de seguridad

Ver [respaldo.md](respaldo.md).
