import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../sesion/proveedores.dart';

/// Paciente que la cuenta puede ver: uno para un adulto, uno o más para un tutor.
class PacienteApp {
  const PacienteApp({
    required this.id,
    required this.nombres,
    required this.apellidos,
  });

  factory PacienteApp.desdeJson(Map<String, dynamic> json) => PacienteApp(
    id: json['id'] as String,
    nombres: json['nombres'] as String,
    apellidos: json['apellidos'] as String,
  );

  final String id;
  final String nombres;
  final String apellidos;
}

/// Un valor de la API: `{valor, unidad}` o `{valor: null, motivo}`. Nunca se inventa un número.
String textoCantidad(Object? cantidad) {
  if (cantidad is! Map) return '—';
  final valor = cantidad['valor'];
  if (valor is num) {
    final texto = valor == valor.roundToDouble()
        ? valor.toInt().toString()
        : valor.toStringAsFixed(1);
    return '$texto ${cantidad['unidad'] ?? ''}'.trim();
  }
  return switch (cantidad['motivo']) {
    'sin_factor' => 'sin factor',
    'sin_rendimiento' => 'sin rendimiento',
    'sin_medida' => 'sin medida',
    _ => '—',
  };
}

/// Medida casera `{medida, cantidad}` o sin dato.
String textoMedida(Object? medida) {
  if (medida is Map && medida['medida'] != null) {
    final cantidad = medida['cantidad'] as num;
    final texto = cantidad == cantidad.roundToDouble()
        ? cantidad.toInt().toString()
        : cantidad.toString();
    return '$texto ${medida['medida']}';
  }
  return 'sin medida';
}

/// Porciones de una receta del plan, conservadas al publicar.
String textoPorciones(Object? valor) {
  if (valor is! num || !valor.isFinite || valor <= 0) {
    return 'Porciones sin dato';
  }
  final numero = valor == valor.roundToDouble()
      ? valor.toInt().toString()
      : valor.toString();
  return '$numero ${valor == 1 ? 'porción' : 'porciones'}';
}

/// La fecha como la lee una persona: día/mes/año. Para la API se usa [fechaIso].
String fechaVisible(DateTime fecha) =>
    '${fecha.day.toString().padLeft(2, '0')}/'
    '${fecha.month.toString().padLeft(2, '0')}/'
    '${fecha.year}';

String fechaIso(DateTime fecha) =>
    '${fecha.year.toString().padLeft(4, '0')}-'
    '${fecha.month.toString().padLeft(2, '0')}-'
    '${fecha.day.toString().padLeft(2, '0')}';

final pacientesProvider = FutureProvider<List<PacienteApp>>((ref) async {
  final datos = await ref.watch(clienteApiProvider).get('app/pacientes/');
  return (datos as List<dynamic>)
      .map((p) => PacienteApp.desdeJson(p as Map<String, dynamic>))
      .toList();
});

/// Identificador del paciente elegido en el selector (solo los tutores eligen).
class PacienteElegidoNotifier extends Notifier<String?> {
  @override
  String? build() => null;

  void elegir(String id) => state = id;
}

final pacienteElegidoProvider =
    NotifierProvider<PacienteElegidoNotifier, String?>(
      PacienteElegidoNotifier.new,
    );

/// El paciente en pantalla: el elegido o, si no hay elección, el primero.
final pacienteActualProvider = Provider<PacienteApp?>((ref) {
  final lista = ref.watch(pacientesProvider).value;
  if (lista == null || lista.isEmpty) return null;
  final elegido = ref.watch(pacienteElegidoProvider);
  return lista.firstWhere((p) => p.id == elegido, orElse: () => lista.first);
});

final inicioProvider = FutureProvider<Map<String, dynamic>?>((ref) async {
  final paciente = ref.watch(pacienteActualProvider);
  if (paciente == null) return null;
  final datos = await ref
      .watch(clienteApiProvider)
      .get('app/pacientes/${paciente.id}/inicio/');
  return datos as Map<String, dynamic>;
});

/// Comidas del día del plan publicado; `null` si la nutricionista aún no lo publica (204).
final dietaProvider = FutureProvider.family<Map<String, dynamic>?, String>((
  ref,
  fecha,
) async {
  final paciente = ref.watch(pacienteActualProvider);
  if (paciente == null) return null;
  final datos = await ref
      .watch(clienteApiProvider)
      .get('app/pacientes/${paciente.id}/dieta/', consulta: {'fecha': fecha});
  return datos is Map<String, dynamic> ? datos : null;
});

final preparacionProvider = FutureProvider.family<Map<String, dynamic>, String>(
  (ref, item) async {
    final paciente = ref.watch(pacienteActualProvider);
    final datos = await ref
        .watch(clienteApiProvider)
        .get('app/pacientes/${paciente!.id}/preparaciones/$item/');
    return datos as Map<String, dynamic>;
  },
);

final listaComprasProvider =
    FutureProvider.family<Map<String, dynamic>?, (String, String)>((
      ref,
      rango,
    ) async {
      final paciente = ref.watch(pacienteActualProvider);
      if (paciente == null) return null;
      final datos = await ref
          .watch(clienteApiProvider)
          .get(
            'app/pacientes/${paciente.id}/lista-compras/',
            consulta: {'desde': rango.$1, 'hasta': rango.$2},
          );
      return datos is Map<String, dynamic> ? datos : null;
    });
