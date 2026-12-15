# 0002 — Base de datos: migraciones SQL, Drizzle como espejo tipado y RLS por transacción

- **Estado:** aceptada
- **Fecha:** 2026-12-14

## Contexto

`CLAUDE.md` §6.2 exige RLS en todas las tablas, políticas basadas en `auth.uid()`, auditoría de solo-agregar y migraciones versionadas con la CLI de Supabase. El plan de Fase 0 proponía generar las migraciones desde el esquema de Drizzle (`drizzle-kit generate`).

Al implementarlo, buena parte de lo importante no se expresa bien en Drizzle: funciones `security definer` con `search_path` fijo, el esquema `private`, `revoke`/`grant` explícitos (Supabase da permisos amplios por defecto a las tablas nuevas de `public`), triggers que bloquean `update`/`delete` en `audit_log` incluso para `service_role`, y la función atómica `register_business`.

## Decisión

- **La fuente de verdad son las migraciones SQL** en `packages/db/supabase/migrations` (CLI de Supabase), escritas a mano y revisadas.
- **Drizzle es un espejo tipado** del esquema (`packages/db/src/schema`) para escribir consultas con tipos. Un test de integración (`schema-mirror.test.ts`) compara el espejo con la base real y falla si se desalinean.
- **RLS en cada request del panel:** `withRls(db, claims, fn)` abre una transacción, setea `role = authenticated` y `request.jwt.claims` con `set_config(..., true)` **parametrizado** (sin `sql.raw`) y corre todo adentro. Las claims vienen de `auth.getClaims()` (verificadas), nunca de `getSession()`.
- **`withServiceRole`** (módulo `@fidelly/db/admin`, restringido por lint) cambia al rol `service_role`, que conserva sus restricciones (por ejemplo, la auditoría sigue siendo de solo-agregar).
- **Data API (PostgREST y GraphQL) apagada** (`api.enabled: false` en `config.jsonc`; en la nube, Settings → Data API). La app no la usa, y con ella prendida un dueño podría usar su JWT para escribir directo en `businesses`, `audit_log` u `outbox_events`, o llamar a `register_business`, salteando los envoltorios y la auditoría. Un test de integración (`data-api-closed.test.ts`) verifica que sigue cerrada y que Auth funciona.
- Conexión con `postgres` (postgres.js) y `prepare: false`, compatible con el pooler de Supabase en modo transacción.
- Tests **pgTAP** (`supabase/tests/database`) para el aislamiento entre comercios, `anon`, la auditoría y el superadmin, más tests de integración en Vitest contra Supabase local.

## Consecuencias

- Cada tabla nueva requiere su migración SQL, su espejo Drizzle, su RLS y sus tests pgTAP (definición de terminado, `CLAUDE.md` §9).
- No se usa `drizzle-kit generate`; `drizzle-kit` no es dependencia.
- Las migraciones se aplican al proyecto de la nube con la CLI (`supabase db push`), nunca a mano.
