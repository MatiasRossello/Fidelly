# Estado del proyecto

Última actualización: 2026-12-17 · Fase 6 en la rama `feat/fase-6`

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

- **Supabase de la nube** (`fidelly`, sa-east-1): **apagar la Data API** (Settings → Data API; ADR 0002), aplicar la migración (`supabase db push`), cargar las plantillas de email (`packages/db/supabase/templates`), las URLs de redirección (`/auth/callback` y `/auth/confirm` del dominio real), la política de contraseñas, MFA TOTP y el proveedor Google. Hoy todo eso está solo en `config.jsonc` (local).
- **Vercel:** crear el proyecto, cargar las variables (incluidas `INNGEST_SIGNING_KEY`, `INNGEST_EVENT_KEY` y `SENTRY_AUTH_TOKEN`), activar Deployment Protection en las vistas previas y conectar la app de Inngest.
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
  - editor con vista previa en vivo (una sola, estilo iPhone, desde la primera tanda de mejoras) y aviso de contraste AA;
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

## Fase 3 — Escáner, sellos y canjes

### Hecho

- **Dominio:**
  - casos de uso `lookupCard`, `addStamp`, `redeemReward`, `adjustStamps` y `reissuePass`, con `Result` y errores tipados (`card_not_found`, `wrong_branch`, `card_not_active`, `reward_pending`, `too_soon` con los segundos que faltan, `no_reward`, `invalid_adjustment`);
  - eventos `StampAdded`, `RewardRedeemed` y `StampsAdjusted`;
  - el reinicio después del canje está aislado en `restartAfterRedeem` ([SUPUESTO] §2.3).
- **Datos** (migración `20261216150000_stamps_and_redemptions`):
  - tablas `stamp_events` (clave de idempotencia `UNIQUE` por comercio), `redemptions` (un canje por tarjeta y ciclo) y `pass_notifications` (solo `service_role`), y la columna `cards.last_stamp_at`;
  - el dueño solo puede cambiar `stamps`, `cycle`, `status` y `platform` de sus tarjetas (permiso por columna); `public_token` y `business_id` quedan fuera de su alcance;
  - triggers: `created_at` lo pone la base, `last_stamp_at` se actualiza al escanear y `apple_passes.updated_at` al cambiar el progreso;
  - la tarjeta se bloquea con `FOR UPDATE`, así que dos sellos simultáneos con claves distintas suman uno solo.
- **Sincronización:**
  - `StampAdded` y `RewardRedeemed` actualizan el pase con aviso; `StampsAdjusted` lo actualiza sin aviso;
  - Google: `notifyPreference: NOTIFY_ON_UPDATE` solo si el pase tuvo menos de 3 avisos en 24 h (contador con lock por tarjeta). Si se pasa del límite, actualiza sin avisar;
  - Apple: push vacío por APNs (HTTP/2 con el certificado del pase, detrás del flag). 410 o `BadDeviceToken` dan de baja el dispositivo; 429 y 5xx se reintentan;
  - un cambio de diseño ahora también avisa a los iPhone.
- **Escáner** (`/panel/escaner`), pensado para celular:
  - cámara con `BarcodeDetector` y fallback a `@zxing/browser`;
  - campo "Código de la tarjeta", para lectores USB, uso con teclado y los e2e;
  - selector de sucursal que se recuerda en el navegador;
  - resultado en `aria-live`, botones grandes "Sumar sello" y "Canjear premio" (este con confirmación) y mensajes claros para cada rechazo;
  - rate limit propio del mostrador (600 cada 10 min).
- **Clientes** (`/panel/clientes`): los 50 más recientes, con búsqueda por nombre o email y estados vacío y sin resultados.
- **Ficha del cliente** (`/panel/clientes/{id}`):
  - datos y consentimiento de marketing;
  - tarjeta: sellos, vuelta, estado, wallet y "la borró de su iPhone";
  - historial en la zona horaria de la sucursal;
  - ajuste manual con motivo obligatorio;
  - reemisión del pase.
- **Reemisión:**
  - el dueño elige Android o iPhone. La tarjeta y sus sellos se conservan; solo cambia la wallet;
  - el link (Google o la descarga firmada de Apple) se arma con la sesión del dueño y se guarda 10 minutos en Upstash detrás de un id aleatorio de 32 bytes;
  - el QR apunta a `/api/wallet/pass/{id}`, que solo redirige. Esa ruta pública no usa `service_role`. Si el link venció, va a `/pase/vencido`.
