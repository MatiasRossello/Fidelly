# ADR 0009 — La landing pública vive dentro de `apps/web`

- **Estado:** aceptada
- **Fecha:** 2026-12-14

## Contexto

Se necesita la página pública de Fidelly (marketing) antes de empezar la Fase 0. Había dos opciones: una app aparte (`apps/landing`) o un grupo de rutas dentro de `apps/web`, que según CLAUDE.md §4.1 incluye "panel, landing, página de alta, escáner, endpoints".

## Decisión

La landing es el grupo de rutas `apps/web/src/app/[locale]/(marketing)`. Sus componentes propios están en `(marketing)/_components`. Los componentes compartidos y los tokens de marca están en `packages/ui`.

## Consecuencias

- Hay un solo deploy, un solo dominio y una sola configuración de i18n, tema y cabeceras de seguridad.
- Los links "Crear mi tarjeta" e "Ingresar" apuntan a rutas de la misma app (`/registro`, `/ingresar`) que se crean en la Fase 0.
- Si más adelante la landing necesita otro ritmo de deploy, se puede mover a `apps/landing` sin tocar `packages/ui`.
