import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../datos/datos_app.dart';
import '../sesion/proveedores.dart';
import '../tema.dart';
import 'comunes.dart';
import 'ilustraciones_huerto.dart';

class PantallaInicio extends ConsumerWidget {
  const PantallaInicio({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pacientes = ref.watch(pacientesProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Inicio'),
        actions: [
          IconButton(
            tooltip: 'Cambiar contraseña',
            icon: const Icon(Icons.key_outlined),
            onPressed: () => context.push('/cambiar-contrasena'),
          ),
          IconButton(
            tooltip: 'Salir',
            icon: const Icon(Icons.logout),
            onPressed: () => ref.read(sesionProvider.notifier).salir(),
          ),
        ],
      ),
      body: EstadoAsync<List<PacienteApp>>(
        valor: pacientes,
        alReintentar: () => ref.invalidate(pacientesProvider),
        constructor: (lista) {
          if (lista.isEmpty) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'Tu cuenta todavía no tiene un paciente vinculado. '
                  'Consulta con tu nutricionista.',
                  textAlign: TextAlign.center,
                ),
              ),
            );
          }
          return const _ContenidoInicio();
        },
      ),
    );
  }
}

class _ContenidoInicio extends ConsumerWidget {
  const _ContenidoInicio();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final inicio = ref.watch(inicioProvider);
    return EstadoAsync<Map<String, dynamic>?>(
      valor: inicio,
      alReintentar: () => ref.invalidate(inicioProvider),
      constructor: (datos) {
        if (datos == null) return const SizedBox.shrink();
        final nutricionista = datos['nutricionista'] as Map<String, dynamic>;
        final paciente = datos['paciente'] as Map<String, dynamic>;
        final tienePlan = datos['tiene_plan'] == true;
        final cita = datos['proxima_cita'] as Map<String, dynamic>?;
        final inicioCita = DateTime.tryParse((cita?['inicio'] as String?) ?? '')
            ?.toLocal();
        return Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 600),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
              children: [
                const SelectorPaciente(),
                _Saludo(nombre: '${paciente['nombres']}'),
                const SizedBox(height: 20),
                const _TituloSeccion('Próxima cita'),
                const SizedBox(height: 8),
                _CitaInicio(fecha: inicioCita),
                const SizedBox(height: 20),
                const _TituloSeccion('Tu alimentación'),
                const SizedBox(height: 8),
                _DietaInicio(tienePlan: tienePlan),
                const SizedBox(height: 20),
                const _TituloSeccion('Accesos rápidos'),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: _Acceso(
                        icono: Icons.restaurant_menu,
                        texto: 'Dieta del día',
                        alTocar: () => context.go('/dieta'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _Acceso(
                        icono: Icons.shopping_basket_outlined,
                        texto: 'Lista de compras',
                        alTocar: () => context.go('/compras'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Card(
                  child: ListTile(
                    leading: const Icon(
                      Icons.person_outline,
                      color: Huerto.verde,
                    ),
                    title: Text('${nutricionista['nombres']}'),
                    subtitle: Text(
                      ((nutricionista['contacto'] as String?) ?? '').isEmpty
                          ? 'Tu nutricionista'
                          : '${nutricionista['contacto']}',
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _TituloSeccion extends StatelessWidget {
  const _TituloSeccion(this.texto);
  final String texto;

  @override
  Widget build(BuildContext context) =>
      Text(texto, style: Theme.of(context).textTheme.titleLarge);
}

class _Saludo extends StatelessWidget {
  const _Saludo({required this.nombre});
  final String nombre;

  @override
  Widget build(BuildContext context) {
    final hora = DateTime.now().hour;
    final saludo = hora < 12
        ? 'Buenos días'
        : hora < 19
        ? 'Buenas tardes'
        : 'Buenas noches';
    return ClipRRect(
      borderRadius: Huerto.radioTarjeta,
      child: ColoredBox(
        color: Huerto.bosque,
        child: Stack(
          children: [
            const Positioned(
              right: 0,
              top: 0,
              bottom: 0,
              width: 130,
              child: HojasHuerto(),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 100, 22),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(Icons.spa_outlined, color: Huerto.palta, size: 26),
                  const SizedBox(height: 8),
                  Text(
                    saludo,
                    style: const TextStyle(color: Huerto.palta, fontSize: 14),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Hola, $nombre',
                    style: const TextStyle(
                      color: Colors.white,
                      fontFamily: Huerto.fuenteTitulo,
                      fontSize: 27,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Tu espacio de nutrición',
                    style: TextStyle(color: Huerto.salvia),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

const _meses = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

class _CitaInicio extends StatelessWidget {
  const _CitaInicio({required this.fecha});
  final DateTime? fecha;

  @override
  Widget build(BuildContext context) {
    final f = fecha;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: Huerto.radioTarjeta,
      ),
      child: Row(
        children: [
          Container(
            width: 60,
            height: 62,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: Huerto.aji,
              borderRadius: Huerto.radioCampo,
            ),
            child: f == null
                ? const Icon(Icons.event_outlined, color: Huerto.bosque)
                : Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        '${f.day}',
                        style: const TextStyle(
                          fontSize: 24,
                          fontWeight: FontWeight.bold,
                          color: Huerto.bosque,
                        ),
                      ),
                      Text(
                        _meses[f.month - 1].substring(0, 3).toUpperCase(),
                        style: const TextStyle(
                          fontSize: 11,
                          color: Huerto.bosque,
                        ),
                      ),
                    ],
                  ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Text(
              f == null
                  ? 'No tienes una próxima cita registrada.'
                  : '${f.day} de ${_meses[f.month - 1]} · ${f.hour.toString().padLeft(2, '0')}:${f.minute.toString().padLeft(2, '0')}',
              style: const TextStyle(
                color: Huerto.bosque,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DietaInicio extends StatelessWidget {
  const _DietaInicio({required this.tienePlan});
  final bool tienePlan;

  @override
  Widget build(BuildContext context) => Material(
    color: Huerto.palta,
    borderRadius: Huerto.radioTarjeta,
    child: InkWell(
      borderRadius: Huerto.radioTarjeta,
      onTap: () => context.go('/dieta'),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          children: [
            const SizedBox(width: 64, height: 64, child: PlatoHuerto()),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Dieta de hoy',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: Huerto.bosque,
                    ),
                  ),
                  Text(
                    tienePlan
                        ? 'Tu plan de alimentación está listo'
                        : 'Tu nutricionista aún no publica tu plan',
                    style: const TextStyle(color: Huerto.bosque),
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: Huerto.bosque),
          ],
        ),
      ),
    ),
  );
}

class _Acceso extends StatelessWidget {
  const _Acceso({
    required this.icono,
    required this.texto,
    required this.alTocar,
  });
  final IconData icono;
  final String texto;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) => Material(
    color: Colors.white,
    borderRadius: Huerto.radioCampo,
    child: InkWell(
      borderRadius: Huerto.radioCampo,
      onTap: alTocar,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Icon(icono, color: Huerto.verde),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                texto,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
