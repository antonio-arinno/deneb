# Deneb — documento técnico-funcional

**Última revisión:** 2026-12-06
**Estado:** fichaje, historial, gestión de contratos y expedientes con dimensiones configurables integrados; validación contra MySQL pendiente.
**Propósito:** describir lo que existe hoy en Deneb y servir como referencia viva para documentar su evolución.

## 1. Resumen ejecutivo

Deneb parte de la base generada con **Canopus App Scaffolder** y se ha completado como una aplicación web multiempresa para gestionar organizaciones, cuentas de usuario, roles y autenticación. La aplicación ya ofrece flujos reales de registro, inicio de sesión, perfil y administración de usuarios, con separación de datos por organización.

La primera funcionalidad de negocio fue el fichaje laboral automático. El backend dispone de persistencia y API para asegurar la entrada diaria, registrar o retirar la salida y resolver llamadas concurrentes. El frontend registra la entrada al acceder a la zona privada y presenta confirmaciones al salir o reabrir una jornada. Mi perfil y el detalle administrativo de usuario muestran además el historial paginado de jornadas. El alcance del fichaje está en el [documento de trabajo de fichaje laboral](./FICHAJE_LABORAL.md); la ampliación del historial se recoge en [HISTORIAL_FICHAJES_USUARIO.md](./HISTORIAL_FICHAJES_USUARIO.md).

Se ha añadido un módulo de expedientes: cada organización tiene contratos iniciales para Helvetia, Murimar y Occident; sus usuarios pueden registrar y consultar expedientes, añadir notas y acciones de agenda, actualizar estados y asignar colaboradores. Los administradores pueden configurar para cada contrato los ramos, tipos de siniestro, causas y garantías disponibles; las opciones con el mismo nombre se comparten dentro de la organización. Los estados también se guardan en un catálogo común por organización y se asignan por contrato. Los datos económicos, adjuntos, importación e integración siguen fuera de este incremento.

En esta revisión:

- **Implementado:** aplicación ejecutable, acceso multiempresa, roles básicos, autenticación/gestión de usuarios, fichaje e historial paginado, y flujo inicial de expedientes con pruebas Angular y backend en H2.
- **Pendiente de verificación:** revisión visual del flujo de expedientes y validación de migraciones y operaciones contra MySQL.
- **Evolución futura:** costes, recobros, pagos, motivos detallados de cierre, adjuntos, importación, integraciones y plantillas configurables.

## 2. Alcance funcional actual

### Actores y permisos

| Actor | Capacidades actuales |
| --- | --- |
| Visitante | Crear una organización con su primera cuenta administradora e iniciar sesión. |
| Usuario (`ROLE_USER`) | Consultar y actualizar su perfil, usar el fichaje y gestionar los expedientes, notas y acciones de agenda de su organización. |
| Administrador (`ROLE_ADMIN`) | Usar lo anterior, administrar usuarios y contratos de su organización y consultar el historial de fichajes de sus usuarios. |

Cada cuenta pertenece a una organización. Las operaciones administrativas obtienen la organización desde la identidad autenticada, no desde un identificador de empresa enviado por el navegador. Un administrador no puede consultar ni dar de baja cuentas de otra organización, y no puede darse de baja mediante la operación de administración.

### Flujos disponibles

1. **Alta inicial:** el visitante facilita nombre de organización, identidad y contraseña; el sistema crea la organización y su primer administrador en una única transacción y devuelve una sesión autenticada.
2. **Inicio de sesión:** el usuario se autentica con nombre de usuario y contraseña. El destino por defecto es Inicio (`/home`) para todos los roles; si accedía a una ruta protegida se conserva su destino solicitado. El alta inicial también lleva a Inicio, no al listado de usuarios.
3. **Perfil:** el usuario consulta y actualiza sus datos personales y correo electrónico, y consulta su historial paginado de fichajes.
4. **Cambio de contraseña:** requiere la contraseña actual y valida la nueva.
5. **Administración de usuarios:** un administrador consulta un listado paginado, ve el nivel de acceso y crea cuentas Usuario o Administrador (Usuario por defecto) de su propia organización. Puede cambiar el nivel desde el detalle mediante confirmación, pero no el suyo propio. El detalle muestra el historial paginado de fichajes de esa cuenta, sólo si pertenece a la organización del administrador. La baja desactiva la cuenta; no borra físicamente su identidad ni los registros de negocio asociados. Cambios y bajas preservan al menos un administrador activo, también ante operaciones simultáneas.
6. **Fichaje:** el acceso a la zona privada asegura la primera entrada diaria. Al cerrar sesión, el usuario puede finalizar la jornada, salir sin fichar o cancelar. Si ya existe una salida, se informa sin sobrescribirla; al acceder de nuevo ese día puede mantenerla o retirarla para continuar. El cierre abrupto no registra salida y no se usan señales periódicas de presencia.
7. **Expedientes:** el usuario consulta un listado paginado y filtra por número, contrato y estado; los usuarios normales ven los expedientes en los que figuran como contribuidores y los administradores todos los expedientes de su organización. Si el tramitador debe ver un expediente en su listado, también debe figurar como contribuidor. El usuario crea expedientes con datos comunes y clasificación mediante las opciones asociadas a su contrato, y abre su ficha para editar datos, añadir notas al evolutivo, programar acciones y cambiar el estado. Referencia y Observaciones aparecen para todos los contratos. Cada expediente tiene un tramitador principal y uno o más contribuidores; el creador queda asignado inicialmente y el equipo puede modificarse desde la ficha. Sólo se pueden añadir usuarios activos de la misma organización; las asignaciones existentes se conservan si una cuenta se desactiva. Los cambios de estado y las nuevas entradas quedan registrados con actor y fecha. Los contratos y los expedientes están limitados a la organización autenticada.
8. **Contratos:** el administrador lista contratos activos e inactivos, crea uno copiando los estados de otro contrato activo y configura los estados y las dimensiones de ramo, tipo de siniestro, causa y garantía. Puede asociar estados compartidos, crear estados exclusivos del contrato, cambiar el nombre sólo para ese contrato o propagarlo a todos los contratos que compartan el estado. Cada contrato debe conservar un estado inicial. No se puede retirar un estado que todavía sea el estado actual de algún expediente; las asociaciones sin referencias históricas se borran y las citadas por el historial se desactivan para conservarlo. La inactivación conserva los expedientes, pero impide nuevas altas. Los códigos de Helvetia, Murimar y Occident son estables.

