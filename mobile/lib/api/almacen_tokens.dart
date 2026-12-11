import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Dónde se guardan los tokens de la sesión.
///
/// En el teléfono van al almacenamiento seguro del sistema (Keystore en Android, Keychain en
/// iOS); en las pruebas se usa [AlmacenTokensMemoria].
abstract class AlmacenTokens {
  Future<String?> leerAcceso();
  Future<String?> leerRenovacion();
  Future<void> guardar({required String acceso, String? renovacion});
  Future<void> borrar();
}

class AlmacenTokensSeguro implements AlmacenTokens {
  AlmacenTokensSeguro([FlutterSecureStorage? almacen])
      : _almacen = almacen ?? const FlutterSecureStorage();

  static const _claveAcceso = 'savia.acceso';
  static const _claveRenovacion = 'savia.renovacion';

  final FlutterSecureStorage _almacen;

  // El almacenamiento seguro puede fallar (por ejemplo, tras restaurar una copia de seguridad):
  // en ese caso se actúa como si no hubiera sesión guardada, nunca se cae la app.
  @override
  Future<String?> leerAcceso() => _leer(_claveAcceso);

  @override
  Future<String?> leerRenovacion() => _leer(_claveRenovacion);

  Future<String?> _leer(String clave) async {
    try {
      return await _almacen.read(key: clave);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> guardar({required String acceso, String? renovacion}) async {
    try {
      await _almacen.write(key: _claveAcceso, value: acceso);
      if (renovacion != null) {
        await _almacen.write(key: _claveRenovacion, value: renovacion);
      }
    } catch (_) {
      // Sin almacenamiento la sesión dura mientras la app siga abierta.
    }
  }

  @override
  Future<void> borrar() async {
    try {
      await _almacen.delete(key: _claveAcceso);
      await _almacen.delete(key: _claveRenovacion);
    } catch (_) {
      // Nada que borrar.
    }
  }
}

class AlmacenTokensMemoria implements AlmacenTokens {
  String? _acceso;
  String? _renovacion;

  @override
  Future<String?> leerAcceso() async => _acceso;

  @override
  Future<String?> leerRenovacion() async => _renovacion;

  @override
  Future<void> guardar({required String acceso, String? renovacion}) async {
    _acceso = acceso;
    if (renovacion != null) _renovacion = renovacion;
  }

  @override
  Future<void> borrar() async {
    _acceso = null;
    _renovacion = null;
  }
}
