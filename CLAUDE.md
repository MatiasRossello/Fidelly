# CLAUDE.md — Fidelly

> Contexto permanente del proyecto. Leelo completo al empezar cada sesión.
> Las reglas marcadas **OBLIGATORIO** no se negocian: si una tarea parece requerir romper una, frená y preguntá.
> Lo marcado **[PENDIENTE]** todavía no está definido: no lo inventes, dejá el punto de extensión y avisá.
> Lo marcado **[SUPUESTO]** es una decisión provisoria: implementala, pero que sea fácil de cambiar.

---

## 1. Qué es el producto

SaaS multi-comercio de **tarjetas de fidelización por sellos** para comercios de **Argentina**. Las tarjetas viven en **Apple Wallet** o **Google Wallet** según el dispositivo del cliente. Los comercios administran todo desde un panel web.

### Actores
| Actor | Descripción | Autenticación |
|---|---|---|
| **Dueño del comercio** | Único usuario por comercio. Configura sucursales y programas, escanea tarjetas, ve estadísticas. | Login (Supabase Auth) |
| **Cliente final** | Se suma con un QR o un link, guarda la tarjeta en su wallet y junta sellos. | **No tiene cuenta ni login.** Se identifica por su tarjeta. |
| **Superadmin** | Operador de la plataforma (el dueño del SaaS). | Login + 2FA obligatorio |

### Modelo comercial
- Los comercios se registran solos, pero quedan pendientes hasta que el superadmin los activa (ADR 0015).
- El sistema se alquila **por sucursal**. Planes, precios y cobro: **[PENDIENTE]**. No implementes cobros hasta que una fase lo indique, pero el modelo de datos tiene que permitir asociar un plan a cada sucursal.
- Mercado: solo Argentina. Idiomas: **español (por defecto) e inglés**.

---

## 2. Reglas de negocio

### 2.1 Comercio y sucursales
- Un comercio (tenant) tiene 1..N sucursales.
- Datos de una sucursal: nombre, dirección (calle, número, ciudad, provincia, código postal, país = AR), coordenadas (lat/lng), zona horaria (por defecto `America/Argentina/Buenos_Aires`, editable), teléfono (opcional) y horarios de atención por día de la semana. Un día puede tener **varios rangos** (horario cortado) o estar cerrado.
- Ajustes generales del comercio: nombre comercial, logo, colores de marca, idioma del panel, datos de contacto.

### 2.2 Programas de fidelización
- Único tipo de programa: **sellos** (X sellos = premio).
- Un programa pertenece a **una sucursal**. Cada sucursal tiene **como máximo 1 programa activo a la vez**. Estados: `draft`, `active`, `archived`.
- Campos del programa:
  - nombre, cantidad de sellos para el premio (2–30) y descripción del premio;
  - **premios parciales** opcionales (hasta 5): un premio en un casillero intermedio (por ejemplo, 10 % off en el sello 5). Se eligen tocando los casilleros de la vista previa y se entregan en el mostrador cuando el Escáner avisa (ADR 0011);
  - diseño de la tarjeta: logo, color de fondo, color de texto, color de etiquetas, imagen de portada (opcional) e ícono de sello;
  - texto del aviso de cercanía (máximo 60 caracteres; solo se ve en iPhone);
  - tiempo mínimo entre sellos de una misma tarjeta (por defecto 10 minutos);
  - términos y condiciones (texto corto; los programas nuevos empiezan con uno genérico).
- Si se cambia el diseño de un programa activo, el cambio se propaga a todas sus tarjetas (actualización de pases).
- La cantidad de sellos **no se puede editar** mientras haya tarjetas en curso.
- **[SUPUESTO]** Si se archiva un programa o se activa otro, las tarjetas en curso siguen vinculadas a su programa hasta completarse. Las altas nuevas van al programa activo.