La unicidad de nombre de usuario y correo electrónico es global, no por organización. Nombre de usuario y correo se normalizan a minúsculas al guardar; el nombre de usuario es la identidad usada para iniciar sesión.

### Reglas del fichaje laboral

- Hay una única jornada por usuario y fecha local de `Europe/Madrid`, incluidos los cambios estacionales; las horas se almacenan en UTC.
- La entrada se asegura al cargar la zona privada tras login, registro o restauración de sesión válida. La navegación interna no crea otra entrada ni repite la pregunta de reapertura.
- La entrada original no cambia. Una salida solo se guarda cuando el usuario confirma **Finalizar jornada y cerrar sesión**.
- **Cerrar sesión sin registrar salida** abandona Deneb sin fichar; **Cancelar** conserva la sesión. Si el navegador o la pestaña se cierran abruptamente, no se genera una salida.
- Si al entrar existe una salida, **Mantener la salida** permite usar Deneb sin alterar el registro; **Continuar jornada** elimina esa salida sin conservar un antecedente.
- Si otro terminal ya cerró la jornada, al salir se informa de la hora registrada y no se sobrescribe. No se mantiene un inventario de sesiones ni se usan *heartbeats*.
- Cada fecha es independiente: una jornada sin salida no se completa automáticamente al día siguiente. Si se cierra una sesión después de medianoche sin jornada para la nueva fecha, la consulta de salida no crea una entrada.
- No se registran descansos, ni hay edición administrativa, historial de salidas retiradas o informes de fichaje en esta versión.

### Funcionalidad que todavía no existe

La gestión de expedientes todavía no incluye costes, pagos, recobros, cierre con motivos detallados, adjuntos, importación, integración con aseguradoras, exportación ni informes. Otros módulos de negocio dependerán de requisitos confirmados, no sólo de la base reutilizable.

## 3. Interfaz y navegación

El frontend Angular organiza la experiencia en dos zonas:

- **Zona pública:** pantalla de bienvenida en `/` con un icono provisional de protección/seguros; el menú público ofrece registro e inicio de sesión en `/auth/register` y `/auth/login`. La pantalla queda preparada como espacio promocional para un posible carrusel futuro, todavía no implementado.
- **Zona autenticada:** Inicio (`/home`) y Expedientes para usuarios autenticados; navegación a Usuarios sólo para administradores. Mi perfil no aparece en el sidenav; permanece accesible desde el menú de cuenta.

Abrir `/` sin sesión muestra la bienvenida, no el formulario de login. Con una sesión válida, `/` conduce a Inicio. Una ruta desconocida vuelve al inicio correspondiente; una ruta privada sin sesión sigue requiriendo autenticación. La marca de la cabecera enlaza al inicio público o privado según el layout.

Las pantallas de administración incluyen listado paginado, alta y detalle. La interfaz emplea Angular Material, layouts responsive para escritorio y móvil, validación de formularios, estados de carga/error y notificaciones Snackbar. Las rutas cargan autenticación, perfil, usuarios y expedientes bajo demanda; guards de cliente mejoran la navegación, pero la autorización efectiva también se aplica en el backend.

El área Expedientes ofrece búsqueda por número externo, filtros por contrato y una o varias categorías, alta y ficha. Las categorías son comunes a todos los contratos y pueden seleccionarse sin elegir antes un contrato; el estado concreto sigue mostrándose en cada fila. El listado se limita a expedientes donde el usuario autenticado figura como contribuidor; `ROLE_ADMIN` ve todos los expedientes de su organización. El tramitador debe figurar también como contribuidor para que el expediente aparezca en su listado. Los resultados se agrupan en paneles desplegables por contrato; cada encabezado muestra el nombre del contrato y el total de expedientes coincidentes, calculado sobre todos los resultados de los filtros actuales, no sólo la página visible. La paginación sigue siendo global. El alta organiza los campos en dos pestañas: **Datos**, con identificación, tramitación, asegurado, fechas y clasificación, y **Tercero / Causante**. El botón de creación permanece fuera de las pestañas y combina los datos de ambas. La ficha organiza el expediente en cinco pestañas: **Datos**, **Tercero / Causante**, **Estado**, **Evolutivo** y **Agenda**. En Datos, la clasificación muestra combos sólo para dimensiones que tienen opciones asociadas al contrato; **Referencia** y **Observaciones** aparecen siempre. Los valores elegidos se almacenan como referencias a opciones de catálogo. La configuración del equipo presenta usuarios activos disponibles y contribuidores asignados, siguiendo el patrón de Canopus; se puede añadir o retirar a usuarios, manteniendo siempre al menos un contribuidor. El creador queda asignado al crear el expediente. Los campos editables, incluida la composición del equipo, se guardan desde una acción común en la propia ficha; cambiar de pestaña no descarta los cambios pendientes. Las notas y acciones son registros añadidos; no se sobrescriben. El formulario de mantenimiento de contratos se organiza en **General** (identidad, responsable y, al crear, contrato modelo), **Estados** y **Clasificación**. El responsable se elige entre usuarios activos de la organización. Un único botón guarda los cambios de todas las pestañas; se podrán incorporar datos de contacto cuando se definan los campos requeridos. Las etiquetas iguales de las dimensiones se reutilizan entre contratos de la misma organización. Los importes y campos no definidos no se solicitan todavía.

