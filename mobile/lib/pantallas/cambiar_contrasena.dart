import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/cliente.dart';
import '../sesion/proveedores.dart';
import 'comunes.dart';

class PantallaCambiarContrasena extends ConsumerStatefulWidget {
  const PantallaCambiarContrasena({super.key});

  @override
  ConsumerState<PantallaCambiarContrasena> createState() =>
      _EstadoCambiarContrasena();
}

class _EstadoCambiarContrasena
    extends ConsumerState<PantallaCambiarContrasena> {
  final _formulario = GlobalKey<FormState>();
  final _actual = TextEditingController();
  final _nueva = TextEditingController();
  final _confirmacion = TextEditingController();
  bool _enviando = false;
  String? _error;
  bool _guardada = false;

  @override
  void dispose() {
    _actual.dispose();
    _nueva.dispose();
    _confirmacion.dispose();
    super.dispose();
  }

  Future<void> _guardar() async {
    if (!_formulario.currentState!.validate()) return;
    setState(() {
      _enviando = true;
      _error = null;
      _guardada = false;
    });
    try {
      await ref
          .read(sesionProvider.notifier)
          .cambiarContrasena(_actual.text, _nueva.text);
      if (!mounted) return;
      _actual.clear();
      _nueva.clear();
      _confirmacion.clear();
      _formulario.currentState!.reset();
      setState(() => _guardada = true);
    } on ErrorApi catch (e) {
      if (mounted) {
        final campos = e.campos.values.expand((lista) => lista).join(' ');
        setState(() => _error = campos.isEmpty ? mensajeDeError(e) : campos);
      }
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Cambiar contraseña')),
      body: Form(
        key: _formulario,
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            TextFormField(
              controller: _actual,
              obscureText: true,
              autofillHints: const [AutofillHints.password],
              decoration: const InputDecoration(labelText: 'Contraseña actual'),
              validator: (v) => v == null || v.isEmpty
                  ? 'Escribe tu contraseña actual.'
                  : null,
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _nueva,
              obscureText: true,
              autofillHints: const [AutofillHints.newPassword],
              decoration: const InputDecoration(labelText: 'Contraseña nueva'),
              validator: (v) => v == null || v.length < 8
                  ? 'Usa al menos 8 caracteres.'
                  : v == _actual.text
                  ? 'Elige una contraseña distinta.'
                  : null,
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _confirmacion,
              obscureText: true,
              decoration: const InputDecoration(
                labelText: 'Confirmar contraseña',
              ),
              validator: (v) =>
                  v != _nueva.text ? 'Las contraseñas no coinciden.' : null,
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text(
                  _error!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ),
            if (_guardada)
              const Padding(
                padding: EdgeInsets.only(top: 12),
                child: Text('Contraseña actualizada.'),
              ),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _enviando ? null : _guardar,
              child: Text(_enviando ? 'Guardando…' : 'Guardar contraseña'),
            ),
          ],
        ),
      ),
    );
  }
}
