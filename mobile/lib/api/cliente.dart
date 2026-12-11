import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import 'almacen_tokens.dart';

/// Base de la API con el prefijo de versión. Se fija al compilar:
/// `flutter run --dart-define=API_URL=https://...`. El valor por defecto es el servidor local
/// visto desde el emulador de Android.
const urlApi = String.fromEnvironment(
  'API_URL',
  defaultValue: 'http://10.0.2.2:8000/api/v1',
);

/// Tras este tiempo sin respuesta se avisa «Conectando con el servidor…» (Render Free tarda
/// cerca de un minuto en despertar).
const esperaAviso = Duration(seconds: 3);
const esperaMaxima = Duration(seconds: 90);

/// Error de la API con el formato `{codigo, mensaje, campos}` del contrato.
class ErrorApi implements Exception {
  const ErrorApi({
    required this.estado,
    required this.codigo,
    required this.mensaje,
    this.campos = const {},
    this.extra = const {},
  });

  /// 0 cuando no hubo respuesta (sin red o tiempo agotado).
  final int estado;
  final String codigo;
  final String mensaje;
  final Map<String, List<String>> campos;

  /// Datos adicionales de la respuesta, por ejemplo `version_actual` en un 409.
  final Map<String, dynamic> extra;

  bool get sinConexion => codigo == 'sin_conexion';
  bool get esConflicto => estado == 409;

  @override
  String toString() => 'ErrorApi($estado, $codigo): $mensaje';
}

const _claveAviso = 'savia.aviso';
const _claveSinSesion = 'savia.sinSesion';
const _claveReintento = 'savia.reintentado';

/// Resultado de intentar renovar el token de acceso.
enum _Renovacion { renovada, rechazada, sinRed, sinToken }

class _Aviso {
  _Aviso(this.temporizador);
  final Timer temporizador;
  bool disparado = false;
}