### 2.3 Tarjetas y sellos
- Una tarjeta = un cliente + un programa. Un cliente tiene como máximo **una tarjeta en curso por sucursal**.
- Los sellos **valen solo en su sucursal** y **no vencen**.
- **Sumar un sello:** solo el dueño autenticado, escaneando el QR de la tarjeta desde la pantalla **Escáner**, en una sucursal propia. Suma +1 por escaneo. Validaciones: la tarjeta es de esa sucursal, se respeta el tiempo mínimo entre sellos y el escaneo trae una clave de idempotencia.
- Al llegar a N sellos, la tarjeta pasa a "premio disponible". **Canje:** desde el Escáner, con confirmación explícita.
- **[SUPUESTO] Después del canje:** se cierra el ciclo y la misma tarjeta vuelve a 0 sellos (`cycle + 1`). Motivo: **un pase no se puede borrar del teléfono a distancia**. Solo se puede invalidar (Apple `voided`, Google `state`). Reiniciar evita que el cliente tenga que volver a agregarla. Si el negocio decide "borrar" (invalidar), tiene que ser un cambio de una sola función.
- **Ajuste manual** de sellos (sumar o quitar) desde la ficha del cliente, con botones − y +. El motivo es opcional (si no hay, se guarda «Ajuste manual»). Queda en la auditoría.

### 2.4 Cumpleaños
- Es un ajuste **del comercio**, no de cada programa (ADR 0011): activable (on/off), con texto del beneficio y días de vigencia, el mismo todo el año. Se configura en Ajustes → Comercio.
- Solo si el comercio lo tiene activo.
- El día del cumpleaños, a las 10:00 en la zona horaria de la sucursal, se actualiza el pase con el beneficio y una notificación.
- El beneficio dura los días configurados, se canjea **una sola vez** desde el Escáner y se ve en la ficha del cliente.
- Los nacidos el 29/02 reciben el beneficio el 28/02 en años no bisiestos.

### 2.5 Campañas (mensajes a clientes)
- El dueño escribe un mensaje (máximo 150 caracteres) para los clientes de una sucursal, con filtro opcional por etiqueta.
- **Solo llega a clientes con consentimiento de marketing.**
- Se entrega como actualización del pase con notificación.
- **[SUPUESTO]** Máximo 1 campaña por sucursal por día.
- **OBLIGATORIO:** llevar un contador de notificaciones por pase. Google permite como máximo **3 notificaciones por pase cada 24 h**. Al superarlo, el mensaje se agrega al pase sin notificar.

### 2.6 Geolocalización (avisos de cercanía)
- **La detección la hace la wallet dentro del dispositivo.** El sistema **nunca** pide, recibe ni guarda la ubicación del cliente. **OBLIGATORIO.**
- Cada pase incluye la ubicación de su sucursal (Apple y Google admiten hasta 10 por pase; hoy se usa 1).
  - **Apple:** `locations` con `relevantText` = texto de cercanía del programa.
  - **Google:** `merchantLocations` en la clase. Google decide la distancia y el texto (el texto propio no aparece en Android).
- **Solo en horario de atención:** una tarea programada agrega la ubicación al abrir y la quita al cerrar. En Apple es una actualización silenciosa de cada pase; en Google, un patch a la clase. Se acepta un desfase si el dispositivo está sin conexión.
- La dirección se **geocodifica** y el dueño **confirma o ajusta el pin en un mapa**. Sin coordenadas confirmadas no se puede activar el aviso.
- Beacons: **fuera de alcance**.

