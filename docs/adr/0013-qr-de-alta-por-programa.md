# ADR 0013 — El QR de alta es del programa, no de la sucursal

- **Estado:** aceptada
- **Fecha:** 2026-12-21

## Contexto

El link y el QR de alta (`/unirse/{join_code}`) colgaban de la sucursal (`branches.join_code`) y resolvían "el programa activo de la sucursal". Un comercio que cambia de programa, o que prepara uno nuevo mientras otro sigue activo, no podía tener un QR propio por programa: el mismo QR impreso apuntaba a uno u otro según el momento.

## Decisión

- **El código pasa a `programs.join_code`** (migración `20261221120000_program_join_code.sql`): 10 caracteres base32 generados por la base, únicos, uno por programa (también al duplicar). Se elimina `branches.join_code`.
- **Los QR ya impresos siguen funcionando:** en la migración, el programa activo de cada sucursal hereda el código de su sucursal; los demás reciben uno nuevo.
- **`public.signup_branch(join_code)`** busca por el código del programa. Devuelve el comercio y la sucursal del programa, y el programa **solo si está activo** (y el comercio no está suspendido). Con un programa en borrador o archivado, la página de alta muestra el aviso de "sin tarjeta" en lugar de un 404.
- **Panel:** el link, el QR (PNG y SVG) y la versión para imprimir se ven en la página del programa (`/panel/programas/{id}` y `/imprimir`), no en la de la sucursal. No se muestran para programas archivados.
- El resto del alta (`enroll_customer`, una tarjeta en curso por cliente y sucursal) no cambia.

## Consecuencias

- Cada programa se puede imprimir y compartir por separado, y reemplazar un programa no cambia el QR de otro.
- Al activar un programa nuevo en la sucursal, hay que imprimir su QR: el del programa anterior deja de mostrar la tarjeta.
- Un programa en borrador ya tiene QR, pero la página pública no ofrece la tarjeta hasta que se active.
