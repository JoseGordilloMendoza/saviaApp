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