### 2.7 Clientes
- **Alta** por QR o link del programa (cada programa tiene el suyo; ADR 0013). Datos: nombre, apellido, email, fecha de nacimiento; aceptación de la política de privacidad (obligatoria) y consentimiento de marketing (opcional, en una casilla aparte, desmarcada por defecto).
- El email es único por sucursal. **Si ya existe**, la respuesta es idéntica a la de un alta nueva ("Revisá tu wallet") y **no se emite otro pase**. Así no se revela si alguien es cliente. Si el cliente perdió su pase, el dueño puede **reemitirlo desde la ficha**: se muestra un QR en la pantalla del local para que el cliente lo escanee.
- **Detección de plataforma:** iOS → botón "Agregar a Apple Wallet"; Android → "Agregar a Google Wallet"; computadora → QR para abrir el link en el celular.
- **Apple sin configurar** (falta el certificado): el botón muestra "Apple Wallet disponible pronto" (feature flag).
- **Borrado a pedido:** se borran los datos personales, los eventos se anonimizan para no romper las estadísticas y el pase se invalida (Apple `voided`, Google `state = INACTIVE`).
- **Etiquetas:** el dueño puede crear etiquetas y asignarlas a clientes.

### 2.8 Auditoría
- Todo cambio hecho por el dueño o el superadmin queda registrado: acción, entidad, valores antes y después, fecha, IP y navegador.
- Como hay un solo usuario por comercio, "quién" es siempre el dueño. El registro existe por el **qué** y el **cuándo**.

### 2.9 Fuera de alcance (no implementar)
Beacons · app nativa · varios usuarios o roles por comercio (pero el modelo sí lo soporta, ver §5.3) · cobros y planes · emails y WhatsApp · tarjeta web de respaldo para clientes sin wallet · portal del cliente · integración con sistemas de caja o API pública · antifraude avanzado (**[PENDIENTE]**) · otros tipos de programa (puntos, cashback, niveles).

---

## 3. Stack (OBLIGATORIO)

| Capa | Elección |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| App | Next.js (App Router, última versión estable) + React + TypeScript `strict` (6.0, ver ADR 0003) |
| UI | Tailwind CSS + shadcn/ui (Radix) + next-themes (claro/oscuro) + Motion (animaciones simples) |
| i18n | next-intl (es por defecto, en) |
| Base de datos | Supabase (Postgres) + migraciones SQL versionadas (Supabase CLI) + Drizzle ORM como espejo tipado + driver `postgres` (ADR 0002) |
| Auth | Supabase Auth con `@supabase/ssr` (email + contraseña, Google OAuth, 2FA TOTP) |
| Validación | Zod en todos los bordes |
| Server actions | next-safe-action, solo a través de `src/server/safe-action.ts` (§6.1, ADR 0004) |
| Variables de entorno | `@t3-oss/env-nextjs` |
| Tareas en segundo plano | Inngest, detrás del puerto `JobQueue` |
| Rate limiting | Upstash Redis (`@upstash/ratelimit`); también guarda 10 minutos los links de reemisión de pases |
| Captcha | Cloudflare Turnstile |
| Mapas y geocodificación | MapLibre GL + OpenFreeMap (mapa) y Georef (geocodificación), detrás del puerto `Geocoder` (ADR 0006) |
| Apple Wallet | Generación de `.pkpass` (por ejemplo `passkit-generator`) + web service propio + APNs por HTTP/2 |
| Google Wallet | REST API de Google Wallet (Loyalty Class/Object) + JWT "Save to Google Wallet" (`google-auth-library`) |
| Escaneo de QR | API `BarcodeDetector` con fallback a `@zxing/browser` |
| Imágenes y QR | `sharp` (imagen *strip* de sellos del pase) y `qrcode` (QR de alta de cada programa) |
| Tests | Vitest (unitarios e integración), Playwright (e2e) + `@axe-core/playwright`, pgTAP (políticas RLS) |
| Calidad de código | ESLint (`typescript-eslint`, `eslint-plugin-boundaries`), Prettier, husky + lint-staged + gitleaks |
| Observabilidad | Sentry 11 (con filtrado de datos personales y `dataCollection` apagado, ADR 0005) |
| Hosting | Vercel (plan Pro para uso comercial) |