Mi perfil y el detalle administrativo de usuario comparten el lenguaje visual de tarjetas y secciones de identidad/acceso. En el detalle administrativo, la información general y el nivel de acceso se muestran en paneles separados, en columnas en escritorio y apilados en móvil; se evitan paneles vacíos. Debajo se muestra la tabla reutilizable de historial. El enlace para volver a usuarios aparece arriba a la izquierda; cambiar nivel y deshabilitar se integran en la ficha. La deshabilitación mantiene la confirmación y la baja lógica de la cuenta.

El nivel de acceso también aparece en listado, ficha y perfil (sólo consulta en
el perfil). El alta administrativa incorpora el selector Usuario/Administrador;
el registro público conserva la creación del primer administrador sin selector.
Usuario significa acceso a las funciones habituales; Administrador añade las
funciones administrativas de su empresa, no sólo gestión de usuarios.
«Cambiar nivel de acceso» es independiente de editar datos personales: muestra
nivel anterior/nuevo, requiere confirmación y explica el alcance de ADMIN o su
retirada en sesiones abiertas. La baja se etiqueta «Deshabilitar usuario» y
explica la conservación de datos. Ambas acciones se bloquean para la propia
cuenta y durante peticiones pendientes; los errores permiten reintento o recarga
si otro administrador cambió el nivel.

El fichaje no tiene pantalla ni entrada de menú. Sus confirmaciones usan diálogos Material; la cancelación mantiene la sesión y las peticiones de salida se completan antes de borrar el token local. Ante errores se permite reintentar explícitamente; un fallo de entrada deja una acción de recuperación visible.

La hora de entrada aparece junto al nombre en la cabecera de escritorio y en el menú de cuenta en móvil. Las confirmaciones de reapertura y de salida ya registrada muestran la hora de salida en Madrid. Los diálogos siguen el estilo de tarjeta del login.

El historial aparece en Mi perfil y en el detalle administrativo de usuario. Ambos usan una tabla Material compartida con las columnas fecha local, hora de entrada, hora de salida y duración. Los instantes UTC se presentan en `Europe/Madrid`, y la duración se calcula como tiempo transcurrido entre instantes (sin descontar descansos). Para una jornada abierta se muestra un chip discreto: «En curso» si `localDate` coincide con el día actual de Madrid, o «Sin salida registrada» si es anterior; no se presenta duración final. La paginación es del servidor; se muestran estados de carga, error con reintento y lista vacía. No hay filtros ni edición de fichajes.

Si falla una consulta o un registro de salida, se muestra el error y se ofrecen **Reintentar**, **Cerrar sesión sin registrar salida** y **Cancelar**. Si el servidor recibió la petición pero se perdió la respuesta, no se puede afirmar que la salida no se guardó: el reintento consulta el estado vigente antes de volver a decidir. No se simula éxito ni se genera una salida por expiración del token.

La marca actual se denomina **Deneb**. El texto y la paleta se centralizan en `frontend/src/app/core/config/brand.ts`; no representan todavía una identidad visual de un negocio conocido.

### Patrones de look & feel y comportamiento reutilizables

Aplicar estos patrones al crear nuevas pantallas, adaptando sus datos y acciones al flujo concreto:

- **Listados de entidades:** usar tablas con filas seleccionables que abren la ficha/configuración al hacer clic o al pulsar **Enter** o **Espacio**. Las filas deben ser accesibles por teclado, tener nombre accesible y estados visuales de hover/foco; durante una carga no deben iniciar navegación. Evitar columnas de acciones por fila cuando la fila completa ya abre el detalle: trasladar las acciones secundarias a esa pantalla. En móvil, permitir desplazamiento horizontal de la tabla antes que comprimir campos hasta hacerlos ilegibles.
- **Búsqueda de expedientes:** mostrar los tres filtros (contrato, categoría y número) en una sola fila en pantallas amplias; apilarlos en pantallas estrechas. Mantener la agrupación por contrato y la paginación global.
- **Fichas de usuario/perfil:** reutilizar tarjetas y paneles de identidad/acceso, con paneles paralelos en escritorio y apilados en móvil. Mantener cada acción propia del módulo y no mostrar secciones vacías.
- **Retorno a listados:** en las fichas y configuraciones, colocar «← Volver a [entidad]» arriba a la izquierda; mantener las acciones principales agrupadas a la derecha y adaptar la disposición a móvil. Si la navegación abandona cambios sin guardar, pedir confirmación.
- **Contratos:** la fila del listado abre la configuración del contrato. Las acciones **Ver expedientes** (filtrado por ese contrato) y **Dar de baja/Reactivar** viven en la pantalla de modificación. Al volver a la lista o salir a los expedientes con cambios sin guardar, pedir confirmación. Guardar cambios de un contrato existente mantiene al usuario en su configuración y confirma el resultado; al crear uno nuevo se muestra confirmación y se abre su configuración.
- **Confirmaciones y errores de formulario:** tras guardar modificaciones, cambiar estados o añadir notas/acciones, mostrar una notificación Snackbar global y temporal; no dejar un mensaje estático de éxito dentro del formulario. Los errores accionables del servidor se muestran junto al campo, sin duplicarlos en un Snackbar, y el formulario desplaza el campo al viewport y le da foco; si está en otra pestaña, la selecciona primero. Los errores sin campo asociado permanecen visibles en el formulario. Los errores de validación local conservan su presentación habitual.
- **Altas:** después de confirmar el éxito del servidor, mostrar una notificación Snackbar global con el tipo de elemento y resultado —«Usuario creado correctamente», «Expediente creado correctamente» o «Contrato creado correctamente»— y abrir la ficha del registro creado (la configuración del contrato). Los errores de creación se muestran como errores y nunca como confirmaciones de éxito.
- **Evolutivo:** en los cambios de estado automáticos, mostrar la fecha en su propia línea y debajo la descripción del cambio en negrita, diferenciándola de las notas manuales.
- **Bienvenida pública:** por ahora muestra únicamente el icono local de protección/seguros (Tabler Icons, licencia MIT y atribución en el SVG). Mantener libre el espacio de bienvenida para el carrusel promocional futuro; conservar el acceso a login/registro en el menú público.

## 4. API funcional

| Método | Ruta | Acceso | Resultado |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Público | Crea organización y primer administrador; devuelve token y usuario. |
| `POST` | `/api/auth/login` | Público | Autentica y devuelve token y usuario. |
| `GET` | `/api/profile` | Autenticado | Devuelve el perfil de la cuenta actual. |
| `PUT` | `/api/profile` | Autenticado | Actualiza nombre, apellidos y correo de la cuenta actual. |
| `POST` | `/api/profile/password` | Autenticado | Cambia la contraseña tras verificar la contraseña actual. |
| `GET` | `/api/attendance/history?page=0&size=20` | Autenticado | Devuelve el historial paginado del usuario autenticado; máximo 100 registros por página. |
| `GET` | `/api/users?page=0&size=20` | `ROLE_ADMIN` | Lista usuarios de la organización actual; `size` máximo 100. |
| `POST` | `/api/users` | `ROLE_ADMIN` | Crea una cuenta de la organización actual; `accessLevel` admite `USER`/`ADMIN`, por defecto `USER`. |
| `GET` | `/api/users/{id}` | `ROLE_ADMIN` | Consulta un usuario de la organización actual. |
| `GET` | `/api/users/{id}/attendance?page=0&size=20` | `ROLE_ADMIN` | Consulta el historial paginado del usuario de su organización; máximo 100 registros por página. |
| `DELETE` | `/api/users/{id}` | `ROLE_ADMIN` | Da de baja un usuario activo de la organización actual; conserva la cuenta y no permite autoeliminación. |
| `PUT` | `/api/users/{id}/access-level` | `ROLE_ADMIN` | Cambia nivel de una cuenta activa de su empresa; cuerpo `accessLevel` y `expectedAccessLevel`. Impide autocambio y mantiene un administrador activo. |
| `GET` | `/api/attendance/today` | Autenticado | Consulta la jornada propia del día sin crearla; `204` si no existe. |
| `POST` | `/api/attendance/today/access` | Autenticado | Asegura una única jornada del día local para el usuario y devuelve si está abierta o cerrada. |
| `POST` | `/api/attendance/today/reopen` | Autenticado | Retira la salida vigente de la jornada de hoy; mantiene la entrada original. |
| `POST` | `/api/attendance/today/clock-out` | Autenticado | Registra la salida actual o devuelve `ALREADY_RECORDED` si ya se cerró desde otro terminal. |
| `GET` | `/api/claims/contracts` | Autenticado | Lista contratos activos; `includeInactive=true` incluye inactivos para consultar sus expedientes históricos. |
| `GET` | `/api/claims/handlers` | Autenticado | Lista usuarios activos de la organización para asignar el expediente. |
| `GET` | `/api/claims/contracts/{contractId}/statuses` | Autenticado | Lista los estados disponibles para un contrato de la organización. |
| `GET` | `/api/claims/contracts/{contractId}/dimensions` | Autenticado | Devuelve las opciones de clasificación asociadas al contrato. |
| `GET` | `/api/contracts` | `ROLE_ADMIN` | Lista contratos activos e inactivos de la organización. |
| `GET` | `/api/contracts/{contractId}` | `ROLE_ADMIN` | Consulta un contrato de la organización, aunque esté inactivo. |
| `GET` | `/api/contracts/{contractId}/dimensions` | `ROLE_ADMIN` | Consulta las asociaciones de dimensiones para modificar el contrato. |
| `GET` | `/api/contracts/{contractId}/statuses` | `ROLE_ADMIN` | Consulta el catálogo de estados de la organización y los estados asociados al contrato. |
| `PUT` | `/api/contracts/{contractId}/statuses` | `ROLE_ADMIN` | Actualiza asociaciones, orden y estado inicial; permite crear estados exclusivos y renombrar estados compartidos globalmente. |
| `POST` | `/api/contracts` | `ROLE_ADMIN` | Crea un contrato copiando las asociaciones de estados de un contrato modelo activo y asocia las dimensiones recibidas. |
| `PUT` | `/api/contracts/{contractId}` | `ROLE_ADMIN` | Modifica código, nombre y asociaciones de dimensiones; no permite retirar opciones usadas por expedientes. |
| `PATCH` | `/api/contracts/{contractId}/active` | `ROLE_ADMIN` | Activa o inactiva el contrato sin borrar su historial. |
| `GET` | `/api/claims?page=0&size=20` | Autenticado | Lista expedientes paginados donde el usuario figura como contribuidor; `ROLE_ADMIN` ve todos los de su organización. Acepta filtros `contractId`, uno o varios parámetros `categories` y `number`, y devuelve el total por contrato bajo esos filtros. |
| `POST` | `/api/claims` | Autenticado | Crea un expediente en un contrato propio; requiere contrato, número externo y estado válido. |
| `GET` | `/api/claims/{caseId}` | Autenticado | Consulta la ficha del expediente y su evolutivo/agenda. |
| `PUT` | `/api/claims/{caseId}` | Autenticado | Actualiza los campos de la ficha y `contributorUserIds`; el contrato y el número externo no se cambian. Debe quedar al menos un contribuidor. |
| `POST` | `/api/claims/{caseId}/notes` | Autenticado | Añade una nota al evolutivo. |
| `POST` | `/api/claims/{caseId}/agenda` | Autenticado | Programa una acción con fecha, texto y código opcional. |
| `PUT` | `/api/claims/{caseId}/status` | Autenticado | Cambia a un estado perteneciente al contrato del expediente y registra la transición. |
| `GET` | `/actuator/health` | Público | Devuelve el estado de salud sin detalles internos. |
| `GET` | `/actuator/metrics/**` | `ROLE_ADMIN` | Expone métricas de Actuator cuando están disponibles. |