- **Auditoría:** `card.stamp`, `card.redeem`, `card.adjust` y `card.reissue`, con los valores de antes y después. "Tarjetas" se suma al filtro del registro de actividad.
- **Cada acción del mostrador** encola el procesamiento de la outbox después de responder (`after()`). Si Inngest no responde, lo levanta el cron de cada minuto.
- **Arreglo en el alta (Fase 2):**
  - Turnstile pasa a renderizado explícito;
  - con el implícito, si el script cargaba antes de la hidratación, React descartaba el widget y el formulario quedaba sin captcha;
  - se veía con carga alta (tests en paralelo o un celular lento).

### Criterios de aceptación

| #   | Criterio                                                                                     | Estado | Cómo se verifica                                                                                                                                                                                                                                                                      |
| --- | -------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Escaneo → "Sumar sello" → en segundos se actualiza la tarjeta en mi Android                  | ⏳     | Se verifica el sello hasta la outbox: e2e del escáner, más `wallet-functions.test.ts` (evento → sincronización con aviso) y `google-wallet.test.ts` (`notifyPreference`). **Falta la prueba en tu teléfono**, que necesita las credenciales de Google Wallet y el Inngest Dev Server. |
| 2   | Doble toque rápido = un solo sello                                                           | ✅     | e2e `fase3.spec.ts` (doble clic → 1 evento en la base), dominio (misma clave = respuesta repetida) e integración (claves distintas en paralelo → 1 sello)                                                                                                                             |
| 3   | Un sello antes del tiempo mínimo se rechaza con un mensaje claro                             | ✅     | e2e ("Ya sumó un sello hace poco. Vas a poder sumar otro en 10 minutos.") y dominio (`too_soon` con los segundos que faltan)                                                                                                                                                          |
| 4   | Una tarjeta de otra sucursal o de otro comercio se rechaza                                   | ✅     | e2e (otra sucursal → mensaje; otro comercio → "No encontramos esa tarjeta"), pgTAP `060` (otro comercio no lee ni sella) e integración                                                                                                                                                |
| 5   | Al completar → "premio disponible" → canje con confirmación → tarjeta en 0 y ciclo siguiente | ✅     | e2e (ajuste hasta 2/2, canje con diálogo, base: 0 sellos, ciclo 2, 1 canje) y dominio                                                                                                                                                                                                 |
| 6   | Si Google no responde, el sello queda guardado y la sincronización se reintenta              | ✅     | Integración `stamps.test.ts`: publicador que no responde → `wallet_unavailable`, se reintenta, al final queda en `job_failures` y el sello sigue guardado                                                                                                                             |
| 7   | Toda operación queda en la auditoría                                                         | ✅     | e2e (Actividad muestra sello, ajuste, canje y reemisión) y tests de `authedAction`                                                                                                                                                                                                    |

Además: axe en el escáner y la ficha en es/en, claro/oscuro, celular y computadora, sin violaciones de CSP. Suite e2e completa: 95 tests en verde (dos corridas seguidas).

### Pendiente

- **Credenciales** (siguen pendientes de la Fase 2): Google Wallet y las claves reales de Turnstile.
- **Supabase de la nube:** aplicar la migración `20261216150000_stamps_and_redemptions`, además de las de la Fase 2 si todavía no están.
- **Cámara en el iPhone:** Safari no tiene `BarcodeDetector`, así que usa zxing. Probalo en tu teléfono.
- **Aviso de Google:** lo decide Google y puede no aparecer aunque se mande. La actualización del pase sí llega.
- **APNs** se probó contra un servidor HTTP/2 local con certificado de cliente. El envío real espera la cuenta de Apple Developer.
- La portada del programa y el ícono de sello todavía no se usan en la strip, que dibuja círculos.
- ~~La tabla completa de clientes~~: hecha en la Fase 4.

### Supuestos tomados

- **Idempotencia:** la clave la genera el navegador por lectura; "Sumar" y "Canjear" la reutilizan hasta que salen bien. Una clave repetida devuelve la tarjeta tal como está, sin error.
- **Ajuste manual:** de −30 a +30 sellos, con motivo de 3 a 200 caracteres. El resultado queda entre 0 y la meta; no respeta el tiempo mínimo ni avisa al cliente. Si llega a la meta, pasa a "premio disponible".
- **Con el premio disponible** no se suman más sellos hasta canjearlo (`reward_pending`).
- **Reemisión con link guardado en Upstash** en vez de un token firmado con un secreto nuevo (`PASS_LINK_SECRET`, como decía el plan): el JWT de Google no entra en un QR legible y así no hace falta otro secreto. El link dura 10 minutos.
- **El ajuste manual y la reemisión** se hacen desde la ficha; el escáner solo suma y canjea.

