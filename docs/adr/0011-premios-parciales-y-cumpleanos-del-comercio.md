# ADR 0011 — Premios parciales, cumpleaños del comercio e íconos ilustrados

- **Estado:** aceptada
- **Fecha:** 2026-12-16

## Contexto

Pedido del dueño del producto después de la primera tanda de mejoras:

- que el comercio pueda poner **premios parciales** en casilleros intermedios de la tarjeta (por ejemplo, 10 % off en la quinta visita), para que no quede tanto vacío entre el inicio y el premio final;
- sacar el **beneficio de cumpleaños** de los programas: es una constante del comercio (por ejemplo, 50 % off todo el año);
- íconos de sello más llamativos, que se elijan recién al tocar el ícono actual;
- términos y condiciones genéricos para empezar, que se abren al tocarlos.

## Decisión

### Premios parciales (`programs.milestones`)

- Columna `jsonb` en `programs`: una lista de hasta **5** objetos `{ stamp, reward }`. `stamp` va de 1 a `stamps_required − 1` (el último casillero es el premio final), sin repetidos. `reward` tiene de 2 a 60 caracteres.
- La base lo controla con `private.valid_milestones()` en un `check`, además del schema Zod del dominio (`milestoneSchema`), así una escritura directa tampoco puede guardar algo inválido.
- **No se canjean aparte:** no hay tabla de canjes parciales. Cuando un sello alcanza un casillero con premio, el caso de uso `addStamp` devuelve `milestoneReached` y el Escáner avisa en grande "¡Premio parcial! Entregale: …". El mostrador lo entrega en ese momento. **[SUPUESTO]** Si más adelante hace falta registrar cada entrega, se agrega un canje explícito, como el de cumpleaños.
- El aviso sale solo en el sello que llega al casillero, no en una consulta posterior.
- El pase muestra el **próximo premio**: Apple lo pone en un campo con `changeMessage` ("Próximo premio: …"); los dos pases listan todos los premios parciales ("Premios en el camino"). La tira de sellos de Apple pinta los casilleros con premio pendiente en amarillo suave con una estrella. Las imágenes se cachean por diseño, cantidad de sellos y casilleros con premio.
- Cambiar los premios parciales de un programa activo propaga el diseño como cualquier otro cambio (`ProgramDesignChanged`).

### Beneficio de cumpleaños del comercio

- Pasa de `programs` a `businesses` (`birthday_enabled`, `birthday_text`, `birthday_valid_days`). La migración copia el valor del programa activo (o del último editado) de cada comercio y borra las columnas viejas.
- Se configura en **Ajustes → Comercio → Beneficio de cumpleaños**, con un acceso desde Clientes. La acción `business.update-birthday` se audita.
- La tarea diaria otorga el beneficio del comercio a las tarjetas en curso de cada sucursal. El texto queda copiado en `birthday_benefits`, así que cambiarlo después no altera los beneficios ya otorgados.

### Íconos de sello

- 20 ilustraciones SVG propias, a color (`stamp-icon.tsx`), sin dependencias nuevas. Son dibujos, no interfaz: sus colores no cambian con el tema y no llevan texto. El nombre accesible sale de los mensajes.
- El selector es un botón con el ícono elegido; al tocarlo se abre la grilla. Una elección con el puntero la cierra; con el teclado se recorre con las flechas y se cierra con "Listo".
- La tira del pase de Apple sigue sin íconos (círculos con tilde), como antes.

### Términos y condiciones

- Los programas nuevos empiezan con un texto genérico (de los mensajes, en el idioma del panel). En el editor se ve como texto; al tocarlo se abre para editarlo.

## Consecuencias

- `CLAUDE.md` §2.2 y §2.4 cambian: el cumpleaños deja de ser un campo del programa.
- Se agregan los tests: pgTAP `090_partial_rewards`, integración del repositorio de cumpleaños del comercio, unitarios de dominio (premios parciales, `milestoneAt`, `nextRewardOf` y el caso de uso de cumpleaños), y e2e del editor, del Escáner y de Ajustes.
