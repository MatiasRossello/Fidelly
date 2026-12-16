# Estado del proyecto

Última actualización: 2026-12-14 · Rama de trabajo: `ezequiel`

## Fase 0 — Fundaciones y seguridad base

### Hecho

- **Monorepo** pnpm + Turborepo con `apps/web` y los paquetes `domain`, `db`, `jobs`, `ui`, `config`, `wallet-apple`, `wallet-google` y `geo` (los tres últimos vacíos, con tests de ejemplo). TypeScript 6.0 `strict`, ESLint con límites entre capas, Prettier.
- **Secretos:** husky + lint-staged + gitleaks en el pre-commit; `.env.example` completo; variables validadas al arrancar y en el build.
- **Base de datos:** migración con `businesses`, `business_members`, `platform_admins`, `audit_log`, `outbox_events` y `job_failures`. RLS en todas las tablas, auditoría de solo-agregar, `register_business` atómica y superadmin con aal2. Tests pgTAP y de integración contra Supabase local (ADR 0002).
- **Autenticación:** registro con email verificado, login, logout, recuperación de contraseña, Google OAuth, 2FA TOTP (alta, desafío y baja), rate limit de login por IP y por email (Upstash real). El comercio se crea en el primer ingreso verificado. Las sesiones cerradas en otro dispositivo van al login, no a una página de error.
- **Envoltorios:** `publicAction`, `userAction`, `authedAction` (con auditoría en la misma transacción) y `publicRoute`, con reglas de lint que impiden saltearlos (ADR 0004). Acción de ejemplo: renombrar el comercio (Ajustes → Comercio).
- **Cabeceras de seguridad:** CSP con nonce por request, HSTS, `frame-ancestors 'none'`, `Referrer-Policy`, `nosniff`, `Permissions-Policy` (cámara solo en el Escáner, geolocalización nunca).
- **UI:** tokens "Violet & Butter" con contraste AA verificado por test, claro/oscuro, es/en. Panel con barra lateral (computadora) y barra inferior con hoja "Más" (celular), enlace para saltar al contenido y estados vacíos, de carga y de error en Resumen, Clientes, Analíticas, Programas, Escáner, Campañas y Ajustes.
- **Tareas en segundo plano:** Inngest con la tarea `system/ping` y el adaptador `JobQueue`. Firma verificada en modo nube (probado: 401 sin firma o con firma falsa). Probado de punta a punta con el Dev Server.
- **Observabilidad:** Sentry 11 en navegador, servidor y edge, con `dataCollection` apagado, scrubber propio y logger estructurado (ADR 0005). Probado con un evento real: llegó sin email, nombre, usuario ni IP.
- **CI:** `.github/workflows/ci.yml` (formato, lint, typecheck, tests, `pnpm audit`, pgTAP + integración, e2e con Playwright y axe, gitleaks), `codeql.yml` y Dependabot.
- **Documentos:** ADR 0001 a 0005, este archivo y `docs/security/rotacion-de-secretos.md`. `CLAUDE.md` actualizado (§3 y §6.1).

### Criterios de aceptación

| #   | Criterio                                                                | Estado | Cómo se verifica                                                                       |
| --- | ----------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------- |
| 1   | Un import de `next` en `packages/domain` hace fallar el lint            | ✅     | `packages/config/test/boundaries.test.ts`                                              |
| 2   | gitleaks bloquea un commit con una clave falsa de AWS                   | ✅     | Probado en la tarea 2 con el hook real; además corre en CI                             |
| 3   | El build falla si falta una variable obligatoria                        | ✅     | `apps/web/test/env-validation.test.ts` (corre `next build` de verdad)                  |
| 4   | Registro, verificación de email, login con contraseña y con Google, 2FA | ✅     | e2e (`e2e/auth.spec.ts`); Google probado a mano por el dueño del proyecto (2026-12-14) |
| 5   | pgTAP: el comercio A no lee el `business` ni el `audit_log` de B        | ✅     | `packages/db/supabase/tests/database/010_tenant_isolation.test.sql`                    |
| 6   | Una server action sin sesión devuelve error y no toca la base           | ✅     | `apps/web/e2e/authed-action.spec.ts`                                                   |
| 7   | Las cabeceras de seguridad aparecen en las respuestas                   | ✅     | `apps/web/e2e/security-headers.spec.ts`                                                |
| 8   | Panel vacío con teclado, claro/oscuro, es/en, sin violaciones de axe    | ✅     | `apps/web/e2e/panel.spec.ts` (computadora y celular)                                   |
| 9   | El CI corre completo en verde en un PR                                  | ⏳     | Requiere push, PR y los secretos de abajo                                              |

