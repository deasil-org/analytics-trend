---
description: Cómo conectar un asistente de IA a AnalyticsTrend por MCP, con un clic en Grok Build (antes Cursor) y VS Code, iniciando sesión desde Claude, ChatGPT o Gemini, o con un token de acceso personal.
source: 878574684f6f0332
---

# Conectar un asistente de IA

AnalyticsTrend tiene un servidor MCP, así que un asistente de IA que habla el Model Context Protocol
puede leer tus informes y, si se lo permites, crear proyectos y configurar objetivos y embudos.
Pregúntale «¿qué fuentes convirtieron mejor el mes pasado?» y lee las mismas cifras que muestra el
panel.

Se conecta **iniciando sesión**, en Claude, ChatGPT, Gemini, Grok Build (antes Cursor), VS Code y otros clientes
que lo ofrecen, o con un **token de acceso personal** en los clientes que leen un archivo de
configuración. En ambos casos es tuyo, en una cuenta, y dura como máximo 6 meses.

## Antes de empezar {#before-you-start}

**Un Admin te lo permite.** En **Cuenta → Miembros**, un Admin activa los tokens de acceso para ti.
Los Admins siempre pueden usarlos. Una conexión hecha al iniciar sesión cuenta como un token de
acceso, así que se aplica la misma regla.

## Añadir con un clic {#one-click}