/// Cliente HTTP de la app: agrega el token, lo renueva al vencer, traduce los errores y avisa
/// cuando el servidor tarda en responder.
class ClienteApi {
  ClienteApi({
    required AlmacenTokens almacen,
    String urlBase = urlApi,
    HttpClientAdapter? adaptador,
    Duration espera = esperaAviso,
  })  : _almacen = almacen,
        _espera = espera {
    final opciones = BaseOptions(
      baseUrl: urlBase.endsWith('/') ? urlBase : '$urlBase/',
      connectTimeout: esperaMaxima,
      receiveTimeout: esperaMaxima,
      sendTimeout: esperaMaxima,
      contentType: Headers.jsonContentType,
      headers: {'Accept': 'application/json'},
      // Los errores 4xx/5xx se procesan como excepciones, igual que el portal.
    );
    _dio = Dio(opciones);
    // La renovación usa un Dio aparte, sin interceptores, para no renovar la renovación.
    _dioRenovacion = Dio(opciones.copyWith());
    if (adaptador != null) {
      _dio.httpClientAdapter = adaptador;
      _dioRenovacion.httpClientAdapter = adaptador;
    }
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: _alEnviar,
        onResponse: (respuesta, manejador) {
          _terminarAviso(respuesta.requestOptions);
          manejador.next(respuesta);
        },
        onError: _alFallar,
      ),
    );
  }

  final AlmacenTokens _almacen;
  final Duration _espera;
  late final Dio _dio;
  late final Dio _dioRenovacion;

  int _lentas = 0;
  bool _cerrado = false;
  Future<_Renovacion>? _renovando;
  final _sesionExpirada = StreamController<void>.broadcast();

  /// `true` mientras alguna petición tarda más de 3 s: mostrar «Conectando con el servidor…».
  final ValueNotifier<bool> conectando = ValueNotifier(false);

  /// Emite cuando la sesión ya no se puede renovar: la app debe volver al ingreso.
  Stream<void> get sesionExpirada => _sesionExpirada.stream;

  void cerrar() {
    _cerrado = true;
    _sesionExpirada.close();
    conectando.dispose();
    _dio.close(force: true);
    _dioRenovacion.close(force: true);
  }

  // ---------- Avisos de conexión lenta ----------

  void _iniciarAviso(RequestOptions opciones) {
    late final _Aviso aviso;
    aviso = _Aviso(Timer(_espera, () {
      aviso.disparado = true;
      _marcarLenta(1);
    }));
    opciones.extra[_claveAviso] = aviso;
  }

  void _terminarAviso(RequestOptions opciones) {
    final aviso = opciones.extra.remove(_claveAviso);
    if (aviso is! _Aviso) return;
    aviso.temporizador.cancel();
    if (aviso.disparado) _marcarLenta(-1);
  }

  void _marcarLenta(int delta) {
    final antes = _lentas > 0;
    _lentas += delta;
    final ahora = _lentas > 0;
    if (antes != ahora && !_cerrado) conectando.value = ahora;
  }

  // ---------- Interceptores ----------

  Future<void> _alEnviar(
    RequestOptions opciones,
    RequestInterceptorHandler manejador,
  ) async {
    _iniciarAviso(opciones);
    if (opciones.extra[_claveSinSesion] != true) {
      var acceso = await _almacen.leerAcceso();
      if (acceso == null && await _almacen.leerRenovacion() != null) {
        if (await renovarSesion()) acceso = await _almacen.leerAcceso();
      }
      if (acceso != null) opciones.headers['Authorization'] = 'Bearer $acceso';
    }
    manejador.next(opciones);
  }

  Future<void> _alFallar(
    DioException error,
    ErrorInterceptorHandler manejador,
  ) async {
    final opciones = error.requestOptions;
    _terminarAviso(opciones);

    final sinSesion = opciones.extra[_claveSinSesion] == true;
    final yaReintentado = opciones.extra[_claveReintento] == true;
    if (error.response?.statusCode == 401 && !sinSesion && !yaReintentado) {
      final renovacion = await _renovarCompartida();
      if (renovacion == _Renovacion.renovada) {
        opciones.extra[_claveReintento] = true;
        try {
          final respuesta = await _dio.fetch<dynamic>(opciones);
          return manejador.resolve(respuesta);
        } on DioException catch (segundo) {
          return manejador.reject(_conError(segundo));
        }
      }
      // La renovación fue rechazada o no hay con qué renovar: la sesión terminó. Si solo falló
      // la red no se cierra: el token guardado sigue siendo válido.
      if (renovacion == _Renovacion.rechazada || renovacion == _Renovacion.sinToken) {
        await _almacen.borrar();
        if (!_cerrado) _sesionExpirada.add(null);
      }
    }
    manejador.next(_conError(error));
  }

  DioException _conError(DioException error) =>
      error.error is ErrorApi ? error : error.copyWith(error: _traducir(error));

  /// Renueva el token de acceso; `true` si lo logró.
  Future<bool> renovarSesion() async =>
      await _renovarCompartida() == _Renovacion.renovada;

  /// Varias peticiones a la vez comparten una sola renovación.
  Future<_Renovacion> _renovarCompartida() {
    return _renovando ??= _renovar().whenComplete(() => _renovando = null);
  }

  Future<_Renovacion> _renovar() async {
    final renovacion = await _almacen.leerRenovacion();
    if (renovacion == null) return _Renovacion.sinToken;
    try {
      final respuesta = await _dioRenovacion.post<Map<String, dynamic>>(
        'auth/renovar/',
        data: {'renovacion': renovacion},
      );
      final datos = respuesta.data!;
      await _almacen.guardar(
        acceso: datos['acceso'] as String,
        renovacion: datos['renovacion'] as String?,
      );
      return _Renovacion.renovada;
    } on DioException catch (e) {
      return e.response != null ? _Renovacion.rechazada : _Renovacion.sinRed;
    }
  }

  // ---------- Traducción de errores ----------

  ErrorApi _traducir(DioException e) {
    final respuesta = e.response;
    if (respuesta == null) {
      return const ErrorApi(
        estado: 0,
        codigo: 'sin_conexion',
        mensaje: 'No hay conexión con el servidor.',
      );
    }
    final datos = respuesta.data;
    if (datos is! Map) {
      return ErrorApi(
        estado: respuesta.statusCode ?? 0,
        codigo: 'error',
        mensaje: 'No se pudo completar la operación.',
      );
    }
    final mapa = Map<String, dynamic>.from(datos);
    final campos = <String, List<String>>{};
    final crudos = mapa.remove('campos');
    if (crudos is Map) {
      crudos.forEach((clave, valor) {
        campos['$clave'] =
            valor is List ? valor.map((v) => '$v').toList() : ['$valor'];
      });
    }
    final codigo = mapa.remove('codigo') as String? ?? 'error';
    final mensaje =
        mapa.remove('mensaje') as String? ?? 'No se pudo completar la operación.';
    return ErrorApi(
      estado: respuesta.statusCode ?? 0,
      codigo: codigo,
      mensaje: mensaje,
      campos: campos,
      extra: mapa,
    );
  }

  // ---------- Peticiones ----------

  Future<T> _enviar<T>(
    String metodo,
    String ruta, {
    Object? cuerpo,
    Map<String, dynamic>? consulta,
    bool conSesion = true,
  }) async {
    try {
      final respuesta = await _dio.request<dynamic>(
        ruta.startsWith('/') ? ruta.substring(1) : ruta,
        data: cuerpo,
        queryParameters: consulta,
        options: Options(
          method: metodo,
          extra: {_claveSinSesion: !conSesion},
        ),
      );
      return respuesta.data as T;
    } on DioException catch (e) {
      final traducido = e.error;
      throw traducido is ErrorApi ? traducido : _traducir(e);
    }
  }

  Future<dynamic> get(String ruta, {Map<String, dynamic>? consulta}) =>
      _enviar<dynamic>('GET', ruta, consulta: consulta);

  Future<dynamic> post(String ruta, {Object? cuerpo, bool conSesion = true}) =>
      _enviar<dynamic>('POST', ruta, cuerpo: cuerpo, conSesion: conSesion);

  Future<dynamic> patch(String ruta, {required Object cuerpo}) =>
      _enviar<dynamic>('PATCH', ruta, cuerpo: cuerpo);

  Future<dynamic> put(String ruta, {required Object cuerpo}) =>
      _enviar<dynamic>('PUT', ruta, cuerpo: cuerpo);

  Future<dynamic> eliminar(String ruta) => _enviar<dynamic>('DELETE', ruta);
}