### Pendiente para cerrar la fase

1. **Push y PR** de `ezequiel` a `main` en `MatiasRossello/Fidelly` (criterio 9).
2. **Secretos de GitHub Actions** (Settings → Secrets and variables → Actions):
   - `CI_UPSTASH_REDIS_REST_URL` y `CI_UPSTASH_REDIS_REST_TOKEN`: la misma base de Upstash que en desarrollo (el plan gratis permite una sola). Los contadores no se mezclan: cada corrida de e2e usa su propio prefijo (`RATE_LIMIT_NAMESPACE`). Para producción conviene una base aparte (plan pay-as-you-go), así un token de CI filtrado no toca la de producción;
   - `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` y `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`;
   - variable (no secreto) `NEXT_PUBLIC_SENTRY_DSN`.
3. **Proteger `main`**: exigir los checks de CI y CodeQL antes de mergear.

### Pendiente para cuando se despliegue (no bloquea la fase)

- **Supabase de la nube** (`fidelly`, ref `albourpzwhbvvuknijsj`, sa-east-1): migraciones aplicadas (`supabase db push --remote`), Data API apagada y Auth subida con `supabase config push` (bloque `remotes.production` de `config.jsonc`: Site URL, redirecciones, Google con nonce). **Pendiente:** las plantillas de email en español; el plan gratis las rechaza con el servidor de correo de Supabase, que además solo envía a miembros del equipo. Hace falta un SMTP propio (decisión pendiente). Mientras tanto, para entrar en producción, usar Google.
- **Vercel:** el proyecto existe, con las variables cargadas y el dominio `fidelly.com.ar` (`www` redirige; DNS delegado a Vercel desde NIC.ar). `NEXT_PUBLIC_APP_URL` es `https://fidelly.com.ar` en producción. Falta sincronizar la app de Inngest (`https://fidelly.com.ar/api/inngest`) y sumar el dominio a los permitidos del widget de Turnstile.
- **e2e en la vista previa** (§6.8): hoy corren contra un build local con Supabase local; se mueven cuando exista el proyecto de Vercel.
- **Alertas de Sentry** (§6.10): picos de logins fallidos, captchas fallidos, rate limits y fallos de sincronización con las wallets. Se configuran cuando haya tráfico real.

### Supuestos tomados

- **Migraciones SQL como fuente de verdad** y Drizzle como espejo tipado con test de desalineación, en lugar de generar las migraciones desde Drizzle (ADR 0002).
- **Tres envoltorios de acciones** en lugar de uno: `publicAction` y `userAction` cubren lo que no puede tener comercio (ADR 0004).
- **Rate limits** (ajustables en `apps/web/src/server/rate-limit.ts`): 30 requests públicos por IP cada 10 min, 5 intentos de login por email cada 15 min, 3 recuperaciones por email por hora, 60 acciones por usuario cada 10 min y 5 intentos de 2FA cada 5 min.
- **Sentry:** 10 % de trazas en producción, sin Session Replay y sin usuario en los eventos (ADR 0005).
- La landing pública (rama `matias`) ya está unida: vive en `apps/web/src/app/[locale]/(marketing)` y reemplaza la página de inicio provisoria (ADR 0009). Sus botones tienen estilo propio (`landing-button.tsx`) para no tocar el botón del panel.
- El modo oscuro es el inverso (fondo violeta profundo, CLAUDE.md §7) y aplica también al panel.
- Con la CSP estricta, la landing no usa atributos `style` en el HTML: las posiciones y tamaños que salen de datos se aplican por CSSOM (`_components/cssom.ts`). Los elementos animados usan `motion` de `_components/csp-motion.tsx`, que no escribe el atributo `style` en el HTML del servidor y se lo pasa a React recién después de hidratar (`useHydrated` de `packages/ui`, que también usa el acordeón). El isotipo usa `<img>` en lugar de `next/image`, que siempre escribe `style="color:transparent"`. Resultado: cero violaciones de CSP en la landing.