## Fase 4 — Panel: resumen, clientes y analíticas

### Hecho

- **Base de datos** (migración `20261217120000_tags_erasure_insights`):
  - `tags` y `customer_tags`, con RLS. Los nombres son únicos por comercio sin importar mayúsculas, y una etiqueta solo se puede poner a clientes de su propio comercio.
  - **Borrado a pedido:** es el único cambio que el dueño puede hacerle a un cliente. Se borran todos los datos personales juntos (permisos por columna y un trigger), la base pone la fecha y el borrado no se puede deshacer.
  - **Agregaciones en Postgres:** `insights_summary`, `insights_series`, `insights_heatmap` e `insights_branches`. Son funciones `security invoker`, así que el RLS limita cada comercio a sus filas. Los días y las horas se cuentan en la zona horaria de la sucursal.
- **Dominio:** crear y borrar etiquetas y asignarlas; `eraseCustomer` anula todas las tarjetas y emite `CustomerErased`. Además: CSV que neutraliza fórmulas, filtros de la tabla leídos de la URL y períodos de los indicadores.
- **Tareas:** `CustomerErased` da de baja cada pase en la wallet (Apple `voided`, Google `INACTIVE`) sin notificar.
- **Resumen** (`/panel`):
  - clientes totales y nuevos, tarjetas instaladas (iPhone y Android), sellos dados (y aparte los ajustes manuales), premios canjeados, clientes activos en 30 días y tasa de regreso;
  - filtro por período (7 días, 30 días, 90 días o 12 meses) y por sucursal.
- **Clientes:**
  - tabla con búsqueda, filtros (sucursal, etiqueta, estado de la tarjeta, consentimiento), orden y paginación de a 25, todo resuelto en la base;
  - exportación CSV con los filtros aplicados (hasta 10.000 filas), con auditoría.
  - **Ficha:** se suman la aceptación de la política de privacidad, las etiquetas, la descarga de los datos del cliente (JSON, Ley 25.326) y el borrado con confirmación.
  - **Ajustes → Etiquetas:** crear y borrar etiquetas.
- **Analíticas** (`/panel/analiticas`):
  - pensada para quien no lee gráficos: cada bloque dice su respuesta en el título y la dibuja abajo;
  - tres números (sellos, clientes nuevos y premios) comparados con el período anterior; al tocar uno cambian el gráfico y el orden de las sucursales (si hay más de una);
  - un solo gráfico, por día, semana (90 días) o mes (12 meses), con el mejor momento destacado; se recorre con el mouse, el dedo o las flechas del teclado;
  - día y hora con más sellos, y cuántos clientes vuelven («7 de cada 10»).
- **Gráficos:** sin dependencias nuevas. Barras en el color `primary` (un solo tono, sin leyenda), con la más alta destacada. Ninguno depende solo del color, y funcionan en claro y oscuro.
- **Auditoría sin datos personales:** las entradas de `customer.erase`, `customer.export`, `customers.export` y `customer.tag` guardan qué pasó, no quién. Así sobreviven al borrado sin conservar datos de la persona. Por eso, de la búsqueda del CSV solo queda registrado si había una.
- **Arreglos de la CSP:**
  - el panel tiene su propia página 404, porque la de Next usa estilos inline;
  - los diálogos reciben el nonce, porque el bloqueo de scroll de Radix inyecta un `<style>`;
  - los gráficos no usan `<title>` dentro del SVG: React los transmite en un contenedor con `style`.
- **e2e:** un test de la Fase 2 agota a propósito el límite de altas por IP y en el CI bloqueaba las altas de la Fase 3. Ahora ese test usa su propia IP de documentación (`x-forwarded-for`).

### Criterios de aceptación

