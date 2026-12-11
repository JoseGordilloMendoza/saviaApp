/// Usuario que devuelve `auth/yo/` e `auth/ingreso/`.
class Usuario {
  const Usuario({required this.id, required this.correo, required this.rol});

  factory Usuario.desdeJson(Map<String, dynamic> json) => Usuario(
        id: json['id'] as String,
        correo: json['correo'] as String,
        rol: json['rol'] as String,
      );

  final String id;
  final String correo;

  /// `paciente` o `tutor` en esta app.
  final String rol;

  bool get esTutor => rol == 'tutor';
}

/// Estado de la sesión de la app.
sealed class EstadoSesion {
  const EstadoSesion();
}

/// Se está comprobando si hay una sesión guardada.
class SesionCargando extends EstadoSesion {
  const SesionCargando();
}

/// No hay sesión: mostrar el ingreso.
class SesionAnonima extends EstadoSesion {
  const SesionAnonima();
}

/// Hay una sesión guardada pero no se pudo comprobar por falta de conexión.
class SesionSinConexion extends EstadoSesion {
  const SesionSinConexion();
}

class SesionAutenticada extends EstadoSesion {
  const SesionAutenticada(this.usuario);
  final Usuario usuario;
}

/// Roles que pueden usar la app. La nutricionista usa el portal y el administrador su panel.
const rolesDeLaApp = {'paciente', 'tutor'};
