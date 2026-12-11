import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:savia/api/almacen_tokens.dart';
import 'package:savia/api/cliente.dart';

/// Adaptador que responde sin red: cada prueba decide qué contesta la «API».
class AdaptadorFalso implements HttpClientAdapter {
  AdaptadorFalso(this.responder);

  final Future<ResponseBody> Function(RequestOptions opciones) responder;
  final llamadas = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    llamadas.add(options);
    return responder(options);
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody json(Object? cuerpo, [int estado = 200]) => ResponseBody.fromString(
      jsonEncode(cuerpo),
      estado,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );

void main() {
  late AlmacenTokensMemoria almacen;

  setUp(() => almacen = AlmacenTokensMemoria());

  test('envía el token de acceso en cada petición', () async {
    await almacen.guardar(acceso: 'abc', renovacion: 'ren');
    final adaptador = AdaptadorFalso((_) async => json({'ok': true}));
    final cliente = ClienteApi(
      almacen: almacen,
      urlBase: 'http://prueba/api/v1',
      adaptador: adaptador,
    );

    await cliente.get('pacientes/');
    expect(adaptador.llamadas.single.headers['Authorization'], 'Bearer abc');
    cliente.cerrar();
  });

  test('con un 401 renueva el token una sola vez y repite la petición', () async {
    await almacen.guardar(acceso: 'viejo', renovacion: 'ren');
    final adaptador = AdaptadorFalso((opciones) async {
      if (opciones.path.endsWith('auth/renovar/')) {
        return json({'acceso': 'nuevo', 'renovacion': 'ren2'});
      }
      return opciones.headers['Authorization'] == 'Bearer nuevo'
          ? json({'id': 1})
          : json({'codigo': 'sin_sesion', 'mensaje': 'Vencido', 'campos': {}}, 401);
    });
    final cliente = ClienteApi(
      almacen: almacen,
      urlBase: 'http://prueba/api/v1',
      adaptador: adaptador,
    );

    final resultados = await Future.wait([
      cliente.get('pacientes/'),
      cliente.get('agenda/'),
    ]);

    expect(resultados, [
      {'id': 1},
      {'id': 1},
    ]);
    final renovaciones =
        adaptador.llamadas.where((l) => l.path.endsWith('auth/renovar/'));
    expect(renovaciones, hasLength(1));
    expect(await almacen.leerRenovacion(), 'ren2');
    cliente.cerrar();
  });

  test('si la renovación es rechazada borra la sesión y avisa', () async {
    await almacen.guardar(acceso: 'viejo', renovacion: 'ren');
    final adaptador = AdaptadorFalso(
      (_) async =>
          json({'codigo': 'sin_sesion', 'mensaje': 'Vencido', 'campos': {}}, 401),
    );
    final cliente = ClienteApi(
      almacen: almacen,
      urlBase: 'http://prueba/api/v1',
      adaptador: adaptador,
    );
    var avisos = 0;
    final suscripcion = cliente.sesionExpirada.listen((_) => avisos++);

    await expectLater(
      cliente.get('pacientes/'),
      throwsA(isA<ErrorApi>().having((e) => e.estado, 'estado', 401)),
    );
    await Future<void>.delayed(Duration.zero);

    expect(avisos, 1);
    expect(await almacen.leerRenovacion(), isNull);
    await suscripcion.cancel();
    cliente.cerrar();
  });

  test('convierte el error de la API en un ErrorApi con campos y datos extra', () async {
    await almacen.guardar(acceso: 'a');
    final adaptador = AdaptadorFalso(
      (_) async => json({
        'codigo': 'version_vieja',
        'mensaje': 'Otro cambio…',
        'campos': {'version': ['Desactualizada']},
        'version_actual': 4,
      }, 409),
    );
    final cliente = ClienteApi(
      almacen: almacen,
      urlBase: 'http://prueba/api/v1',
      adaptador: adaptador,
    );

    try {
      await cliente.patch('consultas/1/', cuerpo: {'version': 1});
      fail('debía lanzar ErrorApi');
    } on ErrorApi catch (e) {
      expect(e.estado, 409);
      expect(e.codigo, 'version_vieja');
      expect(e.esConflicto, isTrue);
      expect(e.campos['version'], ['Desactualizada']);
      expect(e.extra['version_actual'], 4);
    }
    cliente.cerrar();
  });

  test('un corte de red es sin_conexion y no cierra la sesión', () async {
    await almacen.guardar(acceso: 'a', renovacion: 'ren');
    final adaptador = AdaptadorFalso(
      (opciones) async => throw DioException.connectionError(
        requestOptions: opciones,
        reason: 'sin red',
      ),
    );
    final cliente = ClienteApi(
      almacen: almacen,
      urlBase: 'http://prueba/api/v1',
      adaptador: adaptador,
    );

    await expectLater(
      cliente.get('pacientes/'),
      throwsA(isA<ErrorApi>().having((e) => e.sinConexion, 'sinConexion', isTrue)),
    );
    expect(await almacen.leerRenovacion(), 'ren');
    cliente.cerrar();
  });

  test('avisa «conectando» si la API tarda y lo retira al responder', () async {
    await almacen.guardar(acceso: 'a');
    final adaptador = AdaptadorFalso((_) async {
      await Future<void>.delayed(const Duration(milliseconds: 120));
      return json({'ok': true});
    });
    final cliente = ClienteApi(
      almacen: almacen,
      urlBase: 'http://prueba/api/v1',
      adaptador: adaptador,
      espera: const Duration(milliseconds: 40),
    );
    final estados = <bool>[];
    cliente.conectando.addListener(() => estados.add(cliente.conectando.value));

    await cliente.get('pacientes/');

    expect(estados, [true, false]);
    cliente.cerrar();
  });
}
