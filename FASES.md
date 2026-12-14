# FASES.md — Plan de construcción de Fidelly

> Las reglas de producto, arquitectura y seguridad están en `CLAUDE.md`. Este archivo define **qué se construye en cada fase** y **cómo se valida**.
> Se construye una fase por vez. No empieces la siguiente hasta que la actual cumpla todos sus criterios de aceptación y yo la apruebe.

---

## Prompt para iniciar cada fase

Copiá esto en Claude Code y cambiá el número de fase:

```
Leé CLAUDE.md y la sección "Fase N" de FASES.md completos.
Entrá en modo plan y proponé:
1. Lista de tareas en orden, cada una verificable por separado.
2. Archivos y paquetes que vas a crear o modificar.
3. Migraciones de base de datos y políticas RLS nuevas.
4. Dependencias nuevas (justificadas; solo las de la tabla de stack salvo que me preguntes).
5. Riesgos, dudas y cualquier punto donde CLAUDE.md sea ambiguo o choque con la documentación oficial actual.
No escribas código hasta que apruebe el plan.
Al terminar cada tarea, corré los chequeos de la "Definición de terminado".
Al terminar la fase, verificá uno por uno los criterios de aceptación, mostrame el resultado y actualizá docs/ESTADO.md.
```

---

## Fase 0 — Fundaciones y seguridad base

**Objetivo:** un esqueleto seguro y de calidad sobre el que se construye todo lo demás. Al terminar no hay funcionalidades de negocio, pero sí todas las barreras.

**Alcance**
- Monorepo pnpm + Turborepo con la estructura de `CLAUDE.md` §4.1 (los paquetes pueden estar vacíos, pero con su `package.json`, tsconfig y tests de ejemplo).
- TypeScript `strict` compartido; ESLint con reglas de límites entre capas (§4.2) y `no-explicit-any`; Prettier.
- Husky + lint-staged + **gitleaks** en el pre-commit.
- Validación de variables de entorno al arrancar y `.env.example` completo.
- Supabase local (CLI) + Drizzle + primera migración: `businesses`, `business_members`, `platform_admins`, `audit_log`, `outbox_events`, `job_failures`, con **RLS** y tests **pgTAP**.
- Supabase Auth con `@supabase/ssr`: registro con email verificado, login, logout, recuperación de contraseña, Google OAuth, 2FA TOTP (opcional para dueños, obligatorio para superadmin) y rate limit de login (Upstash).
- Registro self-service: crea el `business` y la membresía `owner` en una transacción.
- Envoltorio `authedAction` (§6.1) y envoltorio de route handlers públicos.
- `AuditLogger` funcionando y usado por el envoltorio.
- Cabeceras de seguridad (§6.6): CSP con nonces, HSTS, etc.
- next-intl (es y en), next-themes, shadcn/ui, layout base accesible del panel (barra lateral en computadora, navegación inferior o menú en celular) con las secciones vacías.
- Inngest conectado (una tarea de ejemplo) con verificación de firma.
- Sentry con scrubbing de datos personales.
- CI (GitHub Actions): lint, typecheck, tests unitarios, pgTAP, `pnpm audit`, CodeQL o Semgrep, gitleaks. Renovate o Dependabot.
- `docs/adr/0001-arquitectura-monolito-modular.md`, `docs/ESTADO.md`, `docs/security/rotacion-de-secretos.md`.

**Criterios de aceptación**
- [ ] Un import de `next` dentro de `packages/domain` hace fallar el lint.
- [ ] Un commit con una clave falsa de AWS es bloqueado por gitleaks.
- [ ] El build falla si falta una variable de entorno obligatoria.
- [ ] Me puedo registrar, verificar el email, iniciar sesión con contraseña y con Google, y activar 2FA.
- [ ] Un test pgTAP prueba que el usuario del comercio A no puede leer el `business` ni el `audit_log` del comercio B.
- [ ] Un test e2e confirma que una server action sin sesión devuelve error y no toca la base.
- [ ] Las cabeceras de seguridad aparecen en las respuestas (test automatizado).
- [ ] El panel vacío funciona con teclado, en claro y oscuro, en es y en, y pasa axe sin violaciones.
- [ ] El CI corre completo en verde en un PR.

---

## Fase 1 — Sucursales, ajustes y programas

**Objetivo:** el dueño deja su comercio listo para operar.

**Alcance**
- **Ajustes del comercio:** nombre comercial, logo (Supabase Storage con validación de tipo y tamaño), colores de marca, idioma, datos de contacto.
- **Sucursales:** CRUD, dirección con geocodificación (puerto `Geocoder` + Mapbox), **confirmación o ajuste del pin en el mapa** (MapLibre), zona horaria y horarios de atención por día con varios rangos.
- **Programas de sellos:** CRUD con estados `draft`, `active` y `archived`; la regla de "un activo por sucursal" se garantiza en la base (índice parcial único) y en el dominio. Duplicar programa.
- **Editor de diseño de la tarjeta** con vista previa en vivo estilo iPhone y estilo Android (vista previa visual en la web, todavía sin wallet real).
- Campos de cercanía y de cumpleaños (se guardan; se usan en la Fase 5).
- Regla: la cantidad de sellos no se puede editar si hay tarjetas en curso (testeado en el dominio, aunque todavía no existan tarjetas).
- **Registro de actividad** en Ajustes: lista paginada y filtrable de la auditoría.

