---
description: Verifica el dominio de correo de tu empresa para convertir una cuenta en una organización y marcar como Externos a los miembros de fuera.
source: 935bb7a36badd561
---

# Organizaciones y dominios

Una cuenta se convierte en una **organización** en cuanto tiene un dominio de correo verificado.
Nada más cambia: los mismos proyectos, los mismos miembros, los mismos roles.

## Qué hace un dominio verificado {#what-a-verified-domain-does}

- Los miembros y las invitaciones pendientes con cualquier otra dirección aparecen como
  **Externo · fuera de acme.com**, con palabras y no solo con un color.
- Invitar a una dirección fuera del dominio te pide confirmar primero, así que la dirección
  personal de un contratista siempre es una decisión y no una errata.
- La cuenta aparece como **Organización** en el selector de cuentas.

Lo que **no** hace: nadie se une por tener una dirección en el dominio, y no es inicio de sesión
único. Cada miembro sigue siendo invitado por un admin.

Un subdominio cuenta como el dominio: `bob@eng.acme.com` está dentro de `acme.com`. Una cuenta
puede verificar varios dominios, por ejemplo tras un cambio de marca, y cualquiera en cualquiera
de ellos está dentro.

## Añadir un dominio {#adding-a-domain}

En **Cuenta → Dominios**, un admin elige **Añadir dominio** y escribe el dominio, como `acme.com`.
Empieza como **Aún sin verificar**, y hay dos formas de demostrarlo.

Los proveedores de correo públicos, como gmail.com, outlook.com y proton.me, nunca se pueden
reclamar. Una dirección ahí no dice nada sobre a qué organización pertenece alguien.

## Verificar por DNS {#verify-by-dns}

No necesita aprobación, y queda verificado en cuanto se encuentra el registro.

1. La pantalla muestra un registro TXT, cada parte con un botón para copiar:
   - **Nombre:** `_analyticstrend.acme.com`
   - **Valor:** `analyticstrend-verify=` seguido de 32 letras y dígitos
2. Añade un registro TXT con esos datos en quien aloje el DNS del dominio.
3. Elige **Comprobar el DNS**.

::: tip El campo del nombre suele querer menos que el nombre completo
La mayoría de los proveedores de DNS, como Cloudflare, Namecheap, GoDaddy y la consola de
Route 53, añaden el dominio por ti. Escribe solo `_analyticstrend` como nombre o host. Escribir el
nombre entero, `_analyticstrend.acme.com`, suele acabar como `_analyticstrend.acme.com.acme.com`,
que nunca se encuentra.
:::

Un registro nuevo puede tardar unos minutos en aparecer, y a veces más. Si la comprobación no
encuentra nada, espera y vuelve a intentarlo; se puede ejecutar una vez cada 10 segundos. Para ver
lo que ve el resto del mundo:

```bash
dig +short TXT _analyticstrend.acme.com
# or, on Windows
nslookup -type=TXT _analyticstrend.acme.com
```

El registro solo se lee cuando eliges **Comprobar el DNS**, así que quitarlo después no anula la
verificación del dominio. Dejarlo no cuesta nada.

## Verificar por aprobación {#verify-by-approval}

Si no puedes cambiar el DNS del dominio, elige **Solicitar aprobación**. Un operador de
AnalyticsTrend revisa la solicitud, junto con cuántos de tus miembros ya tienen una dirección en
el dominio, que es la señal más fuerte de que de verdad es tuyo. Recibes un correo con la
decisión.

Una solicitud rechazada muestra el motivo en la pantalla Dominios. Puedes verificar por DNS
igualmente después de un rechazo: la decisión era sobre la solicitud, y un registro publicado
demuestra por sí solo el control del dominio.

## Quitar un dominio {#removing-a-domain}

**Quitar** retira un dominio de la cuenta en cualquier momento, verificado o no. Si era el único
dominio verificado, la cuenta deja de ser una organización y desaparecen las marcas de Externo.
