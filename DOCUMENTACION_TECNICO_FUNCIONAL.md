# Deneb — documento técnico-funcional

**Última revisión:** 2026-11-14  
**Estado:** fichaje e historial visual integrados; automatización E2E y revisión visual pendientes.  
**Propósito:** describir lo que existe hoy en Deneb y servir como referencia viva para documentar su evolución.

## 1. Resumen ejecutivo

Deneb parte de la base generada con **Canopus App Scaffolder** y se ha completado como una aplicación web multiempresa para gestionar organizaciones, cuentas de usuario, roles y autenticación. La aplicación ya ofrece flujos reales de registro, inicio de sesión, perfil y administración de usuarios, con separación de datos por organización.

La primera funcionalidad de negocio es el fichaje laboral automático. El backend dispone de persistencia y API para asegurar la entrada diaria, registrar o retirar la salida y resolver llamadas concurrentes. El frontend registra la entrada al acceder a la zona privada y presenta confirmaciones al salir o reabrir una jornada. Mi perfil y el detalle administrativo de usuario muestran además el historial paginado de jornadas, sin filtros ni edición. El alcance y las decisiones iniciales están en el [documento de trabajo de fichaje laboral](./FICHAJE_LABORAL.md); la ampliación del historial se recoge en [HISTORIAL_FICHAJES_USUARIO.md](./HISTORIAL_FICHAJES_USUARIO.md). Las capacidades de organización y usuarios siguen siendo infraestructura común, **no una definición completa del producto final**.

En esta revisión:

- **Implementado:** aplicación ejecutable, acceso multiempresa, roles básicos, interfaz de autenticación y gestión de usuarios, fichaje e historial paginado en frontend/API, con pruebas Angular y backend en H2.
- **Pendiente de verificación:** E2E automatizada del fichaje, revisión visual de las últimas mejoras y pruebas automatizadas de operaciones/concurrencia contra MySQL.
- **Evolución futura:** otros procesos de negocio cuando se soliciten.

## 2. Alcance funcional actual

### Actores y permisos

| Actor | Capacidades actuales |
| --- | --- |
| Visitante | Crear una organización con su primera cuenta administradora e iniciar sesión. |
| Usuario (`ROLE_USER`) | Consultar y actualizar su perfil, cambiar su contraseña, consultar su historial de fichajes y registrar entrada diaria automáticamente; confirmar salida o reapertura mediante diálogos. |
| Administrador (`ROLE_ADMIN`) | Usar lo anterior, administrar las cuentas de usuario de su organización y consultar el historial de fichajes de sus usuarios. |

Cada cuenta pertenece a una organización. Las operaciones administrativas obtienen la organización desde la identidad autenticada, no desde un identificador de empresa enviado por el navegador. Un administrador no puede consultar ni dar de baja cuentas de otra organización, y no puede darse de baja mediante la operación de administración.

### Flujos disponibles

1. **Alta inicial:** el visitante facilita nombre de organización, identidad y contraseña; el sistema crea la organización y su primer administrador en una única transacción y devuelve una sesión autenticada.
2. **Inicio de sesión:** el usuario se autentica con nombre de usuario y contraseña. El destino por defecto es Inicio (`/home`) para todos los roles; si accedía a una ruta protegida se conserva su destino solicitado. El alta inicial también lleva a Inicio, no al listado de usuarios.
3. **Perfil:** el usuario consulta y actualiza sus datos personales y correo electrónico, y consulta su historial paginado de fichajes.
4. **Cambio de contraseña:** requiere la contraseña actual y valida la nueva.
5. **Administración de usuarios:** un administrador consulta un listado paginado, ve el nivel de acceso y crea cuentas Usuario o Administrador (Usuario por defecto) de su propia organización. Puede cambiar el nivel desde el detalle mediante confirmación, pero no el suyo propio. El detalle muestra el historial paginado de fichajes de esa cuenta, sólo si pertenece a la organización del administrador. La baja desactiva la cuenta; no borra físicamente su identidad ni los registros de negocio asociados. Cambios y bajas preservan al menos un administrador activo, también ante operaciones simultáneas.
6. **Fichaje:** el acceso a la zona privada asegura la primera entrada diaria. Al cerrar sesión, el usuario puede finalizar la jornada, salir sin fichar o cancelar. Si ya existe una salida, se informa sin sobrescribirla; al acceder de nuevo ese día puede mantenerla o retirarla para continuar. El cierre abrupto no registra salida y no se usan señales periódicas de presencia.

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