**Criterios de aceptación**
- [ ] No se puede activar un segundo programa en la misma sucursal (tests en el dominio y en la base).
- [ ] Sin pin confirmado, la sucursal muestra "Ubicación sin confirmar" y el aviso de cercanía no se puede activar.
- [ ] Los horarios aceptan días cerrados y horario cortado, y rechazan rangos superpuestos.
- [ ] Toda creación o edición aparece en el registro de actividad con valores antes y después.
- [ ] La vista previa de la tarjeta se actualiza en vivo y respeta el contraste AA (con advertencia si los colores elegidos no lo cumplen).
- [ ] Tests pgTAP de aislamiento entre comercios para las tablas nuevas.

---

## Fase 2 — Alta de clientes y emisión de tarjetas

**Objetivo:** un cliente escanea el QR del local y termina con la tarjeta en su wallet.

**Alcance**
- Por sucursal: **link público y QR descargable** (PNG y SVG) en el panel, también imprimible.
- **Página pública de alta** (es y en, responsive, accesible): formulario (§2.7), Turnstile, honeypot, rate limit, respuesta idéntica para emails nuevos y existentes.
- Detección de plataforma y botón correspondiente (§2.7).
- **Google Wallet (modo demo):** crear o actualizar la LoyaltyClass del programa, crear la LoyaltyObject y generar el JWT de "Save to Google Wallet". Probar en mi Android como usuario de prueba.
- **Apple Wallet:** adaptador completo (§4.4) y web service implementados y testeados. La firma y APNs, detrás de un feature flag (sin certificado → "Apple Wallet disponible pronto").
- Imagen *strip* de progreso de sellos para Apple, generada en el servidor y cacheada.
- QR del pase con `public_token`.
- Outbox + tarea `sync-wallet` idempotente con reintentos; los fallos van a `job_failures`.

**Criterios de aceptación**
- [ ] En un Android de prueba: escaneo el QR del local, completo el formulario y la tarjeta queda en Google Wallet con el diseño del programa.
- [ ] Un segundo alta con el mismo email en la misma sucursal muestra el mismo mensaje y no crea otra tarjeta.
- [ ] El `pass.json` generado valida contra el schema; tests del web service de Apple: token inválido → 401, token válido → 200, `If-Modified-Since` → 304.
- [ ] Con 20 envíos seguidos desde la misma IP se activa el rate limit.
- [ ] Ningún dato personal aparece en logs ni en Sentry (test de scrubbing).
- [ ] La página de alta pasa axe sin violaciones y funciona sin JavaScript hasta el envío o, si no, muestra un aviso claro.

---

## Fase 3 — Escáner, sellos y canjes

**Objetivo:** la operación diaria en el mostrador.

**Alcance**
- **Pantalla Escáner** pensada para celular: cámara (`BarcodeDetector` con fallback a zxing), selector de sucursal si hay varias y resultado accesible (`aria-live`).
- Casos de uso `AddStamp`, `RedeemReward` y `AdjustStamps` (manual, con motivo), con idempotencia, tiempo mínimo entre sellos y validación de pertenencia a la sucursal.
- Reinicio de la tarjeta después del canje (`cycle + 1`) según §2.3, aislado en una sola función.
- Eventos de dominio → outbox → actualización de los pases en Google (y en Apple cuando esté el flag), con notificación al sumar sello ("Tenés 7 de 10 sellos") respetando el contador de 3 cada 24 h de Google.
- Registro y baja de dispositivos de Apple; marca de "tarjeta borrada de la wallet".
- **Ficha del cliente** (versión inicial): datos, tarjeta, historial, ajuste manual y **reemisión del pase** (QR en pantalla).

**Criterios de aceptación**
- [ ] Escaneo → "Sumar sello" → en segundos se actualiza la tarjeta en mi Android.
- [ ] Doble toque rápido = un solo sello (test e2e).
- [ ] Un sello antes del tiempo mínimo se rechaza con un mensaje claro.
- [ ] Una tarjeta de otra sucursal o de otro comercio se rechaza (test e2e y pgTAP).
- [ ] Al completar → "premio disponible" → canje con confirmación → tarjeta en 0 y ciclo siguiente.
- [ ] Si Google no responde, el sello queda guardado igual y la sincronización se reintenta (test con el adaptador simulado).
- [ ] Toda operación queda en la auditoría.

---

## Fase 4 — Panel: resumen, clientes y analíticas

**Objetivo:** que el dueño entienda su negocio.