**OBLIGATORIO:**
- Antes de usar una librería o API externa (sobre todo Apple Wallet, Google Wallet, Supabase, Next.js e Inngest), **verificá en la documentación oficial actual** la versión y la API. Si difiere de lo que dice este documento, avisá y proponé.
- **No agregues dependencias fuera de esta tabla** sin justificarlo y pedir confirmación.

---

## 4. Arquitectura

### 4.1 Estructura del monorepo
```
apps/
  web/                  Next.js: panel, landing, página de alta, escáner, endpoints (Apple web service, Inngest)
packages/
  domain/               Entidades, value objects, casos de uso, puertos (interfaces), eventos de dominio. TypeScript puro.
  db/                   Esquema Drizzle, migraciones, repositorios (implementan puertos de domain), tests pgTAP
  wallet-apple/         Adaptador de Apple Wallet: generar y firmar .pkpass, web service, cliente APNs
  wallet-google/        Adaptador de Google Wallet: classes, objects, JWT de guardado, mensajes
  jobs/                 Definiciones de tareas en segundo plano (Inngest) que invocan casos de uso
  geo/                  Adaptador de geocodificación
  ui/                   Componentes compartidos (shadcn) y tokens de diseño
  config/               Configuración compartida de ESLint, TypeScript, Tailwind y validación de variables de entorno
docs/
  adr/                  Decisiones de arquitectura (una por archivo)
```

### 4.2 Reglas de dependencia (OBLIGATORIO, verificadas con eslint-plugin-boundaries o dependency-cruiser)
- `domain` **no importa nada** de Next.js, React, Supabase, Drizzle, Inngest ni de ningún SDK. Solo TypeScript y Zod.
- `db`, `wallet-*`, `geo` y `jobs` dependen de `domain`, nunca al revés.
- `apps/web` orquesta: pantallas, server actions y route handlers **solo validan, autentican y llaman casos de uso**. **No hay lógica de negocio en componentes, server actions ni route handlers.**
- Si una regla de dependencia se rompe, el lint falla y el CI también.

### 4.3 Patrón
- Arquitectura hexagonal (puertos y adaptadores). Puertos mínimos: `BusinessRepository`, `BranchRepository`, `ProgramRepository`, `CustomerRepository`, `CardRepository`, `StampEventRepository`, `AuditLogger`, `WalletPublisher` (uno por plataforma), `JobQueue`, `Geocoder`, `Clock`, `IdGenerator`.
- Los casos de uso devuelven `Result<T, DomainError>` con errores tipados; no lanzan excepciones para errores de negocio.
- **Eventos de dominio** (`CardIssued`, `StampAdded`, `RewardRedeemed`, `ProgramDesignChanged`, `BirthdayBenefitGranted`, `CampaignSent`, `CustomerErased`). Se guardan en una tabla *outbox* **dentro de la misma transacción** que el cambio. Una tarea los procesa y sincroniza las wallets.
- **Sincronización con wallets:** asíncrona, idempotente, con reintentos y backoff exponencial. Las tareas que fallan definitivamente van a una tabla de fallos visible para el superadmin. **Una operación del dueño nunca espera a Apple o Google.**

### 4.4 Apple Wallet — detalles
- Tipo de pase: `storeCard`. Cada pase lleva `serialNumber`, `authenticationToken` (32 bytes o más, derivado con HMAC del serial; ver ADR 0008) y `webServiceURL`.
- Web service (v1), dentro de `apps/web`:
  - `POST/DELETE /v1/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier}/{serialNumber}`
  - `GET /v1/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier}?passesUpdatedSince=`
  - `GET /v1/passes/{passTypeIdentifier}/{serialNumber}` (con soporte de `If-Modified-Since`)
  - `POST /v1/log`
