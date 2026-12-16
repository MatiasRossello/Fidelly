# ADR 0010 — Cercanía en horario, cumpleaños y campañas

- **Estado:** aceptada
- **Fecha:** 2026-12-16

## Contexto

La Fase 5 agrega tres cosas a los pases: la ubicación de la sucursal solo en horario de atención (§2.6), el beneficio de cumpleaños (§2.4) y las campañas (§2.5). Las tres se entregan como actualizaciones de pases, con tareas en segundo plano, y tienen que respetar el límite de Google de 3 notificaciones por pase cada 24 h.

## Decisión

### Tablas auxiliares (migración `20261218120000_birthdays_campaigns_proximity`)

- **`birthday_benefits`:** una fila por tarjeta y año (`unique (card_id, year)`), así otorgar dos veces no duplica. El canje es una sola actualización de `redeem_key`, permitida por RLS solo mientras `redeemed_at` es null; la fecha la pone un trigger. La clave de idempotencia del escaneo es `redeem_key`.
- **`campaigns`:** `unique (branch_id, local_date)` es el límite de una por sucursal por día. La fecha local, el estado y las fechas las pone un trigger con la zona horaria de la sucursal: el cliente no puede elegir otro día.
- **`campaign_deliveries`:** clave primaria (campaña, tarjeta). Un reintento del envío no repite una entrega y deja registrado si notificó.
- **`branch_presence`:** el último estado publicado de cada sucursal (ubicación visible o no). La escriben solo las tareas; el panel solo la lee, para que un pase reemitido muestre el estado actual.

### Frecuencias de las tareas (Inngest)

- **`proximity-hours`, cada 5 minutos:** compara "abierta ahora" (horarios y zona horaria de la sucursal, con un pin confirmado, sucursal y comercio activos) con `branch_presence`. Solo cuando cambia, guarda el estado nuevo y un evento `BranchPresenceChanged` en el outbox. Una corrida sin cambios no toca ningún pase. El desfase máximo es de 5 minutos.
- **`birthday-benefits`, cada hora en punto:** otorga en las sucursales donde ya son las 10:00 o más del día del cumpleaños; las siguientes corridas del día no duplican gracias a la restricción única. El 29/02 se otorga el 28/02 en años no bisiestos.
- **`campaign-deliver`, por evento:** recorre los destinatarios en lotes de 50, cada lote como un `step`. Las frecuencias están en constantes de `packages/jobs/src/functions/engagement.ts`.

### Google: la clase se actualiza junto con cada pase

FASES.md pide "un patch por clase" en Google. Como cada sincronización de un pase ya hace upsert de la clase de su programa con los `merchantLocations` actuales, el cambio de horario se resuelve sincronizando los pases de la sucursal, igual que en Apple. Así hay un solo camino de sincronización (idempotente, con reintentos y fallos registrados) en lugar de dos. El costo es más llamadas a Google por apertura y cierre; si el volumen lo pide, se agrega un patch por clase en `wallet-google` sin cambiar el dominio.

### Notificaciones

Campañas y cumpleaños piden lugar en `NotificationLedger` (3 por pase en 24 h, compartido con los sellos). Sin lugar, en Google el mensaje se agrega con `TEXT` y sin `notifyPreference`; en Apple, el cambio del pase llega igual.

## Consecuencias

- **[SUPUESTO]** Un beneficio de cumpleaños vigente sigue canjeable aunque su programa se archive, hasta que vence.
- **[SUPUESTO]** Una campaña sin destinatarios no se crea (no consume el cupo del día).
- Ninguna de las tres funciones recibe la ubicación del cliente: la wallet decide en el dispositivo (§2.6). Un e2e revisa que los scripts de las páginas públicas no usen la API de geolocalización.
- La página de fallos de sincronización para el superadmin queda para la Fase 6, como permite FASES.md.