## Fase 1 — Sucursales, ajustes y programas

### Hecho

- **Ajustes → Comercio:**
  - nombre, idioma del panel, colores de marca con aviso de contraste y datos de contacto;
  - logo PNG subido a Supabase Storage con la sesión del dueño. Las políticas de Storage solo dejan escribir en la carpeta del propio comercio.
- **Ajustes → Sucursales:**
  - alta, edición y archivo, con dirección, teléfono, zona horaria y horarios por día (días cerrados y hasta 4 rangos);
  - mapa MapLibre + OpenFreeMap con pin arrastrable, búsqueda de la dirección con Georef y coordenadas escritas como alternativa por teclado. El dueño confirma la ubicación;
  - cambiar la dirección borra la confirmación (ADR 0006).
- **Programas:**
  - lista por sucursal y alta como borrador;
  - editor con vista previa en vivo estilo iPhone y estilo Android y aviso de contraste AA;
  - imágenes del programa (logo y portada);
  - activar y archivar (con confirmación) y duplicar.
  - Cambiar el diseño de un programa activo encola `ProgramDesignChanged` en el outbox, en la misma transacción. Se procesa desde la Fase 2.
- **Ajustes → Actividad:** registro paginado (por cursor), filtrable por entidad y fechas, con el detalle antes → después de cada campo, en hora de Argentina.
- Todas las acciones pasan por `authedAction` y quedan auditadas. Los errores de dominio llegan traducidos a los formularios.
- **CSP estricta intacta:**
  - orígenes de Storage y de OpenFreeMap agregados;
  - el worker de MapLibre se sirve desde nuestro origen;
  - Zod en modo `jitless` en el navegador;
  - el `Switch` de Radix se renderiza después de la hidratación.

  Un e2e registra cualquier violación de CSP en el mapa y en el editor.

### Criterios de aceptación

| #   | Criterio                                                                                 | Estado | Cómo se verifica                                                                                                            |
| --- | ---------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------- |
| 1   | No se puede activar un segundo programa en la misma sucursal                             | ✅     | Dominio (`programs.test.ts`), base (índice parcial único: pgTAP `040` e integración con la carrera) y e2e (`fase1.spec.ts`) |
| 2   | Sin pin confirmado: "Ubicación sin confirmar" y el aviso de cercanía no se puede activar | ✅     | Dominio (`location_not_confirmed`), e2e (badge, confirmación por teclado) y el editor deshabilita el aviso                  |
| 3   | Horarios con días cerrados y horario cortado; rangos superpuestos rechazados             | ✅     | Dominio, base (`EXCLUDE` con pgTAP) y e2e (superposición rechazada, 09–13 y 17–21, domingo cerrado)                         |
| 4   | Toda creación o edición aparece en el registro con antes y después                       | ✅     | e2e (cada acción en Actividad, con el detalle) y `test/activity-labels.test.ts` (toda acción auditada tiene su texto)       |
| 5   | La vista previa se actualiza en vivo y avisa si el contraste no cumple AA                | ✅     | e2e (`fase1.spec.ts`) y tests de contraste del dominio                                                                      |
| 6   | pgTAP de aislamiento entre comercios para las tablas nuevas                              | ✅     | `packages/db/supabase/tests/database/040_branches_programs.test.sql` (tablas y Storage)                                     |

