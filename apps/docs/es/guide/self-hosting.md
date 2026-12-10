---
description: Cómo alojar tu propia copia de AnalyticsTrend, gratuita y de código abierto bajo la AGPL-3.0, con Docker Compose en tu servidor y tu dominio, de la instalación a las actualizaciones.
source: f317df81b38fe363
---

# Alojamiento propio

AnalyticsTrend es de código abierto bajo la [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE),
y puedes alojar tu propia copia gratis, en tu servidor y tu dominio. Una copia con alojamiento
propio tiene todas las funciones, sin planes, sin límites mensuales y sin facturación, y nunca envía nada
a analyticstrend.com.

Esta guía va de un servidor vacío a tu primer evento contado, y luego cubre el correo, tu propio
logo, las copias de seguridad y las actualizaciones.

## Qué necesitas {#what-you-need}

- Un servidor con **Docker Engine**, el complemento **Docker Compose** y **git**.
- Un **dominio** o subdominio, como `analytics.example.org`, cuyo DNS apunte al servidor.
- Los puertos **80** y **443** abiertos a internet. Caddy, que viene con la copia, obtiene y
  renueva por sí mismo el certificado HTTPS de tu dominio. Los visitantes llegan a él
  directamente: un balanceador de carga o una CDN delante haría que todos los visitantes
  compartieran la dirección de ese proxy, y con ella la ubicación y la parte del ritmo por dirección.
