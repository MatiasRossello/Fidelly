# Estado del proyecto

_Última actualización: 2026-12-14 (branch `matias`)_

## Hecho

### Adelanto de la Fase 0 (esqueleto mínimo)

- Monorepo con pnpm 11 y Turborepo: `apps/web`, `packages/ui` y `packages/config`.
- TypeScript 6.0.3 strict con `noUncheckedIndexedAccess`. ESLint 9 con `no-explicit-any` en error y `no-console` en error.
- Next.js 16.5 (App Router, `src/proxy.ts`), React 19.3, Tailwind CSS 4.3.
- next-intl con es (por defecto, sin prefijo) y en (`/en`). next-themes para claro y oscuro.
- Tokens "Violet & Butter" en `packages/ui/src/styles/globals.css`, en claro y oscuro.
- Cabeceras de seguridad básicas: HSTS, nosniff, Referrer-Policy, `frame-ancestors 'none'` y Permissions-Policy (cámara, micrófono, geolocalización y pago deshabilitados).
- pnpm con `minimumReleaseAge` activo y sin excepciones. Los scripts de instalación de dependencias están bloqueados (`allowBuilds`).

### Adelanto de la Fase 6 (landing)

- Secciones: hero 3D, cómo funciona, funciones, Apple y Google Wallet, precios, preguntas frecuentes, CTA final y footer.
- El hero se basa en el componente de 21st.dev "Animated 3D Perspective Hero with Floating Glass Layers" (@themeocean), adaptado a la marca y con Motion.
- Loader de marca antes de la entrada del hero. Por defecto: español y modo claro (sin detección automática de idioma ni de tema).
- "Cómo funciona" rediseñado. La sección de Apple y Google Wallet muestra un iPhone 15 Pro y un Pixel 8 con sus proporciones reales.
- Funciones: vitrina fija mientras se scrollea. Cada tramo de scroll muestra una función distinta, con un fondo animado propio (mapa en 3D, grilla del escáner, globos, gráfico, ondas de campaña, red de sucursales).
- Modo oscuro inverso: fondo violeta profundo, blanco en el rol de `primary` y amarillo para destacar.
- Hero en celular propio: el isotipo de Fidelly redibujado en capas 3D que flotan y respiran, a pantalla completa. Desde tablet se mantiene el escenario 3D con la tarjeta.
- Borradores de `/privacidad` y `/terminos`, con `noindex`.
- `sitemap.xml`, `robots.txt`, Open Graph y favicons.
- Verificado:
  - `typecheck`, `lint` y `build` en verde (todas las páginas son estáticas);
  - axe (WCAG 2.2 AA) sin violaciones en 390, 768 y 1440 px, en claro y oscuro, en es y en;
  - sin scroll horizontal;
  - navegación con teclado;
  - `prefers-reduced-motion`.

## Pendiente

- **CSP con nonces** (§6.6): hoy solo hay `frame-ancestors`. Usar nonces obliga a renderizar todo dinámicamente y hay que resolverlo junto con los estilos inline de Motion. Queda para la Fase 0.
- **Rutas `/registro` e `/ingresar`:** los botones de la landing ya apuntan ahí, pero hoy dan 404. Se crean en la Fase 0.
- **Lint de límites entre capas**, CI, gitleaks en pre-commit, validación de variables de entorno, Vitest y Playwright en el repo: todo en la Fase 0.
- **[PENDIENTE]** Logo final en SVG: hoy se usan los PNG de `assets/`.
- **[PENDIENTE]** Textos legales definitivos, a revisar con un abogado.
- **[PENDIENTE]** Planes y precios: la sección muestra "Próximamente".
- **[PENDIENTE]** Dominio: `NEXT_PUBLIC_SITE_URL` cae a localhost si no está definida.

## Supuestos tomados

- Café Luna, Sofía M. y los demás datos de la landing son de ejemplo.
- Las tarjetas de muestra usan colores fijos (`pass-*`), porque representan el diseño de un comercio y no dependen del tema del sitio.
