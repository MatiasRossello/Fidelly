# 0008 — Enlaces de guardado y tokens de los pases

- **Estado:** aceptada
- **Fecha:** 2026-12-16

## Contexto

`CLAUDE.md` pide dos cosas que, al implementarlas en la Fase 2, chocan con la documentación oficial o con la operación:

- **§4.5:** el JWT "Save to Google Wallet" debe tener un "vencimiento corto".
- **§4.4:** el `authenticationToken` de cada pase de Apple debe ser "aleatorio, 32 bytes o más".

## Decisión

### JWT de Google sin vencimiento

La [referencia del JWT](https://developers.google.com/wallet/reference/rest/v1/Jwt) (verificada el 2026-12-16) define `iss`, `aud`, `typ`, `iat`, `origins` y `payload`, y no tiene un campo de vencimiento. No agregamos un `exp` que Google no lee: daría una falsa sensación de seguridad.

Lo que limita el riesgo:

- El enlace se arma en el request del alta y se muestra **una sola vez**, en la respuesta. No se guarda en la base, no se loguea (el scrubber tapa los JWT) y no se manda por email.
- Guardarlo de nuevo agrega **la misma** tarjeta (mismo `objectId`): no crea una tarjeta nueva ni da sellos.
- `origins` limita desde qué sitios se puede mostrar el botón.

### Token de Apple derivado del serial

El token es `HMAC-SHA256(APPLE_PASS_AUTH_SECRET, "apple-pass-auth:" + serial)`, de 32 bytes, y en la base se guarda solo su hash SHA-256, que se compara en tiempo constante.

Motivo: el servidor tiene que volver a armar el `pass.json` cada vez que el iPhone pide el pase actualizado, y el `pass.json` lleva el token. Con un token aleatorio habría que guardarlo en claro, o cifrado y con su propia clave. Con un token derivado, la base solo tiene el hash: un volcado de la base no da acceso a ningún pase.

Costo aceptado: quien tenga `APPLE_PASS_AUTH_SECRET` puede calcular el token de cualquier pase. Por eso el secreto vive solo en las variables cifradas de Vercel, y la guía de rotación indica que **no se rota** salvo filtración (rotarlo obliga a reemitir los pases).

## Consecuencias

- `CLAUDE.md` §4.4 y §4.5 se leen junto con este ADR.
- Si Google agrega un vencimiento al JWT, se suma en `packages/wallet-google/src/save-link.ts`.
