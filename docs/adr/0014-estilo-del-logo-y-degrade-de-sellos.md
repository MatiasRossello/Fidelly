# ADR 0014 — Estilo "Del logo" y degradé en la franja de sellos

- **Estado:** aceptada
- **Fecha:** 2026-12-17

## Contexto

Queremos que la tarjeta de cada comercio salga linda sin que el dueño tenga que elegir colores. Si el comercio tiene logo, la tarjeta debería tomar sus colores, con un degradé.

Apple Wallet (`backgroundColor`) y Google Wallet (`hexBackgroundColor`) solo aceptan **un color liso** de fondo. Lo que sí controlamos por completo es la **imagen de la franja de sellos**: el _strip_ en Apple y el _hero_ en Google, que generamos en el servidor.

## Decisión

- **El diseño del programa suma `gradient: { from, to } | null`**:
  - columnas `programs.gradient_from` y `programs.gradient_to` (migración `20261222120000_program_gradient.sql`), con `#RRGGBB` en mayúsculas, las dos o ninguna;
  - `null` pinta la franja con el color de fondo, como hasta ahora.
- **La franja de sellos dibuja el degradé** (diagonal, `stripSvg`). Es la misma imagen en Apple y en Google. El _fingerprint_ de la carpeta de imágenes incluye el degradé solo cuando existe, así que las carpetas de los programas actuales no cambian.
- **Paleta del logo (`logoStyleFromPixels`, en el dominio y pura):**
  - toma los píxeles opacos y con color de una miniatura de 48 × 48 (`logoPixels`, con sharp) y los agrupa por tono, dando más peso a los más saturados;
  - **fondo:** el color dominante, oscurecido hasta que el texto blanco cumpla 4.5:1. Si es claro, se mantiene claro y el texto pasa a ciruela;
  - **degradé:** del fondo al segundo color del logo, o a un tono vecino si el logo tiene un solo color, con el mismo contraste;
  - **etiquetas:** Butter Yellow, violeta o el color del texto: el primero que cumpla 4.5:1;
  - **logo sin color:** la paleta Violeta.
- **Panel:**
  - "Del logo" es la primera opción del selector de estilo y la opción por defecto de los **programas nuevos** cuando el comercio tiene logo;
  - los programas existentes no cambian;
  - "Personalizado" permite activar el degradé y elegir sus dos colores;
  - la vista previa dibuja la franja con el degradé, como en el teléfono.
- **Cache:** la paleta se calcula en el servidor al abrir el editor y se cachea por `logoPath`, que cambia en cada subida.

## Consecuencias

- La tarjeta toma la identidad del comercio sin configurarla, y sigue cumpliendo WCAG AA.
- Si un comercio cambia el logo, sus programas existentes no cambian. "Del logo" muestra la paleta nueva para aplicarla con un toque.