Además: axe sin violaciones en las 7 pantallas nuevas en claro/oscuro y es/en, y en el celular las listas y formularios. Suite e2e completa: 73 tests en verde.

### Pendiente

- **Supabase de la nube:** aplicar la migración `20261215120000_branches_and_programs` (crea el bucket `brand-assets` y sus políticas) junto con las demás al desplegar.
- `ProgramUsage.hasCardsInProgress` responde siempre `false` hasta que exista la tabla `cards` (Fase 2). La regla ya está testeada en el dominio.
- Los archivos de imágenes reemplazadas quedan en Storage (no se borran): evita romper pases ya emitidos que apunten a la URL vieja. Se puede limpiar con una tarea más adelante.
- **De la revisión de código, abierto a propósito:**
  - archivar una sucursal y activar uno de sus programas **en el mismo instante** (dos pestañas) podría dejar un programa activo en una sucursal archivada. Es improbable con un solo usuario por comercio; se cierra con un bloqueo de la fila de la sucursal cuando haya empleados (§5.3);
  - la subida de imágenes ocurre dentro de la transacción de `authedAction` (hasta 1 MB a Storage). La búsqueda en el mapa ya corre fuera de la transacción.
- **Defensa en profundidad:** `branches` y `programs` dan `UPDATE` sobre toda la fila (RLS limita al propio comercio). Hoy no hay forma de usarlo porque la Data API está apagada; si alguna vez se enciende, pasar a permisos por columna como `businesses`.

### Supuestos tomados

- **Mapa y geocodificación gratis y sin cuentas:** Georef + OpenFreeMap en lugar de Mapbox, detrás del puerto `Geocoder` (ADR 0006, decisión del dueño del proyecto).
- **Horarios:**
  - sin rangos que crucen la medianoche: un bar de 20 a 2 se carga como 20:00–24:00 y 00:00–02:00 del día siguiente;
  - máximo 4 rangos por día.
- **Zonas horarias:** solo `America/Argentina/*`; por defecto, Buenos Aires.
- **Estados del programa:** `draft → active → archived` y `draft → archived`. `archived` es final: para reutilizar un programa se duplica.
- **Aviso de cercanía:** solo con la ubicación confirmada; se vuelve a comprobar al activar el programa.
- **Archivar una sucursal** archiva también sus borradores (nunca podrían activarse). Los programas de sucursales archivadas siguen visibles en Programas, en un grupo aparte.
- **Imágenes de marca:** en Storage solo se agregan archivos nuevos; nadie puede sobrescribirlos ni borrarlos.
- **Imágenes:** solo PNG (lo exige Apple Wallet), hasta 1 MB y 2000 px por lado, validado por los bytes del archivo. Bucket de lectura pública porque Google Wallet necesita URLs públicas.
- **Registro de actividad:** fechas y filtros en hora de Argentina (`America/Argentina/Buenos_Aires`), no en la del navegador.
- **Colores de marca:** son los valores iniciales de cada programa nuevo (texto blanco por defecto).

## Fase 2 — Alta de clientes y emisión de tarjetas

### Hecho

- **Datos:** `customers`, `cards`, `google_classes`, `google_objects`, `apple_passes` y `apple_registrations`, con RLS y pgTAP. El alta es anónima, con funciones `security definer` y sin `service_role` (ADR 0007). Una sola tarjeta en curso por cliente y sucursal; el email es único por sucursal.
- **Página pública de alta** `/unirse/{código}` (es y en):
  - formulario §2.7 con errores accesibles y la casilla de marketing desmarcada;
  - Turnstile verificado en el servidor, campo trampa, rate limit por IP (10 cada 10 min) y por email hasheado;
  - la misma respuesta para emails nuevos y repetidos;
  - aviso `<noscript>`; en computadora, un QR para abrirla en el celular.