Los errores API comparten una estructura con `timestamp`, `status`, `error`, `message` y `fieldErrors`. Una petición no autenticada o con credenciales inválidas recibe `401`; una identidad autenticada sin permisos recibe `403`. Los recursos de otra organización se tratan como no encontrados (`404`).

Las respuestas de historial reutilizan `PageResponse` (`content`, `totalElements`, `totalPages`, `size`, `number`). Cada registro incluye `localDate` (fecha local de trabajo), `clockInAt` y `clockOutAt` en instantes UTC; `clockOutAt` es nulo cuando la jornada continúa abierta.

## 5. Arquitectura y componentes

Deneb es un **monolito modular pragmático**, no una implementación estricta de DDD. El repositorio separa el backend Maven y el frontend Angular:

| Módulo backend | Responsabilidad |
| --- | --- |
| `shared` | Errores y contratos técnicos compartidos. |
| `organization` | Organizaciones, cuentas, roles, persistencia y casos de uso de cuentas. |
| `claims` | Contratos de aseguradoras, expedientes, catálogos de estado y entradas de seguimiento. |
| `security` | Identidad autenticada, BCrypt, JWT y políticas Spring Security. |
| `attendance` | Jornadas diarias, transiciones de entrada/salida y persistencia propia, sin dependencia del módulo de cuentas. |
| `web-adapters` | API HTTP, DTOs, validación, mapeos y errores JSON. |
| `main` | Arranque, composición, configuración por perfiles y migraciones Flyway. |

Dependencias en el reactor: `security -> organization`; `claims -> organization + shared`; `web-adapters -> organization + claims + security + attendance + shared`; `main` compone los módulos. `claims` aprovisiona los catálogos iniciales ante el alta de una organización y al arrancar para organizaciones ya existentes. Las operaciones de expediente usan el `companyId` autenticado; no aceptan un tenant enviado por el navegador.

En Angular, `core` contiene infraestructura compartida (sesión, guards, HTTP, notificaciones y marca); `layout` separa las zonas pública y privada; `shared` agrupa modelos y controles reutilizables; `features` contiene autenticación, perfil, usuarios y expedientes.

## 6. Datos actuales

La migración inicial `V1__init_core.sql` define las tablas de identidad y organización:

| Tabla | Contenido |
| --- | --- |
| `companies` | Organización y fecha de creación. |
| `users` | Organización, usuario, correo, hash de contraseña, nombre, estado y fecha de alta. Usuario y correo tienen restricciones de unicidad global. La baja administrativa desactiva la cuenta y conserva su identidad. |
| `roles` | Nombres de rol únicos; se inicializan `ROLE_USER` y `ROLE_ADMIN`. |
| `users_roles` | Relación entre cuentas y roles, con claves foráneas. |
| `user_access_events` | Actor, destinatario, empresa, instante UTC, nivel anterior nullable y nivel nuevo. Auditoría de altas administrativas y cambios efectivos de nivel, con claves foráneas restrictivas. |

La migración `V4__create_claim_management.sql` creó las tablas iniciales del módulo de expedientes. La migración local `V7__normalize_contract_dimensions.sql`, permitida porque no existen entornos desplegados ni datos que conservar, recrea esas tablas con el modelo definitivo. La migración `V8__enable_contract_status_configuration.sql` habilita las asociaciones configurables y los estados de nombre/categoría repetibles. La migración `V9__remove_claim_status_option_code.sql` elimina el código de catálogo sin uso; los estados se identifican mediante su ID y su nombre visible. La migración `V10__add_contract_responsible_user.sql` añade el responsable opcional del contrato y limita la referencia a usuarios de la misma organización:

| Tabla | Contenido |
| --- | --- |
| `insurance_contracts` | Contratos asociados a una organización, con código, nombre, responsable opcional y marca de activo. El responsable debe ser un usuario activo de la misma organización al asignarse; si después se desactiva, la referencia se conserva. |
| `policy_branches`, `incident_types`, `incident_causes`, `guarantees` | Catálogos de opciones por organización, compartibles entre contratos. |
| `contract_policy_branches`, `contract_incident_types`, `contract_incident_causes`, `contract_guarantees` | Asociaciones de muchos-a-muchos entre contratos y opciones de cada dimensión. |
| `claim_status_options` | Catálogo de estados por organización; una opción puede compartirse entre contratos o reservarse a uno. |
| `contract_statuses` | Asociación de estado al contrato, con orden, indicador inicial y activo. Al retirar una asociación sin referencias al historial se elimina; si el evolutivo la cita, se desactiva para conservarlo. |
| `claim_cases` | Datos comunes del expediente, tramitador opcional, referencia, observaciones y claves a las dimensiones seleccionadas. Número externo único por contrato dentro de una organización. Las claves compuestas garantizan que las opciones pertenezcan al contrato del expediente. |
| `claim_case_contributors` | Relación muchos-a-muchos entre expedientes y usuarios colaboradores; V6 inicializa las asignaciones con el tramitador o, en su defecto, con quien creó el expediente. |
| `claim_timeline_entries` | Notas, acciones de agenda y cambios de estado, con fecha/actor y datos específicos de cada tipo. |

El alta de cada organización provisiona sus tres contratos y estados iniciales; las opciones iniciales coincidentes se comparten en el catálogo de la organización. El arranque cubre organizaciones existentes. El administrador puede reutilizar un estado del catálogo, crear uno exclusivo o modificar el nombre de la opción compartida. Al renombrar una opción solo para un contrato, la opción anterior se elimina del catálogo si ya no está asociada a ningún contrato; si otro contrato todavía la usa, se conserva. No se puede retirar un estado si sigue siendo el estado actual de expedientes; sin referencias al historial, se elimina físicamente la asociación del contrato, mientras que los estados citados por el evolutivo se desactivan para conservar sus IDs y etiquetas históricas. La baja de contrato en la aplicación es una inactivación y mantiene accesible el historial, aunque no permite crear nuevos expedientes bajo ese contrato. Si un contrato se elimina directamente en la base de datos, las claves foráneas lo eliminan en cascada junto a sus asociaciones, estados, expedientes y entradas de historial. Los expedientes y contratos llevan el `company_id` autenticado y las claves foráneas impiden asociar dimensiones de otra organización o contrato.

La migración `V2__create_attendance_days.sql` añade `attendance_days`, con `user_id`, fecha local, entrada UTC y salida UTC nullable; impone unicidad por usuario/fecha y restringe el borrado físico de usuarios referenciados. Flyway evoluciona el esquema; Hibernate valida el esquema existente (`ddl-auto=validate`).

La tabla no duplica `company_id`: la empresa se obtiene a través del usuario. Las horas usan `DATETIME(6)` con precisión de microsegundos; la salida no puede preceder a la entrada. La jornada abierta se deriva de una salida nula, sin otra columna de estado. Las mutaciones se serializan bloqueando la fila del usuario en una transacción, también antes de crear la primera jornada.

La consulta histórica filtra por `user_id` y ordena por fecha local descendente (con identificador descendente como desempate), aplicando paginación en base de datos. No añade columnas ni dependencias entre el módulo `attendance` y el módulo `organization`.

La baja administrativa conserva la cuenta y la autoría de sus registros. Las cuentas desactivadas no aparecen en el listado de usuarios activos; sus nombres de usuario y correos siguen reservados. El mismo criterio de conservación deberá aplicarse a los futuros albaranes, facturas y pedidos, sin borrados en cascada.

`V3__create_user_access_events.sql` añade la auditoría sin reescribir V1/V2 ni
inventar historial de cuentas existentes. Un alta administrativa registra nivel
anterior nulo; el registro público inicial no es un cambio administrativo y no
genera ese evento. Un cambio y su evento se confirman en la misma transacción:
si falla, ambos se revierten. Repetir un cambio cuyo destino ya está vigente no
genera otro evento. Si el nivel anterior esperado no coincide y el destino es
distinto, la API responde 409 para evitar sobrescribir una decisión ajena.
No hay pantalla de auditoría, reactivación ni historial de bajas en esta entrega.
El nivel único se representa sobre los roles existentes: ADMIN si existe
ROLE_ADMIN, USER en otro caso válido; roles desconocidos o ausencia de roles
son errores de datos, no niveles asumidos silenciosamente.

Alta, cambio y baja serializan la administración por empresa mediante bloqueo
de su fila. Después leen los administradores activos con bloqueo y verifican
los permisos vigentes del actor, evitando autorizar una operación con un
principal cargado antes de una retirada concurrente de permisos.

## 7. Seguridad y límites conocidos

### Autorización actual y evolución

La `SecurityFilterChain` permite explícitamente las rutas públicas, exige
autenticación para el resto y restringe las métricas de Actuator a `ADMIN`.
`@EnableMethodSecurity` y `@PreAuthorize` aplican el requisito de administrador
a las operaciones de gestión de usuarios. Esta separación es intencional: la
cadena establece el límite HTTP general y la seguridad de método protege
operaciones concretas.

