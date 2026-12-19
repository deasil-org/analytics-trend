---
description: "Lo que AnalyticsTrend mide para sitios web, extensiones de navegador y aplicaciones, con cada cifra que lo limita: objetivos, embudos, recorridos, cuánto tiempo se guardan los datos, planes, miembros y tokens."
source: 4c57225470259681
---

# Capacidades y límites

Lo que puede hacer cada proyecto, y las cifras que lo limitan. Cada cifra se aplica en el producto;
las propias pruebas de la documentación leen la mayoría de ellas del código, así que esta página y
el producto no pueden separarse. Lo que acepta el recolector, evento a evento, está en
[Límites del recolector](/es/reference/limits).

## Proyectos y tipos {#projects-and-kinds}

| Qué | Detalle |
| --- | --- |
| Proyectos | Ilimitados, en todos los planes |
| Tipos | Un sitio web, una extensión de navegador o una aplicación: móvil, escritorio, servidor o juego |
| Todos los tipos tienen | Eventos, objetivos, embudos, recorridos, retención, ubicaciones, dispositivos e idiomas, exportación CSV y MCP, y versiones en cuanto se envía una versión |
| Un sitio web añade | Páginas y páginas de entrada, fuentes, referencias y campañas, visitas, tasa de rebote y duración de las visitas |
| Una extensión añade | Instalaciones y desinstalaciones, en Chrome, los demás navegadores Chromium y Firefox |
| Una aplicación añade | Pantallas y primeras pantallas |

Un sitio web y una extensión se miden con sus SDK; una aplicación envía sus eventos por HTTP, sin
SDK (consulta [Instalar en una aplicación](/es/guide/install-app)).

## Informes {#reports}

