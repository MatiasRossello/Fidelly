# 0004 — Envoltorios de server actions y route handlers

- **Estado:** aceptada
- **Fecha:** 2026-12-14

## Contexto

`CLAUDE.md` §6.1 pedía un **único** envoltorio de server actions (`authedAction`) que valida la sesión, resuelve el comercio, valida con Zod, aplica rate limit y audita. Pero hay acciones que por definición no tienen sesión de comercio:

- registro, login, recuperación de contraseña (sin sesión);
- 2FA, cambio de contraseña, cierre de sesión y alta del comercio (con sesión, pero antes o fuera de tener un comercio).

## Decisión

Un solo módulo, `apps/web/src/server/safe-action.ts`, es el único lugar que importa `next-safe-action`. Exporta tres clientes con un mismo manejo de errores (los errores viajan como **códigos**, nunca como mensajes internos):

| Envoltorio     | Para                                       | Qué garantiza                                                                                                                                                                                                                                                    |
| -------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `publicAction` | Registro, login, recuperación              | Rate limit por IP (y por email hasheado donde corresponde), Zod, respuestas genéricas.                                                                                                                                                                           |
| `userAction`   | 2FA, contraseña, logout, alta del comercio | Sesión verificada (`getClaims`), rate limit por usuario, Zod.                                                                                                                                                                                                    |
| `authedAction` | Todo lo del panel                          | (1) sesión verificada y paso de 2FA, (2) rate limit por usuario y acción, (3) transacción con RLS donde se resuelve el comercio desde la membresía, (4) Zod, (5) auditoría con IP y navegador **en la misma transacción**. Si la acción falla, se revierte todo. |

Para route handlers públicos, `publicRoute()` (`src/server/public-route.ts`): rate limit por IP, Zod en query y body, CORS cerrado (sin cabeceras `Access-Control-*` y escrituras solo desde el propio origen) y errores normalizados. La única excepción es `/api/inngest`, que usa `serve()` de Inngest, que verifica la firma.

**El lint lo hace cumplir** (`apps/web/eslint.config.js`, probado en `test/action-lint-rules.test.ts`):

- `"use server"` solo en `src/server/actions/**`, nunca dentro de funciones;
- ahí cada export es una constante construida con `.action(...)` de un envoltorio;
- `next-safe-action` solo se importa en `safe-action.ts`;
- en `route.ts`, cada export se construye con `publicRoute` (o `serve` de Inngest).

## Consecuencias

- `CLAUDE.md` §6.1 se actualizó: tres envoltorios de acciones en un único módulo, más `publicRoute`.
- Un e2e (`e2e/authed-action.spec.ts`) prueba que sin sesión no se toca la base y que con sesión el cambio y su auditoría se guardan juntos.
- El proxy deja pasar los POST de server actions: el envoltorio responde con un error que el formulario puede mostrar, en lugar de una redirección que se perdería.
