import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../datos/datos_app.dart';
import 'comunes.dart';

const _diasSemana = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
];

class PantallaDietaDia extends ConsumerStatefulWidget {
  const PantallaDietaDia({super.key});

  @override
  ConsumerState<PantallaDietaDia> createState() => _PantallaDietaDiaState();
}

class _PantallaDietaDiaState extends ConsumerState<PantallaDietaDia> {
  DateTime _fecha = DateTime.now();

  void _mover(int dias) =>
      setState(() => _fecha = _fecha.add(Duration(days: dias)));

  @override
  Widget build(BuildContext context) {
    final clave = fechaIso(_fecha);
    final dieta = ref.watch(dietaProvider(clave));
    return Scaffold(
      appBar: AppBar(title: const Text('Dieta del día')),
      body: Column(
        children: [
          const Padding(
            padding: EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: SelectorPaciente(),
          ),
          Card(
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                IconButton(
                  tooltip: 'Día anterior',
                  icon: const Icon(Icons.chevron_left),
                  onPressed: () => _mover(-1),
                ),
                Text(
                  '${_diasSemana[_fecha.weekday - 1]} ${fechaVisible(_fecha)}',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                IconButton(
                  tooltip: 'Día siguiente',
                  icon: const Icon(Icons.chevron_right),
                  onPressed: () => _mover(1),
                ),
              ],
            ),
          ),
          Expanded(
            child: EstadoAsync<Map<String, dynamic>?>(
              valor: dieta,
              alReintentar: () => ref.invalidate(dietaProvider(clave)),
              constructor: (datos) {
                if (datos == null) {
                  return const Center(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'Tu nutricionista aún no publica tu plan',
                        textAlign: TextAlign.center,
                      ),
                    ),
                  );
                }
                final comidas = (datos['comidas'] as List<dynamic>)
                    .cast<Map<String, dynamic>>();
                if (comidas.isEmpty) {
                  return const Center(
                    child: Text('Este día no tiene comidas.'),
                  );
                }
                return ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    for (final c in comidas) _TarjetaComida(comida: c),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _TarjetaComida extends StatelessWidget {
  const _TarjetaComida({required this.comida});

  final Map<String, dynamic> comida;

  @override
  Widget build(BuildContext context) {
    final items = (comida['items'] as List<dynamic>)
        .cast<Map<String, dynamic>>();
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${comida['tiempo_comida']}',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const Divider(),
            for (final item in items) _FilaAlimento(item: item),
          ],
        ),
      ),
    );
  }
}

class _FilaAlimento extends StatelessWidget {
  const _FilaAlimento({required this.item});

  final Map<String, dynamic> item;

  @override
  Widget build(BuildContext context) {
    final pesos = item['pesos'] as Map<String, dynamic>? ?? const {};
    final conPreparacion = item['tiene_preparacion'] == true;
    final esReceta = item['tipo'] == 'receta';
    return ListTile(
      contentPadding: EdgeInsets.zero,
      title: Text('${item['nombre']}'),
      subtitle: Text(
        esReceta
            ? textoPorciones(item['porciones'])
            : 'Crudo: ${textoCantidad(pesos['crudo'])} · '
                  'Cocido: ${textoCantidad(pesos['cocido'])}\n'
                  'Medida casera: ${textoMedida(pesos['medida_casera'])}',
      ),
      isThreeLine: !esReceta,
      trailing: conPreparacion ? const Icon(Icons.chevron_right) : null,
      onTap: conPreparacion
          ? () => context.push('/preparacion/${item['id']}')
          : null,
    );
  }
}