- Cada request se valida con `Authorization: ApplePass <token>`, comparando contra el **hash** guardado en **tiempo constante**.
- Progreso de sellos: imagen *strip* generada en el servidor según la cantidad de sellos, cacheada por programa + cantidad. Además, un campo con texto "7/10" que lleva `changeMessage`.
- Cuando el iPhone elimina el registro, la tarjeta se marca como borrada de la wallet (es la métrica "tarjetas borradas", solo iOS).
- **Sin certificado** (todavía no hay cuenta de Apple Developer): todo el adaptador se implementa y se testea (estructura de `pass.json` validada con un schema, armado del bundle y manifest). La firma y el envío por APNs quedan detrás de un feature flag que se activa cuando existen las variables de entorno del certificado.

### 4.5 Google Wallet — detalles
- Una **LoyaltyClass** por programa, una **LoyaltyObject** por tarjeta.
- Se agrega a la wallet con el botón "Save to Google Wallet" (JWT firmado con la cuenta de servicio; la API no admite vencimiento: se muestra una sola vez, ver ADR 0008).
- Progreso: `loyaltyPoints` ("7/10"); imágenes según lo que permita la API actual (verificalo).
- Notificaciones: `notifyPreference` en las actualizaciones y `TEXT_AND_NOTIFY` en los mensajes, **respetando 3 por pase cada 24 h**.
- Se desarrolla en **modo demo** (solo usuarios de prueba; los pases muestran "[TEST ONLY]").

---

## 5. Modelo de datos (orientativo; ajustalo con un ADR si hace falta)

### 5.1 Tablas principales
`businesses` · `business_members (user_id, business_id, role)` · `platform_admins (user_id)` · `branches` · `branch_hours (branch_id, weekday, opens_at, closes_at)` · `programs` · `customers` · `customer_tags` · `tags` · `cards (id, public_token, program_id, customer_id, branch_id, stamps, cycle, status, platform, wallet_removed_at)` · `stamp_events (card_id, delta, kind, reason, idempotency_key UNIQUE, created_at)` · `redemptions` · `birthday_benefits` · `campaigns` · `apple_passes (card_id, serial, auth_token_hash, updated_at)` · `apple_registrations (device_library_id, push_token, serial)` · `google_objects (card_id, object_id, state)` · `pass_notification_counters` · `outbox_events` · `job_failures` · `audit_log`.

### 5.2 Reglas
- **Todas** las tablas de un comercio tienen `business_id` (tenant) y RLS (§6.2).
- Se guardan en UTC (`timestamptz`) y se muestran en la zona horaria de la sucursal.
- El QR de la tarjeta lleva `public_token` (opaco y aleatorio), **nunca** el `id` interno.
- Borrado lógico con `deleted_at` donde aplique; el borrado a pedido del cliente es real o anonimizado (§2.7).

### 5.3 Preparado para crecer
`business_members.role` existe aunque hoy el único valor sea `owner`. Agregar empleados después no debe requerir migrar datos.

---

## 6. Seguridad (OBLIGATORIO)

Referencia general: **OWASP ASVS nivel 2**.

### 6.1 Código
- TypeScript `strict`, sin `any` (lint `no-explicit-any` en error).
- **Zod** valida todo lo que entra: formularios, parámetros, cuerpos de requests y headers relevantes.
- Variables de entorno validadas al arrancar (t3-env o equivalente). **Ningún secreto lleva `NEXT_PUBLIC_`.**
- `import "server-only"` en todo módulo de servidor.
- **Módulo único de server actions** (`apps/web/src/server/safe-action.ts`, con next-safe-action; ADR 0004). Es el único que importa `next-safe-action` y exporta cuatro envoltorios:
  - **`authedAction`** (todo lo del panel), que siempre: (1) valida la sesión y el paso de 2FA, (2) aplica rate limit, (3) resuelve el `business_id` y comprueba la membresía dentro de una transacción con RLS, (4) valida los datos con Zod, (5) registra en la auditoría, en la misma transacción, las acciones que modifican datos;
  - **`publicAction`** (solo registro, login, recuperación de contraseña y alta de clientes): rate limit por IP (y por email hasheado), Zod y respuestas genéricas. El alta de clientes suma Turnstile y campo trampa (§6.4);
  - **`userAction`** (cuenta sin comercio todavía o sin datos de un comercio: 2FA, contraseña, logout, alta del comercio): sesión verificada, rate limit por usuario y Zod.
  - **`adminAction`** (solo el panel de superadmin, ADR 0012): sesión con 2FA (aal2), fila en `platform_admins` comprobada en la transacción, rate limit por usuario, Zod y auditoría con `actor_kind = platform_admin`. Nunca da un contexto de comercio (sin "entrar como").