- **Panel → Sucursal → Alta de clientes:** link con botón de copiar, QR en PNG y SVG y una página para imprimir.
- **Google Wallet** (`packages/wallet-google`):
  - clase por programa y objeto por tarjeta (`loyaltyPoints` "0/10", QR con `public_token`, `heroImage` = strip);
  - JWT "Save to Google Wallet" firmado en el request, sin llamar a Google;
  - publicador REST (insert; si ya existe, update).
- **Apple Wallet** (`packages/wallet-apple`):
  - `pass.json` `storeCard` validado con un schema, bundle con manifest SHA-1 y firma con passkit-generator detrás del flag (variables del certificado);
  - tokens por pase derivados con HMAC, guardados como hash y comparados en tiempo constante;
  - web service v1 completo (`/v1/devices…`, `/v1/passes…`, `/v1/log`);
  - descarga del pase con un link firmado que vence a los 10 minutos.
- **Imagen strip:** generada con sharp según los sellos y cacheada en Storage por diseño y cantidad.
- **Outbox → Inngest:**
  - `outbox-dispatch` corre cada minuto y también cuando el alta lo avisa; toma los eventos con `SKIP LOCKED`;
  - `wallet-sync-card` es idempotente por evento y reintenta 5 veces con backoff;
  - al fallar definitivamente escribe en `job_failures`.
- **Cambio de diseño de un programa activo:** el dispatcher procesa `ProgramDesignChanged`. Vuelve a publicar cada tarjeta de Google y marca como cambiados los pases de Apple, que se actualizan en el próximo chequeo del iPhone (el aviso inmediato llega con APNs).
- Al activar o editar un programa, se suben con la sesión del dueño la imagen strip vacía y el logo provisorio. Así el botón de Google del primer cliente no apunta a imágenes que todavía no existen.
- Revisión de código: `enroll_customer` arma el evento `CardIssued` en la base, sin aceptar payload ni fechas de quien lo llama (migración `20261216120000`); el límite por email se aplica después del captcha; el logo del pase prefiere el del diseño del programa; volver a agregar un pase en el iPhone deja de contarlo como borrado.
- ADR 0008: el JWT de Google no vence (la API no lo admite) y el token de Apple se deriva con HMAC.
- `ProgramUsage.hasCardsInProgress` ya consulta las tarjetas reales: la cantidad de sellos queda bloqueada si hay tarjetas en curso (pendiente de la Fase 1).
- Scrubbing: el scrubber ahora también tapa las fechas sueltas (fechas de nacimiento) en texto libre.

### Criterios de aceptación

| #   | Criterio                                                                                                                        | Estado | Cómo se verifica                                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | En un Android de prueba: escanear el QR, completar el formulario y tener la tarjeta en Google Wallet con el diseño del programa | ⏳     | Flujo completo en e2e (`fase2.spec.ts`, Android emulado: alta real, tarjeta y evento en la base, botón con JWT cuando Google está configurado). **Falta la prueba en tu teléfono**, que necesita el Issuer ID y la cuenta de servicio de Google Wallet. |
| 2   | Un segundo alta con el mismo email en la misma sucursal muestra el mismo mensaje y no crea otra tarjeta                         | ✅     | e2e (mismo texto, sin botón, 1 sola tarjeta), integración (`enrollment.test.ts`) y pgTAP `050`                                                                                                                                                          |
| 3   | `pass.json` valida contra el schema; web service: token inválido → 401, válido → 200, `If-Modified-Since` → 304                 | ✅     | Unitarios (`wallet-apple`), e2e `apple-web-service.spec.ts` (401/404/400/204) y `fase2.spec.ts` (pase real descargado: 200, luego 304)                                                                                                                  |
| 4   | 20 envíos seguidos desde la misma IP activan el rate limit                                                                      | ✅     | e2e contra Upstash real                                                                                                                                                                                                                                 |
| 5   | Ningún dato personal en logs ni en Sentry                                                                                       | ✅     | `test/enrollment-scrubbing.test.ts` (logger, Sentry y evento completo), además de `scrub.test.ts` y `sentry-options.test.ts`                                                                                                                            |
| 6   | La página de alta pasa axe y funciona sin JavaScript hasta el envío o muestra un aviso claro                                    | ✅     | e2e: axe en es/en y claro/oscuro, en el celular y en la computadora; aviso `<noscript>` sin JS; sin violaciones de CSP con Turnstile                                                                                                                    |

