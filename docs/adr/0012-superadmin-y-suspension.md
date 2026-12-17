# ADR 0012 — Superadmin y suspensión de comercios

- **Estado:** aceptada
- **Fecha:** 2026-12-17

## Contexto

La Fase 6 pide un panel para el operador de la plataforma. En ese panel se ven los comercios y las métricas globales, se suspende o reactiva un comercio, se reintentan los fallos de sincronización y se lee la actividad global. Todo con 2FA obligatorio y **sin "entrar como"** un comercio.

Hasta ahora existía el estado `businesses.status` (`active`/`suspended`), pero nada lo hacía cumplir. CLAUDE.md §6.1 define tres envoltorios de acciones, y ninguno sirve para el superadmin:

- `authedAction` exige ser miembro de un comercio;
- `userAction` no exige 2FA ni audita.

## Decisión

### Un cuarto envoltorio: `adminAction`

Vive en `src/server/safe-action.ts`, junto a los otros tres. Hace lo mismo que `authedAction`, con estas diferencias:

- exige una sesión **aal2** y una fila en `platform_admins`, comprobada dentro de la transacción con `private.is_platform_admin()`;
- aplica un límite de solicitudes por usuario;
- audita en la misma transacción con `actor_kind = platform_admin` y el `business_id` del comercio afectado;
- nunca da un contexto de comercio. Por eso, ninguna acción del superadmin puede operar "como" un comercio.

### Lecturas entre comercios con funciones `security definer`

Las nuevas funciones `admin_platform_metrics`, `admin_businesses`, `admin_business`, `admin_set_business_status` y `admin_resolve_job_failure` empiezan siempre con `private.require_platform_admin()`, que lanza `42501` para cualquier otro usuario.

- Devuelven conteos y datos del comercio, **nunca datos personales de clientes**.
- No se agregaron políticas RLS nuevas sobre tablas de comercios. `job_failures` y `audit_log` ya tenían lectura para el superadmin.
- La actividad global muestra el qué, sobre qué comercio, quién y cuándo, sin los valores de antes y después, que pueden tener datos personales.

### Suspensión en capas

1. **Base de datos:**
   - un trigger rechaza (`FL003`) los inserts en `stamp_events`, `redemptions` y `campaigns`, y el canje de `birthday_benefits`, de un comercio suspendido;
   - `enroll_customer` ya exigía el comercio activo.
2. **Panel:** `requireOwner` redirige a `/suspendido` y `authedAction` corta con `business_suspended`.
3. **Login:**
   - con contraseña, se cierra la sesión y se muestra "Tu cuenta está suspendida". La contraseña era correcta, así que no se revela nada a terceros;
   - por Google o con 2FA, el destino es `/suspendido`.
4. **Alta de clientes:** `signup_branch` devuelve `available: false` y ningún programa, y la página muestra un mensaje neutro ("no disponible por ahora").

**[SUPUESTO]** Los pases que ya están en las wallets no se tocan: siguen visibles, pero no suman sellos. Si hace falta invalidarlos, se agrega como un evento más.

### Reintento de fallos

- `retryJobFailure` solo reintenta `wallet/sync-card` y `campaign/deliver`, cuyo `payload` es el dato original del evento.
- Primero marca el fallo como resuelto y después encola, en la misma transacción. Si encolar falla, el fallo sigue abierto, y dos reintentos simultáneos no encolan dos veces.
- Las dos tareas son idempotentes, así que un reintento de más no duplica nada.

### Alta de superadmins

No hay pantalla. Se hace con un `insert into public.platform_admins (user_id)` en SQL, como queda documentado en ESTADO.

## Consecuencias

- CLAUDE.md §6.1 pasa a listar cuatro envoltorios. La regla de lint de `src/server/actions/**` acepta `adminAction`.
- Un superadmin que además tenga un comercio sigue viendo su propio panel como dueño. Las dos áreas están separadas (`/panel` y `/admin`).