Fuera del fichaje laboral, no hay catálogo o gestión de productos, proyectos, ventas, pedidos, inventario, facturación, imputaciones ni informes agregados de negocio. El historial de fichajes sólo ofrece consulta paginada, sin filtros, exportación ni edición. La inclusión de otras capacidades dependerá de requisitos confirmados, no de la base reutilizable.

## 3. Interfaz y navegación

El frontend Angular organiza la experiencia en dos zonas:

- **Zona pública:** bienvenida en `/`, con acceso al login; registro e inicio de sesión siguen disponibles en `/auth/register` y `/auth/login`.
- **Zona autenticada:** Inicio (`/home`) para todos los usuarios y navegación a Usuarios sólo para administradores. Mi perfil no aparece en el sidenav; permanece accesible desde el menú de cuenta.

Abrir `/` sin sesión muestra la bienvenida, no el formulario de login. Con una sesión válida, `/` conduce a Inicio. Una ruta desconocida vuelve al inicio correspondiente; una ruta privada sin sesión sigue requiriendo autenticación. La marca de la cabecera enlaza al inicio público o privado según el layout.

Las pantallas de administración incluyen listado paginado, alta y detalle. La interfaz emplea Angular Material, layouts responsive para escritorio y móvil, validación de formularios, estados de carga/error y notificaciones Snackbar. Las rutas cargan las funcionalidades de autenticación, perfil y usuarios bajo demanda; guards de cliente mejoran la navegación, pero la autorización efectiva también se aplica en el backend.

El detalle de usuario sigue la referencia visual de Canopus: una ficha compacta con información general, etiquetas discretas y valores destacados de usuario, nombre, apellidos y email. Los datos se distribuyen en dos columnas en escritorio y una en móvil, sin paneles vacíos ni indicadores no disponibles. Debajo de la ficha se muestra la tabla reutilizable de historial. Las acciones de volver al listado, cambiar nivel y deshabilitar se integran en la ficha; la deshabilitación mantiene la confirmación y la baja lógica de la cuenta.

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
| `security` | Identidad autenticada, BCrypt, JWT y políticas Spring Security. |
| `attendance` | Jornadas diarias, transiciones de entrada/salida y persistencia propia, sin dependencia del módulo de cuentas. |
| `web-adapters` | API HTTP, DTOs, validación, mapeos y errores JSON. |
| `main` | Arranque, composición, configuración por perfiles y migraciones Flyway. |

Dependencias en el reactor: `security -> organization`; `web-adapters -> organization + security + attendance + shared`; `main` compone los módulos. Para la consulta administrativa, `web-adapters` valida la cuenta usando `AccountService` y el `companyId` autenticado antes de solicitar el historial a `attendance`; el módulo de fichajes no depende de `organization`.

En Angular, `core` contiene infraestructura compartida (sesión, guards, HTTP, notificaciones y marca); `layout` separa las zonas pública y privada; `shared` agrupa modelos y controles reutilizables; `features` contiene autenticación, perfil y usuarios.

## 6. Datos actuales

La migración inicial `V1__init_core.sql` define las tablas de identidad y organización:

| Tabla | Contenido |
| --- | --- |
| `companies` | Organización y fecha de creación. |
| `users` | Organización, usuario, correo, hash de contraseña, nombre, estado y fecha de alta. Usuario y correo tienen restricciones de unicidad global. La baja administrativa desactiva la cuenta y conserva su identidad. |
| `roles` | Nombres de rol únicos; se inicializan `ROLE_USER` y `ROLE_ADMIN`. |
| `users_roles` | Relación entre cuentas y roles, con claves foráneas. |
| `user_access_events` | Actor, destinatario, empresa, instante UTC, nivel anterior nullable y nivel nuevo. Auditoría de altas administrativas y cambios efectivos de nivel, con claves foráneas restrictivas. |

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