| Informe | Qué hace | Límites |
| --- | --- | --- |
| [Objetivos](/es/guide/goals) | Un evento, un evento con una propiedad, o una página o las páginas bajo una, con conversiones, consecuciones y tasa de conversión, y los ingresos de un objetivo de evento en una moneda | Hasta 20 por proyecto. Un objetivo nuevo cuenta desde los últimos 90 días. Los ingresos de menos de 5 conversiones se ocultan |
| [Embudos](/es/guide/funnels) | Objetivos en orden, y cuántos visitantes siguieron en cada paso | Hasta 10 por proyecto, cada uno de 2 a 8 pasos, en 1 hora, 1 día o 7 días |
| [Recorridos](/es/guide/journeys) | Lo que hacen las visitas en secuencia, desde el inicio, después de un paso o antes de uno | De 3 a 8 pasos, de 3 a 10 filas por paso |
| [Retención](/es/guide/reports#retention) | Cohortes semanales por primera visita, y cuántos volvieron cada semana después | Necesita una semana completa |
| [Fuentes](/es/guide/reports#sources) | Canal, fuente, medio, campaña, contenido y término, con visitas, tasa de rebote, duración y las conversiones de un objetivo | Una fuente por visitante al día, la primera vista |
| [Ubicaciones](/es/guide/reports#locations) | Países, y regiones en 21 de ellos | |
| [Dispositivos](/es/guide/reports#devices) | Navegador, sistema operativo y tipo de dispositivo, por familia | Nunca una versión |

Cada informe admite un periodo de 7, 30 o 90 días, 12 meses, todo el tiempo o días a medida, y
cada filtro, y compara el periodo con el anterior.

## Cuánto tiempo se guarda cada cosa {#how-long-what-is-kept}

| Datos | Se guardan | Así que |
| --- | --- | --- |
| Recuentos diarios de visitantes, por cada dimensión | Indefinidamente | Las cifras de visitantes cubren cualquier periodo |
| Totales diarios de eventos | Indefinidamente | Los recuentos de eventos sin filtro cubren cualquier periodo |
| Eventos individuales | 90 días | Los embudos, los recorridos, los visitantes por página y los recuentos de eventos con un filtro cubren los últimos 90 días |
| Una cuenta sin plan | Se elimina 60 días después de que termine su prueba o su suscripción | Los proyectos y las claves de escritura se mantienen |

## Umbrales de privacidad {#privacy-floors}

| Qué | Detalle |
| --- | --- |
| Embudos y recorridos | Un paso o un movimiento al que llegaron menos de 5 visitantes se oculta, nunca se muestra como número |
| Visitas | Con menos de 5 visitas solo se muestra el recuento, sin tasa de rebote ni duración |
| Identidad | No se identifica a nadie: un visitante es un navegador, reconocido por un identificador aleatorio para un proyecto o, en un sitio web con el almacenamiento desactivado, por un hash que cambia cada día |
| Almacenamiento desactivado | Los visitantes de un sitio web se cuentan día a día: la retención, los visitantes nuevos, y los embudos y recorridos que pasan la medianoche solo cuentan a los visitantes con un ID guardado |

## Historial importado {#imported-history}

| Qué | Detalle |
| --- | --- |
| Fuentes | Google Analytics 4 (iniciando sesión con Google), Plausible (su exportación CSV) y Fathom (un token de API), para un sitio web. Consulta [Importar historial](/es/guide/import) |
| Qué se importa | Totales diarios de visitantes, vistas, visitas, rebotes y duración, por página, página de entrada, fuente, país, región, dispositivo e idioma, y el total diario de cada evento |
| Límites | 5 importaciones por proyecto, una a la vez; cada día conserva sus 1.000 valores más frecuentes por desglose; un archivo de Plausible de hasta 50 MB |
| Precio | Gratis en todos los planes y durante la prueba; nunca cuenta para los eventos del mes |
| Con un filtro | Se deja fuera, y el informe lo indica |

## Planes {#plans}

| Qué | Detalle |
| --- | --- |
| Eventos al mes | De 100.000 a 5.000.000, según el plan. Consulta [Planes y uso](/es/guide/plans-and-usage) |
| Funciones | Todos los planes tienen todas las funciones |
| Avisos | Los Admins reciben un correo al 80 % y al 100 % del plan |
| Por encima del plan | La recopilación continúa hasta el 120 % y luego se pausa hasta el mes siguiente |
| Ritmo | 50 eventos por segundo por proyecto, picos de 500; 10 por segundo desde una misma dirección |
| Alojamiento propio | Gratis y de código abierto bajo la AGPL-3.0: aloja tu propia copia, con todas las funciones y sin límites mensuales. Consulta [Alojamiento propio](/es/guide/self-hosting) |

## Personas y acceso {#people-and-access}

| Qué | Detalle |
| --- | --- |
| Miembros | 100 por cuenta con la prueba gratuita, ilimitados con un plan de pago, como Lectura, Escritura o Admin. Un Admin ve todos los proyectos; un miembro con Lectura o Escritura solo ve los que un Admin eligió. Consulta [Miembros y roles](/es/guide/members-and-roles) |
| Tokens de acceso | Hasta 10 por persona en cada cuenta, cada uno con caducidad de una semana, 2 semanas, un mes o 6 meses. Una aplicación conectada desde Claude o ChatGPT es uno de ellos |
| Asistentes de IA | Por MCP, al iniciar sesión o con un token: los totales que muestra el panel, cada uno con un enlace a la página que los muestra, qué eventos y propiedades tiene un proyecto, una comprobación de que llegan eventos, la búsqueda en esta documentación, proyectos creados, y objetivos y embudos creados o cambiados. Nunca eventos sin procesar ni identificadores. Consulta [Conectar un asistente de IA](/es/guide/connect-ai) |
| Exportaciones | Cada tabla de informe en CSV, por cualquiera que pueda leerla; los eventos sin procesar de los últimos 7, 30 o 90 días por un Admin, con los identificadores sustituidos |

## Correos {#emails}

| Qué | Detalle |
| --- | --- |
| El informe semanal | Los lunes por la mañana, en la zona horaria de la cuenta, para cada miembro que lo active |
| La alerta de falta de eventos | Cuando un proyecto que recibía eventos deja de recibirlos durante 24 horas, y cuando los eventos vuelven |
| La alerta de pico de tráfico | El día en que los visitantes de un proyecto llegan al doble de su día habitual en cuatro semanas, y al menos a 100; como mucho una vez al día |

Cada miembro elige ambas alertas para cada cuenta, en
[Cuenta → Notificaciones](/es/guide/accounts#email-notifications).
