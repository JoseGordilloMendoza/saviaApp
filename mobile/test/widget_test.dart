import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:savia/main.dart';
import 'package:savia/tema.dart';

void main() {
  testWidgets('la app arranca y muestra el nombre del sistema', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: SaviaApp()));
    expect(find.text('SAVIA'), findsOneWidget);
  });

  test('el tema usa los colores de Huerto', () {
    final tema = temaSavia();
    expect(tema.colorScheme.primary, Huerto.verde);
    expect(tema.scaffoldBackgroundColor, Huerto.fondo);
  });
}
