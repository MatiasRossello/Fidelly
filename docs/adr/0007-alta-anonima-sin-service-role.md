# 0007 — Alta de clientes anónima sin `service_role`

- **Estado:** aceptada
- **Fecha:** 2026-12-15

## Contexto

En la Fase 2 el cliente final se suma desde el QR o el link de la sucursal (`CLAUDE.md` §2.7). No tiene cuenta, así que el pedido llega sin sesión. Aun así hay que:

- leer los datos públicos de la sucursal y de su programa activo, para mostrar la página;
- escribir el cliente, la tarjeta y el evento `CardIssued` en el outbox, en una sola transacción;
- responder lo mismo cuando el email ya es cliente de la sucursal, sin escribir nada.

`withRls` necesita un usuario autenticado. Por otro lado, la clave `service_role` (que saltea RLS) está restringida a las tareas en segundo plano y al web service de Apple (§6.2). Usarla en un formulario público le daría a un pedido anónimo acceso a todos los comercios.

## Decisión

- **Rol `anon` de Supabase:** el alta corre con `withAnon` (`packages/db/src/client.ts`), que abre la transacción con `role = anon`.
  - `anon` no tiene permisos sobre ninguna tabla. Lo comprueba pgTAP.
- **Dos funciones `security definer`, las únicas que puede ejecutar `anon`** (migración `20261215180000_customers_and_cards.sql`):
  - `public.signup_branch(join_code)` devuelve solo los campos públicos: nombre y colores del comercio, nombre y dirección de la sucursal, y el programa activo. No devuelve el contacto del comercio ni los borradores.
  - `public.enroll_customer(...)` escribe cliente, tarjeta y outbox en una transacción.
    - Si el email ya existe en la sucursal, devuelve `existing` (`on conflict do nothing` sobre el índice único) y no escribe nada.
    - Si el programa dejó de estar activo, falla con `FL002`. El repositorio lo traduce en `program_unavailable`.
- **Las reglas viven en el dominio:** validación del formulario, edad plausible, versiones de los textos aceptados y token público (`enrollCustomer`). Las funciones SQL solo garantizan la atomicidad, la unicidad y la pertenencia programa ↔ sucursal ↔ comercio. Esto último también lo aseguran las FK compuestas de `cards`.
- **El link de alta usa `programs.join_code`** (desde el ADR 0013; antes `branches.join_code`), no el id: 10 caracteres base32 aleatorios (50 bits), generados por la base y únicos.
- **Misma respuesta para email nuevo y existente:** la decide una sola función del dominio, `presentEnrollment` ([SUPUESTO], decisión del 2026-12-15).

## Consecuencias

- Un formulario público nunca toca `service_role`. El daño máximo de un pedido anónimo es crear clientes en una sucursal cuyo link conoce, y eso lo frenan Turnstile, el rate limit y el honeypot.
- Las funciones `security definer` son código con privilegios. Llevan `search_path = ''`, nombres calificados y validaciones en la propia tabla (checks), y tienen tests pgTAP.
- Si más adelante el alta necesita más datos, se amplía la función. Nunca se dan permisos de tabla a `anon`.
