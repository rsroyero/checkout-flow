# Seguridad

Lineamientos de seguridad del proyecto, basados en PCI DSS v4.0.1 y OWASP Top 10 (edición 2025).

## Datos de la tarjeta

- El backend nunca recibe el número de la tarjeta, el CVC ni la fecha de vencimiento: el navegador los envía directamente a la pasarela de pagos, que devuelve un token de un solo uso.
- Los datos de la tarjeta y el token no se guardan en ningún lugar: ni en la base de datos, ni en `localStorage`, ni en el estado persistido del frontend, ni en los logs.
- Para recuperar el progreso al refrescar la página, el frontend guarda solo el id y el estado de la transacción.
- Como el formulario de la tarjeta es parte de la aplicación, la página de pago está dentro del alcance de PCI DSS (SAQ A-EP): sus scripts deben estar controlados.

## PCI DSS v4.0.1

| Requisito | Qué pide | Aplicación |
|---|---|---|
| 3.3.1 | No guardar datos sensibles de autenticación después de autorizar | El CVC no se guarda en ningún lugar |
| 3.4.1 | Enmascarar el número de la tarjeta | Solo se guardan la franquicia y los últimos 4 dígitos |
| 4.2.1 | Cifrado fuerte en tránsito | HTTPS en el frontend (CloudFront) y en la API (API Gateway) |
| 6.4.3 | Inventario, autorización e integridad de los scripts de la página de pago | Mínimos scripts de terceros, Content-Security-Policy y Subresource Integrity |
| 11.6.1 | Detectar cambios no autorizados en la página de pago | Encabezados de seguridad y despliegue controlado del frontend |
| 7 y 8 | Mínimo privilegio | La Lambda solo tiene permisos sobre sus tablas |
| 10 | Registro de eventos | Los logs no incluyen datos de la tarjeta, tokens ni llaves |

## OWASP Top 10 (2025)

| Categoría | Aplicación |
|---|---|
| A01 Control de acceso roto | Ids de transacción en formato UUID; las respuestas devuelven solo los datos necesarios |
| A02 Configuración de seguridad incorrecta | Encabezados de seguridad (CSP, HSTS, `X-Content-Type-Options`), CORS limitado al dominio del frontend y errores sin detalles internos |
| A03 Fallas en la cadena de suministro de software | Dependencias fijadas con `package-lock.json` y revisadas con `npm audit` |
| A04 Fallas criptográficas | HTTPS en todo; las llaves de la pasarela de pagos viven en variables de entorno, nunca en el código ni en el frontend |
| A05 Inyección | Validación de todas las entradas con DTOs; expresiones de DynamoDB con valores como parámetros, sin concatenar texto |
| A06 Diseño inseguro | El backend calcula los montos; nunca usa precios ni totales enviados por el frontend |
| A08 Fallas de integridad de software o datos | Firma de integridad en las transacciones enviadas a la pasarela de pagos |
| A09 Fallas de registro y alertas | Registro de los eventos del pago, sin datos sensibles |
| A10 Manejo incorrecto de condiciones excepcionales | Si la pasarela falla, la transacción pasa a `ERROR` y el stock reservado se libera |