- **Prohibido** escribir server actions por fuera de esos envoltorios. El lint lo hace cumplir: `"use server"` solo en `src/server/actions/**`, y cada export ahí se construye con `.action(...)` de un envoltorio.
- Los route handlers usan `publicRoute()` (`src/server/public-route.ts`): rate limit, Zod, CORS cerrado y errores normalizados. Única excepción: `/api/inngest`, que usa `serve()` de Inngest con verificación de firma. También lo verifica el lint.

### 6.2 Base de datos
- **RLS activado en todas las tablas**, sin acceso por defecto. Las políticas se basan en `auth.uid()` → `business_members`.
- Tests **pgTAP** que confirman que un comercio no puede leer ni escribir datos de otro.
- La clave `service_role` (saltea RLS) **solo** se usa en tareas en segundo plano y en el web service de Apple, a través de un módulo dedicado. Nunca en requests de usuarios del panel.
- `audit_log`: solo agregar; ninguna política permite `UPDATE` ni `DELETE`.
- Migraciones versionadas; sin cambios manuales en producción.
- Conexión desde serverless a través del pooler de Supabase en modo transacción; Drizzle sin *prepared statements*.

### 6.3 Autenticación
- Email verificado obligatorio. Política de contraseñas fuertes (mínimo 12 caracteres). Chequeo de contraseñas filtradas si el plan lo permite (**[PENDIENTE]**).
- 2FA TOTP: opcional para dueños, **obligatorio para superadmin**.
- Cookies de sesión `httpOnly`, `Secure`, `SameSite=Lax`, gestionadas con `@supabase/ssr`.
- Rate limit de login por IP y por email. Mensajes de error genéricos (sin revelar si el email existe).
- El superadmin **no** puede "entrar como" un comercio. Todas sus acciones se auditan.

### 6.4 Endpoints públicos
- **Alta de clientes:** Turnstile + rate limit por IP + campo trampa (honeypot) + respuesta idéntica para emails nuevos y existentes.
- **Web service de Apple:** token por pase, comparado contra el hash en tiempo constante; rate limit.
- **Inngest:** verificación de la firma en cada request.
- **CORS** cerrado: sin acceso desde otros orígenes.

### 6.5 Escaneo
- El QR contiene solo `public_token`. Sumar o canjear exige la sesión del dueño y que la tarjeta pertenezca a una sucursal suya.
- **Clave de idempotencia** por escaneo (generada en el cliente), con índice `UNIQUE`.
- Se respeta el tiempo mínimo entre sellos del programa.

### 6.6 Cabeceras y navegador
- **CSP estricta con nonces** (sin `unsafe-inline` ni `unsafe-eval` en producción), `Strict-Transport-Security`, `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`.
- `Permissions-Policy`: cámara **solo** en la ruta del escáner; geolocalización deshabilitada en todo el sitio.
- Vista previa de Vercel con Deployment Protection.

### 6.7 Secretos
- El certificado de Apple (certificado y clave en PEM, en base64, + contraseña de la clave; ver la guía de rotación), la clave de la cuenta de servicio de Google y las claves de Supabase, Inngest, Upstash, Turnstile y Sentry van **solo** en las variables cifradas de Vercel y en `.env.local` (en `.gitignore`).
- Hay un `.env.example` sin valores.
- **gitleaks** en el hook de pre-commit (husky + lint-staged) y en el CI.
- `docs/security/rotacion-de-secretos.md` describe cómo rotar cada secreto.

