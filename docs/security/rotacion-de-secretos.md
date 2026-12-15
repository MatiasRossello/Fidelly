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

| Secreto                                                   | Dónde                                            | Cómo rotarlo                                                                                                                                                               |
| --------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clave publicable (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | Vercel, `.env.local`                             | No es secreta (la protege RLS), pero se puede rotar: Dashboard → Project Settings → API Keys → crear una nueva publishable key, desplegar y borrar la vieja.               |
| Clave secreta (`sb_secret_…`, saltea RLS)                 | Solo tareas en segundo plano (todavía no se usa) | API Keys → crear una secret key nueva, desplegar, borrar la anterior. Revisar los logs de la API por accesos con la clave vieja.                                           |
| Contraseña de la base (`DATABASE_URL`)                    | Vercel, secretos de CI si apuntan a la nube      | Project Settings → Database → Reset database password. **Corta las conexiones existentes**: hacelo en un horario de poco uso y actualizá `DATABASE_URL` enseguida.         |
| Firma de JWT                                              | Supabase                                         | Project Settings → JWT Keys → rotar a una clave nueva (asimétrica). Las sesiones activas siguen valiendo hasta que vencen; para cerrarlas todas, revocá la clave anterior. |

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

## Próximas fases (todavía no configurados)

| Secreto                                                     | Cómo se rotará                                                                                                                                                                           |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloudflare Turnstile (clave secreta)                        | Dashboard → Turnstile → el sitio → Rotate secret key (hay un período de gracia con las dos).                                                                                             |
| Mapbox (token)                                              | Account → Tokens → crear uno con URL restringida, desplegar, borrar el anterior.                                                                                                         |
| Certificado de Apple Wallet (`.p12` en base64 + contraseña) | Crear un Pass Type ID certificate nuevo en Apple Developer antes de que venza (dura un año), cargarlo en Vercel, desplegar y revocar el viejo. Los pases ya emitidos siguen funcionando. |
| Cuenta de servicio de Google Wallet (clave JSON)            | IAM → Service Accounts → Keys → Add key, desplegar, borrar la clave anterior.                                                                                                            |

## Registro de rotaciones

| Fecha | Secreto | Motivo | Quién |
| ----- | ------- | ------ | ----- |
| —     | —       | —      | —     |
