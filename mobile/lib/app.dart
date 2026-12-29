import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'pantallas/dieta_dia.dart';
import 'pantallas/cambiar_contrasena.dart';
import 'pantallas/inicio.dart';
import 'pantallas/ingreso.dart';
import 'pantallas/lista_compras.dart';
import 'pantallas/preparacion.dart';
import 'pantallas/recuperar.dart';
import 'sesion/estado_sesion.dart';
import 'sesion/proveedores.dart';
import 'tema.dart';

const _rutasPublicas = {'/ingreso', '/recuperar'};

/// Lleva a cada estado de la sesión a su pantalla: ingreso sin sesión, inicio con ella.
String? redirigirSegunSesion(EstadoSesion sesion, String ruta) {
  return switch (sesion) {
    SesionCargando() => ruta == '/cargando' ? null : '/cargando',
    SesionSinConexion() => ruta == '/sin-conexion' ? null : '/sin-conexion',
    SesionAnonima() => _rutasPublicas.contains(ruta) ? null : '/ingreso',
    SesionAutenticada() =>
      (_rutasPublicas.contains(ruta) ||
              ruta == '/cargando' ||
              ruta == '/sin-conexion')
          ? '/inicio'
          : null,
  };
}

final enrutadorProvider = Provider<GoRouter>((ref) {
  final cambios = ValueNotifier<int>(0);
  ref.listen(sesionProvider, (_, _) => cambios.value++);
  ref.onDispose(cambios.dispose);

  final router = GoRouter(
    initialLocation: '/cargando',
    refreshListenable: cambios,
    redirect: (context, state) =>
        redirigirSegunSesion(ref.read(sesionProvider), state.matchedLocation),
    routes: [
      GoRoute(
        path: '/cargando',
        builder: (_, _) =>
            const Scaffold(body: Center(child: CircularProgressIndicator())),
      ),
      GoRoute(path: '/sin-conexion', builder: (_, _) => const _SinConexion()),
      GoRoute(path: '/ingreso', builder: (_, _) => const PantallaIngreso()),
      GoRoute(path: '/recuperar', builder: (_, _) => const PantallaRecuperar()),
      GoRoute(
        path: '/cambiar-contrasena',
        builder: (_, _) => const PantallaCambiarContrasena(),
      ),
      GoRoute(
        path: '/preparacion/:item',
        builder: (_, estado) =>
            PantallaPreparacion(item: estado.pathParameters['item']!),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, estado, shell) => Scaffold(
          body: shell,
          bottomNavigationBar: NavigationBar(
            selectedIndex: shell.currentIndex,
            onDestinationSelected: (i) =>
                shell.goBranch(i, initialLocation: i == shell.currentIndex),
            destinations: const [
              NavigationDestination(
                icon: Icon(Icons.home_outlined),
                label: 'Inicio',
              ),
              NavigationDestination(
                icon: Icon(Icons.restaurant_menu),
                label: 'Dieta',
              ),
              NavigationDestination(
                icon: Icon(Icons.shopping_basket_outlined),
                label: 'Compras',
              ),
            ],
          ),
        ),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/inicio',
                builder: (_, _) => const PantallaInicio(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/dieta',
                builder: (_, _) => const PantallaDietaDia(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/compras',
                builder: (_, _) => const PantallaListaCompras(),
              ),
            ],
          ),
        ],
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});

class SaviaApp extends ConsumerWidget {
  const SaviaApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp.router(
      title: 'SAVIA',
      debugShowCheckedModeBanner: false,
      theme: temaSavia(),
      routerConfig: ref.watch(enrutadorProvider),
    );
  }
}

class _SinConexion extends ConsumerWidget {
  const _SinConexion();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'No hay conexión. Tu sesión sigue guardada.',
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () => ref.read(sesionProvider.notifier).restaurar(),
                child: const Text('Reintentar'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
