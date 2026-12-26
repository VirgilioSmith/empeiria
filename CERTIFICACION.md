# Certificación de la versión 1.0

Fecha: 26 de diciembre de 2026 · Alcance: tienda general, en PC y teléfono.

| Comprobación | Resultado |
|---|---|
| Recorridos automáticos en navegador (74 grupos, 704 comprobaciones) | Sin fallos |
| Pruebas de cálculo del repositorio (`pruebas/`) | 7 de 7 |
| Lo publicado es igual al código | 107 archivos, ninguna diferencia |
| Claves secretas dentro del repositorio | No se encontraron |
| Base de datos: cada cuenta lee y cambia solo lo suyo | Comprobado |

## Lo que no cubre

- Las pruebas usan datos de ejemplo, no los registros reales.
- El navegador de prueba es Chromium: no se probó en un iPhone físico ni en Safari.
- El negocio de licor no forma parte de esta certificación.
- Ninguna prueba garantiza que no quede algún error sin descubrir.