### 6.8 Cadena de dependencias y CI
- Lockfile obligatorio. Renovate o Dependabot activado.
- CI en cada PR: `lint`, `typecheck`, `test`, `test:rls`, `test:e2e` (en la vista previa), `pnpm audit` (alto o crítico = falla), CodeQL o Semgrep, gitleaks.
- `main` protegida: no se mergea con chequeos en rojo.

### 6.9 Datos personales (Ley 25.326)
- Solo los datos necesarios. Política de privacidad y términos accesibles desde el alta.
- El consentimiento de marketing se guarda con fecha y versión del texto aceptado.
- Exportación y borrado a pedido (§2.7).
- Los logs y Sentry **no** llevan datos personales (scrubbing de email, nombre y fecha de nacimiento).

### 6.10 Monitoreo
- Sentry en el cliente, el servidor y las tareas.
- Alertas ante picos de logins fallidos, captchas fallidos, rate limits alcanzados o fallos de sincronización con las wallets.

---

## 7. UI / UX (OBLIGATORIO)

- **Responsive real:** computadora, tablet y celular. El escáner y las acciones del mostrador se piensan primero para celular.
- **Modo claro y oscuro** (por defecto, claro; se puede cambiar).
- **Accesibilidad WCAG 2.2 AA:** todo se puede usar con teclado, foco visible, contraste suficiente, etiquetas en todos los campos, `aria-live` en los resultados del escáner y textos alternativos.
- Diseño **simple y minimalista**. Animaciones cortas y sutiles con Motion, siempre respetando `prefers-reduced-motion`.
- Textos de UI en archivos de next-intl (es y en). **Ningún texto hardcodeado en componentes.**
- Estados vacíos, de carga y de error diseñados en cada pantalla.

### Identidad de marca (OBLIGATORIO)
Paleta "Violet & Butter". Usá estos valores como tokens de Tailwind/CSS (no hex sueltos en componentes) y verificá contraste WCAG AA de cada combinación.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `primary` | Fidelly Violet `#603BC2` | `#B7A1F9` (texto `#16131F`) | Marca, botones principales, enlaces, elementos activos |
| `accent` | Butter Yellow `#FFE08A` | `#FFE08A` | Recompensas, beneficios, destacados (nunca texto sobre fondo claro) |
| `accent-soft` | Soft Butter `#FFF2C9` | — | Fondos de destacados, ilustraciones |
| `primary-soft` | Soft Violet `#EAE2FF` | `#2E2747` | Tarjetas, seleccionados, fondos secundarios |
| `background` | Warm White `#FFFDF6` | Ciruela casi negro `#16131F` | Fondo principal |
| `surface` | Pure White `#FFFFFF` | `#201C2C` | Tarjetas, paneles |
| `surface-elevated` | `#FFFFFF` | `#2A2539` | Componentes secundarios, interactivos |
| `foreground` | Deep Plum `#241D32` | `#F5F3FA` | Texto principal (nunca negro puro) |
| `muted-foreground` | `#62596F` | `#B9B1CA` | Texto secundario |

- El modo oscuro es **ciruela casi negro** (decisión del 2026-12-16): fondo `#16131F` con capas apenas más claras encima, el violeta (aclarado para el contraste) solo en acciones y detalles, y el amarillo para premios y destacados.
- Proporción aproximada: 50 % fondos neutros, 30 % violeta, 15 % amarillo, 5 % Deep Plum.
- Sin degradados excesivos, sin colores saturados adicionales, sin efectos innecesarios.
- Tipografía: Plus Jakarta Sans (Google Fonts, vía `next/font`): 800 para títulos y marca, 400–500 para texto.
- El amarillo es el color de la recompensa: úsalo en sellos ganados, premio disponible y beneficio de cumpleaños.

