# Rotación de secretos

Cómo cambiar cada secreto sin cortar el servicio (`CLAUDE.md` §6.7). Regla general:

1. Generá el valor nuevo en el proveedor **sin revocar** el anterior.
2. Cargalo en **Vercel** (Settings → Environment Variables, en cada entorno que lo use) y, si corresponde, en los **secretos de GitHub Actions** y en tu `.env.local`.
3. Redesplegá (las variables de Vercel se leen en el build y al arrancar).
4. Verificá que funciona (ver cada caso).
5. Recién entonces **revocá** el valor anterior en el proveedor.
6. Anotá la fecha en la tabla de abajo.

**Si un secreto se filtró** (apareció en un commit, un log o un mensaje): revocá primero y rotá después, aunque haya un corte. Revisá en los logs del proveedor si hubo uso indebido. gitleaks bloquea los commits con secretos; si algo llegó al historial, rotar es obligatorio: reescribir el historial no alcanza.

Nunca pongas un secreto en una variable `NEXT_PUBLIC_*`: esas se incrustan en el código del navegador.

---

## Supabase

| Secreto                                                   | Dónde                                                                                                                  | Cómo rotarlo                                                                                                                                                               |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clave publicable (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | Vercel, `.env.local`                                                                                                   | No es secreta (la protege RLS), pero se puede rotar: Dashboard → Project Settings → API Keys → crear una nueva publishable key, desplegar y borrar la vieja.               |
| Clave secreta (`sb_secret_…`, saltea RLS)                 | Vercel (`SUPABASE_SECRET_KEY`), `.env.local`; la usan las tareas en segundo plano para subir las imágenes de los pases | API Keys → crear una secret key nueva, desplegar, borrar la anterior. Revisar los logs de la API por accesos con la clave vieja.                                           |
| Contraseña de la base (`DATABASE_URL`)                    | Vercel, secretos de CI si apuntan a la nube                                                                            | Project Settings → Database → Reset database password. **Corta las conexiones existentes**: hacelo en un horario de poco uso y actualizá `DATABASE_URL` enseguida.         |
| Firma de JWT                                              | Supabase                                                                                                               | Project Settings → JWT Keys → rotar a una clave nueva (asimétrica). Las sesiones activas siguen valiendo hasta que vencen; para cerrarlas todas, revocá la clave anterior. |

Verificación: iniciar sesión en el panel y renombrar el comercio (usa RLS y escribe en la auditoría).

## Google OAuth (login con Google)

| Secreto       | Dónde                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Client secret | Supabase de la nube (Authentication → Providers → Google), `packages/db/supabase/.env` en local, secretos de GitHub (`SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`) |

Google Cloud Console → APIs & Services → Credentials → el OAuth client → **Add secret** (permite dos secretos a la vez). Cargá el nuevo en Supabase, probá "Continuar con Google", y después deshabilitá y borrá el anterior.

## Upstash Redis (rate limit)

| Secreto                    | Dónde                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `UPSTASH_REDIS_REST_TOKEN` | Vercel, `.env.local`, secretos de GitHub (`CI_UPSTASH_REDIS_REST_TOKEN`; hoy la misma base que desarrollo) |

Console de Upstash → la base → **Reset password/token**. El token anterior deja de funcionar al instante: cargá el nuevo en Vercel y redesplegá inmediatamente. Sin token, el login y el registro fallan (no hay modo sin rate limit, a propósito).

Verificación: iniciar sesión; cinco intentos fallidos seguidos con el mismo email tienen que devolver "Demasiados intentos".

## Sentry

| Secreto                                     | Dónde                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------ |
| DSN (`NEXT_PUBLIC_SENTRY_DSN`)              | Vercel, `.env.local`, variable de GitHub (`vars.NEXT_PUBLIC_SENTRY_DSN`) |
| `SENTRY_AUTH_TOKEN` (subida de source maps) | Solo Vercel                                                              |

- **DSN:** es público por diseño (va al navegador). Si recibe eventos basura, Project Settings → Client Keys → crear una clave nueva, desplegar y deshabilitar la anterior.
- **Auth token:** Settings → Auth Tokens → crear uno nuevo con el alcance mínimo (subir source maps/releases), cargarlo en Vercel y revocar el anterior.

Verificación: un error de prueba aparece en Sentry con los datos personales redactados.

## Inngest

| Secreto               | Dónde  |
| --------------------- | ------ |
| `INNGEST_SIGNING_KEY` | Vercel |
| `INNGEST_EVENT_KEY`   | Vercel |

- **Signing key:** Inngest → Manage → Signing Key → **Rotate key**. Inngest ofrece una clave nueva mientras la anterior sigue activa. Cargá la nueva como `INNGEST_SIGNING_KEY` y la anterior como `INNGEST_SIGNING_KEY_FALLBACK`, desplegá, confirmá la rotación en Inngest y después borrá la variable de respaldo.
- **Event key:** Manage → Event Keys → crear una nueva, desplegar y borrar la anterior.

En local no hay claves: se usa el Dev Server con `INNGEST_DEV=1` (`pnpm dev:jobs`).

Verificación: el endpoint `/api/inngest` aparece sincronizado en Inngest y la tarea `system/ping` termina en `Completed`.

## Cloudflare Turnstile (captcha del alta de clientes)

| Secreto                          | Dónde                          |
| -------------------------------- | ------------------------------ |
| `TURNSTILE_SECRET_KEY`           | Vercel, `.env.local`           |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Vercel, `.env.local` (pública) |

Dashboard de Cloudflare → Turnstile → el widget → **Rotate secret key**. Durante el período de gracia valen las dos: cargá la nueva, desplegá y dejá vencer la anterior. La site key es pública y no se rota.

En CI y en los e2e se usan las [claves de prueba oficiales](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) (no son secretas).

Verificación: un alta real desde la página `/unirse/…` termina en "Revisá tu wallet".

## Google Wallet (cuenta de servicio)

| Secreto                                                           | Dónde                                    |
| ----------------------------------------------------------------- | ---------------------------------------- |
| `GOOGLE_WALLET_SERVICE_ACCOUNT_KEY` (JSON de la clave, en base64) | Vercel, `.env.local`, secretos de GitHub |
| `GOOGLE_WALLET_ISSUER_ID` (no es secreto)                         | Vercel, `.env.local`, secretos de GitHub |

Google Cloud → IAM → Service Accounts → la cuenta de Wallet → Keys → **Add key** (JSON). Convertila con `base64 -w0 clave.json`, cargala en los tres lugares, desplegá, y recién después borrá la clave anterior en Google Cloud. Borrá también el archivo JSON de tu computadora.

Verificación: el test de integración de `packages/wallet-google` (corre en CI con los secretos de GitHub) crea y lee una clase y un objeto reales.

## Apple Wallet (certificado del Pass Type ID)

| Secreto                                                                            | Dónde                |
| ---------------------------------------------------------------------------------- | -------------------- |
| `APPLE_SIGNER_CERT_BASE64` (PEM en base64)                                         | Vercel, `.env.local` |
| `APPLE_SIGNER_KEY_BASE64` (PEM cifrado, en base64) + `APPLE_SIGNER_KEY_PASSPHRASE` | Vercel, `.env.local` |
| `APPLE_WWDR_CERT_BASE64` (certificado intermedio de Apple, no secreto)             | Vercel, `.env.local` |
| `APPLE_PASS_AUTH_SECRET` (deriva el token de cada pase)                            | Vercel, `.env.local` |

- **Certificado** (vence al año): en Apple Developer, crear un certificado nuevo para el mismo Pass Type ID. Apple entrega un `.p12`; se guarda como PEM:
  `openssl pkcs12 -in pase.p12 -clcerts -nokeys -out cert.pem` y `openssl pkcs12 -in pase.p12 -nocerts -out key.pem` (pide una contraseña nueva para la clave). Después `base64 -w0` de cada archivo. Cargar, desplegar, revocar el anterior y borrar los archivos locales. Los pases ya emitidos siguen funcionando.
- **`APPLE_PASS_AUTH_SECRET`:** **no se rota** salvo filtración: cada pase lleva un token derivado de este valor y cambiarlo deja a todos los iPhone sin poder actualizar sus pases (habría que volver a emitirlos). Si se filtró, rotarlo y reemitir.

Verificación: el e2e de alta en iPhone descarga el pase (200) y el web service responde 200 y 304.

## Registro de rotaciones

| Fecha | Secreto | Motivo | Quién |
| ----- | ------- | ------ | ----- |
| —     | —       | —      | —     |