**Alcance**
- **Resumen** con los indicadores de `CLAUDE.md` §7.1, filtro por período y sucursal.
- **Clientes:** tabla completa (búsqueda, filtros, orden, paginación del lado del servidor), etiquetas, exportación CSV (con auditoría de la exportación), ficha completa, **borrado a pedido** (§2.7) y exportación de los datos de un cliente.
- **Analíticas básicas** (§7.3). Las consultas de agregación se hacen en Postgres (vistas o funciones con RLS), no en memoria.
- Gráficos accesibles: tabla equivalente disponible, colores que funcionan en claro y oscuro, no depender solo del color.

**Criterios de aceptación**
- [ ] Los indicadores coinciden con un set de datos semilla de resultados conocidos (test).
- [ ] La exportación CSV solo trae clientes del propio comercio, no permite inyección de fórmulas (escapa `=`, `+`, `-`, `@`) y queda auditada.
- [ ] El borrado de un cliente elimina o anonimiza sus datos, invalida su pase y mantiene las estadísticas totales.
- [ ] Las pantallas funcionan bien en celular, tablet y computadora (tests de Playwright en 3 tamaños).

---

## Fase 5 — Geolocalización, cumpleaños y campañas

**Objetivo:** las funciones que traen al cliente de vuelta.

**Alcance**
- **Cercanía:** ubicación de la sucursal en los pases (Apple `locations` + `relevantText`; Google `merchantLocations` en la clase).
- **Solo en horario de atención:** tarea programada que agrega o quita la ubicación al abrir y al cerrar, según los horarios y la zona horaria de cada sucursal. En Google, un patch por clase; en Apple, una actualización silenciosa por pase en lotes.
- **Cumpleaños:** tarea diaria según §2.4, beneficio visible en el pase y canjeable una sola vez desde el escáner.
- **Campañas:** redacción, vista previa, conteo de destinatarios (solo con consentimiento), envío en lotes, límite diario e historial. Respeta el contador de notificaciones de Google.
- Página de estado para el superadmin con los fallos de sincronización (puede quedar para la Fase 6, ver más abajo).

**Criterios de aceptación**
- [ ] Con la sucursal abierta, la clase de Google tiene la ubicación; al cerrar se quita (test con reloj simulado).
- [ ] Un cliente que cumple años recibe el beneficio a las 10:00 de su sucursal; el 29/02 se resuelve bien en un año no bisiesto (tests con reloj simulado).
- [ ] Una campaña no le llega a quien no dio consentimiento.
- [ ] La cuarta notificación del día a un mismo pase de Google se envía sin notificar (test).
- [ ] El sistema no pide ni guarda la ubicación del cliente en ningún flujo (revisión de código y test de que no existe `navigator.geolocation` en el bundle de las páginas públicas).

---

## Fase 6 — Superadmin y landing pública

**Objetivo:** operar la plataforma y mostrar el producto.

**Alcance**
- **Panel de superadmin** (ruta aparte, 2FA obligatorio): lista de comercios y sucursales, métricas globales, suspender o reactivar un comercio, fallos de sincronización con reintento manual y registro de actividad global. **Sin "entrar como"** un comercio.
- **Landing pública** (es y en): propuesta de valor, cómo funciona, funciones, sección de precios con marcador **[PENDIENTE]**, preguntas frecuentes, registro, política de privacidad y términos (borradores con marcadores para revisión legal).
- SEO básico: metadatos, Open Graph, sitemap y robots (el panel con `noindex`).

**Criterios de aceptación**
- [ ] Un dueño no puede acceder a rutas de superadmin (test e2e y pgTAP).
- [ ] Un comercio suspendido no puede iniciar sesión ni sumar sellos, y sus clientes ven un mensaje neutro en la página de alta.
- [ ] La landing obtiene Lighthouse 90 o más en rendimiento, accesibilidad, buenas prácticas y SEO.

---

## Fase 7 — Endurecimiento previo al lanzamiento

**Objetivo:** dejar la plataforma lista para clientes reales.

**Alcance**
- Revisión completa contra **OWASP ASVS nivel 2**, con el resultado en `docs/security/asvs-checklist.md`.
- Escaneo con **OWASP ZAP** contra la vista previa y corrección de hallazgos.
- Pruebas de carga livianas sobre el alta y el escáner (20 comercios, picos realistas).
- Revisión de índices y de consultas lentas en Postgres.
- Manual de operación: rotación de secretos, restauración de respaldos, cómo activar Apple cuando exista la cuenta y cómo pasar Google a modo publicado.
- Checklist de activación de Apple Wallet: Pass Type ID, certificado, variables de entorno, activar el flag, prueba en un iPhone real.

**Criterios de aceptación**
- [ ] Ningún hallazgo alto o crítico abierto en ZAP, CodeQL o Semgrep, ni en `pnpm audit`.
- [ ] El checklist ASVS está completo, con las justificaciones de lo que no aplica.
- [ ] Los manuales existen y un tercero puede seguirlos.

---

## Después del MVP (no implementar todavía)

Planes y cobros por sucursal · antifraude avanzado · empleados y roles · emails · tarjeta web de respaldo · app nativa · beacons · otros tipos de programa · API pública e integraciones con sistemas de caja.
