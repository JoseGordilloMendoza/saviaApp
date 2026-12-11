"""Endpoints de la app del paciente y del tutor (historia 6): solo planes publicados."""

from datetime import date, timedelta

from django.db.models import Q
from django.http import Http404
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from cuentas.models import Rol
from nucleo.permisos import EsPacienteOTutor
from nutricion.calculos import lista_compras
from pacientes.models import EstadoPaciente, Paciente

from . import servicios
from .models import EstadoPlan, ItemPlan, PlanAlimentacion

MAX_DIAS_COMPRAS = 31


def pacientes_vinculados(usuario):
    """Un adulto ve su propia ficha; un tutor, a los menores a su cargo."""
    activos = Paciente.objects.filter(estado=EstadoPaciente.ACTIVO)
    if usuario.rol == Rol.PACIENTE:
        return activos.filter(usuario_app=usuario)
    return activos.filter(tutores__usuario_app=usuario).distinct()


def plan_publicado(paciente):
    return (
        PlanAlimentacion.objects.filter(consulta__paciente=paciente, estado=EstadoPlan.PUBLICADO)
        .order_by("-publicado_en")
        .first()
    )


def _fecha(texto, defecto: date) -> date:
    if not texto:
        return defecto
    try:
        return date.fromisoformat(texto)
    except ValueError:
        from rest_framework.exceptions import ValidationError

        raise ValidationError({"fecha": ["Usa el formato AAAA-MM-DD."]}) from None


class _VistaDeApp(APIView):
    permission_classes = [EsPacienteOTutor]

    def paciente(self) -> Paciente:
        try:
            return pacientes_vinculados(self.request.user).get(pk=self.kwargs["paciente_id"])
        except Paciente.DoesNotExist:
            raise Http404 from None  # otro paciente no existe para esta cuenta


def _item_para_app(item: ItemPlan) -> dict:
    return {
        "id": str(item.id),
        "nombre": item.nombre,
        "tipo": item.tipo,
        "pesos": item.pesos,
        "energia_kcal": item.nutrientes.get("energia_kcal"),
        "tiene_preparacion": bool(item.preparacion or item.ingredientes or item.receta_id),
    }


class PacientesDeAppVista(APIView):
    """`GET app/pacientes/`"""

    permission_classes = [EsPacienteOTutor]

    @extend_schema(responses={200: dict(type="array", items=dict(type="object"))})
    def get(self, request):
        return Response(
            [
                {"id": str(p.id), "nombres": p.nombres, "apellidos": p.apellidos}
                for p in pacientes_vinculados(request.user).order_by("nombres")
            ]
        )


class InicioDeAppVista(_VistaDeApp):
    """`GET app/pacientes/{id}/inicio/`: la nutricionista y si ya hay plan publicado."""

    @extend_schema(responses={200: dict})
    def get(self, request, paciente_id):
        paciente = self.paciente()
        nutricionista = paciente.nutricionista
        plan = plan_publicado(paciente)
        cita = paciente.citas.filter(fin__gte=timezone.now()).order_by("inicio").first()
        return Response(
            {
                "paciente": {"id": str(paciente.id), "nombres": paciente.nombres},
                "nutricionista": {
                    "nombres": nutricionista.nombres,
                    "contacto": nutricionista.contacto,
                },
                "proxima_cita": (
                    {"inicio": cita.inicio, "fin": cita.fin, "nota": cita.nota} if cita else None
                ),
                "tiene_plan": plan is not None,
            }
        )


class DietaDeAppVista(_VistaDeApp):
    """`GET app/pacientes/{id}/dieta/?fecha=`: comidas del día; 204 si no hay plan."""

    @extend_schema(
        parameters=[OpenApiParameter("fecha", str, description="AAAA-MM-DD; por defecto hoy")],
        responses={200: dict, 204: None},
    )
    def get(self, request, paciente_id):
        paciente = self.paciente()
        plan = plan_publicado(paciente)
        if plan is None:
            return Response(status=204)
        fecha = _fecha(request.query_params.get("fecha"), date.today())
        dia = fecha.isoweekday()  # 1 = lunes … 7 = domingo, igual que el plan
        comidas = plan.comidas.filter(dia=dia).prefetch_related("items")
        return Response(
            {
                "fecha": fecha.isoformat(),
                "dia": dia,
                "comidas": [
                    {
                        "id": str(c.id),
                        "tiempo_comida": c.tiempo_comida,
                        "items": [_item_para_app(i) for i in c.items.all()],
                    }
                    for c in comidas
                ],
            }
        )


class PreparacionDeAppVista(_VistaDeApp):
    """`GET app/pacientes/{id}/preparaciones/{item}/`"""

    @extend_schema(responses={200: dict})
    def get(self, request, paciente_id, item_id):
        paciente = self.paciente()
        plan = plan_publicado(paciente)
        if plan is None:
            raise Http404
        item = (
            ItemPlan.objects.filter(comida__plan=plan, pk=item_id).select_related("receta").first()
        )
        if item is None:
            raise Http404
        texto = item.preparacion or (item.receta.preparacion if item.receta else "")
        return Response(
            {
                "id": str(item.id),
                "nombre": item.nombre,
                "preparacion": texto,
                "ingredientes": item.ingredientes,
                "pesos": item.pesos,
            }
        )


class ListaComprasDeAppVista(_VistaDeApp):
    """`GET app/pacientes/{id}/lista-compras/?desde=&hasta=`"""

    @extend_schema(
        parameters=[
            OpenApiParameter("desde", str, description="AAAA-MM-DD; por defecto hoy"),
            OpenApiParameter("hasta", str, description="AAAA-MM-DD; por defecto una semana"),
        ],
        responses={200: dict, 204: None},
    )
    def get(self, request, paciente_id):
        paciente = self.paciente()
        plan = plan_publicado(paciente)
        if plan is None:
            return Response(status=204)
        hoy = date.today()
        desde = _fecha(request.query_params.get("desde"), hoy)
        hasta = _fecha(request.query_params.get("hasta"), desde + timedelta(days=6))
        if hasta < desde or (hasta - desde).days >= MAX_DIAS_COMPRAS:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"hasta": [f"El rango va de 1 a {MAX_DIAS_COMPRAS} días."]})
        veces = {}  # día del plan → cuántas veces cae en el rango
        for n in range((hasta - desde).days + 1):
            dia = (desde + timedelta(days=n)).isoweekday()
            veces[dia] = veces.get(dia, 0) + 1
        factores = servicios.factores_propios(plan.nutricionista)
        lineas = []
        items = ItemPlan.objects.filter(
            Q(comida__plan=plan) & Q(comida__dia__in=list(veces))
        ).select_related("alimento__crudo_equivalente", "comida")
        for item in items:
            repeticiones = veces[item.comida.dia]
            lineas += servicios.lineas_de_compra(item, repeticiones, factores)
        return Response(
            {
                "desde": desde.isoformat(),
                "hasta": hasta.isoformat(),
                "provisional": lista_compras.PROVISIONAL,
                "pendiente": lista_compras.PENDIENTE,
                "items": lista_compras.agrupar(lineas),
            }
        )