Al añadir capacidades de negocio, no trasladar automáticamente todas las reglas
a una matriz de rutas y métodos ni asumir que `ADMIN` será suficiente para todos
los dominios. Usar la cadena para reglas públicas, autenticación y restricciones
HTTP globales; definir permisos de operación en el límite adecuado de la
aplicación y comprobar el acceso a cada recurso y tenant en los casos de uso y
consultas del servidor, usando la identidad autenticada. Evitar duplicar la
misma regla en varias capas. Ajustar los permisos cuando los casos de uso reales
estén definidos; esta directriz no anticipa roles ni capacidades de negocio que
aún no existen.

- API stateless protegida con Spring Security y tokens Bearer JWT.
- Contraseñas almacenadas con BCrypt; el alta exige una contraseña elegida por el usuario, con longitud validada entre 12 y 72 caracteres y límite compatible de bytes UTF-8.
- El token dura 30 minutos y el frontend lo guarda en `sessionStorage`.
- La desactivación de una cuenta impide nuevos logins y el uso de sus tokens ya emitidos, porque el backend comprueba la cuenta en las peticiones autenticadas.
- El historial propio usa el `userId` de la identidad autenticada; nunca acepta un identificador de usuario suministrado por el cliente. La consulta administrativa requiere `ROLE_ADMIN` y comprueba la cuenta objetivo contra el `companyId` autenticado; cuentas inexistentes, deshabilitadas o de otra organización devuelven `404`.
- Las rutas de expedientes requieren autenticación. El backend obtiene el `companyId` de `AccountPrincipal`, valida contrato y estado dentro de esa organización y consulta cada expediente por `caseId + companyId`; un contrato/expediente de otra organización devuelve `404`. El listado limita `ROLE_USER` a los expedientes donde figura como contribuidor y muestra a `ROLE_ADMIN` todos los de su organización. Este filtro del listado facilita el trabajo, pero no es una autorización por expediente: un usuario autenticado de la misma organización puede abrir o modificar un expediente aunque no figure como contribuidor.
- El filtro Bearer utiliza también las autoridades actuales de la cuenta: los
  cambios de nivel afectan a la siguiente petición, aunque el JWT sea anterior.
  La interfaz reconcilia nivel/roles mediante `/api/profile` al restaurar una
  sesión, al acceder a rutas administrativas y ante un 403 protegido, sin repetir
  la operación fallida. Si pierde ADMIN en una ruta de usuarios, vuelve a Inicio;
  un 403 no cierra sesión. No hay polling ni actualización de navegadores
  inactivos sin peticiones. Sesiones guardadas por versiones anteriores se
  adaptan y verifican contra el servidor antes de entrar en la zona privada.
- Cerrar sesión elimina la sesión del navegador, pero no revoca un token ya emitido; éste puede seguir siendo válido hasta su expiración.
- No están implementados refresh tokens, recuperación de cuenta, MFA, verificación de correo ni revocación de tokens.
- El registro inicial es público. Antes de exponerlo a Internet habrá que decidir y aplicar medidas operativas contra abuso, límites de registro y, si corresponde, invitaciones o activación de cuentas.
- CSRF está deshabilitado para el esquema actual de autenticación Bearer stateless. CORS se configura por origen permitido; producción debe fijar el origen real y usar TLS.
- El secreto JWT debe configurarse fuera del repositorio y mantenerse protegido. Los archivos `.env` locales no se cargan automáticamente por Spring salvo configuración explícita del entorno de desarrollo.

Estas son características y límites de la base actual, no una certificación de seguridad ni una aprobación para producción.

## 8. Tecnologías y ejecución

| Componente | Tecnología actual |
| --- | --- |
| Backend | Java 21, Spring Boot 3.5.16 y Maven Wrapper 3.9.11. |
| Persistencia | Spring Data JPA, MySQL y Flyway; H2 para pruebas aisladas. |
| Frontend | Angular 21.2.25, Angular Material/CDK 21.2.14, TypeScript 5.9.3 y RxJS 7.8.2. |
| Pruebas de navegador | Playwright con Chromium. |
| Integración continua | GitHub Actions; backend, pruebas/build del frontend y flujos E2E contra perfil de pruebas aislado. |

Los pasos de instalación, variables de entorno y comandos de desarrollo están en [README.md](./README.md). La configuración de prueba usa H2 en memoria; no comparte la base de datos ni las credenciales de desarrollo o producción.

## 9. Verificación disponible

El 2026-11-07 el usuario confirmó el arranque local del backend con MySQL desde Spring Boot Dashboard y la respuesta `{"status":"UP"}` de `/actuator/health`. Esta comprobación acredita arranque y salud, no la ejecución de los flujos de fichaje contra MySQL.

Ese mismo día, la integración frontend del fichaje pasó el build de producción y las 43 pruebas Angular (17 nuevas de fichaje). El endpoint de consulta de jornada pasó las pruebas de integración backend con H2, junto con el ciclo de acceso, salida y reapertura. Se comprobó que el frontend sirve `/auth/login` mediante HTTP en un puerto aislado, sin usar la base MySQL local. Esto no equivale a una validación E2E de los diálogos contra un backend real.

Posteriormente, el usuario confirmó que las comprobaciones funcionales del punto 6 del plan eran correctas. Las mejoras de presentación y horas de entrada/salida pasaron 21 pruebas focalizadas Angular, incluidas ubicación escritorio/móvil, paso de la hora de salida a los diálogos y horario de verano/invierno de Madrid. El build de producción pasó con aviso de bundle inicial de 743,21 kB frente al presupuesto de advertencia de 600 kB. No se ejecutó de nuevo la suite Angular completa después de estas mejoras; la revisión visual de esta última entrega y una suite E2E automatizada específica siguen pendientes.