Suite e2e completa: 85 tests en verde.

### Pendiente

- **Credenciales que faltan (las cargás vos):**
  - **Google Wallet:** Issuer ID y clave de la cuenta de servicio, en `.env.local`, en Vercel y en los secretos de GitHub (`GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_SERVICE_ACCOUNT_KEY`).
  - Hasta que estén los secretos de GitHub, CI saltea el test de integración real de Google con un aviso. Cuando los cargues, vuelve a correr solo.
  - **Turnstile:** las claves reales del widget. Hoy `.env.local` tiene las claves de prueba de Cloudflare.
- **Supabase de la nube:** aplicar la migración `20261215180000_customers_and_cards` y cargar `SUPABASE_SECRET_KEY` en Vercel.
- **APNs** (avisar a los iPhone que su pase cambió): llega en la Fase 3, junto con los sellos, que es cuando los pases cambian. La firma ya está detrás del flag.
- La portada del programa y el ícono de sello todavía no se usan en los pases: la strip dibuja círculos. Queda para la Fase 3, junto con los sellos.
- En local, las URLs de las imágenes son `http://127.0.0.1` y Google podría rechazarlas; en la nube son HTTPS.
- El web service de Apple mantiene abierta la transacción mientras firma el pase. Es aceptable con el volumen actual; si crece, separar la lectura de la firma.

### Supuestos tomados

- **Email repetido:** el mismo texto para todos, pero solo el alta nueva muestra el botón de agregar (decisión del dueño del proyecto, aislada en `presentEnrollment`).
- **Link de alta:** `/unirse/{código}`, con un código aleatorio de 10 caracteres por sucursal. Sin programa activo, la página lo dice y no muestra el formulario.
- **Links de guardado de corta vida:** el JWT de Google y la descarga de Apple (10 minutos) se muestran una sola vez, en la respuesta del alta. El `public_token` nunca da acceso al pase.
- **Computadora:** no hay alta desde la computadora (no tiene wallet); se muestra el QR para seguir en el celular.
- **Apple en local:** `webServiceURL` acepta `http` solo para `localhost`; en cualquier otro dominio exige HTTPS.
- **Certificado de Apple:** se guarda como certificado y clave PEM en base64 (no `.p12`). La conversión está en la guía de rotación.
- **Privacidad y términos:** páginas con texto provisorio hasta tener el texto legal ([PENDIENTE], abogado).

## Cómo correr el proyecto en local

Requisitos: Node 24, pnpm 12, Docker Desktop, la CLI de Supabase y gitleaks.

```bash
pnpm install
cd packages/db && supabase start && cd ../..   # Postgres, Auth, Storage y Mailpit (http://127.0.0.1:54324)
pnpm --filter @fidelly/web dev                 # http://localhost:3000
pnpm dev:jobs                                  # Inngest Dev Server (http://localhost:8288): procesa el outbox y sincroniza las wallets
```

`apps/web/.env.local` se arma a partir de `.env.example` (los valores de Supabase local salen de `supabase status`).

Chequeos: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:rls && pnpm test:e2e`.

**Nota:** los e2e usan el rate limiter real (Upstash). Cada corrida usa su propio espacio de contadores (`RATE_LIMIT_NAMESPACE`, lo pone Playwright), así las corridas seguidas no se suman; dentro de una corrida los límites se aplican igual. Si la suite llega a superar 30 registros por corrida, hay que reutilizar cuentas entre tests.

**Windows: si `supabase start` falla con "ports are not available" en el puerto 54322**, es porque Windows reservó ese rango al arrancar (WinNAT/Hyper-V; se ve con `netsh interface ipv4 show excludedportrange protocol=tcp`). Se libera desde una PowerShell como administrador con `net stop winnat` y `net start winnat`.