| Criterio                                                               | Estado | Evidencia                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Los indicadores coinciden con un set de datos semilla               | ✅     | Integración "counts a seeded business exactly" (valores exactos, filtro por sucursal, otro comercio ve 0) y e2e "Resumen shows the seeded numbers"                                                                             |
| 2. El CSV trae solo clientes propios, escapa fórmulas y queda auditado | ✅     | Unitarios (`=`, `+`, `-`, `@`, tab y CR), integración (otro comercio exporta 0) y e2e (archivo descargado con `'=HYPERLINK…` y la entrada en Actividad)                                                                        |
| 3. El borrado anonimiza, invalida el pase y mantiene los totales       | ✅     | Integración y e2e: nombre, email y fecha en null, tarjeta `voided`, evento `CustomerErased`, clientes totales sin cambios y auditoría sin el email; pgTAP: otro comercio no puede borrar, el dueño no puede editar ni deshacer |
| 4. Funciona en celular, tablet y computadora                           | ✅     | e2e con axe en 390, 820 y 1280 px, en claro y oscuro, es y en, sin desborde horizontal ni violaciones de la CSP                                                                                                                |

### Pendiente

- **Supabase de la nube:** aplicar la migración `20261217120000_tags_erasure_insights`.
- ~~El envío de campañas por etiqueta llega en la Fase 5~~: hecho en la Fase 5.

### Supuestos tomados

- **Definiciones de los indicadores**, todas en una sola función SQL para poder cambiarlas fácil:
  - **clientes totales:** incluye a los borrados, así el borrado no mueve las estadísticas;
  - **tarjetas instaladas:** tarjetas no anuladas, sin contar las borradas del iPhone;
  - **sellos dados:** solo los escaneos; los ajustes manuales se muestran aparte;
  - **clientes activos:** tarjetas con al menos un sello en los 30 días anteriores al fin del período;
  - **tasa de regreso:** de las tarjetas con algún sello en el período, el porcentaje que tiene dos o más.
- **Períodos:** ventanas móviles que terminan ahora. Para "todas las sucursales" se usa la zona horaria de Buenos Aires.
- **Límites:** hasta 100 etiquetas por comercio, de hasta 30 caracteres; el CSV llega hasta 10.000 filas.
- **Un cliente borrado** no aparece en la tabla y su ficha da 404. Su historial queda sin nombre.

## Fase 5 — Geolocalización, cumpleaños y campañas

### Hecho

- **Base de datos** (migración `20261218120000_birthdays_campaigns_proximity`, ADR 0010): `birthday_benefits`, `campaigns`, `campaign_deliveries` y `branch_presence`, con RLS y tests pgTAP. El canje del beneficio vale una sola vez; la fecha de la campaña la pone la base con la zona horaria de la sucursal.
- **Dominio:**
  - `isOpenAt` (horario cortado, días cerrados, cambio de día) sobre la hora local de la sucursal, con `Intl` y sin dependencias;
  - cumpleaños: otorgamiento a las 10:00 locales, 29/02 → 28/02 en años no bisiestos, vencimiento y canje desde el escáner;
  - campañas: mensaje de 1 a 150 caracteres, audiencia solo con consentimiento de marketing (y etiqueta opcional), una por sucursal por día;
  - cambios de presencia de cada sucursal (abrir o cerrar).
- **Pases:**
  - Google: `merchantLocations` en la clase solo con la sucursal abierta; mensajes con `addMessage` (`TEXT_AND_NOTIFY` o `TEXT` si no queda cupo); módulo de cumpleaños.
  - Apple: `locations` con el mismo criterio; campos de cumpleaños y de novedades con `changeMessage`.
- **Tareas (Inngest):** `proximity-hours` (cada 5 min), `birthday-benefits` (cada hora) y `campaign-deliver` (en lotes, idempotente); el outbox despacha los eventos nuevos.
- **Panel:**
  - **Campañas:** redacción con contador, vista previa en vivo (la notificación sobre la pantalla de inicio de un iPhone, con el mismo marco que Programas), conteo de destinatarios, confirmación, envío e historial con alcance; estados vacío y de error.
  - **Escáner:** muestra el beneficio de cumpleaños vigente y lo canjea con confirmación (`aria-live`).
  - **Ficha del cliente:** el beneficio vigente con su vencimiento.
  - **Actividad:** etiquetas para `campaign.send` y `card.birthday`, y filtro por campañas.
- **Arreglo de la CSP:** el nonce de los estilos que inyecta Radix queda fijo en el del documento; antes, un `router.refresh()` lo cambiaba y el diálogo siguiente se bloqueaba.

### Criterios de aceptación

