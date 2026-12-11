"""Crea dos nutricionistas ficticias para probar en local.

Las contraseñas se generan al azar y se escriben solo en `backend/.env.demo`, que no se sube
al repositorio (constitución II). Los datos son ficticios.
"""

import secrets
from datetime import date, timedelta
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from consultas import servicios
from consultas.modelos.estilo_vida import EstiloVida
from consultas.modelos.examenes import ExamenCatalogo, ResultadoExamen
from consultas.modelos.historia_clinica import HistoriaClinica
from consultas.modelos.medicamentos import Medicamento
from consultas.modelos.signos_vitales import SignosVitales
from cuentas.models import Nutricionista, Rol, Usuario
from pacientes import consentimiento
from pacientes.etiquetas import crear_predefinidas
from pacientes.models import Etiqueta, Paciente, Tutor

DEMO = [
    ("nutricionista1@demo.savia.test", "Nutricionista Demo Uno", "Nutrición clínica"),
    ("nutricionista2@demo.savia.test", "Nutricionista Demo Dos", "Nutrición deportiva"),
]

# Pacientes ficticios (DNI inventados que empiezan con 9). Cada fila:
# (nombres, apellidos, nacimiento, sexo, dni, telefono, etiquetas)
PACIENTES = {
    "nutricionista1@demo.savia.test": [
        (
            "Ana",
            "Quispe Demo",
            date(1991, 3, 14),
            "femenino",
            "90000001",
            "900000001",
            ["Control de peso"],
        ),
        (
            "Luis",
            "Mamani Demo",
            date(1985, 11, 2),
            "masculino",
            "90000002",
            "900000002",
            ["Paciente clínico"],
        ),
        (
            "Carla",
            "Flores Demo",
            date(1998, 7, 21),
            "femenino",
            "90000003",
            "900000003",
            ["Paciente fitness", "Paciente online"],
        ),
        ("Jorge", "Ramos Demo", date(1972, 1, 30), "masculino", "90000004", "900000004", []),
    ],
    "nutricionista2@demo.savia.test": [
        (
            "Rosa",
            "Huamán Demo",
            date(1988, 9, 9),
            "femenino",
            "90000011",
            "900000011",
            ["Paciente sano"],
        ),
        (
            "Pedro",
            "Salas Demo",
            date(1995, 5, 5),
            "masculino",
            "90000012",
            "900000012",
            ["Paciente online"],
        ),
    ],
}
# Un menor con su tutor, solo para la primera nutricionista
MENOR = ("Mateo", "Quispe Demo", "masculino", "90000005", ["Control de peso"])
TUTOR = ("Rosa Demo Quispe", "90000101", "madre", "900000101")


