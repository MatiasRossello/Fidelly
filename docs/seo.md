# SEO de fidelly.com.ar

Qué está hecho en el código, cómo verificarlo y qué hacer fuera del código para subir posiciones en Google.

## Qué hay en el código

- **Páginas indexables:**
  - la home: `/` (español) y `/en` (inglés);
  - una página por rubro: `/para/cafeterias`, `/para/peluquerias-y-barberias`, `/para/restaurantes-y-heladerias` y `/para/tiendas-y-lavaderos`, cada una también bajo `/en`.
  - Para agregar un rubro: sumarlo en `apps/web/src/lib/industries.ts`, cargar sus textos en `Industries.items.<slug>` (es y en) y elegir su ícono en `industry-icon.tsx`. El sitemap, el footer y la sección de la home se actualizan solos.
- **Metadata:** cada página pública usa `publicPageMetadata()` (`src/lib/seo.ts`), que arma:
  - título y descripción con las palabras clave;
  - canonical en fidelly.com.ar;
  - `hreflang` es/en con `x-default`;
  - Open Graph y Twitter.
- **Datos estructurados (JSON-LD):**
  - en la home: `Organization`, `WebSite`, `SoftwareApplication` y `FAQPage`;
  - en los rubros: `BreadcrumbList` y `FAQPage`.
- **Imagen para compartir:** se genera para cada página con su título, a 1200×630 (`opengraph-image.tsx`).
- **Sitemap y robots:**
  - `sitemap.xml` lista las 10 páginas, con sus alternativas de idioma. Cuando cambien los textos, hay que actualizar `CONTENT_UPDATED` en `src/app/sitemap.ts`;
  - `robots.txt` excluye el panel, el superadmin, las pantallas de acceso, el alta de clientes, los pases y las API;
  - privacidad y términos tienen `noindex` mientras sean borradores.

## Google Search Console (paso a paso)

1. Entrá a <https://search.google.com/search-console> con la cuenta de Google que va a administrar el sitio.
2. **Agregar propiedad** → elegí **Dominio** (no "Prefijo de URL") y escribí `fidelly.com.ar`. Así cubre `www`, `https` y todas las páginas.
3. Google muestra un registro **TXT** del tipo `google-site-verification=XXXXXXXX`. Copialo entero.
4. Cargalo en el DNS: el DNS de fidelly.com.ar está en Vercel. Pasale el valor a Claude, o cargalo vos en Vercel → Domains → fidelly.com.ar → DNS Records → tipo `TXT`, nombre vacío (`@`) y el valor copiado.
5. Volvé a Search Console y tocá **Verificar**. Si dice que no lo encuentra, esperá unos minutos: el DNS tarda en propagarse.
6. Ya verificado:
   - **Sitemaps** → agregá `https://fidelly.com.ar/sitemap.xml` → Enviar;
   - **Inspección de URLs** → pegá la home y cada página de rubro → **Solicitar indexación**.
7. En unos días vas a ver en **Rendimiento** las búsquedas por las que aparecés, los clics y la posición promedio.

### Bing (y por lo tanto DuckDuckGo y ChatGPT Search)

En <https://www.bing.com/webmasters> → **Importar desde Google Search Console**. Toma la verificación y el sitemap; no hace falta otro registro.

## Fuera del código: lo que más mueve la aguja

1. **Perfil de empresa de Google** (Google Business Profile), con el link a fidelly.com.ar.
2. **Enlaces desde otros sitios:**
   - el link en la bio de Instagram;
   - directorios de software (Capterra, GetApp, Product Hunt);
   - cámaras de comercio y notas en medios locales;
   - los primeros comercios clientes, por ejemplo con un "Tarjeta por Fidelly" en su web o en sus redes.
3. **Contenido nuevo cada tanto:** más rubros, o guías que respondan preguntas reales ("cómo armar un programa de fidelización", "tarjeta de sellos de cartón vs digital").
4. **Paciencia:** un dominio nuevo tarda de semanas a meses en ganar posiciones. Search Console muestra la evolución.

## Cómo verificar

- `pnpm --filter @fidelly/web exec playwright test e2e/seo.spec.ts`: páginas, JSON-LD, imagen, sitemap, robots y accesibilidad.
- Prueba de resultados enriquecidos de Google: <https://search.google.com/test/rich-results> con la URL de producción.
- Vista previa al compartir: <https://www.opengraph.xyz/> con la URL de producción.