| Criterio                                                                              | Estado | Evidencia                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Con la sucursal abierta, la clase de Google tiene la ubicación; al cerrar se quita | ✅     | Integración `proximity.test.ts` con reloj simulado (abierta 09:00, cerrada 18:00, comercio suspendido) y unitarios de `loyaltyClassOf` (abierta → `merchantLocations`, cerrada → vacío)                                                             |
| 2. El beneficio llega a las 10:00 de la sucursal; el 29/02 se resuelve bien           | ✅     | Unitarios con reloj simulado (09:59 no, 10:00 sí; 28/02/2027 incluye a los nacidos el 29/02) e integración `engagement.test.ts` (otorga una vez y se canjea una sola vez)                                                                           |
| 3. Una campaña no le llega a quien no dio consentimiento                              | ✅     | Integración (conteo y envío solo con consentimiento) y e2e (3 clientes, 1 sin consentimiento → "La reciben 2 clientes", 2 en la base)                                                                                                               |
| 4. La cuarta notificación del día a un pase de Google se envía sin notificar          | ✅     | Unitario en `sync-card-pass.test.ts`: con el cupo agotado, el mensaje sale como `TEXT`                                                                                                                                                              |
| 5. El sistema no pide ni guarda la ubicación del cliente                              | ✅     | Revisión de código (ninguna tabla ni endpoint recibe coordenadas del cliente) y e2e que baja los scripts de `/`, `/en`, el alta, privacidad y términos y verifica que no aparezcan `navigator.geolocation`, `getCurrentPosition` ni `watchPosition` |

Además: e2e de Campañas, Escáner y ficha con axe en 390, 820 y 1280 px, en claro y oscuro y en es y en, sin desborde ni violaciones de la CSP.

### Pendiente

- **Supabase de la nube:** aplicar las migraciones `20261216150000_stamps_and_redemptions`, `20261217120000_tags_erasure_insights` y `20261218120000_birthdays_campaigns_proximity`.
- **Inngest en producción:** sincronizar la app para que corran los crons nuevos.
- **Google Wallet real:** probar mensajes y ubicación en un Android de prueba cuando estén las credenciales.
- **Página de fallos de sincronización** para el superadmin: Fase 6.
- **e2e intermitentes de fases anteriores:** a veces axe mide el contraste en plena transición de colores (valores que no son de la paleta) y el test de accesibilidad de `panel.spec.ts` puede pasarse de los 30 s en corridas largas. No vienen de esta fase; conviene desactivar las transiciones en los e2e.

### Supuestos tomados

- Un beneficio vigente sigue canjeable aunque se archive su programa, hasta que vence.
- Una campaña sin destinatarios no se crea y no consume el cupo del día.
- El cambio de horario en Google se resuelve sincronizando cada pase (que actualiza la clase), no con un patch aparte por clase (ADR 0010).
- Los encabezados de los mensajes en el pase son fijos en español ("Novedades", "¡Feliz cumpleaños!"), porque el pase no sabe el idioma del cliente.

## Mejoras — primera tanda (pedidas después de la Fase 4)

### Hecho

- **Nueva sucursal:**
  - **Datos que ya no se piden:** la zona horaria y la provincia. Las sucursales nuevas quedan en Mendoza con `America/Argentina/Mendoza`. Las dos salen de `SERVICE_REGION` (dominio), junto con el centro del mapa.
  - **Ubicación automática:** el mapa está dentro del formulario y la ubicación se calcula sola mientras se escribe la dirección (1,2 s después de la última tecla).
    - Se busca con Georef, de lo más preciso a lo más general: calle y número, después el centro de la localidad.
    - Ya no hay campos de latitud y longitud.
  - **Ajustar el pin:**
    - se arrastra, o se hace clic en el punto exacto (WCAG 2.5.7);
    - si la ciudad está vacía, se completa con la localidad del punto (Georef `/ubicacion`);
    - durante 2 s, el cambio de dirección que eso provoca no vuelve a mover el pin;
    - si el dueño movió el pin mientras se buscaba la dirección, gana su pin.
  - **"Confirmar ubicación":** fija el pin, que ya no se puede mover. Editar la dirección lo libera.
  - El pin se guarda junto con el alta o la edición; ya no hay un paso aparte.
  - El botón de horarios dice "Agregar rango" (para lectores de pantalla sigue nombrando el día).
- **Mapa de sucursales:** el listado muestra todas las sucursales con ubicación confirmada en un mapa, con nombre y dirección en un popup, y un zoom que las abarca a todas.
- **Idioma:** el sitio abre siempre en español (`localeDetection: false`). "Datos del comercio" ya no ofrece elegir idioma.
- **Avisos visibles:**
  - el de "guardado" flota abajo de la pantalla durante 6 s;
  - un error de formulario es un recuadro marcado, se centra en pantalla y toma el foco;
  - si falta un campo, el formulario lleva al primero con problemas y le pone el foco.
