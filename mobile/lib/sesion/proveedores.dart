import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/almacen_tokens.dart';
import '../api/cliente.dart';
import 'estado_sesion.dart';

/// Dónde se guardan los tokens. Las pruebas lo reemplazan por [AlmacenTokensMemoria].
final almacenTokensProvider =
    Provider<AlmacenTokens>((ref) => AlmacenTokensSeguro());

final clienteApiProvider = Provider<ClienteApi>((ref) {
  final cliente = ClienteApi(almacen: ref.watch(almacenTokensProvider));
  ref.onDispose(cliente.cerrar);
  return cliente;
});

/// `true` mientras el servidor tarda en responder: mostrar «Conectando con el servidor…».
final conectandoProvider = NotifierProvider<ConectandoNotifier, bool>(
  ConectandoNotifier.new,
);

class ConectandoNotifier extends Notifier<bool> {
  @override
  bool build() {
    final cliente = ref.watch(clienteApiProvider);
    void oyente() {
      if (ref.mounted) state = cliente.conectando.value;
    }

    cliente.conectando.addListener(oyente);
    ref.onDispose(() => cliente.conectando.removeListener(oyente));
    return cliente.conectando.value;
  }
}

final sesionProvider = NotifierProvider<SesionNotifier, EstadoSesion>(
  SesionNotifier.new,
);

class SesionNotifier extends Notifier<EstadoSesion> {
  // Se leen en cada uso, no se guardan: `build` puede ejecutarse de nuevo y un campo
  // `late final` fallaría al asignarse por segunda vez.
  ClienteApi get _cliente => ref.read(clienteApiProvider);
  AlmacenTokens get _almacen => ref.read(almacenTokensProvider);

  @override
  EstadoSesion build() {
    // Si la renovación falla en cualquier pantalla, se vuelve al ingreso.
    final suscripcion =
        ref.watch(clienteApiProvider).sesionExpirada.listen((_) => _cerrarLocal());
    ref.onDispose(suscripcion.cancel);

    scheduleMicrotask(restaurar);
    return const SesionCargando();
  }

  /// Recupera la sesión guardada al abrir la app (o al reintentar sin conexión).
  Future<void> restaurar() async {
    if (await _almacen.leerRenovacion() == null) {
      _fijar(const SesionAnonima());
      return;
    }
    _fijar(const SesionCargando());
    try {
      final datos = await _cliente.get('auth/yo/') as Map<String, dynamic>;
      final usuario = Usuario.desdeJson(datos);
      if (!rolesDeLaApp.contains(usuario.rol)) {
        await _cerrarLocal();
        return;
      }
      _fijar(SesionAutenticada(usuario));
    } on ErrorApi catch (e) {
      if (e.sinConexion) {
        // Sin red no se pierde la sesión guardada.
        _fijar(const SesionSinConexion());
      } else {
        await _cerrarLocal();
      }
    }
  }

  /// Ingresa con correo y contraseña. Lanza [ErrorApi] si no se puede (credenciales, rol, red).
  Future<void> ingresar(String correo, String contrasena) async {
    final datos = await _cliente.post(
      'auth/ingreso/',
      cuerpo: {'correo': correo.trim(), 'contrasena': contrasena},
      conSesion: false,
    ) as Map<String, dynamic>;

    final usuario = Usuario.desdeJson(datos['usuario'] as Map<String, dynamic>);
    if (!rolesDeLaApp.contains(usuario.rol)) {
      throw ErrorApi(
        estado: 403,
        codigo: 'sin_permiso',
        mensaje: usuario.rol == 'nutricionista'
            ? 'Las nutricionistas ingresan desde el portal web.'
            : 'Esta cuenta no puede usar la app.',
      );
    }
    await _almacen.guardar(
      acceso: datos['acceso'] as String,
      renovacion: datos['renovacion'] as String,
    );
    _fijar(SesionAutenticada(usuario));
  }

  /// Cierra la sesión: invalida la renovación en el servidor y borra los tokens del teléfono.
  Future<void> salir() async {
    final renovacion = await _almacen.leerRenovacion();
    if (renovacion != null) {
      try {
        await _cliente.post('auth/salir/', cuerpo: {'renovacion': renovacion});
      } on ErrorApi {
        // Sin conexión igual se cierra aquí; el token vence solo.
      }
    }
    await _cerrarLocal();
  }

  /// Cambia la contraseña. La API invalida las demás sesiones y devuelve tokens nuevos.
  Future<void> cambiarContrasena(String actual, String nueva) async {
    final datos = await _cliente.post(
      'auth/cambiar-contrasena/',
      cuerpo: {'contrasena_actual': actual, 'contrasena_nueva': nueva},
    ) as Map<String, dynamic>;
    await _almacen.guardar(
      acceso: datos['acceso'] as String,
      renovacion: datos['renovacion'] as String,
    );
  }

  Future<void> _cerrarLocal() async {
    await _almacen.borrar();
    _fijar(const SesionAnonima());
  }

  void _fijar(EstadoSesion nuevo) {
    if (ref.mounted) state = nuevo;
  }
}