Tras el cierre del proyecto de fichaje por el usuario, la mejora de navegación añadió bienvenida pública e Inicio privado, eliminando Mi perfil del sidenav y conservándolo en el menú de cuenta. La suite Angular completa pasó 52 pruebas el 2026-11-07, incluyendo regresiones del fichaje, rutas públicas/privadas, destino de login/registro y acceso al perfil. El build pasó con el aviso de bundle inicial de 744,98 kB frente a 600 kB. Se adaptaron los flujos E2E existentes al nuevo destino de Inicio, pero no se ejecutaron en esta entrega.

El **2026-11-14** se implementó el historial paginado de fichajes. `.\mvnw.cmd -pl main -am test` pasó: 10 pruebas entre módulos, incluidas 3 pruebas de integración H2 de fichaje que comprueban orden, paginación, lista vacía, permisos y aislamiento por organización (incluidas cuentas deshabilitadas). `npm test` pasó con 74 pruebas en 19 archivos, incluyendo servicios, estados independientes de perfil/detalle, paginación de servidor y formato Madrid/duración en ambos cambios estacionales. `npm run build` pasó; el bundle inicial fue 749,35 kB frente al presupuesto de advertencia de 600 kB. No se ejecutó Playwright porque su configuración inicia sólo el frontend y no había un backend E2E configurado; tampoco se validó MySQL en esta entrega.

El **2026-11-26** se añadió el primer flujo de expedientes. `.\mvnw.cmd -B -pl main -am test` pasó con 11 pruebas en el reactor, incluida una prueba MockMvc/H2 de aprovisionamiento por organización, alta, filtros, evolutivo, agenda, cambio de estado, duplicados y aislamiento entre organizaciones. `npm test -- --watch=false` pasó con 77 pruebas en 20 archivos; `npm run build` pasó con un aviso de bundle inicial de 759,84 kB frente al presupuesto de 600 kB. Estas pruebas no sustituyen una validación de la migración V4 y de los flujos contra MySQL ni una revisión visual del nuevo flujo. El catálogo inicial de estados contiene las opciones principales observadas; las subopciones/motivos detallados de cierre y su correspondencia deben completarse con validación funcional.

El informe de validación existente, generado el **2026-10-10**, registra:

- Maven `clean verify`: correcto; una clase de integración backend y un test.
- Pruebas unitarias frontend: correctas; 5 tests.
- Build de producción Angular: correcto, con aviso de bundle inicial de 686.63 kB frente al presupuesto de advertencia de 600 kB.
- Arranque aislado del backend y health check: correcto.
- Tres flujos E2E con Chromium: registro/autenticación, persistencia de perfil/cambio de contraseña y aislamiento multiempresa/administración paginada.
- La validación usó H2; Docker no estaba disponible, así que no demuestra el comportamiento de migración contra MySQL.
- La auditoría de dependencias de producción indicó cero avisos. La auditoría completa también detectó avisos en el árbol de dependencias de desarrollo de Vitest; el detalle y contexto están en el informe.

Estos resultados son evidencia de la ejecución documentada en esa fecha, no una garantía de que el estado actual del código haya vuelto a pasar esas pruebas. Véase [runtime-validation-report.md](./runtime-validation-report.md) para el alcance, limitaciones y resultados completos.

## 10. Alcance acordado y evolución futura

Las decisiones funcionales del fichaje de esta primera versión están acordadas y recogidas en el [documento de trabajo](./FICHAJE_LABORAL.md): zona Madrid, conservación de autoría ante bajas, confirmaciones, tratamiento de errores y jornadas por fecha local.

Para expedientes, cada organización dispone inicialmente de Helvetia, Murimar y Occident; mantiene estados configurables por contrato con categorías comunes y guarda campos tipados explícitos para estos tres casos. Los administradores pueden crear contratos copiando estados de un modelo, asociar opciones existentes, crear estados exclusivos y decidir si renombrar una opción sólo localmente o para todos los contratos que la comparten. Los detalles de cierre y las reglas de costes/recobros/pagos siguen pendientes de definición.

Antes de ampliar el producto, habrá que definir:

1. Descansos, turnos nocturnos, edición administrativa e informes, si se solicitan.
2. Las reglas de albaranes, facturas, pedidos y demás documentos futuros; todavía no están implementados.
3. Políticas explícitas de retención, anonimización y requisitos legales antes de asumir cumplimiento normativo.
4. Configuración regional para despliegues fuera del ámbito inicial, sin modificar las fechas históricas.
5. Otros roles, jerarquías organizativas e integraciones cuando existan requisitos concretos.

Estos puntos son evolución futura, no decisiones pendientes que bloqueen el alcance funcional ya implementado.

## 11. Cómo mantener este documento actualizado

Este archivo es la vista técnico-funcional de alto nivel de Deneb. Al añadir o cambiar una capacidad, actualiza en la misma entrega las secciones afectadas: actores/flujos, pantallas, API, arquitectura, datos, seguridad, decisiones pendientes y verificación. Registra como implementado sólo lo que exista en el código y, para resultados de pruebas, indica fecha, alcance y limitaciones.

Mantén además las referencias especializadas en su lugar: el [README](./README.md) para instalación, configuración y uso; y el [informe de validación](./runtime-validation-report.md) para evidencia detallada de pruebas. No dupliques secretos ni valores locales de entorno en esta documentación.