- **Contraseña:** cada requisito se marca en vivo con ✓ o ✗ en el alta, la recuperación y el cambio de contraseña.
- **Rubro:** se elige al crear la cuenta, con email o con Google (onboarding). Va en la columna `businesses.category` (migración `20261218130000_business_category`, con check de valores y pgTAP).
- **Vista previa del programa:** una sola, con el estilo del iPhone y sin rótulo que lo aclare.
- **Barra lateral:** abajo aparecen el usuario (el nombre de Google o el email), Ajustes y Cerrar sesión.
- **Google:**
  - el botón lleva el logo;
  - si Supabase devuelve el código al inicio del sitio (pasa cuando la URL de vuelta no está en su lista permitida), el inicio lo manda a `/auth/callback`. Antes había que elegir la cuenta dos veces.
- **Confirmación del mail:** era obligatoria y lo sigue siendo (`enable_confirmations` en local; `register_business` exige el email confirmado). La pantalla de "Revisá tu email" ahora se destaca y muestra a qué dirección se mandó.

### Pendiente

- **Supabase de la nube:**
  - aplicar la migración `20261218130000_business_category`;
  - en Authentication → Sign In / Providers → Email, tener activado **Confirm email**;
  - en Authentication → URL Configuration, que la lista de URLs permitidas incluya `https://fidelly-fidelly.vercel.app/**` (y el dominio propio cuando funcione).
- **Mails en producción:** el envío que trae Supabase de fábrica manda muy pocos mails por hora. Hace falta un SMTP propio antes de abrir el registro al público.

### Supuestos tomados

- **Leaflet y Nominatim:** se usaron MapLibre, OpenFreeMap y Georef (stack del ADR 0006), con el mismo comportamiento que se pidió.
- **Mapa general:** sin consultas periódicas, porque las sucursales casi no cambian.
- **Al mover el pin solo se completa la ciudad:** Georef no devuelve la calle de un punto, solo la localidad. Por eso la regla de "conservar el número si la calle es la misma" no aplica.
- **Rubros:** cafetería, restaurante, panadería, heladería, peluquería o barbería, estética, indumentaria, almacén y otro. Los comercios creados antes quedan sin rubro.
- **Sucursales que ya existían:** conservan su provincia y su zona horaria.

## Fase 6 — Superadmin y landing pública

### Hecho

- **Base de datos** (migración `20261220120000_platform_admin`, ADR 0012):
  - funciones `security definer` para el superadmin: métricas globales, lista y ficha de comercios, cambio de estado y resolución de fallos. Todas empiezan con `private.require_platform_admin()` (2FA y fila en `platform_admins`) y no devuelven datos personales de clientes;
  - **suspensión en la base:** un trigger rechaza (`FL003`) sellos, canjes, campañas y el canje del beneficio de cumpleaños de un comercio suspendido;
  - `signup_branch` avisa si la sucursal está disponible (`available`).
- **Dominio:** casos de uso `setBusinessStatus` (con motivo obligatorio) y `retryJobFailure` (solo `wallet/sync-card` y `campaign/deliver`, que se pueden repetir sin duplicar), más el puerto `PlatformAdminRepository`.
- **Server actions:**
  - cuarto envoltorio `adminAction`: aal2, superadmin comprobado en la transacción, rate limit, Zod y auditoría con `actor_kind = platform_admin`. Actualizados CLAUDE.md §6.1 y el lint;
  - `authedAction` corta con `business_suspended` cuando el comercio está suspendido.
- **Suspensión en la app:**
  - el panel redirige a `/suspendido`;
  - el login con contraseña se rechaza con "Tu cuenta está suspendida";
  - la página de alta muestra un mensaje neutro, sin formulario.
- **Panel de superadmin** (`/admin`, solo con 2FA):
  - **Resumen:** métricas globales;
  - **Comercios:** búsqueda, filtro por estado y paginación;
  - **Ficha de un comercio:** sucursales, suspender o reactivar con motivo, y actividad reciente;
  - **Fallos:** abiertos o resueltos, con reintento;
  - **Actividad global:** con filtros, sin los valores de antes y después.
  - No existe "entrar como" un comercio.
