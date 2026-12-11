import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../datos/datos_app.dart';
import 'comunes.dart';

class PantallaListaCompras extends ConsumerStatefulWidget {
  const PantallaListaCompras({super.key});

  @override
  ConsumerState<PantallaListaCompras> createState() =>
      _PantallaListaComprasState();
}

class _PantallaListaComprasState extends ConsumerState<PantallaListaCompras> {
  late final DateTime _desde = DateTime.now();
  int _dias = 7;

  @override
  Widget build(BuildContext context) {
    final hasta = _desde.add(Duration(days: _dias - 1));
    final rango = (fechaIso(_desde), fechaIso(hasta));
    final lista = ref.watch(listaComprasProvider(rango));
    return Scaffold(
      appBar: AppBar(title: const Text('Lista de compras')),
      body: Column(
        children: [
          const Padding(
            padding: EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: SelectorPaciente(),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: SegmentedButton<int>(
              segments: const [
                ButtonSegment(value: 3, label: Text('3 días')),
                ButtonSegment(value: 7, label: Text('7 días')),
                ButtonSegment(value: 14, label: Text('14 días')),
              ],
              selected: {_dias},
              onSelectionChanged: (s) => setState(() => _dias = s.first),
            ),
          ),
          Expanded(
            child: EstadoAsync<Map<String, dynamic>?>(
              valor: lista,
              alReintentar: () => ref.invalidate(listaComprasProvider(rango)),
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
                final items =
                    (datos['items'] as List<dynamic>).cast<Map<String, dynamic>>();
                return ListView(
                  children: [
                    if (datos['provisional'] == true)
                      const Padding(
                        padding: EdgeInsets.symmetric(horizontal: 16),
                        child: Text(
                          'Los pesos de compra son aproximados: faltan los factores '
                          'definitivos de tu nutricionista.',
                        ),
                      ),
                    for (final i in items) _FilaCompra(item: i),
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

class _FilaCompra extends StatelessWidget {
  const _FilaCompra({required this.item});

  final Map<String, dynamic> item;

  @override
  Widget build(BuildContext context) {
    final aviso = item['aviso'] as String?;
    return ListTile(
      title: Text('${item['nombre']}'),
      subtitle: aviso == null
          ? Text('Peso neto: ${textoCantidad(item['cantidad'])}')
          : Text(
              '$aviso · Peso neto: ${textoCantidad(item['cantidad'])}',
              key: const Key('aviso-compra'),
              style: const TextStyle(color: Color(0xFFB26B00)),
            ),
      trailing: Text(
        textoCantidad(item['bruto']),
        style: Theme.of(context).textTheme.titleMedium,
      ),
    );
  }
}
