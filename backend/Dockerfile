# API de SAVIA para Render (plan.md, despliegue). Construir desde la carpeta backend/.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
# Los estáticos se juntan al construir; la clave de aquí es solo de relleno y no se usa en ejecución.
RUN DJANGO_SECRET_KEY=solo-para-collectstatic DATABASE_URL= python manage.py collectstatic --noinput

# Usuario sin privilegios
RUN useradd --create-home savia && chown -R savia /app
USER savia

EXPOSE 10000
# `migrate` corre al arrancar: la base de Supabase queda al día en cada despliegue.
CMD ["sh", "-c", "python manage.py migrate --noinput && gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 2 --timeout 60"]