class Command(BaseCommand):
    help = (
        "Crea dos nutricionistas ficticias con pacientes de prueba y sus contraseñas en .env.demo"
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--reiniciar",
            action="store_true",
            help="Pone contraseña nueva a las cuentas de demostración que ya existen",
        )

    @transaction.atomic
    def handle(self, *args, **opciones):
        lineas = ["# Cuentas de demostración (datos ficticios). No subir al repositorio."]
        for numero, (correo, nombres, especialidad) in enumerate(DEMO, start=1):
            usuario = Usuario.objects.filter(correo=correo).first()
            contrasena = secrets.token_urlsafe(12)
            if usuario is None:
                usuario = Usuario.objects.create_user(correo, contrasena, rol=Rol.NUTRICIONISTA)
                Nutricionista.objects.create(
                    usuario=usuario,
                    nombres=nombres,
                    especialidad=especialidad,
                    contacto="999000111",
                )
                self.stdout.write(f"Creada: {correo}")
            elif opciones["reiniciar"]:
                usuario.set_password(contrasena)
                usuario.save(update_fields=["password"])
                self.stdout.write(f"Contraseña reiniciada: {correo}")
            else:
                self.stdout.write(f"Ya existía (se conserva su contraseña): {correo}")
                continue
            lineas += [
                f"NUTRICIONISTA_{numero}_CORREO={correo}",
                f"NUTRICIONISTA_{numero}_CLAVE={contrasena}",
            ]

        self._sembrar_pacientes()

        if len(lineas) > 1:
            destino = Path(settings.BASE_DIR) / ".env.demo"
            destino.write_text("\n".join(lineas) + "\n", encoding="utf-8")
            destino.chmod(0o600)
            self.stdout.write(self.style.SUCCESS(f"Contraseñas escritas en {destino.name}"))

    def _sembrar_pacientes(self):
        """Pacientes ficticios, sin duplicar si el comando se corre otra vez."""
        creados = 0
        for correo, filas in PACIENTES.items():
            nutri = Nutricionista.objects.filter(usuario__correo=correo).first()
            if nutri is None:
                continue
            crear_predefinidas(nutri)
            for nombres, apellidos, nacimiento, sexo, dni, telefono, etiquetas in filas:
                creados += self._paciente(
                    nutri, nombres, apellidos, nacimiento, sexo, dni, telefono, etiquetas
                )
            if correo == "nutricionista1@demo.savia.test":
                hoy = timezone.localdate()
                nacimiento = hoy - timedelta(days=365 * 9 + 60)  # unos 9 años
                nombres, apellidos, sexo, dni, etiquetas = MENOR
                creados += self._paciente(
                    nutri,
                    nombres,
                    apellidos,
                    nacimiento,
                    sexo,
                    dni,
                    TUTOR[3],
                    etiquetas,
                    tutor=True,
                )
        self.stdout.write(f"Pacientes ficticios creados: {creados}")
        self._sembrar_consultas()
        call_command("importar_alimentos", stdout=self.stdout)  # base común de demostración
        self._sembrar_planes()

    def _sembrar_planes(self):
        """Requerimiento manual y un plan semanal publicado en la última consulta de cada demo."""
        from consultas.modelos.diagnostico import Requerimiento
        from nutricion.alimentos.models import Alimento
        from nutricion.planes import servicios as planes
        from nutricion.planes.models import ComidaPlan, ItemPlan, PlanAlimentacion

        creados = 0
        comidas = [
            ("Desayuno", [("D004", 150)]),
            ("Almuerzo", [("D002", 200), ("D004", 150)]),
            ("Cena", [("D002", 120)]),
        ]
        for paciente in Paciente.objects.filter(dni__startswith="9000", consultas__isnull=False):
            consulta = paciente.consultas.order_by("-fecha", "-creado_en").first()
            nutri = paciente.nutricionista
            if PlanAlimentacion.objects.filter(consulta=consulta).exists():
                continue
            Requerimiento.objects.get_or_create(
                consulta=consulta,
                defaults={
                    "nutricionista": nutri,
                    "energia_kcal": 1800,
                    "proteinas_g": 70,
                    "carbohidratos_g": 250,
                    "grasas_g": 55,
                    "agua_ml": 2000,
                },
            )
            plan = PlanAlimentacion.objects.create(nutricionista=nutri, consulta=consulta)
            for dia in range(1, 8):
                for orden, (tiempo, items) in enumerate(comidas):
                    comida = ComidaPlan.objects.create(
                        nutricionista=nutri, plan=plan, dia=dia, tiempo_comida=tiempo, orden=orden
                    )
                    for codigo, gramos in items:
                        alimento = Alimento.objects.filter(
                            nutricionista=None, codigo_fuente=codigo
                        ).first()
                        if alimento is None:
                            continue
                        contenido = planes.armar_contenido(
                            plan, tipo="alimento", alimento=alimento, cantidad_g=gramos
                        )
                        ItemPlan.objects.create(
                            nutricionista=nutri,
                            comida=comida,
                            tipo="alimento",
                            alimento=alimento,
                            cantidad_g=gramos,
                            **contenido,
                        )
            planes.publicar(plan)
            creados += 1
        self.stdout.write(f"Planes de alimentación demo creados: {creados}")

    def _sembrar_consultas(self):
        """Dos consultas por paciente demo (la segunda copia los datos de la primera)."""
        hoy = timezone.localdate()
        creadas = 0
        for paciente in Paciente.objects.filter(dni__startswith="9000", consultas__isnull=True):
            nutri = paciente.nutricionista
            primera = servicios.crear_consulta(
                paciente=paciente, fecha=hoy - timedelta(days=30), inicio=None
            )
            SignosVitales.objects.create(
                nutricionista=nutri,
                consulta=primera,
                presion_sistolica=122,
                presion_diastolica=79,
                glucosa_capilar=96,
            )
            historia = HistoriaClinica.objects.create(
                nutricionista=nutri, consulta=primera, motivo="Control de peso (demo)"
            )
            historia.condiciones.create(nutricionista=nutri, condicion="Sobrepeso")
            Medicamento.objects.create(
                nutricionista=nutri, consulta=primera, nombre_generico="Vitamina C (demo)"
            )
            EstiloVida.objects.create(nutricionista=nutri, consulta=primera, nivel="poco_activo")
            segunda = servicios.crear_consulta(paciente=paciente, fecha=hoy)
            SignosVitales.objects.create(
                nutricionista=nutri, consulta=segunda, presion_sistolica=118, presion_diastolica=76
            )
            glucosa = ExamenCatalogo.objects.filter(nutricionista=nutri, clave="glucosa_ayunas")
            examen = glucosa.first()
            if examen:
                for fecha, valor in (
                    (hoy - timedelta(days=60), 104),
                    (hoy - timedelta(days=5), 92),
                ):
                    ResultadoExamen.objects.create(
                        nutricionista=nutri,
                        paciente=paciente,
                        examen=examen,
                        fecha=fecha,
                        valor=valor,
                        referencia_min_usada=examen.referencia_min,
                        referencia_max_usada=examen.referencia_max,
                    )
                paciente.examenes.get_or_create(examen=examen, defaults={"nutricionista": nutri})
            creadas += 2
        self.stdout.write(f"Consultas ficticias creadas: {creadas}")

    def _paciente(
        self, nutri, nombres, apellidos, nacimiento, sexo, dni, telefono, etiquetas, tutor=False
    ):
        if Paciente.objects.filter(nutricionista=nutri, dni=dni).exists():
            return 0
        paciente = Paciente.objects.create(
            nutricionista=nutri,
            nombres=nombres,
            apellidos=apellidos,
            fecha_nacimiento=nacimiento,
            sexo=sexo,
            dni=dni,
            telefono=telefono,
        )
        paciente.etiquetas.set(Etiqueta.objects.filter(nutricionista=nutri, nombre__in=etiquetas))
        if tutor:
            nombres_tutor, dni_tutor, parentesco, telefono_tutor = TUTOR
            responsable, _ = Tutor.objects.get_or_create(
                nutricionista=nutri,
                dni=dni_tutor,
                defaults={
                    "nombres": nombres_tutor,
                    "parentesco": parentesco,
                    "telefono": telefono_tutor,
                },
            )
            responsable.pacientes.add(paciente)
            consentimiento.registrar(paciente, "tutor", responsable)
        else:
            consentimiento.registrar(paciente, "paciente")
        return 1
