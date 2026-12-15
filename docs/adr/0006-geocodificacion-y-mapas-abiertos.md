# 0006 — Geocodificación con Georef y mapa con OpenFreeMap

- **Estado:** aceptada
- **Fecha:** 2026-12-14

## Contexto

`CLAUDE.md` §3 elegía MapLibre GL + Mapbox Geocoding. Para la Fase 1 hay que **guardar** las coordenadas de cada sucursal: sin coordenadas confirmadas no se puede activar el aviso de cercanía (§2.6).

Los términos de Mapbox solo permiten guardar los resultados con la geocodificación "permanente" (`permanent=true`). Esa modalidad exige una cuenta con tarjeta de crédito. El dueño del proyecto prefirió una opción gratuita y sin cuentas.

## Decisión

- **Geocodificación:** [Georef](https://datosgobar.github.io/georef-ar-api/), la API oficial de datos abiertos de Argentina (v2.1).
  - Licencia CC BY 4.0: se permite el uso comercial y guardar los resultados.
  - Sin clave y sin cuenta.
  - El adaptador es `GeorefGeocoder` (`packages/geo`) e implementa el puerto `Geocoder` del dominio.
  - Busca primero en `/direcciones` (calle y altura). Si no trae coordenadas, usa el centroide de `/localidades`. Si tampoco hay, devuelve `null`.
  - Timeout de 5 s; respuestas validadas con Zod; cualquier falla se traduce en `geocoder_unavailable`.
- **Mapa:** MapLibre GL 6 con el estilo `liberty` de [OpenFreeMap](https://openfreemap.org).
  - Teselas vectoriales gratuitas, sin clave, con uso comercial permitido.
  - Créditos de OpenStreetMap visibles: los pone MapLibre.
- **Siempre confirma el dueño:** la sugerencia de Georef solo ubica el pin. El dueño lo ajusta (arrastrándolo, tocando el mapa o escribiendo latitud y longitud, que es la alternativa por teclado) y lo confirma. Cambiar la dirección borra la confirmación.
- **CSP:**
  - `tiles.openfreemap.org` en `connect-src` e `img-src`.
  - El worker de MapLibre se sirve desde nuestro origen (`/vendor/maplibre-gl-worker.mjs`, copiado por `scripts/copy-vendor.mjs` en `dev` y `build`), así alcanza con `worker-src 'self'`.
  - Los estilos los aplica MapLibre por CSSOM, que la CSP estricta permite.

## Consecuencias

- No hay que crear cuentas ni guardar secretos de mapas. Las variables de Mapbox salen de `.env.example` y de la rotación de secretos.
- Ninguno de los dos servicios tiene SLA:
  - si Georef no responde, el dueño ubica el pin a mano;
  - si el mapa no carga, puede escribir las coordenadas.

  El mapa solo se usa al configurar sucursales, nunca en el flujo del cliente.

- Precisión: Georef no siempre trae la altura exacta. Para eso está la confirmación del dueño.
- Volver a Mapbox (u otro proveedor) es escribir otro adaptador de `Geocoder` y cambiar la URL del estilo. No toca el dominio ni la base.
