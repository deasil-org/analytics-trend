---
description: Invitar a personas a una cuenta, qué puede hacer cada rol y cómo se protege al último admin.
source: 08b110464c41754f
---

# Miembros y roles

Con la prueba gratuita, una cuenta admite 5 personas, contando las invitaciones pendientes: tú y cuatro
más. Revocar una invitación o quitar a un miembro libera un lugar. Una cuenta con un plan de pago
tiene miembros ilimitados.

Un mismo inicio de sesión puede pertenecer a varias cuentas. Cambia de una a otra desde el nombre
de la cuenta en la parte superior de la barra lateral.

## Roles {#roles}

Cada miembro tiene uno de tres roles en cada cuenta a la que pertenece.

| Acción | Lectura | Escritura | Admin |
|---|---|---|---|
| Ver todos los informes y ajustes de proyecto | ✓ | ✓ | ✓ |
| Ver la clave de escritura de un proyecto | ✓ | ✓ | ✓ |
| Ver los miembros y las invitaciones pendientes | ✓ | ✓ | ✓ |
| Crear un proyecto; renovar una clave de escritura | | ✓ | ✓ |
| Eliminar un proyecto | | | ✓ |
| Invitar a personas; cambiar roles; quitar miembros | | | ✓ |
| Añadir y verificar dominios | | | ✓ |
| Cambiar el nombre de la cuenta o eliminarla | | | ✓ |

La facturación también será solo para admins cuando llegue. Hasta entonces, todas las cuentas
están en la prueba gratuita.

Ver la clave de escritura no es un privilegio que valga la pena proteger: es [pública por
diseño](/es/guide/projects#the-write-key), y cualquiera que tenga instalada tu extensión puede
leerla.

Una cuenta siempre tiene al menos un admin. El último admin no puede irse, ser quitado ni bajar de
rol hasta que alguien más pase a ser admin.

## Invitar a alguien {#inviting-someone}

En **Cuenta → Miembros**, un admin elige **Invitar a alguien** y escribe una dirección de correo y
un rol. Lectura es el predeterminado, porque es lo más seguro de dar por error.

Invitar espera a que tu propia dirección de correo esté confirmada. Hasta entonces, el panel lo
indica, con un botón que envía un enlace de confirmación nuevo.

AnalyticsTrend envía la invitación por correo a esa dirección, nombrando la cuenta, el rol y a ti,
y la respuesta te llega a ti. La pantalla dice si el correo salió, y muestra el enlace una vez en
cualquier caso, para que puedas enviarlo tú si el correo acaba en spam. El enlace:

- funciona una vez, durante 7 días;
- funciona solo para la dirección para la que se creó;
- deja de funcionar en cuanto eliges **Revocar**.

**Renovar el enlace** y **Revocar** están en el menú al final de la fila de cada invitación abierta.
**Renovar el enlace** crea un enlace nuevo con 7 días nuevos, lo envía por correo y desactiva el
anterior.

Para que las invitaciones no se conviertan en una forma de llenar la bandeja de un desconocido,
AnalyticsTrend escribe a una dirección como mucho tres veces al día desde una cuenta, una cuenta
escribe como mucho 50 veces al día en total, y todas las cuentas juntas como mucho 200 veces al
día. Pasado cualquier límite, el enlace se crea y se muestra igual, solo que no se envía por
correo.

Si la cuenta es una [organización](/es/guide/organizations), invitar a una dirección fuera de sus
dominios verificados te pide confirmar primero, y el miembro aparece como **Externo**.

## Aceptar una invitación {#accepting-an-invitation}

Al abrir el enlace se ven la cuenta, el rol y quién lo envió.

- **Sin inicio de sesión todavía:** elige una contraseña y ya estás dentro. No hace falta ningún
  código de invitación. Después llega un correo de confirmación, e invitar a otros espera a
  confirmarlo, porque quien te invitó también vio el enlace.
- **Ya tienes un inicio de sesión:** inicia sesión, y la invitación añade la cuenta a las que ya
  tienes.
- **Con la sesión iniciada como otra persona:** la página dice para qué dirección es la
  invitación. Cierra sesión y vuelve a entrar con esa dirección.

## Cambiar roles y quitar miembros {#changing-roles-and-removing-members}

Un admin cambia el rol de cualquiera con **Editar**, en el menú al final de su fila, y lo quita con
**Quitar** en el mismo menú, que pregunta antes. Un miembro quitado conserva su inicio de sesión y
sus otras cuentas; simplemente deja de ver esta. Para salir tú de una cuenta, usa
**Cuenta → General**.

### Restablecer el inicio de sesión en dos pasos de un miembro {#resetting-a-member-s-two-factor-sign-in}

La columna **Dos pasos** muestra el inicio de sesión en dos pasos de cada miembro: **Activado**,
**Aún sin configurar** para quien no ha iniciado sesión desde que llegó, o **Se restablece el** y
una fecha mientras espera un restablecimiento que pidió por correo. Para un miembro que perdió su
autenticador y sus códigos de recuperación, un admin elige
**Restablecer el inicio de sesión en dos pasos** en su menú y confirma: el miembro sale de todas sus
sesiones y configura un autenticador nuevo en su siguiente acceso. Su contraseña sigue haciendo
falta, así que un restablecimiento nunca deja entrar a nadie más. Un inicio de sesión es una persona
en todas las cuentas a las que pertenece, así que el restablecimiento se aplica allí donde inicie
sesión.

Cuando un miembro pide un restablecimiento por correo, se avisa por correo a todos los admins de sus
cuentas, y el restablecimiento espera 7 días. Si algo no cuadra, elige
**Cancelar el restablecimiento** en su menú. Tu propio inicio de sesión en dos pasos está en
**Cuenta → General**. Consulta [iniciar y cerrar sesión](/es/guide/accounts#signing-in-and-out).

## Tokens de acceso {#access-tokens}

Un token de acceso personal permite que un asistente de IA lea los informes de esta cuenta por MCP
y, si su dueño lo elige, cree proyectos y cree y cambie objetivos y embudos. Los admins siempre
pueden crear uno. Los demás pueden en cuanto un Admin se lo permita: en **Cuenta → Miembros**, la
columna **Tokens de acceso** dice si cada miembro puede usarlos, y **Editar**, en el menú del
miembro, tiene el interruptor **Permitir tokens de acceso**.

Desactivarlo elimina al instante los tokens de ese miembro en esta cuenta, igual que quitarlo. Lo
mismo ocurre al cambiar a un Admin a Escritura o Lectura; después, permítele los tokens de acceso
para que pueda crear otros nuevos. Un Admin ve los tokens de todos los miembros en
**Cuenta → Tokens de acceso**, y puede revocar cualquiera. Un token nunca hace más que el rol de
su dueño: el token de un miembro de Lectura solo lee. Consulta
[conectar un asistente de IA](/es/guide/connect-ai).
