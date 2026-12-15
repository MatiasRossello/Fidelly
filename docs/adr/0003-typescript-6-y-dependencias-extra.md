# 0003 — TypeScript 6.0 y dependencias agregadas al stack

- **Estado:** aceptada
- **Fecha:** 2026-12-14

## Contexto

`CLAUDE.md` §3 pide no agregar dependencias fuera de la tabla del stack sin justificarlo y pedir confirmación. La Fase 0 necesitó algunas herramientas que la tabla no nombra. Además, la última versión de TypeScript era más nueva que la que soportaba typescript-eslint.

## Decisión

- **TypeScript `~6.0`** (6.0.3): typescript-eslint 8 soporta TypeScript < 6.1.
- Dependencias agregadas, **aprobadas por el dueño del proyecto**:

| Paquete                    | Para qué                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------- |
| `@t3-oss/env-nextjs`       | Validar las variables de entorno al arrancar y en el build (§6.1).                     |
| `prettier`                 | Formato uniforme.                                                                      |
| `husky` + `lint-staged`    | Hook de pre-commit con gitleaks, ESLint y Prettier (§6.7).                             |
| `eslint-plugin-boundaries` | Hacer cumplir las reglas de dependencia (§4.2).                                        |
| `postgres` (postgres.js)   | Driver de Postgres para Drizzle; en e2e, leer la base local para verificar lo escrito. |
| `@axe-core/playwright`     | Chequeo automático de accesibilidad (§9).                                              |
| `server-only`              | Marcar módulos de servidor (§6.1).                                                     |
| `@upstash/redis`           | Cliente que usa `@upstash/ratelimit`.                                                  |
| `lucide-react`             | Íconos (los que usa shadcn/ui).                                                        |
| `typescript-eslint`        | Reglas de TypeScript y el test de las reglas de lint.                                  |

- Herramientas de desarrollo que no son dependencias del repo: la CLI de Supabase, gitleaks y la CLI de Inngest (fijada en `pnpm dev:jobs`).

## Consecuencias

- La tabla de `CLAUDE.md` §3 se actualizó con estas dependencias.
- Pasar a TypeScript 6.1 espera a que typescript-eslint lo soporte; Dependabot lo propondrá.
