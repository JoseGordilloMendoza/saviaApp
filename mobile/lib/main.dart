import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'tema.dart';

void main() {
  runApp(const ProviderScope(child: SaviaApp()));
}

class SaviaApp extends StatelessWidget {
  const SaviaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'SAVIA',
      debugShowCheckedModeBanner: false,
      theme: temaSavia(),
      home: const Scaffold(body: Center(child: Text('SAVIA'))),
    );
  }
}
