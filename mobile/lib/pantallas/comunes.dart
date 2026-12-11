import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/cliente.dart';
import '../datos/datos_app.dart';

/// Mensaje legible de un error de la API o de la red.
String mensajeDeError(Object error) {
  if (error is ErrorApi) {
    return error.sinConexion
        ? 'No hay conexión con el servidor. Revisa tu internet e inténtalo otra vez.'
        : error.mensaje;
  }
  return 'Ocurrió un problema. Inténtalo otra vez.';
}

/// Muestra un `AsyncValue` con carga, error y reintento.
class EstadoAsync<T> extends StatelessWidget {
  const EstadoAsync({
    super.key,
    required this.valor,
    required this.alReintentar,
    required this.constructor,
  });

  final AsyncValue<T> valor;
  final VoidCallback alReintentar;
  final Widget Function(T datos) constructor;

  @override
  Widget build(BuildContext context) {
    return valor.when(
      data: constructor,
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, _) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(mensajeDeError(error), textAlign: TextAlign.center),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: alReintentar,
                child: const Text('Reintentar'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Selector de paciente: solo aparece cuando la cuenta tiene más de uno (tutores).
class SelectorPaciente extends ConsumerWidget {
  const SelectorPaciente({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lista = ref.watch(pacientesProvider).value ?? const <PacienteApp>[];
    final actual = ref.watch(pacienteActualProvider);
    if (lista.length < 2 || actual == null) return const SizedBox.shrink();
    return DropdownButtonFormField<String>(
      key: const Key('selector-paciente'),
      initialValue: actual.id,
      decoration: const InputDecoration(labelText: 'Paciente'),
      items: [
        for (final p in lista)
          DropdownMenuItem(value: p.id, child: Text('${p.nombres} ${p.apellidos}')),
      ],
      onChanged: (id) {
        if (id != null) ref.read(pacienteElegidoProvider.notifier).elegir(id);
      },
    );
  }
}
