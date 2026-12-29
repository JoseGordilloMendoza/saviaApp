import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:savia/api/almacen_tokens.dart';
import 'package:savia/api/cliente.dart';
import 'package:savia/app.dart';
import 'package:savia/datos/datos_app.dart';
import 'package:savia/sesion/estado_sesion.dart';
import 'package:savia/sesion/proveedores.dart';

class AdaptadorFalso implements HttpClientAdapter {
  AdaptadorFalso(this.rutas);

  final Map<String, (int, Object?)> rutas;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final clave =
        '${options.method} ${options.path.replaceFirst('/api/v1/', '')}';
    final (estado, cuerpo) =
        rutas[clave] ??
        (
          404,
          {'codigo': 'no_encontrado', 'mensaje': 'No existe', 'campos': {}},
        );
    return ResponseBody.fromString(
      cuerpo == null ? '' : jsonEncode(cuerpo),
      estado,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

Future<void> montar(
  WidgetTester tester,
  String rol,
  Map<String, (int, Object?)> rutas,
) async {
  final almacen = AlmacenTokensMemoria();
  await almacen.guardar(acceso: 'a', renovacion: 'r');
  final adaptador = AdaptadorFalso({
    'GET auth/yo/': (200, {'id': 'u1', 'correo': 'x@demo.test', 'rol': rol}),
    ...rutas,
  });
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        almacenTokensProvider.overrideWithValue(almacen),
        clienteApiProvider.overrideWith((ref) {
          final cliente = ClienteApi(
            almacen: almacen,
            urlBase: 'http://prueba/api/v1',
            adaptador: adaptador,
          );
          ref.onDispose(cliente.cerrar);
          return cliente;
        }),
      ],
      child: const SaviaApp(),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  test('textoCantidad no inventa números', () {
    expect(textoCantidad({'valor': 150.0, 'unidad': 'g'}), '150 g');
    expect(textoCantidad({'valor': 12.5, 'unidad': 'g'}), '12.5 g');
    expect(
      textoCantidad({'valor': null, 'motivo': 'sin_factor'}),
      'sin factor',
    );
    expect(textoMedida({'valor': null, 'motivo': 'sin_medida'}), 'sin medida');
    expect(textoMedida({'medida': 'taza', 'cantidad': 1.5}), '1.5 taza');
  });

  test('las fechas se leen como día/mes/año', () {
    expect(fechaVisible(DateTime(2026, 3, 5)), '05/03/2026');
    expect(fechaIso(DateTime(2026, 3, 5)), '2026-03-05');
  });

  test('las recetas muestran sus porciones sin inventar valores', () {
    expect(textoPorciones(1), '1 porción');
    expect(textoPorciones(1.5), '1.5 porciones');
    expect(textoPorciones(null), 'Porciones sin dato');
  });

  testWidgets('cambia contraseña y confirma el guardado', (tester) async {
    await montar(tester, 'paciente', {
      'GET app/pacientes/': (200, <Object>[]),
      'POST auth/cambiar-contrasena/': (
        200,
        {'acceso': 'nuevo', 'renovacion': 'nuevo-r'},
      ),
    });
    await tester.tap(find.byTooltip('Cambiar contraseña'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Guardar contraseña'));
    await tester.pumpAndSettle();
    expect(find.text('Escribe tu contraseña actual.'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField).at(0), 'anterior123');
    await tester.enterText(find.byType(TextFormField).at(1), 'nuevaSegura123');
    await tester.enterText(find.byType(TextFormField).at(2), 'nuevaSegura123');
    await tester.tap(find.text('Guardar contraseña'));
    await tester.pumpAndSettle();
    expect(find.text('Contraseña actualizada.'), findsOneWidget);
  });

  testWidgets('dieta muestra porciones de recetas y navega entre días', (
    tester,
  ) async {
    await montar(tester, 'paciente', {
      'GET app/pacientes/': (
        200,
        [
          {'id': 'p1', 'nombres': 'Ana', 'apellidos': 'Prueba'},
        ],
      ),
      'GET app/pacientes/p1/inicio/': (
        200,
        {
          'paciente': {'id': 'p1', 'nombres': 'Ana'},
          'nutricionista': {'nombres': 'Dra. Rosa'},
          'tiene_plan': true,
        },
      ),
      'GET app/pacientes/p1/dieta/': (
        200,
        {
          'comidas': [
            {
              'tiempo_comida': 'Almuerzo',
              'items': [
                {
                  'id': 'i1',
                  'nombre': 'Sopa',
                  'tipo': 'receta',
                  'porciones': 1.5,
                },
              ],
            },
          ],
        },
      ),
    });
    await tester.tap(find.text('Dieta'));
    await tester.pumpAndSettle();
    expect(find.text('1.5 porciones'), findsOneWidget);
    expect(find.byTooltip('Día siguiente'), findsOneWidget);
    await tester.tap(find.byTooltip('Día siguiente'));
    await tester.pumpAndSettle();
    expect(find.text('1.5 porciones'), findsOneWidget);
  });

  testWidgets(
    'dieta permite elegir días de la semana sin mostrar progreso ni fotos',
    (tester) async {
      await montar(tester, 'paciente', {
        'GET app/pacientes/': (
          200,
          [
            {'id': 'p1', 'nombres': 'Ana', 'apellidos': 'Prueba'},
          ],
        ),
        'GET app/pacientes/p1/inicio/': (
          200,
          {
            'paciente': {'id': 'p1', 'nombres': 'Ana'},
            'nutricionista': {'nombres': 'Dra. Rosa'},
            'tiene_plan': true,
          },
        ),
        'GET app/pacientes/p1/dieta/': (
          200,
          {
            'comidas': [
              {
                'tiempo_comida': 'Almuerzo',
                'items': [
                  {
                    'id': 'i1',
                    'nombre': 'Sopa',
                    'tipo': 'receta',
                    'porciones': 2,
                  },
                ],
              },
            ],
          },
        ),
      });
      await tester.tap(find.text('Dieta'));
      await tester.pumpAndSettle();
      final hoy = DateTime.now();
      expect(find.textContaining(fechaVisible(hoy)), findsOneWidget);
      final lunes = DateTime(
        hoy.year,
        hoy.month,
        hoy.day,
      ).subtract(Duration(days: hoy.weekday - 1));
      final elegido = hoy.weekday == 1
          ? lunes.add(const Duration(days: 1))
          : lunes;
      await tester.tap(find.byKey(ValueKey('dia-${fechaIso(elegido)}')));
      await tester.pumpAndSettle();
      expect(find.textContaining(fechaVisible(elegido)), findsOneWidget);
      expect(find.textContaining(fechaVisible(hoy)), findsNothing);
      expect(find.text('2 porciones'), findsOneWidget);
      expect(find.text('Progreso'), findsNothing);
      expect(find.text('Mis fotos'), findsNothing);
    },
  );

  testWidgets('inicio muestra la cita real y abre la dieta', (tester) async {
    await montar(tester, 'paciente', {
      'GET app/pacientes/': (
        200,
        [
          {'id': 'p1', 'nombres': 'Ana', 'apellidos': 'Prueba'},
        ],
      ),
      'GET app/pacientes/p1/inicio/': (
        200,
        {
          'paciente': {'id': 'p1', 'nombres': 'Ana'},
          'nutricionista': {'nombres': 'Dra. Rosa', 'contacto': 'consultorio'},
          'proxima_cita': {'inicio': '2026-12-30T10:30:00-05:00'},
          'tiene_plan': true,
        },
      ),
      'GET app/pacientes/p1/dieta/': (200, {'comidas': <Object>[]}),
    });
    final fecha = DateTime.parse('2026-12-30T10:30:00-05:00').toLocal();
    final hora =
        '${fecha.hour.toString().padLeft(2, '0')}:'
        '${fecha.minute.toString().padLeft(2, '0')}';
    expect(find.text('Hola, Ana'), findsOneWidget);
    expect(find.textContaining(hora), findsOneWidget);
    expect(find.text('Progreso'), findsNothing);
    expect(find.text('Mis fotos'), findsNothing);
    await tester.tap(find.text('Dieta de hoy'));
    await tester.pumpAndSettle();
    expect(find.text('Este día no tiene comidas.'), findsOneWidget);
  });

  testWidgets('dieta muestra el error y permite reintentar', (tester) async {
    await montar(tester, 'paciente', {
      'GET app/pacientes/': (
        200,
        [
          {'id': 'p1', 'nombres': 'Ana', 'apellidos': 'Prueba'},
        ],
      ),
      'GET app/pacientes/p1/inicio/': (
        200,
        {
          'paciente': {'id': 'p1', 'nombres': 'Ana'},
          'nutricionista': {'nombres': 'Dra. Rosa'},
          'tiene_plan': true,
        },
      ),
      'GET app/pacientes/p1/dieta/': (
        500,
        {
          'codigo': 'error',
          'mensaje': 'No se pudo cargar la dieta',
          'campos': {},
        },
      ),
    });
    await tester.tap(find.text('Dieta'));
    await tester.pumpAndSettle();
    expect(find.text('No se pudo cargar la dieta'), findsOneWidget);
    await tester.tap(find.text('Reintentar'));
    await tester.pumpAndSettle();
    expect(find.text('No se pudo cargar la dieta'), findsOneWidget);
  });

  test('la sesión decide la pantalla', () {
    expect(redirigirSegunSesion(const SesionAnonima(), '/dieta'), '/ingreso');
    expect(redirigirSegunSesion(const SesionAnonima(), '/recuperar'), isNull);
    expect(
      redirigirSegunSesion(
        const SesionAutenticada(Usuario(id: '1', correo: 'a', rol: 'paciente')),
        '/ingreso',
      ),
      '/inicio',
    );
  });

  testWidgets('sin plan publicado la dieta avisa que aún no hay plan', (
    tester,
  ) async {
    await montar(tester, 'paciente', {
      'GET app/pacientes/': (
        200,
        [
          {'id': 'p1', 'nombres': 'Ana', 'apellidos': 'Prueba'},
        ],
      ),
      'GET app/pacientes/p1/inicio/': (
        200,
        {
          'paciente': {'id': 'p1', 'nombres': 'Ana'},
          'nutricionista': {'nombres': 'Dra. Rosa', 'contacto': ''},
          'proxima_cita': null,
          'tiene_plan': false,
        },
      ),
      'GET app/pacientes/p1/dieta/': (204, null),
    });
    expect(
      find.text('Tu nutricionista aún no publica tu plan'),
      findsOneWidget,
    );
    await tester.tap(find.text('Dieta'));
    await tester.pumpAndSettle();
    expect(
      find.text('Tu nutricionista aún no publica tu plan'),
      findsOneWidget,
    );
  });

  testWidgets('un tutor con dos menores ve el selector de paciente', (
    tester,
  ) async {
    await montar(tester, 'tutor', {
      'GET app/pacientes/': (
        200,
        [
          {'id': 'p1', 'nombres': 'Luis', 'apellidos': 'Prueba'},
          {'id': 'p2', 'nombres': 'Eva', 'apellidos': 'Prueba'},
        ],
      ),
      'GET app/pacientes/p1/inicio/': (
        200,
        {
          'paciente': {'id': 'p1', 'nombres': 'Luis'},
          'nutricionista': {'nombres': 'Dra. Rosa', 'contacto': ''},
          'proxima_cita': null,
          'tiene_plan': true,
        },
      ),
    });
    expect(find.byKey(const Key('selector-paciente')), findsOneWidget);
    expect(find.text('Hola, Luis'), findsOneWidget);
  });
}
