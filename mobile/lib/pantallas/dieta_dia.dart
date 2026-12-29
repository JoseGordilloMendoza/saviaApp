import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../datos/datos_app.dart';
import '../tema.dart';
import 'comunes.dart';
import 'ilustraciones_huerto.dart';

const _diasSemana = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
];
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

class PantallaDietaDia extends ConsumerStatefulWidget {
  const PantallaDietaDia({super.key});

  @override
  ConsumerState<PantallaDietaDia> createState() => _PantallaDietaDiaState();
}

class _PantallaDietaDiaState extends ConsumerState<PantallaDietaDia> {
  DateTime _fecha = DateTime.now();

  DateTime _sumarDias(DateTime fecha, int dias) =>
      DateTime(fecha.year, fecha.month, fecha.day + dias);

  void _mover(int dias) => setState(() => _fecha = _sumarDias(_fecha, dias));

  @override
  Widget build(BuildContext context) {
    final clave = fechaIso(_fecha);
    final dieta = ref.watch(dietaProvider(clave));
    final lunes = _sumarDias(_fecha, 1 - _fecha.weekday);
    return Scaffold(
      appBar: AppBar(title: const Text('Dieta del día')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 600),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
            children: [
              const SelectorPaciente(),
              Row(
                children: [
                  Text(
                    '${_fecha.day}',
                    style: const TextStyle(
                      fontFamily: Huerto.fuenteTitulo,
                      fontSize: 46,
                      height: 1,
                      fontWeight: FontWeight.bold,
                      color: Huerto.bosque,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${_diasSemana[_fecha.weekday - 1]} · ${_meses[_fecha.month - 1]}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: Huerto.textoSecundario,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Tu dieta del día',
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: 'Día anterior',
                    constraints: const BoxConstraints.tightFor(
                      width: 36,
                      height: 44,
                    ),
                    padding: EdgeInsets.zero,
                    icon: const Icon(Icons.chevron_left),
                    onPressed: () => _mover(-1),
                  ),
                  IconButton(
                    tooltip: 'Día siguiente',
                    constraints: const BoxConstraints.tightFor(
                      width: 36,
                      height: 44,
                    ),
                    padding: EdgeInsets.zero,
                    icon: const Icon(Icons.chevron_right),
                    onPressed: () => _mover(1),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 6,
                  vertical: 10,
                ),
                decoration: const BoxDecoration(
                  color: Colors.white,
                  borderRadius: Huerto.radioTarjeta,
                ),
                child: Row(
                  children: [
                    for (var i = 0; i < 7; i++)
                      Expanded(
                        child: _DiaSemana(
                          fecha: _sumarDias(lunes, i),
                          seleccionado: fechaIso(_sumarDias(lunes, i)) == clave,
                          alTocar: () =>
                              setState(() => _fecha = _sumarDias(lunes, i)),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 22),
              dieta.when(
                loading: () => const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(child: CircularProgressIndicator()),
                ),
                error: (error, _) => Column(
                  children: [
                    Text(mensajeDeError(error), textAlign: TextAlign.center),
                    TextButton(
                      onPressed: () => ref.invalidate(dietaProvider(clave)),
                      child: const Text('Reintentar'),
                    ),
                  ],
                ),
                data: (datos) {
                  if (datos == null) {
                    return const _MensajeDieta(
                      'Tu nutricionista aún no publica tu plan',
                    );
                  }
                  final comidas = (datos['comidas'] as List<dynamic>)
                      .cast<Map<String, dynamic>>();
                  if (comidas.isEmpty) {
                    return const _MensajeDieta('Este día no tiene comidas.');
                  }
                  return Column(
                    children: [
                      for (var i = 0; i < comidas.length; i++)
                        _TarjetaComida(comida: comidas[i], indice: i),
                    ],
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DiaSemana extends StatelessWidget {
  const _DiaSemana({
    required this.fecha,
    required this.seleccionado,
    required this.alTocar,
  });
  final DateTime fecha;
  final bool seleccionado;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) => Semantics(
    selected: seleccionado,
    child: InkWell(
      key: ValueKey('dia-${fechaIso(fecha)}'),
      borderRadius: Huerto.radioCampo,
      onTap: alTocar,
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 2),
        padding: const EdgeInsets.symmetric(vertical: 8),
        decoration: BoxDecoration(
          color: seleccionado ? Huerto.bosque : Colors.transparent,
          borderRadius: Huerto.radioCampo,
        ),
        child: Column(
          children: [
            Text(
              _diasSemana[fecha.weekday - 1].substring(0, 3),
              style: TextStyle(
                fontSize: 11,
                color: seleccionado ? Huerto.palta : Huerto.textoSecundario,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              '${fecha.day}',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: seleccionado ? Colors.white : Huerto.bosque,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _MensajeDieta extends StatelessWidget {
  const _MensajeDieta(this.texto);
  final String texto;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(24),
    decoration: const BoxDecoration(
      color: Colors.white,
      borderRadius: Huerto.radioTarjeta,
    ),
    child: Text(texto, textAlign: TextAlign.center),
  );
}

class _TarjetaComida extends StatelessWidget {
  const _TarjetaComida({required this.comida, required this.indice});
  final Map<String, dynamic> comida;
  final int indice;

  @override
  Widget build(BuildContext context) {
    final items = (comida['items'] as List<dynamic>)
        .cast<Map<String, dynamic>>();
    final destacada = indice == 0;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            margin: const EdgeInsets.only(top: 16, right: 10),
            width: 28,
            height: 28,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: Huerto.salvia,
              shape: BoxShape.circle,
            ),
            child: Text(
              '${indice + 1}',
              style: const TextStyle(
                color: Huerto.bosque,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
          Expanded(
            child: Material(
              color: destacada ? Huerto.bosque : Colors.white,
              borderRadius: Huerto.radioTarjeta,
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (destacada)
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 4,
                                  ),
                                  decoration: const BoxDecoration(
                                    color: Huerto.aji,
                                    borderRadius: Huerto.radioPildora,
                                  ),
                                  child: const Text(
                                    'Comida del día',
                                    style: TextStyle(
                                      fontSize: 11,
                                      color: Huerto.bosque,
                                    ),
                                  ),
                                ),
                              if (destacada) const SizedBox(height: 8),
                              Text(
                                '${comida['tiempo_comida']}',
                                style: TextStyle(
                                  fontFamily: Huerto.fuenteTitulo,
                                  fontSize: 21,
                                  fontWeight: FontWeight.bold,
                                  color: destacada
                                      ? Colors.white
                                      : Huerto.bosque,
                                ),
                              ),
                            ],
                          ),
                        ),
                        SizedBox(
                          width: destacada ? 84 : 44,
                          height: destacada ? 84 : 44,
                          child: const PlatoHuerto(),
                        ),
                      ],
                    ),
                    if (items.isNotEmpty)
                      Divider(color: destacada ? Huerto.verde : Huerto.linea),
                    for (final item in items)
                      _FilaAlimento(item: item, destacada: destacada),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _FilaAlimento extends StatelessWidget {
  const _FilaAlimento({required this.item, required this.destacada});
  final Map<String, dynamic> item;
  final bool destacada;

  @override
  Widget build(BuildContext context) {
    final pesos = item['pesos'] as Map<String, dynamic>? ?? const {};
    final conPreparacion = item['tiene_preparacion'] == true;
    final esReceta = item['tipo'] == 'receta';
    final tinta = destacada ? Colors.white : Huerto.tinta;
    final secundaria = destacada ? Huerto.salvia : Huerto.textoSecundario;
    return ListTile(
      contentPadding: EdgeInsets.zero,
      title: Text(
        '${item['nombre']}',
        style: TextStyle(color: tinta, fontWeight: FontWeight.w600),
      ),
      subtitle: Text(
        esReceta
            ? textoPorciones(item['porciones'])
            : 'Crudo: ${textoCantidad(pesos['crudo'])} · '
                  'Cocido: ${textoCantidad(pesos['cocido'])}\n'
                  'Medida casera: ${textoMedida(pesos['medida_casera'])}',
        style: TextStyle(color: secundaria),
      ),
      isThreeLine: !esReceta,
      trailing: conPreparacion ? Icon(Icons.chevron_right, color: tinta) : null,
      onTap: conPreparacion
          ? () => context.push('/preparacion/${item['id']}')
          : null,
    );
  }
}
