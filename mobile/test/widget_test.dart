import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:savia/api/almacen_tokens.dart';
import 'package:savia/app.dart';
import 'package:savia/sesion/proveedores.dart';
import 'package:savia/tema.dart';

void main() {
  testWidgets('sin sesión la app muestra el ingreso', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [almacenTokensProvider.overrideWithValue(AlmacenTokensMemoria())],
        child: const SaviaApp(),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('SAVIA'), findsOneWidget);
    expect(find.text('Ingresar'), findsOneWidget);
  });

  test('el tema usa los colores de Huerto', () {
    final tema = temaSavia();
    expect(tema.colorScheme.primary, Huerto.verde);
    expect(tema.scaffoldBackgroundColor, Huerto.fondo);
  });
}