- **Landing y SEO:**
  - privacidad y términos pasan a borradores por secciones con marcadores "[A revisar por un abogado]";
  - `robots.txt` excluye el panel, el superadmin, las pantallas de acceso, el alta, los pases y las API;
  - `noindex` en los layouts del panel, del superadmin y de autenticación;
  - canonical, sitemap y Open Graph con el dominio fidelly.com.ar (PR #24).

### Criterios de aceptación

| Criterio                                                                                                | Estado              | Evidencia                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Un dueño no puede acceder a rutas de superadmin                                                      | ✅                  | pgTAP `100_platform_admin` (un dueño, y un superadmin sin 2FA, reciben `42501` en cada función `admin_*`). e2e: sin 2FA, `/admin/*` lleva a `/seguridad`; con 2FA pero sin ser superadmin, da 404 (`auth.spec.ts`)                                                                                                                                                                                                       |
| 2. Un comercio suspendido no puede iniciar sesión ni sumar sellos, y sus clientes ven un mensaje neutro | ✅                  | pgTAP (sellos y campañas rechazados con `FL003`, reactivación). e2e `fase6.spec.ts`: el escáner redirige a `/suspendido`, el login se rechaza, `/unirse` muestra "no está disponible por ahora" sin formulario, y al reactivar vuelve todo                                                                                                                                                                               |
| 3. Lighthouse de 90 o más en las cuatro categorías                                                      | ✅ con una salvedad | Producción (fidelly.com.ar), celular: 97 / 100 / 100 / 92; computadora: 100 / 100 / 100 / 92. En local, computadora: 98–99 / 100 / 100 / 100. Celular con frenado real (DevTools): 96. Celular con la simulación (_lantern_): 85; la LCP real es de 172 ms, pero la simulación penaliza la intro de marca. El SEO de 92 en producción es por el `canonical`, que apunta a `*.vercel.app` hasta redesplegar con el PR #24 |

Además:

- e2e del superadmin con axe en 390, 820 y 1280 px, en claro y oscuro;
- reintento de un fallo contra un stub de Inngest;
- auditoría de la suspensión con el motivo.

### Pendiente

- **Supabase de la nube:** aplicar la migración `20261220120000_platform_admin`.
- **Vercel:** `NEXT_PUBLIC_APP_URL=https://fidelly.com.ar` en producción y redesplegar; en Supabase Auth, el Site URL con el dominio nuevo.
- **Crear el superadmin de producción.** Requiere el 2FA activado en esa cuenta:
  ```sql
  insert into public.platform_admins (user_id)
  select id from auth.users where email = '<email del operador>';
  ```
- **Textos legales:** revisarlos con un abogado (los marcadores indican qué falta).

### Supuestos tomados

- Los pases que ya están en las wallets no se tocan al suspender: siguen visibles, pero no suman sellos (ADR 0012).
- Un superadmin que además es dueño de un comercio usa `/panel` como dueño y `/admin` como operador; las dos áreas están separadas.
- La actividad global no muestra los valores de antes y después, porque pueden tener datos personales de clientes.

## SEO de la landing (rama `feat/seo`)

### Hecho

- **Páginas por rubro** (`/para/<rubro>`, en es y en): cafeterías, peluquerías y barberías, restaurantes y heladerías, y tiendas y lavaderos. Cada una tiene un título propio con palabras clave, beneficios, un ejemplo de programa, "Cómo funciona", preguntas frecuentes propias y enlaces a los otros rubros. El catálogo está en `src/lib/industries.ts`.
- **Home:**
  - título y descripción apuntados a "tarjeta de fidelización digital" y "tarjeta de sellos";
  - una sección nueva "Para tu rubro";
  - una columna "Rubros" en el footer.
- **Datos estructurados (JSON-LD):** `Organization`, `WebSite`, `SoftwareApplication` y `FAQPage` en la home; `BreadcrumbList` y `FAQPage` en cada rubro.
- **Imagen para compartir** generada por página, a 1200×630, con la fuente de marca (`assets/fonts`, licencia OFL). El proxy ya no intercepta `opengraph-image`, así que se sirve sin redirección.
- **Hreflang y sitemap:**
  - hreflang con `x-default` y `og:locale:alternate`;
  - sitemap con las 10 páginas y sus alternativas de idioma.
- **Navegación:** desde una página de rubro, los enlaces del navbar y del footer llevan a las secciones de la home.
- **Guía:** `docs/seo.md`, con Search Console paso a paso y las acciones fuera del código.

### Verificación

- **e2e `seo.spec.ts`:** páginas en los dos idiomas, 404 para un rubro inexistente, JSON-LD, imagen de 1200×630, sitemap, robots, axe en 3 anchos y en claro y oscuro, y sin violaciones de la CSP.
- **Suite e2e completa:** 126 tests pasaron y ninguno falló.
- **Lighthouse local** (celular con frenado real / computadora):

  | Página | Celular                | Computadora             |
  | ------ | ---------------------- | ----------------------- |
  | Home   | 95 / 100 / 96 / 100    | 99 / 100 / 96 / 100     |
  | Rubros | 98–99 / 100 / 96 / 100 | 99–100 / 100 / 96 / 100 |

  El 96 en buenas prácticas es por un 429 de Sentry: las corridas locales de hoy agotaron su límite. En producción esa categoría da 100.

### Pendiente

- **Verificar fidelly.com.ar en Search Console** (registro TXT) y enviar el sitemap (`docs/seo.md`).
- **Acciones fuera del código** (perfil de empresa de Google, enlaces, directorios).

### Supuestos tomados

- Los slugs de los rubros quedan en español también bajo `/en`.
- El `alt` de las imágenes para compartir es fijo en español: Next arma los datos de la imagen sin el idioma.

## Mejoras — segunda tanda: programas (rama `programas-2`)

### Hecho

- **Premios parciales:** hasta 5 por programa, en casilleros intermedios. Se cargan tocando un casillero de la vista previa (o desde la lista del editor), con un diálogo para escribir, cambiar o quitar el premio. Los casilleros con premio se ven en amarillo suave. El Escáner avisa "¡Premio parcial!" en el sello que lo alcanza y muestra el próximo premio. Los pases de Apple y Google los listan, y la tira de Apple marca los pendientes (ADR 0011).
- **Cumpleaños del comercio:** salió de los programas. Ahora está en Ajustes → Comercio, con un acceso desde Clientes. La migración `20261219120000_partial_rewards` copió el valor del programa activo de cada comercio.
- **Íconos:** 20 ilustraciones a color propias. El selector se abre recién al tocar el ícono actual.
- **Términos:** los programas nuevos empiezan con un texto genérico; en el editor se ven como texto y se abren al tocarlos.
- **Programas más prolijos:** el editor está dividido en tarjetas (Datos, Premios, Diseño, Cercanía, Reglas) y la vista previa va en un panel fijo. La lista muestra cada programa con sus colores, su ícono y cuántos premios parciales tiene.

### Supuestos

- [SUPUESTO] Los premios parciales se entregan en el mostrador cuando el Escáner avisa; no tienen un canje registrado aparte.
- [SUPUESTO] El beneficio de cumpleaños es uno solo por comercio, igual para todas las sucursales.

## Mejoras — estilo "Del logo" (rama `feat/logo-style`, ADR 0014)

### Hecho

- **Estilo "Del logo":** si el comercio tiene logo, se leen sus colores y se arma la tarjeta: el fondo con el color principal (con contraste AA) y la franja de sellos con un degradé hacia el segundo color. Es la opción por defecto de los programas nuevos.
- **Degradé en la franja de sellos** (strip de Apple y hero de Google), con migración `20261222120000_program_gradient.sql`. En "Personalizado" se puede activar el degradé y elegir sus dos colores.
- **Vista previa:** muestra la franja con el degradé.

### Supuestos

- Los programas existentes no cambian de estilo (decisión del usuario).
- Wallets: el fondo sigue siendo un solo color, porque Apple y Google no admiten degradé; el degradé va en la franja de sellos.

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

## Ajustes de la landing y aprobación de cuentas (2026-12-23)

- Las funciones de la landing se eligen tocándolas; la sección ya no fija el scroll, que además cortaba los enlaces de la barra al cruzarla.
- Precios: se quitó el aviso de que los planes se están definiendo.
- Los comercios nuevos quedan pendientes hasta que el superadmin los activa (ADR 0015). Los existentes siguen activos.
- Las migraciones `20261223120000` y `20261223120100` están aplicadas en producción.
- Se quitaron de los textos legales publicados las notas «[A revisar por un abogado]». Siguen pendientes de definir con un abogado: datos de contacto del responsable y rol de Fidelly; proveedores de infraestructura y su ubicación; plazos de conservación de respaldos y registros; leyenda obligatoria de la AAIP; causas y procedimiento por uso indebido; condiciones comerciales para comercios; límites de responsabilidad y jurisdicción.
