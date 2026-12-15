# 0001 — Arquitectura: monolito modular hexagonal en un monorepo

- **Estado:** aceptada
- **Fecha:** 2026-12-14

## Contexto

Fidelly es un SaaS multi-comercio con un solo equipo chico, un único despliegue (Vercel) y una sola base de datos (Supabase). Hay integraciones externas que cambian seguido o que todavía no están disponibles (Apple Wallet sin certificado, Google Wallet en modo demo, Inngest, Mapbox) y reglas de negocio que tienen que poder probarse sin ellas.

## Decisión

- **Un solo despliegue** (`apps/web`, Next.js) con los módulos separados en paquetes de un monorepo pnpm + Turborepo (`CLAUDE.md` §4.1). Nada de microservicios.
- **Arquitectura hexagonal:** `packages/domain` tiene entidades, value objects, casos de uso y puertos, en TypeScript puro (solo `zod`). Los adaptadores (`db`, `wallet-*`, `geo`, `jobs`) implementan los puertos. `apps/web` solo valida, autentica y llama casos de uso.
- Los casos de uso devuelven `Result<T, DomainError>` con errores tipados; las excepciones quedan para fallas técnicas.
- Las reglas de dependencia se **verifican con lint** (`eslint-plugin-boundaries`, `packages/config/eslint/boundaries.js`) y con un test (`packages/config/test/boundaries.test.ts`) que comprueba que un import de `next` en `domain` falla.
- El cliente `service_role` (`@fidelly/db/admin`) solo se puede importar desde `jobs` y desde el web service de Apple (`apps/web/src/app/v1/**`).

## Consecuencias

- Los casos de uso se prueban con dobles en memoria de los puertos (únicos datos no reales permitidos) y los adaptadores contra servicios reales (Supabase local, Upstash, Inngest Dev Server, Sentry).
- Separar en servicios más adelante es posible: los límites ya existen y el lint los hace cumplir.
- Hay más archivos y paquetes que en una app Next.js plana; es el costo aceptado.
