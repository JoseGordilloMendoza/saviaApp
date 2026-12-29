import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// Decoración vectorial sin información clínica ni fotografías.
class HojasHuerto extends StatelessWidget {
  const HojasHuerto({super.key});

  @override
  Widget build(BuildContext context) => const ExcludeSemantics(
    child: IgnorePointer(child: CustomPaint(painter: _PintorHojas())),
  );
}

class _PintorHojas extends CustomPainter {
  const _PintorHojas();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 150, size.height / 150);
    final tallo = Paint()
      ..color = const Color(0xFF48794A)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    canvas.drawPath(
      Path()
        ..moveTo(45, 157)
        ..quadraticBezierTo(86, 93, 130, 10),
      tallo,
    );
    void hoja(double x, double y, double giro, double escala) {
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate(giro);
      canvas.scale(escala);
      final forma = Path()
        ..moveTo(0, 0)
        ..quadraticBezierTo(-19, -13, 0, -43)
        ..quadraticBezierTo(21, -14, 0, 0)
        ..close();
      canvas.drawPath(forma, Paint()..color = const Color(0xFF386540));
      canvas.drawLine(Offset.zero, const Offset(0, -33), tallo);
      canvas.restore();
    }

    hoja(58, 134, -1.15, 1.1);
    hoja(74, 110, 0.95, 1.05);
    hoja(86, 88, -0.85, 1.05);
    hoja(100, 62, 0.95, 0.9);
    hoja(113, 39, -0.6, 0.8);
    hoja(126, 19, 0.35, 0.7);
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _PintorHojas oldDelegate) => false;
}

/// Ilustración genérica de un plato para identificar visualmente una comida.
class PlatoHuerto extends StatelessWidget {
  const PlatoHuerto({super.key});

  @override
  Widget build(BuildContext context) =>
      const ExcludeSemantics(child: CustomPaint(painter: _PintorPlato()));
}

class _PintorPlato extends CustomPainter {
  const _PintorPlato();

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    canvas.save();
    final escala = math.min(size.width, size.height) / 100;
    canvas.translate(
      (size.width - 100 * escala) / 2,
      (size.height - 100 * escala) / 2,
    );
    canvas.scale(escala);
    void circulo(double x, double y, double radio, int color) =>
        canvas.drawCircle(Offset(x, y), radio, Paint()..color = Color(color));
    circulo(50, 52, 47, 0xFFB4C9A1);
    circulo(50, 49, 47, 0xFFFFF5DD);
    circulo(50, 49, 38, 0xFFE1D5B4);
    circulo(50, 49, 35, 0xFFF1E5C8);
    final azar = math.Random(17);
    for (var i = 0; i < 48; i++) {
      final x = 31 + azar.nextDouble() * 24;
      final y = 32 + azar.nextDouble() * 31;
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate(azar.nextDouble() * math.pi);
      canvas.drawOval(
        const Rect.fromLTWH(-2.6, -1.1, 5.2, 2.2),
        Paint()
          ..color = i.isEven
              ? const Color(0xFFCFB77C)
              : const Color(0xFFFFF3D5),
      );
      canvas.restore();
    }
    for (final punto in const [
      Offset(65, 30),
      Offset(72, 39),
      Offset(64, 44),
      Offset(69, 53),
      Offset(58, 34),
      Offset(59, 57),
    ]) {
      circulo(punto.dx, punto.dy, 6, 0xFF508347);
      circulo(punto.dx - 1, punto.dy - 2, 3, 0xFF83A65C);
    }
    for (final punto in const [
      Offset(38, 69),
      Offset(47, 72),
      Offset(55, 68),
    ]) {
      circulo(punto.dx, punto.dy, 4.5, 0xFFD46936);
      circulo(punto.dx - 1, punto.dy - 1, 2, 0xFFF5A847);
    }
    canvas.save();
    canvas.translate(61, 64);
    canvas.rotate(-0.4);
    canvas.drawOval(
      const Rect.fromLTWH(-9, -5, 18, 12),
      Paint()..color = const Color(0xFFFFF6DF),
    );
    circulo(0, 1, 4, 0xFFE8A52C);
    canvas.restore();
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _PintorPlato oldDelegate) => false;
}
