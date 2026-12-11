import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../api/cliente.dart';
import '../sesion/proveedores.dart';
import 'comunes.dart';

class PantallaRecuperar extends ConsumerStatefulWidget {
  const PantallaRecuperar({super.key});

  @override
  ConsumerState<PantallaRecuperar> createState() => _PantallaRecuperarState();
}

class _PantallaRecuperarState extends ConsumerState<PantallaRecuperar> {
  final _correo = TextEditingController();
  String? _mensaje;
  bool _error = false;
  bool _enviando = false;

  @override
  void dispose() {
    _correo.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    setState(() {
      _enviando = true;
      _mensaje = null;
    });
    try {
      await ref.read(clienteApiProvider).post(
        'auth/recuperar/',
        cuerpo: {'correo': _correo.text.trim()},
        conSesion: false,
      );
      // La API responde igual exista o no la cuenta; el aviso también.
      if (mounted) {
        setState(() {
          _error = false;
          _mensaje = 'Si el correo tiene una cuenta, te enviamos un enlace '
              'para crear una contraseña nueva.';
        });
      }
    } on ErrorApi catch (e) {
      if (mounted) {
        setState(() {
          _error = true;
          _mensaje = mensajeDeError(e);
        });
      }
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Recuperar contraseña'),
        leading: BackButton(onPressed: () => context.go('/ingreso')),
      ),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Escribe tu correo y te enviaremos un enlace.'),
            const SizedBox(height: 16),
            TextField(
              controller: _correo,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Correo'),
            ),
            if (_mensaje != null) ...[
              const SizedBox(height: 12),
              Text(
                _mensaje!,
                style: _error
                    ? TextStyle(color: Theme.of(context).colorScheme.error)
                    : null,
              ),
            ],
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _enviando ? null : _enviar,
              child: const Text('Enviar enlace'),
            ),
          ],
        ),
      ),
    );
  }
}
