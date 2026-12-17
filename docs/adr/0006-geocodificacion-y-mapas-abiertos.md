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
  - si el mapa no carga, la sucursal se guarda sin ubicación confirmada y se confirma después.

  El mapa solo se usa al configurar sucursales, nunca en el flujo del cliente.

- Precisión: Georef no siempre trae la altura exacta. Para eso está la confirmación del dueño.
- Volver a Mapbox (u otro proveedor) es escribir otro adaptador de `Geocoder` y cambiar la URL del estilo. No toca el dominio ni la base.

## Actualización (2026-12-16)

- **Leaflet + Nominatim:** se evaluaron para el selector de ubicación y se descartaron. Nominatim prohíbe usarlo para autocompletar y limita a un pedido por segundo; además, Leaflet sumaba otra librería de mapas.
- **Mismo comportamiento con lo que ya estaba:**
  - la búsqueda de la dirección mientras se escribe es `suggestBranchLocation`, con una espera de 1,2 s;
  - el pin se mueve arrastrándolo o haciendo clic;
  - el punto → localidad es `Geocoder.locate`, con Georef `/ubicacion`;
  - el pin queda fijo al confirmarlo.
- **Sin coordenadas a mano:** se sacaron los campos de latitud y longitud. El clic en el mapa es la alternativa al arrastre (WCAG 2.5.7), y la dirección escrita es la forma de ubicar el pin sin puntero.

## Actualización (2026-12-16): búsqueda desde el navegador y mapa opcional

- **Georef se consulta desde el navegador del dueño**, no desde el servidor.
  - Motivo: en producción la búsqueda fallaba siempre con "el buscador no responde". Desde una computadora en Argentina, Georef contesta en 0,3 s. La CDN de Georef (Cloudflare) rechaza muchas direcciones IP de centros de datos, como ya pasaba en el CI. El servidor de Vercel corre en uno.
  - Georef no pide clave y responde con CORS abierto (`Access-Control-Allow-Origin: *`), así que no hay secretos que proteger.
  - El adaptador `GeorefGeocoder` sigue implementando el puerto `Geocoder` y lo usan los casos de uso `suggestBranchLocation` y `locateBranchPin`, que son TypeScript puro. Se quitaron las server actions que lo envolvían.
  - `apis.datos.gob.ar` se agrega a `connect-src` en la CSP.
  - Lo que se manda a Georef es la dirección del comercio, que es pública. No viaja ningún dato del cliente final.
  - Se pierde el rate limit propio de esas dos acciones; Georef aplica el suyo.
- **La confirmación es opcional:** el formulario de sucursal muestra siempre el mapa con el pin que sale de la dirección. El interruptor "Aviso de cercanía" (apagado por defecto, prendido si la sucursal ya tiene ubicación confirmada) decide si el dueño confirma el pin y si se guarda. Apagado, la sucursal se guarda sin ubicación y no se pide nada.
