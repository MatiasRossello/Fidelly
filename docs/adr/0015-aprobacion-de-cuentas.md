# ADR 0015 — Los comercios nuevos esperan aprobación

- **Estado:** aceptada
- **Fecha:** 2026-12-23

## Contexto

Cualquiera que llegaba a la landing podía crear una cuenta y usar el sistema. Todavía no hay planes ni cobro, así que el dueño del SaaS quiere decidir quién entra.

## Decisión

- `businesses.status` suma el valor `pending`, que pasa a ser el valor por defecto. Los comercios existentes no cambian.
- El registro sigue igual (email verificado, o Google). Después, el dueño llega a `/pendiente`, que le pide comunicarse con el administrador.
- Un comercio pendiente está bloqueado como uno suspendido: `requireOwner` redirige, `authedAction` corta con `business_pending`, los triggers rechazan sellos, canjes y campañas, y el alta de clientes no está disponible. A diferencia de la suspensión, la sesión no se cierra.
- Se activa desde `/admin/comercios` (filtro «Pendientes»), con el mismo cambio de estado auditado del ADR 0012.

**[SUPUESTO]** El contacto es el Instagram de Fidelly (`socialLinks`), porque no hay otro canal definido.

## Consecuencias

- Los tests activan los comercios que crean.
- Para volver al alta libre alcanza con una migración que ponga `active` como valor por defecto.