- Una **cuenta SMTP** para el correo, de cualquier proveedor. Puedes empezar sin ella; consulta
  [Correo](#email).

## Instalar {#install}

Clona una versión publicada y crea tu archivo de ajustes a partir del ejemplo:

```bash
git clone --branch v1.1.0 https://github.com/deasil-org/analytics-trend.git
cd analytics-trend
cp .env.example .env
```

## Configurar {#configure}

Abre `.env` y complétalo. Genera cada una de las dos claves con este comando, una vez para cada
una:

```bash
openssl rand -hex 32
```

Estos ajustes son obligatorios. Sin ellos la copia no arranca, y dice cuál falta.

| Ajuste | Qué es |
| --- | --- |
| `SESSION_SECRET` | La clave con la que se sellan las sesiones: 64 caracteres hexadecimales del comando anterior. Cambiarla cierra la sesión de todos. |
| `TWO_FACTOR_KEY` | La clave con la que se sella el secreto del autenticador de cada inicio de sesión, generada de la misma forma y distinta de `SESSION_SECRET`. Defínela una vez: cambiarla anula el autenticador de todos. |
| `DOMAIN` | Tu dominio, como `analytics.example.org`. Caddy lo sirve por HTTPS. |
| `APP_URL` | La dirección en la que se abre tu copia, como `https://analytics.example.org`. |
| `MAIL_FROM` | El remitente de los correos de tu copia, en un dominio tuyo, como `Analytics <no-reply@example.org>`. |
| `ORGANISATION_NAME` | La organización que ejecuta esta copia, nombrada en sus páginas y sus correos. |
| `ACCEPT_TERMS` | `yes`, una vez que hayas leído y aceptado las [condiciones de alojamiento propio](https://analyticstrend.com/es/self-hosting-terms). |

Estos son opcionales:

| Ajuste | Qué es |
| --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | El usuario, la contraseña y el nombre de la base de datos. Solo se puede llegar a ella desde la copia, pero pon una contraseña tuya. |
| `SMTP_URL` | Tu proveedor de correo, como `smtp://user:password@smtp.example.org:587`. Consulta [Correo](#email). |
| `TERMS_URL`, `PRIVACY_URL` | Tus propias condiciones y política de privacidad, enlazadas desde la página de registro. Define las dos o ninguna. Sin ellas, la página de registro dice que tu organización es responsable de los datos. |
| `BRAND_LOGO`, `BRAND_LOGO_DARK`, `BRAND_COLOUR` | Tu logo y tu color principal. Consulta [Tu marca](#branding). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Un cliente OAuth tuyo en Google Cloud, para que los proyectos puedan [importar desde Google Analytics](/es/guide/import). Su dirección de redirección es tu `APP_URL` seguida de `/import/google`. Sin ellos no se ofrece la importación de Google; las de Plausible y Fathom funcionan de todos modos. |
| `EDITION`, `DEMO` | Déjalos vacíos. El archivo Compose de alojamiento propio siempre ejecuta una copia con alojamiento propio, y la demo es para analyticstrend.com. |

## Arrancar {#start}

```bash
docker compose -f docker-compose.selfhost.yml up -d --build
```

El primer arranque construye las imágenes, lo que lleva unos minutos. La base de datos, la API,
el panel y Caddy quedan funcionando en segundo plano y vuelven a arrancar con el servidor.

## El primer inicio de sesión {#first-sign-in}

En su primer arranque, la API escribe un código de configuración en su registro. Encuéntralo con:

```bash
docker compose -f docker-compose.selfhost.yml logs api | grep "No login yet"
```

La línea da la dirección de tu página de registro y un código que empieza por `SETUP-`. Abre esa
dirección, regístrate con el código y
configura el inicio de sesión en dos pasos, que tiene cada inicio de sesión.

Ese primer inicio de sesión es el **operador** de tu copia: Admin de su primera cuenta y el único
que puede abrir las páginas del operador en `/admin`. En cuanto existe, el código de
configuración queda usado y el registro se cierra. Todos los demás entran por invitación.

Luego crea un proyecto, añade a tu sitio o extensión el fragmento que te da el panel y mira
llegar los primeros eventos en **Informes**.

## Invitar a personas {#inviting}

En **Cuenta → Miembros**, elige **Invitar a alguien**, escribe la dirección y elige un rol. La
invitación se envía por correo, y su enlace también se te muestra una vez, para que lo copies y
lo envíes tú si el correo aún no está configurado. [Miembros y roles](/es/guide/members-and-roles)
explica qué puede hacer cada rol.

## Tu marca {#branding}

Tu copia puede mostrar tu logo y tu color en lugar de los de AnalyticsTrend:

1. Pon los archivos de tu logo en la carpeta `brand`, junto a `.env`: SVG, PNG o WebP.
2. Nómbralos en `.env` como `/brand/` y el nombre del archivo, por ejemplo
   `BRAND_LOGO=/brand/logo.svg`, y `BRAND_LOGO_DARK=/brand/logo-dark.svg` para el modo oscuro. Sin
   logo oscuro, se usa el mismo en los dos.
3. Pon en `BRAND_COLOUR` tu color principal, como `#0a7d4f`. En un tema, claro u oscuro, donde
   haría difícil leer el texto, se usan los colores de AnalyticsTrend, y el registro de la API lo
   dice.
4. Aplica el cambio:

```bash
docker compose -f docker-compose.selfhost.yml up -d
```

Los logos son solo archivos: el panel carga imágenes únicamente desde sí mismo. Una copia
que conserva el nombre AnalyticsTrend conserva su línea «Powered by AnalyticsTrend»;
[la política del nombre y el logo](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md)
dice cuándo una copia puede conservar ese nombre.

## Correo {#email}

Tu copia envía correos para invitaciones, restablecimientos de contraseña, confirmaciones,
restablecimientos del inicio de sesión en dos pasos y los informes semanales. Pon en `SMTP_URL`
la dirección de tu proveedor, con el puerto 587, o `smtps://` y el puerto 465:

```text
SMTP_URL=smtp://user:password@smtp.example.org:587
```

Envía desde tu propio dominio en `MAIL_FROM`, y configura los registros SPF y DKIM de ese dominio
como te pida tu proveedor, para que el correo no acabe como spam.

Sin `SMTP_URL` no se envía ningún correo, y aun así puedes invitar: copia el enlace de cada
invitación cuando se muestre. El registro de la API nombra cada uno, sin su enlace,
así que ningún enlace de inicio de sesión queda en un registro. Para dar acceso a alguien, por
ejemplo a ti tras perder la contraseña, crea un enlace válido una hora con:

```bash
docker compose -f docker-compose.selfhost.yml exec api node dist/accounts/password-reset.js you@example.org
```

## Asistentes de IA {#ai-assistants}

Tu copia tiene su propio servidor MCP, en tu `APP_URL` seguida de `/mcp`, como
`https://analytics.example.org/mcp`. [Conectar un asistente de IA](/es/guide/connect-ai) funciona
igual con esa dirección en lugar de la de analyticstrend.com.

## Copias de seguridad {#backups}

Todo lo que cuenta tu copia está en su base de datos. Haz una copia de seguridad con regularidad,
y antes de cada actualización:

```bash
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > analytics-backup.sql
```

Guarda también una copia de `.env` en un lugar seguro: sin su `TWO_FACTOR_KEY` nadie puede
iniciar sesión con su autenticador, y sin su `SESSION_SECRET` se cierra la sesión de todos.
Guarda la carpeta `brand` si usas una.

Para restaurar una copia de seguridad, arranca solo la base de datos de una copia nueva, restaura
en ella y luego arranca el resto:

```bash
docker compose -f docker-compose.selfhost.yml up -d postgres
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"' < analytics-backup.sql
docker compose -f docker-compose.selfhost.yml up -d --build
```

## Actualizar {#upgrading}

Las versiones nuevas son publicaciones etiquetadas en
[GitHub](https://github.com/deasil-org/analytics-trend/releases), cada una con notas de lo que
cambió. Para actualizar, haz primero una copia de seguridad, y luego descarga la versión y vuelve
a construir:

```bash
git fetch --tags
git checkout v1.0.1
docker compose -f docker-compose.selfhost.yml up -d --build
```

Pon la versión a la que pasas en lugar de `v1.0.1`. La API actualiza la base de datos por sí
misma al arrancar. Las correcciones de seguridad van a la última versión, así que quédate en
ella.

## Las condiciones {#terms}

A una copia con alojamiento propio se le aplican dos conjuntos de condiciones:

- **El código** tiene la licencia [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE).
  Puedes ejecutarlo, cambiarlo y compartirlo. Si lo cambias y dejas que otras personas lo usen a
  través de una red, ofréceles también tu código fuente cambiado.
- **Ejecutarlo** se rige por las [condiciones de alojamiento propio](https://analyticstrend.com/es/self-hosting-terms),
  que aceptas con `ACCEPT_TERMS=yes`. Tú ejecutas tu copia y eres responsable de los datos que
  contiene, de la ley de privacidad que se le aplica, de su seguridad y de sus copias de
  seguridad. Deasil no recibe nada de ella.

El nombre y el logo de AnalyticsTrend se rigen por
[la política del nombre y el logo](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md).

## Lo que una copia nunca hace {#what-it-never-does}

- Nunca envía nada a analyticstrend.com, ni a nadie más que al proveedor de correo que elijas.
  Construir las imágenes descarga una vez la base de ubicaciones y las listas de referentes; la
  copia en marcha no descarga nada.
- No tiene planes, ni límites mensuales, ni facturación. Las salvaguardas siguen, como en el
  servicio alojado: 50 eventos por segundo por proyecto y 200 nombres de evento, por ejemplo.
- Cumple cada [promesa de privacidad](/es/guide/what-is-analyticstrend) del servicio alojado:
  ninguna cookie en las personas medidas, ninguna huella digital, y la dirección IP descartada en
  cuanto ha dado un país y una región.
