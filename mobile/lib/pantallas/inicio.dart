import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../datos/datos_app.dart';
import '../sesion/proveedores.dart';
import '../tema.dart';
import 'comunes.dart';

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
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const SelectorPaciente(),
        const SizedBox(height: 16),
        EstadoAsync<Map<String, dynamic>?>(
          valor: inicio,
          alReintentar: () => ref.invalidate(inicioProvider),
          constructor: (datos) {
            if (datos == null) return const SizedBox.shrink();
            final nutricionista =
                datos['nutricionista'] as Map<String, dynamic>;
            final paciente = datos['paciente'] as Map<String, dynamic>;
            final tienePlan = datos['tiene_plan'] == true;
            final cita = datos['proxima_cita'] as Map<String, dynamic>?;
            final inicioCita = DateTime.tryParse(
              (cita?['inicio'] as String?) ?? '',
            )?.toLocal();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(20),
                  decoration: const BoxDecoration(
                    color: Huerto.salvia,
                    borderRadius: Huerto.radioTarjeta,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(
                        Icons.spa_outlined,
                        color: Huerto.verde,
                        size: 32,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Hola, ${paciente['nombres']}',
                        style: Theme.of(context).textTheme.headlineSmall,
                      ),
                      const SizedBox(height: 4),
                      const Text('Tu espacio de nutrición'),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.person_outline),
                    title: Text('${nutricionista['nombres']}'),
                    subtitle: Text(
                      ((nutricionista['contacto'] as String?) ?? '').isEmpty
                          ? 'Tu nutricionista'
                          : '${nutricionista['contacto']}',
                    ),
                  ),
                ),
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.restaurant_menu),
                    title: Text(
                      tienePlan
                          ? 'Tu plan de alimentación está listo'
                          : 'Tu nutricionista aún no publica tu plan',
                    ),
                    subtitle: tienePlan
                        ? const Text('Míralo en la pestaña Dieta')
                        : null,
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.go('/dieta'),
                  ),
                ),
                if (inicioCita != null)
                  Card(
                    child: ListTile(
                      leading: const Icon(Icons.event_outlined),
                      title: const Text('Próxima cita'),
                      subtitle: Text(
                        '${fechaVisible(inicioCita)} · '
                        '${inicioCita.hour.toString().padLeft(2, '0')}:'
                        '${inicioCita.minute.toString().padLeft(2, '0')}',
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}
