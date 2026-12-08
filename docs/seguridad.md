# Seguridad

Lineamientos de seguridad del proyecto, basados en PCI DSS v4.0.1 y OWASP Top 10 (edición 2025).

## Datos de la tarjeta

- El backend nunca recibe el número de la tarjeta, el CVC ni la fecha de vencimiento: el navegador los envía directamente a la pasarela de pagos, que devuelve un token de un solo uso.
- El número, el CVC y el vencimiento solo viven en el estado local del formulario: no llegan al store, a `localStorage`, a la base de datos ni a los logs. Las Redux DevTools solo se activan en desarrollo, porque la acción que tokeniza la tarjeta la lleva como argumento.
- Para recuperar el progreso al refrescar la página, el frontend guarda en `localStorage` el paso del flujo, el producto, los datos del cliente y de entrega y la transacción. De la tarjeta guarda el token de un solo uso (solo entre el resumen y el pago; se borra al terminar), la franquicia y los últimos 4 dígitos. "Volver a la tienda" y "Cancelar compra" lo borran todo.
- Como el formulario de la tarjeta es parte de la aplicación, la página de pago está dentro del alcance de PCI DSS (SAQ A-EP): sus scripts deben estar controlados.

## PCI DSS v4.0.1

| Requisito | Qué pide | Aplicación |
|---|---|---|
| 3.3.1 | No guardar datos sensibles de autenticación después de autorizar | El CVC no se guarda en ningún lugar |
| 3.4.1 | Enmascarar el número de la tarjeta | Solo se guardan la franquicia y los últimos 4 dígitos |
| 4.2.1 | Cifrado fuerte en tránsito | HTTPS en el frontend (CloudFront) y en la API (API Gateway) |
| 6.4.3 | Inventario, autorización e integridad de los scripts de la página de pago | Sin scripts de terceros: el código y la tipografía se empaquetan con la aplicación, y la Content-Security-Policy solo permite scripts del propio dominio |
| 11.6.1 | Detectar cambios no autorizados en la página de pago | El frontend solo se publica con el script de despliegue, en un bucket privado que solo lee CloudFront |
| 7 y 8 | Mínimo privilegio | La Lambda solo tiene permisos sobre sus tablas |
| 10 | Registro de eventos | Logs en JSON con el id de cada petición: peticiones HTTP, transacciones, llamadas a la pasarela y errores. No incluyen datos de la tarjeta, tokens, llaves ni datos personales del cliente ([detalle](arquitectura.md#logs)) |

## OWASP Top 10 (2025)

| Categoría | Aplicación |
|---|---|
| A01 Control de acceso roto | Ids de transacción en formato UUID; las respuestas devuelven solo los datos necesarios |
| A02 Configuración de seguridad incorrecta | Encabezados de seguridad: helmet en la API (CSP, HSTS, `X-Content-Type-Options`) y CloudFront en el frontend (CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`); CORS limitado al dominio del frontend y errores sin detalles internos |
| A03 Fallas en la cadena de suministro de software | Dependencias fijadas con `package-lock.json` y revisadas con `npm audit` |
| A04 Fallas criptográficas | HTTPS en todo; las llaves de la pasarela de pagos viven en variables de entorno, nunca en el código; el frontend solo usa la llave pública |
| A05 Inyección | Validación de todas las entradas con DTOs; expresiones de DynamoDB con valores como parámetros, sin concatenar texto |
| A06 Diseño inseguro | El backend calcula los montos; nunca usa precios ni totales enviados por el frontend |
| A08 Fallas de integridad de software o datos | Firma de integridad en las transacciones enviadas a la pasarela de pagos |
| A09 Fallas de registro y alertas | Cada petición, transacción, llamada a la pasarela y error inesperado queda en CloudWatch con su `requestId`, sin datos sensibles |
| A10 Manejo incorrecto de condiciones excepcionales | Si la pasarela falla, la transacción pasa a `ERROR` y el stock reservado se libera |