- [Añadir a Grok Build](cursor://anysphere.cursor-deeplink/mcp/install?name=analyticstrend&config=eyJ1cmwiOiJodHRwczovL2FuYWx5dGljc3RyZW5kLmNvbS9tY3AifQ%3D%3D) (antes Cursor)
- [Añadir a VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=analyticstrend&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fanalyticstrend.com%2Fmcp%22%7D)

El enlace abre la aplicación, que muestra el servidor que va a añadir: `https://analyticstrend.com/mcp`, y nada
más. Confirma, y la aplicación te lleva a AnalyticsTrend para iniciar sesión y elegir la cuenta,
el acceso y la duración, como [más abajo](#sign-in). No hay token que copiar.

## Inicia sesión desde Claude, ChatGPT o Gemini {#sign-in}

Añade AnalyticsTrend como conector personalizado con esta dirección:

```text
https://analyticstrend.com/mcp
```

El asistente abre AnalyticsTrend en tu navegador. Inicia sesión como de costumbre y elige:

- **La cuenta** que puede leer, si perteneces a más de una.
- **El acceso:** «Leer informes» o, para los miembros de Escritura y Admin, «Leer informes, crear
  proyectos, y crear y cambiar objetivos y embudos».
- **Cuánto tiempo sigue conectado:** 1 semana, 2 semanas, 1 mes (ya elegido) o 6 meses.

La página muestra el nombre de la aplicación y la dirección a la que te devolverá. Compruébalos
antes de pulsar **Permitir**: una aplicación que se ejecuta en tu propio ordenador puede decir que se
llama como quiera. Tras **Permitir**, el asistente queda conectado. No hay ningún token que copiar.

### Claude {#claude}

Comprobado en la documentación de Claude el 9 de diciembre de 2026. Todos los planes pueden
añadir uno, Free incluido (un conector personalizado en Free).

1. Abre **Customize → Connectors**.
2. Pulsa **+ Add** y luego **Add custom connector**.
3. Escribe `https://analyticstrend.com/mcp` como URL del servidor y pulsa **Continue**. Mantén el inicio de
   sesión que Claude detecta, OAuth.
4. Pulsa **Connect**, inicia sesión en AnalyticsTrend, elige la cuenta, el acceso y la duración, y
   pulsa **Permitir**.

En un plan Team o Enterprise, un Owner añade primero el conector en **Organization settings →
Connectors**, y después cada miembro se conecta con su propio inicio de sesión. En una
conversación, el botón **+** y **Connectors** lo activan o desactivan.

### ChatGPT {#chatgpt}

Comprobado en la documentación de OpenAI el 9 de diciembre de 2026. OpenAI ofrece servidores MCP
personalizados en ChatGPT en la web, no en sus aplicaciones móviles, y su ayuda menciona los
espacios de trabajo Business, Enterprise y Edu; en un espacio Business, solo los administradores y
propietarios pueden añadir uno.

1. Abre **Plugins** (chatgpt.com/plugins) y pulsa el botón de más.
2. Elige **Add custom MCP server**.
3. Ponle un nombre y escribe `https://analyticstrend.com/mcp` como **Server URL**.
4. Elige **OAuth** como autenticación y acepta el aviso con **I understand and want to continue**.
5. Selecciona **Create as a plugin**, instálalo e inicia sesión en AnalyticsTrend cuando te lo pida:
   elige la cuenta, el acceso y la duración, y pulsa **Permitir**.

Los menús de OpenAI y los planes que ofrecen servidores personalizados cambian a menudo. Si un
nombre no coincide con lo que ves, busca el mismo paso en su
[guía de servidores MCP personalizados](https://developers.openai.com/api/docs/guides/custom-mcp-server).

### Gemini {#gemini}

Comprobado en la ayuda de Google el 9 de diciembre de 2026. Google permite añadir una aplicación
personalizada en la aplicación web de Gemini si tienes 18 años o más y estás en EE. UU., con una
cuenta personal de Google (no de trabajo ni de centro educativo) y el historial activado; solo se
ofrece en inglés. Una vez añadida, también funciona en la aplicación móvil de Gemini.

1. En [gemini.google.com](https://gemini.google.com), abre **Settings → Connected Apps** (o
   **Personal Intelligence → Connected Apps**).
2. En **Custom apps**, pulsa **Add a custom app**.
3. Escribe `https://analyticstrend.com/mcp` y pulsa **Next**.
4. Inicia sesión en AnalyticsTrend, elige la cuenta, el acceso y la duración, y pulsa
   **Permitir**.

Gemini te pide confirmar cada acción que escribe, como crear un objetivo.

### Tu conexión {#your-connection}

Aparece en **Cuenta → Tokens de acceso** como **Aplicación conectada**, junto con los demás tokens
de la cuenta, y cuenta entre los diez que una persona puede tener en una cuenta. Conectar de nuevo
la misma aplicación a la misma cuenta sustituye su conexión anterior. Revócala ahí en cualquier
momento, o pídeselo a un Admin: deja de funcionar al instante.

## Con un token, para otros clientes {#with-a-token}

Un cliente que no puede iniciar sesión, o al que prefieres darle una clave, puede usar un
**token de acceso personal**.

1. **Crea un token.** En **Cuenta → Tokens de acceso**, elige **Nuevo token**, ponle un nombre, como «Portátil», y elige:
   - **Qué puede hacer:** «Leer informes» o, para los miembros de Escritura y Admin, «Leer
     informes, crear proyectos, y crear y cambiar objetivos y embudos».
   - **Caduca después de:** 1 semana, 2 semanas, 1 mes o 6 meses.
2. **Cópialo.** El token, que empieza por `at_pat_`, se muestra una sola vez. Pégalo ahora en tu
   cliente.

Todos los clientes necesitan las mismas tres cosas:

| | |
| --- | --- |
| Dirección | `https://analyticstrend.com/mcp` |
| Transporte | Streamable HTTP |
| Cabecera | `Authorization: Bearer at_pat_…` |

## Pasos para cada cliente {#steps-for-each-client}

### Claude Code {#claude-code}

Un solo comando y luego inicia sesión: ejecuta `/mcp` en Claude Code, elige `analyticstrend` y
**Authenticate**.

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp
```

O, con tu token en lugar de `at_pat_…`:

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp --header "Authorization: Bearer at_pat_…"
```

Añade `--scope user` para tenerlo en todos los proyectos en lugar de solo en el actual.

### Claude Desktop {#claude-desktop}

Sigue los pasos del conector en [Claude](#claude): Claude Desktop los comparte con claude.ai, así
que basta con iniciar sesión, sin ningún token que pegar.

### Grok Build (antes Cursor) {#cursor}

Comprobado en la documentación de Grok Build el 9 de diciembre de 2026. Usa
[Añadir a Grok Build](#one-click), o añádelo tú en `.cursor/mcp.json` dentro de tu proyecto, o
`~/.cursor/mcp.json` para todos los proyectos (Grok Build mantuvo la carpeta de Cursor), e inicia
sesión cuando lo pida:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

O, con un token:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp",
      "headers": { "Authorization": "Bearer ${env:ANALYTICSTREND_TOKEN}" }
    }
  }
}
```

Define `ANALYTICSTREND_TOKEN` con tu token en tu entorno, para que nunca quede escrito en un
archivo que podrías subir al repositorio.

### VS Code {#vs-code}

Comprobado en la documentación de VS Code el 9 de diciembre de 2026. Usa
[Añadir a VS Code](#one-click), o añádelo tú en `.mcp.json` dentro de tu proyecto, o
`~/.copilot/mcp-config.json` para todos los proyectos:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "type": "http",
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

La primera vez, elige **Authenticate** en las acciones del servidor e inicia sesión. VS Code está
dejando `.vscode/mcp.json` y su formato `servers`, que prevé dejar de leer en febrero de 2027, así
que usa los archivos de arriba para una configuración nueva.

### GitHub Copilot {#copilot}

Comprobado en la documentación de GitHub el 9 de diciembre de 2026.

- **En VS Code,** Copilot usa el servidor añadido [arriba](#vs-code).
- **Copilot CLI** lo añade con un comando, con tu token en lugar de `at_pat_…`:

  ```sh
  copilot mcp add --transport http --header "Authorization: Bearer at_pat_…" analyticstrend https://analyticstrend.com/mcp
  ```

- **Visual Studio, los IDE de JetBrains, Xcode y Eclipse** toman la dirección y la cabecera de
  [la tabla de arriba](#with-a-token) en su propio `mcp.json`. Visual Studio puede iniciar sesión
  en su lugar: deja fuera la cabecera y pulsa **Auth** encima del servidor en el archivo.
- **Copilot Chat en github.com** solo ofrece las herramientas de GitHub, así que no puede
  conectarse.

### Otros clientes {#other-clients}

Cualquier cliente que se conecte a un servidor MCP remoto por Streamable HTTP y pueda enviar una
cabecera funciona con los tres valores de arriba.

### Desde un directorio MCP {#mcp-directory}

AnalyticsTrend figura en el [registro oficial de MCP](https://registry.modelcontextprotocol.io/v0/servers?search=com.analyticstrend) como
`com.analyticstrend/analytics-trend`. Un cliente o directorio que lea el registro puede mostrarlo en
su lista, así que puedes añadirlo desde ahí en lugar de escribir la dirección. Es el mismo servidor,
y te conectas iniciando sesión o con un token, como arriba. Una copia con alojamiento propio no
figura: añádela por [su propia dirección](#own-copy).

## Qué preguntar {#what-to-ask}

- «¿Qué fuentes convirtieron mejor en Suscripción al boletín el mes pasado?»
- «¿Cuántos visitantes llegaron desde Canadá esta semana, por navegador?»
- «Crea un objetivo para /thank-you.»
- «Construye un embudo de Precios vistos a Registro completado en menos de un día.»
- «Dame el enlace a la página con esos números.» Cada respuesta incluye un `link` a la página del
  panel que muestra los mismos números, para que puedas comprobarlos. El enlace de un objetivo
  abre la página Objetivos, no un objetivo concreto.
- «¿Qué eventos y propiedades envía este proyecto?» `describe_project` responde con los nombres de
  los eventos, sus claves de propiedades, los valores que enviaron al menos 5 visitantes, y los
  objetivos y embudos del proyecto.
- «¿Cómo instalo el seguimiento en mi framework?» `search_docs` encuentra las 5 mejores secciones
  de estas guías y de la referencia, en cualquiera de los cinco idiomas, cada una con un enlace.
- «¿Llegó mi nuevo seguimiento?» `check_install` dice si llegaron eventos en los últimos minutos
  (5 por defecto, 60 como máximo), con el nombre y el número de cada evento, y nada más.

Las herramientas que usa, y lo que responde cada una, están en la referencia de
[herramientas MCP](/es/reference/mcp-tools).

## A qué puede acceder {#what-it-can-reach}

- **Tus informes,** de cada proyecto que ves en la cuenta del token: los totales que muestra el
  panel, para cualquier periodo y filtros. El token de un miembro con Lectura o Escritura solo
  alcanza los proyectos de su lista.
- **Objetivos y embudos,** creados y cambiados, con un token que pueda cambiarlos y mientras seas
  miembro de Escritura o Admin. Nunca se elimina nada por MCP.
- **Proyectos nuevos,** con el mismo token y rol. La respuesta incluye la clave de escritura del
  proyecto nuevo, que es [pública por diseño](/es/guide/projects#the-write-key), para su
  instalación.
- **Nunca:** eventos sin procesar, identificadores de visitantes, exportaciones, miembros, ajustes
  ni las claves de escritura de los proyectos existentes. Un paso de embudo al que llegaron menos de
  5 visitantes sigue oculto, como en la pantalla.

Tu rol se comprueba en cada llamada: si un Admin te convierte en miembro de Lectura, tu conexión deja
de cambiar objetivos al instante.

**Qué guarda una conexión.** Para una aplicación que conectaste iniciando sesión, AnalyticsTrend
guarda el nombre de la aplicación y el host al que devuelve, los hashes de sus tokens de acceso y de
renovación (nunca los tokens), el acceso que elegiste, cuándo caduca y cuándo se usó por última vez.
Se guarda hasta que tú o un Admin la revoquéis, la misma aplicación se conecte de nuevo, se
desactiven los tokens de acceso para ti o dejes la cuenta; una conexión caducada sigue en la lista
como caducada hasta que se elimina.

**Adónde van las respuestas.** Todo lo que preguntas a tu asistente, y lo que responde
AnalyticsTrend, va al proveedor de IA que hay detrás, según las condiciones de ese proveedor. Esa
decisión es tuya: las respuestas son totales, nunca nada que identifique a un visitante. Un valor de propiedad solo aparece si al menos 5 visitantes lo enviaron, y `check_install` solo
responde con nombres de eventos y números.

## Caducidad y revocación {#expiry-and-revoking}

Una conexión o un token deja de funcionar en su fecha de caducidad, y **Cuenta → Tokens de acceso**
lo marca como caducado hasta que se elimina; una aplicación conectada vuelve a pasar por
**Permitir**. Revoca uno ahí en cualquier momento; un Admin puede revocar el de cualquiera. Si un
Admin desactiva los tokens de acceso para ti, o dejas la cuenta, se eliminan tus conexiones y
tokens en ella.

Cada conexión o token puede hacer 60 llamadas por minuto. Por encima de eso, la respuesta es una breve espera.

## En tu propia copia {#own-copy}

Una [copia con alojamiento propio](/es/guide/self-hosting) tiene su propio servidor MCP: usa la
dirección de tu copia seguida de `/mcp`, como `https://analytics.example.org/mcp`, donde esta
página dice `https://analyticstrend.com/mcp`. Todo lo demás funciona igual.
