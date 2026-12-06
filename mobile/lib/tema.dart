import 'package:flutter/material.dart';

/// Tokens de la estética «Huerto». Son los mismos colores y radios del portal
/// (`web/src/estilos/tokens.css`).
class Huerto {
  Huerto._();

  static const bosque = Color(0xFF12372A);
  static const verde = Color(0xFF2F6B3F);
  static const salvia = Color(0xFFDCE9DD);
  static const fondo = Color(0xFFEEF3EE);
  static const tinta = Color(0xFF14211A);
  static const textoSecundario = Color(0xFF5E6F64);
  static const linea = Color(0xFFD5E0D6);
  static const aji = Color(0xFFF2B230);
  static const palta = Color(0xFFD9E8B4);
  static const crema = Color(0xFFFFF8EA);

  // Estados
  static const ok = Color(0xFF2F6B3F);
  static const aviso = Color(0xFFF2B230);
  static const error = Color(0xFFC0392B);
  static const info = Color(0xFF2F6FA8);

  // Radios: superior izquierdo, superior derecho, inferior derecho, inferior izquierdo.
  static const radioTarjeta = BorderRadius.only(
    topLeft: Radius.circular(26),
    topRight: Radius.circular(26),
    bottomRight: Radius.circular(26),
    bottomLeft: Radius.circular(8),
  );
  static const radioCampo = BorderRadius.only(
    topLeft: Radius.circular(18),
    topRight: Radius.circular(18),
    bottomRight: Radius.circular(18),
    bottomLeft: Radius.circular(5),
  );
  static const radioPildora = BorderRadius.all(Radius.circular(999));

  // Familias tipográficas. Los archivos van en `assets/fonts/` (ver pubspec.yaml);
  // mientras no estén, Flutter usa la fuente del sistema.
  static const fuenteCuerpo = 'Onest';
  static const fuenteTitulo = 'BricolageGrotesque';
}

ThemeData temaSavia() {
  const esquema = ColorScheme.light(
    primary: Huerto.verde,
    onPrimary: Colors.white,
    secondary: Huerto.salvia,
    onSecondary: Huerto.bosque,
    tertiary: Huerto.aji,
    surface: Colors.white,
    onSurface: Huerto.tinta,
    error: Huerto.error,
    onError: Colors.white,
    outline: Huerto.linea,
  );

  const titulo = TextStyle(
    fontFamily: Huerto.fuenteTitulo,
    color: Huerto.bosque,
    fontWeight: FontWeight.w600,
  );

  return ThemeData(
    useMaterial3: true,
    colorScheme: esquema,
    scaffoldBackgroundColor: Huerto.fondo,
    fontFamily: Huerto.fuenteCuerpo,
    textTheme: const TextTheme(
      headlineLarge: titulo,
      headlineMedium: titulo,
      headlineSmall: titulo,
      titleLarge: titulo,
      bodyMedium: TextStyle(color: Huerto.tinta),
      bodySmall: TextStyle(color: Huerto.textoSecundario),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Huerto.bosque,
      foregroundColor: Colors.white,
    ),
    cardTheme: const CardThemeData(
      color: Colors.white,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: Huerto.radioTarjeta,
        side: BorderSide(color: Huerto.linea),
      ),
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(
        borderRadius: Huerto.radioCampo,
        borderSide: BorderSide(color: Huerto.linea),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: Huerto.radioCampo,
        borderSide: BorderSide(color: Huerto.linea),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: Huerto.radioCampo,
        borderSide: BorderSide(color: Huerto.verde, width: 2),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: Huerto.verde,
        foregroundColor: Colors.white,
        shape: const StadiumBorder(),
      ),
    ),
  );
}