### Secciones del panel
1. **Resumen:** clientes totales y nuevos, tarjetas instaladas iOS vs Android, sellos dados, premios canjeados, clientes activos (30 días), tasa de regreso. Filtro por período y por sucursal.
2. **Clientes:** tabla con búsqueda, filtros (sucursal, etiqueta, estado de tarjeta, consentimiento), orden, paginación, exportación CSV. Ficha con datos, tarjeta, historial de sellos y canjes, etiquetas, ajuste manual, reemisión, borrado.
3. **Analíticas (básicas):** evolución de altas, sellos y canjes por período; distribución por día de la semana y por hora; comparación entre sucursales.
4. **Programas:** crear, editar, activar, archivar y duplicar. Editor de diseño con **vista previa en vivo** (una sola, estilo iPhone, sin rótulo).
5. **Escáner:** cámara, resultado claro (cliente, sellos, premio o cumpleaños disponible), botones grandes para "Sumar sello" y "Canjear".
6. **Campañas:** redactar, elegir sucursal y etiqueta, ver cuántos clientes la recibirán, enviar e historial.
7. **Ajustes:** datos del comercio, sucursales (dirección con pin en mapa, horarios, zona horaria), marca, idioma, cuenta (contraseña, 2FA), privacidad, registro de actividad (auditoría).

---

## 8. Convenciones

- **Código, nombres y commits en inglés. UI y documentación en español.**
- Commits convencionales (`feat:`, `fix:`, `chore:`…).
- Una decisión no trivial = un ADR en `docs/adr/NNNN-titulo.md`.
- Funciones chicas, nombres explícitos, sin código muerto ni `console.log` (usar el logger).
- Fechas: `date-fns` o `Temporal` (polyfill), siempre con zona horaria explícita.

---

## 9. Definición de terminado (para cada tarea)

1. Pasa `pnpm lint && pnpm typecheck && pnpm test` (y `test:rls` y `test:e2e` si aplica).
2. Los casos de uso nuevos tienen tests unitarios, incluidos los casos de error.
3. Las tablas nuevas tienen RLS y tests pgTAP.
4. Los textos nuevos de UI existen en es y en.
5. Pasa el chequeo automático de accesibilidad (axe en Playwright) en las pantallas nuevas.
6. Los documentos afectados están actualizados (este archivo, ADRs, `.env.example`).
7. No hay secretos en el diff.

---

## 10. Cómo trabajar

- **Antes de cada fase o tarea grande, entrá en modo plan:** proponé el plan (archivos, migraciones, riesgos) y esperá mi OK.
- Avanzá en pasos chicos que se puedan verificar. Al terminar cada paso, corré los chequeos de la definición de terminado.
- Si algo de este documento es ambiguo, contradictorio o choca con la documentación oficial actual, **preguntá antes de asumir**.
- No marques nada como hecho si los tests fallan.
- Al terminar una fase, actualizá `docs/ESTADO.md` con lo hecho, lo pendiente y los supuestos tomados.

---

## 11. Decisiones abiertas

- Nombre de la marca: **Fidelly** (definido). Dominio: **fidelly.com.ar** (definido; `www` redirige al dominio sin `www`).
- [PENDIENTE] Logo final (hay propuestas en revisión; usar un marcador hasta tener los SVG).
- [PENDIENTE] Planes, precios y proveedor de cobro.
- [PENDIENTE] Antifraude avanzado.
- [PENDIENTE] Cuenta de Apple Developer (se paga con el primer cliente).
- [PENDIENTE] Planes pagos de Supabase (PITR, chequeo de contraseñas filtradas).
- [PENDIENTE] Inscripción de la base de datos en la AAIP (consultar con un abogado).
- [SUPUESTO] Reinicio de la tarjeta después del canje (§2.3).
- [SUPUESTO] Tarjetas en curso al cambiar de programa (§2.2).
- [SUPUESTO] Límite de 1 campaña por sucursal por día (§2.5).
