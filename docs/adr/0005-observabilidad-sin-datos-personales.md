# 0005 — Observabilidad sin datos personales (Sentry 11)

- **Estado:** aceptada
- **Fecha:** 2026-12-14

## Contexto

`CLAUDE.md` §6.9 prohíbe datos personales en logs y en Sentry. En Sentry 11, `sendDefaultPii` ya no existe: lo reemplazó `dataCollection`, cuyos valores **por defecto recolectan** usuario, cookies, cabeceras, cuerpos de requests, parámetros de URL, datos de consultas a la base y variables locales.

## Decisión

- `dataCollection` con **todas las categorías apagadas**, tipado con `ExhaustiveDataCollection`: si una actualización del SDK agrega una categoría, el build falla y hay que decidir explícitamente.
- Un scrubber propio, puro y compartido (`src/lib/scrub.ts`), usado por el logger y por `beforeSend`, `beforeBreadcrumb`, `beforeSendLog` y `beforeSendSpan` en navegador, Node y edge. Redacta por nombre de campo (email, nombre, apellido, nacimiento, teléfono, dirección, contraseñas, tokens, cookies) y por contenido (emails, JWT, tokens bearer, parámetros sensibles de URL). También limpia las líneas de código de los stack frames y quita `server_name` y `user`.
- Sin Session Replay (grabaría lo que se tipea).
- En el proyecto de Sentry: no guardar IPs y el scrubber del servidor activado (segunda capa).
- Errores, trazas (10 % en producción) y logs. Los source maps se suben solo si existe `SENTRY_AUTH_TOKEN` (Vercel) y se borran del build después.
- Verificado con un evento real: el email del mensaje, del `extra` y del breadcrumb llegó redactado, sin usuario ni IP.

## Consecuencias

- Los mensajes de error no deben construirse con datos del cliente; si ocurre, el scrubber es la red de seguridad, no la regla.
- Sin usuario en los eventos, Sentry no cuenta "usuarios afectados". Se acepta.
