import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../datos/datos_app.dart';
import 'comunes.dart';

class PantallaPreparacion extends ConsumerWidget {
  const PantallaPreparacion({super.key, required this.item});

  final String item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final detalle = ref.watch(preparacionProvider(item));
    return Scaffold(
      appBar: AppBar(title: const Text('Preparación')),
      body: EstadoAsync<Map<String, dynamic>>(
        valor: detalle,
        alReintentar: () => ref.invalidate(preparacionProvider(item)),
        constructor: (datos) {
          final ingredientes =
              (datos['ingredientes'] as List<dynamic>).cast<Map<String, dynamic>>();
          final texto = (datos['preparacion'] as String?) ?? '';
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text(
                '${datos['nombre']}',
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              if (ingredientes.isNotEmpty) ...[
                const SizedBox(height: 16),
                Text('Ingredientes', style: Theme.of(context).textTheme.titleMedium),
                for (final i in ingredientes)
                  ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    title: Text('${i['nombre']}'),
                    trailing: Text('${i['cantidad_g']} g'),
                  ),
              ],
              const SizedBox(height: 16),
              Text('Cómo prepararlo', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              Text(texto.isEmpty ? 'Sin indicaciones de preparación.' : texto),
            ],
          );
        },
      ),
    );
  }
}
