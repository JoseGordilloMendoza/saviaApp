import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:savia/api/almacen_tokens.dart';
import 'package:savia/api/cliente.dart';
import 'package:savia/sesion/estado_sesion.dart';
import 'package:savia/sesion/proveedores.dart';

class AdaptadorFalso implements HttpClientAdapter {
  AdaptadorFalso(this.rutas);

  /// «MÉTODO ruta» → (estado, cuerpo).
  final Map<String, (int, Object?)> rutas;
  final llamadas = <String>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final clave = '${options.method} ${options.path.replaceFirst('/api/v1/', '')}';
    llamadas.add(clave);
    final (estado, cuerpo) = rutas[clave] ??
        (404, {'codigo': 'no_encontrado', 'mensaje': 'No existe', 'campos': {}});
    return ResponseBody.fromString(
      jsonEncode(cuerpo),
      estado,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

Map<String, dynamic> usuario(String rol) =>
    {'id': 'u1', 'correo': 'x@demo.savia.test', 'rol': rol, 'nutricionista': null};

ProviderContainer crear(AlmacenTokensMemoria almacen, AdaptadorFalso adaptador) {
  final contenedor = ProviderContainer(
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
  );
  addTearDown(contenedor.dispose);
  return contenedor;
}

Future<void> esperarFin(ProviderContainer c) async {
  // Deja correr la restauración inicial de la sesión.
  for (var i = 0; i < 20 && c.read(sesionProvider) is SesionCargando; i++) {
    await Future<void>.delayed(const Duration(milliseconds: 10));
  }
}

void main() {
  test('sin tokens guardados la sesión es anónima', () async {
    final c = crear(AlmacenTokensMemoria(), AdaptadorFalso({}));
    c.read(sesionProvider);
    await esperarFin(c);
    expect(c.read(sesionProvider), isA<SesionAnonima>());
  });

  test('con tokens guardados recupera al usuario', () async {
    final almacen = AlmacenTokensMemoria();
    await almacen.guardar(acceso: 'a', renovacion: 'r');
    final c = crear(almacen, AdaptadorFalso({'GET auth/yo/': (200, usuario('paciente'))}));

    c.read(sesionProvider);
    await esperarFin(c);

    final estado = c.read(sesionProvider);
    expect(estado, isA<SesionAutenticada>());
    expect((estado as SesionAutenticada).usuario.rol, 'paciente');
  });

  test('ingresar guarda los tokens y deja la sesión autenticada', () async {
    final almacen = AlmacenTokensMemoria();
    final c = crear(
      almacen,
      AdaptadorFalso({
        'POST auth/ingreso/': (
          200,
          {'acceso': 'a', 'renovacion': 'r', 'rol': 'tutor', 'usuario': usuario('tutor')},
        ),
      }),
    );
    c.read(sesionProvider);
    await esperarFin(c);

    await c.read(sesionProvider.notifier).ingresar('x@demo.savia.test', 'secreta123');

    final estado = c.read(sesionProvider) as SesionAutenticada;
    expect(estado.usuario.esTutor, isTrue);
    expect(await almacen.leerRenovacion(), 'r');
  });

  test('una nutricionista no puede ingresar en la app y no se guardan tokens', () async {
    final almacen = AlmacenTokensMemoria();
    final c = crear(
      almacen,
      AdaptadorFalso({
        'POST auth/ingreso/': (
          200,
          {'acceso': 'a', 'renovacion': 'r', 'rol': 'nutricionista', 'usuario': usuario('nutricionista')},
        ),
      }),
    );
    c.read(sesionProvider);
    await esperarFin(c);

    await expectLater(
      c.read(sesionProvider.notifier).ingresar('x@demo.savia.test', 'secreta123'),
      throwsA(isA<ErrorApi>().having((e) => e.codigo, 'codigo', 'sin_permiso')),
    );
    expect(c.read(sesionProvider), isA<SesionAnonima>());
    expect(await almacen.leerRenovacion(), isNull);
  });

  test('salir invalida la renovación y borra los tokens', () async {
    final almacen = AlmacenTokensMemoria();
    await almacen.guardar(acceso: 'a', renovacion: 'r');
    final adaptador = AdaptadorFalso({
      'GET auth/yo/': (200, usuario('paciente')),
      'POST auth/salir/': (204, null),
    });
    final c = crear(almacen, adaptador);
    c.read(sesionProvider);
    await esperarFin(c);

    await c.read(sesionProvider.notifier).salir();

    expect(adaptador.llamadas, contains('POST auth/salir/'));
    expect(c.read(sesionProvider), isA<SesionAnonima>());
    expect(await almacen.leerRenovacion(), isNull);
  });
}
