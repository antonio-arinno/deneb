# Deneb — documento de trabajo: fichaje laboral

**Estado:** proyecto cerrado por decisión del usuario el 2026-11-07; funcionalidad implementada y flujo original comprobado. Las limitaciones de verificación documentadas no se consideran pruebas realizadas por el cierre del proyecto.  
**Versión:** 0.4  
**Última revisión:** 2026-11-07

Este documento es la referencia de trabajo para diseñar, implementar y validar el fichaje laboral automático de Deneb. Describe las decisiones acordadas, las capacidades implementadas y las verificaciones aún pendientes.

## 1. Objetivo y alcance

Registrar automáticamente la primera entrada del usuario en Deneb cada día y permitirle registrar o retirar explícitamente la salida, sin una pantalla de fichaje ni el requisito de mantener abierta la aplicación.

La jornada es un dato del usuario, no de una sesión del navegador. La aplicación no mantendrá un inventario de sesiones ni enviará señales periódicas (*heartbeat*). Las horas de salida solo se guardan tras una confirmación expresa.

### Incluido en la primera versión

- Una jornada como máximo por usuario y día.
- Registro automático de la primera entrada autenticada del día.
- Registro explícito de salida al cerrar sesión.
- Confirmación al volver a entrar en un día con salida registrada.
- Cierre abrupto, pestaña cerrada, navegador terminado o respuesta negativa: no generan salida.
- Operaciones limitadas a la identidad autenticada.

### Fuera de alcance inicial

- Descansos, comidas y otros tramos horarios.
- Mantenimiento o detección de sesiones abiertas en varios dispositivos.
- Edición por administradores, informes y exportaciones.
- Registro de eventos históricos de salidas eliminadas.
- Eliminación de fichajes o de otros registros de negocio al desactivar un usuario.

## 2. Reglas funcionales acordadas

1. **Primer acceso del día:** crear la jornada con la hora de entrada y sin hora de salida.
2. **Acceso repetido con jornada abierta:** conservar la entrada original y no crear otra jornada.
3. **Acceso con salida ya registrada:** preguntar si se desea borrar la salida para continuar la jornada.
   - Si confirma, retirar la salida y dejar abierta la misma jornada; se conserva la entrada original.
   - Si no confirma, mantener la jornada cerrada y permitir el acceso a Deneb sin modificar el fichaje.
4. **Cerrar sesión con jornada abierta:** preguntar si se desea registrar la finalización de la jornada.
   - Si confirma, guardar la salida actual y cerrar sesión.
   - Si no confirma, cerrar sesión sin guardar salida.
5. **Cerrar sesión si ya consta una salida:** no preguntar de nuevo; informar que la finalización ya fue registrada (posiblemente desde otro terminal) y cerrar sesión sin cambiarla.
6. **Fin abrupto o falta de conexión:** no inferir ni generar ni modificar una salida. Si no había una salida registrada, la jornada queda sin ella.
7. **Día siguiente:** el primer acceso crea una nueva jornada, aunque la del día anterior no tenga salida.
8. **Reentrada después de retirar una salida:** no se cambia la hora de entrada original. Una salida posterior se guarda al confirmar el cierre de jornada.
9. **Concurrencia entre terminales:** el servidor y la base de datos son la fuente de verdad. Si otro terminal registró la salida, la operación de cierre devuelve el estado "ya registrada"; no la sobrescribe.

La salida retirada al reabrir **no se conserva como antecedente**. No habrá una tabla de eventos ni auditoría funcional de esa salida en esta versión.

## 3. Flujo de interacción

### Entrada autenticada

Al cargar la zona privada —tanto después del login como al restaurar una sesión válida— el frontend solicita al backend el estado del día. La operación crea la jornada si no existe y es idempotente si ya existe.

Si existe una salida, la interfaz presenta una pregunta de confirmación antes de retirarla. La respuesta negativa no impide usar Deneb ni altera el fichaje.

### Cierre de sesión

La opción explícita **Cerrar sesión** consulta el estado vigente y presenta la confirmación solo si aún no hay salida. Si el usuario confirma, el backend registra la hora y el frontend elimina el token local. Si rechaza, el frontend cierra sesión sin registrar salida.

El backend debe volver a comprobar el estado al recibir la decisión: entre mostrar la pregunta y responder, otro terminal puede haber registrado la salida.

La consulta de salida es de solo lectura. Si la sesión cruza medianoche y no existe jornada de la nueva fecha, cerrar sesión no crea una entrada ni inventa una salida. Si falla una petición, se informa al usuario y se ofrecen **Reintentar**, **Cerrar sesión sin registrar salida** y **Cancelar**. Una respuesta perdida no permite afirmar si el servidor guardó la salida; al reintentar se vuelve a consultar el estado vigente.

### Cierre abrupto

Cerrar la pestaña, el navegador o apagar el dispositivo no abre un flujo de confirmación. Sin una petición explícita recibida por el servidor, no se registra la salida.

## 4. Propuesta de diseño técnico

### Persistencia

Añadir una tabla `attendance_days` mediante una nueva migración Flyway en `backend/main/src/main/resources/db/migration`. Esquema lógico propuesto:

| Campo | Propósito |
| --- | --- |
| `id` | Identificador de la jornada. |
| `user_id` | Usuario propietario, obligatorio y con clave foránea a `users.id`. |
| `work_date` | Fecha local de la jornada (`DATE`), calculada por el backend. |
| `clock_in_at` | Instante UTC de la primera entrada (`DATETIME(6)`); no cambia al reabrir. |
| `clock_out_at` | Instante UTC de salida (`DATETIME(6)`), nullable mientras no haya salida vigente. |

Restricciones e índices recomendados:

- `UNIQUE (user_id, work_date)` para garantizar una sola jornada por día, incluso ante peticiones simultáneas.
- Esta restricción ya proporciona un índice adecuado para consultar por usuario y día; no se añadirá un índice duplicado.
- Clave foránea desde `user_id` a `users.id` con borrado restringido (sin `ON DELETE CASCADE`).
- `CHECK (clock_out_at IS NULL OR clock_out_at >= clock_in_at)` para impedir intervalos invertidos; se admiten horas iguales si la precisión o el uso producen una salida casi simultánea.
- Identificador técnico `id` más clave única natural `(user_id, work_date)`, evitando complejidad innecesaria de claves compuestas en JPA.

No se incluirá `company_id`: el usuario tiene ID globalmente único y su empresa se obtiene mediante la cuenta. Las consultas de usuario se restringirán al `user_id` de la identidad autenticada; el cliente no podrá elegir el usuario objetivo.

Los fichajes y, en el futuro, los albaranes, facturas, pedidos y demás documentos de negocio deben conservar su relación con el usuario que los generó. Desactivar o dar de baja una cuenta no debe borrar esos registros ni su atribución. Las claves foráneas de datos de negocio deberán impedir el borrado físico accidental del usuario mientras existan referencias; la política de conservación y cualquier anonimización se definirán explícitamente, no como efecto en cascada.

Los instantes se guardarán en UTC; la conexión ORM/JDBC deberá operar con zona UTC para que el mapeo de `Instant` sea consistente. Se usará `DATETIME(6)` en MySQL para evitar conversiones implícitas por zona de sesión y el límite temporal de `TIMESTAMP`. El backend calculará `work_date` con `ZoneId` IANA `Europe/Madrid`, no con la zona local del servidor ni del navegador. Se conservará la fecha ya asignada, aunque en el futuro cambie la configuración regional. La propiedad de configuración del despliegue tendrá `Europe/Madrid` como valor inicial; una expansión a otras regiones podrá cambiarla de forma explícita. Debe validarse el mapeo y la migración contra MySQL, además de H2.

El diseño evita `updated_at` y un estado persistido: `clock_out_at IS NULL` significa jornada abierta y un valor no nulo significa cerrada. La salida eliminada al reabrir no queda en el registro ni en un historial. Los resultados HTTP pueden exponer estados de operación, pero no se duplica un estado derivable en la tabla.

### Backend

El módulo Maven `attendance` está creado, independiente de `organization`, con paquetes de dominio, aplicación y persistencia. Almacena `user_id` como identificador escalar —sin dependencia de la entidad `UserAccount`— y la migración añade la clave foránea a `users`. Está incluido en el reactor Maven; `web-adapters` depende de `attendance` para exponer los casos de uso y `main` lo incluye en la composición. El escaneo de componentes cubre `com.arinno.deneb`.

El agregado implementado `AttendanceDay` tiene identidad, propietario, fecha laboral, `clockInAt` inmutable y `clockOutAt` nullable. Sus transiciones están acotadas:

- `start`: crea la jornada sin salida;
- `reopen`: requiere jornada cerrada y elimina la salida vigente;
- `finish`: requiere jornada abierta y registra la salida.

La aplicación obtiene un `Clock` UTC y la zona de negocio mediante configuración inyectada. Así las pruebas podrán fijar el reloj y verificar límites de fecha y cambios estacionales sin depender del reloj del host.

Casos de uso:

- asegurar/consultar la jornada de hoy al acceder;
- retirar la salida tras confirmación explícita;
- registrar la salida tras confirmación explícita;
- devolver resultados explícitos, por ejemplo `OPEN`, `CLOSED`, `REOPENED`, `RECORDED` o `ALREADY_RECORDED`, para resolver carreras entre terminales.

El controlador obtiene el usuario exclusivamente de `AccountPrincipal`. La API no acepta identificadores de usuario, empresa, fecha u hora como autoridad. El backend determina la fecha/hora del servidor al ejecutar la operación.

Todas las mutaciones del día se serializan sobre la fila existente de `users` del usuario autenticado (`SELECT ... FOR UPDATE`) y se ejecutan en una única transacción. Esto coordina también la creación cuando aún no existe fila de jornada. La clave única `(user_id, work_date)` permanece como última defensa de integridad. Cualquier proceso de baja respeta esta misma integridad referencial.

La baja administrativa implementada desactiva la cuenta (`enabled = false`), conserva su identidad y bloquea tanto nuevos inicios de sesión como el uso de tokens ya emitidos. No se borran fichajes ni documentos; las claves únicas globales de usuario/correo permanecen ocupadas para evitar reasignar una identidad asociada a historia de negocio. La retención o anonimización requiere una política explícita posterior.

Rutas HTTP implementadas:

- `GET /api/attendance/today`: consultar la jornada sin modificarla; devuelve `204 No Content` si no existe.
- `POST /api/attendance/today/access`: asegurar la jornada del día y devolver su estado.
- `POST /api/attendance/today/reopen`: retirar la salida vigente tras confirmación.
- `POST /api/attendance/today/clock-out`: registrar salida o comunicar que ya estaba registrada.

Las rutas no recibirán `userId`, `companyId`, fecha ni horas como datos autoritativos del cliente. El endpoint de acceso debe ser idempotente y nunca retirar una salida por sí solo.

### Frontend implementado

- `AttendanceService` encapsula las peticiones autenticadas, sin identificadores de usuario ni horas del navegador.
- `AttendanceWorkflow` coordina las confirmaciones mediante diálogos Angular Material.
- `PrivateLayoutComponent` registra el acceso al crearse tras login, registro o restauración de sesión. La navegación entre pantallas hijas no registra otra entrada ni pregunta de nuevo.
- Si el día tiene salida, se ofrecen **Mantener la salida** y **Continuar jornada**; solo continuar envía la reapertura.
- Al salir con jornada abierta se ofrecen las tres decisiones acordadas. Cancelar conserva la sesión; salir sin fichar no envía un comando de salida.
- Si el backend devuelve una salida ya registrada, se informa y se conserva su hora, también si el cierre ocurrió mientras el diálogo estaba abierto.
- Las acciones pendientes evitan dobles envíos. Destruir el layout cancela sus suscripciones y cierra el diálogo activo, sin generar una salida.
- Un fallo al registrar el acceso se notifica y deja una acción visible de reintento. No se informa de éxito ni se repite automáticamente.
- El estado del fichaje no se persiste en `sessionStorage` o `localStorage`; el backend sigue siendo la fuente de verdad.
- La hora de entrada se muestra junto al nombre en la cabecera de escritorio y en el menú de cuenta en móvil. Es informativa, no un botón de fichaje.
- Los diálogos de reapertura y de salida ya registrada incluyen la hora efectiva de salida, formateada en `Europe/Madrid`. Su tarjeta blanca, bordes suaves, título centrado y botón principal siguen el estilo del login.
- Las mejoras de horas y presentación pasaron 21 pruebas focalizadas Angular y el build de producción. Sigue el aviso de presupuesto del bundle inicial (743,21 kB frente a 600 kB), sin impedir el build.

### Contratos de persistencia y API

| Operación | Resultado persistente | Resultado de negocio esperado |
| --- | --- | --- |
| Acceso sin jornada de hoy | Inserta entrada y salida nula. | Jornada abierta. |
| Acceso con jornada abierta | No modifica la jornada. | Jornada abierta. |
| Acceso con salida | No modifica hasta respuesta del usuario. | Jornada cerrada; frontend pregunta. |
| Reapertura confirmada | Pone `clock_out_at` a nulo. | Reabierta; entrada intacta. |
| Reapertura rechazada | No llama al comando de reapertura. | Sigue cerrada y permite navegar. |
| Finalización confirmada | Escribe salida solo si aún es nula. | Registrada o ya registrada en otro terminal. |
| Finalización rechazada/cierre abrupto | No escribe nada. | Sin nueva salida. |

Los comandos de reapertura y finalización validan el estado actual dentro de la transacción, sin asumir que el estado visto previamente por el frontend sigue vigente.

## 5. Seguridad, integridad y comportamiento ante errores

- Toda operación requiere autenticación y solo afecta al usuario del principal autenticado.
- La falta de autorización no debe revelar fichajes de otros usuarios ni empresas.
- El backend define las horas y el día; no se confía en el reloj del dispositivo.
- Las respuestas de conflicto deben ser estados de negocio esperados, no errores silenciosos ni excepciones genéricas.
- Si falla el registro confirmado de salida, informar claramente del error y no simular que se guardó; permitir reintentar o elegir explícitamente cerrar sesión sin registrar salida.
- No registrar horas laborales ni tokens en logs innecesarios.
- La baja de cuentas desactiva el acceso (`enabled = false`) y preserva identidad, fichajes, documentos y autoría. Las claves foráneas restringen el borrado físico y nunca borran esos datos en cascada.

## 6. Criterios de aceptación

1. El primer acceso autenticado del día crea una jornada con entrada y salida nula.
2. Accesos repetidos o concurrentes no duplican la jornada ni alteran la entrada inicial.
3. Al acceder con una salida vigente, confirmar la reapertura la elimina; rechazarla la conserva y permite usar Deneb.
4. Confirmar la finalización guarda la salida una sola vez; rechazarla no guarda salida.
5. Si otro terminal ya registró la salida, un cierre posterior informa de ello y no cambia la hora existente.
6. Un cierre abrupto nunca genera una salida.
7. La jornada del día siguiente es independiente de la salida (o falta de salida) del día anterior.
8. Ninguna petición puede consultar o modificar fichajes de otro usuario alterando identificadores enviados por el cliente.
9. Las reglas de fecha funcionan correctamente con la zona horaria configurada, incluidos cambios de horario estacional.
10. El flujo funciona tanto tras login como al restaurar una sesión autenticada existente.

## 7. Plan de trabajo por etapas

El estado se actualizará conforme avance el trabajo. Una etapa se marcará como completada cuando su resultado esté implementado o documentado, según corresponda, y verificado.

1. **Completada — Decisiones de producto y datos:** alcance y reglas acordados para la primera versión; zona `Europe/Madrid`, conservación de datos de negocio al dar de baja un usuario, diálogos, errores de red y jornadas por fecha local.
2. **Completada — Diseñar dominio y persistencia:** definido el módulo `attendance`, agregado diario, esquema lógico, claves/restricciones, zona temporal, baja de cuentas y estrategia transaccional de concurrencia.
3. **Completada — Implementar persistencia, casos de uso y API backend:** módulo, agregado/repositorio, migración Flyway V2, acceso idempotente, reapertura, salida confirmada y respuesta `ALREADY_RECORDED`.
4. **Completada — Probar backend:** verificación Maven completa; pruebas de integración de persistencia, ciclo de jornada, concurrencia y baja de cuenta, más pruebas de fechas y cambio estacional en `Europe/Madrid`. Las pruebas automatizadas se ejecutaron con H2 en modo MySQL. El 2026-11-07 el usuario confirmó el arranque local con MySQL desde Spring Boot Dashboard y `/actuator/health` devolvió `{"status":"UP"}`. Esto confirma arranque y salud del backend, pero no sustituye las pruebas de operaciones de fichaje y concurrencia contra MySQL real.
5. **Completada — Integrar el frontend:** acceso a zona privada, diálogos de reapertura y salida, cancelación, salida ya registrada y errores con reintento explícito. Verificado mediante pruebas Angular y build.
6. **Completada — Comprobación funcional de los flujos originales:** el usuario confirmó el 2026-11-07 que las comprobaciones del punto 6 son correctas. La suite Angular previa pasó 43 pruebas y las pruebas de integración backend del ciclo de jornada fueron correctas. Esta confirmación manual no equivale a una ejecución automatizada E2E; las mejoras posteriores de presentación y horas deben volver a comprobarse visualmente.
7. **Completada — Actualizar documentación funcional:** consolidados flujos, diálogos, horas visibles, API, modelo de datos, bajas de usuarios, errores y evidencia de validación en `DOCUMENTACION_TECNICO_FUNCIONAL.md`. Se mantienen explícitas la revisión visual de las mejoras y las verificaciones automatizadas E2E/MySQL aún pendientes; completar la documentación no acredita esas pruebas.

## 8. Decisiones acordadas para la primera versión

| Tema | Decisión | Motivo |
| --- | --- | --- |
| Zona horaria | Primera versión solo para España, con `Europe/Madrid` para todos los usuarios. Si Deneb se despliega en otras regiones, la zona deberá poder configurarse según el ámbito del despliegue. | La zona IANA aplica automáticamente los cambios estacionales y no depende de la zona local del servidor. |
| Baja de usuarios | No borrar físicamente cuentas referenciadas por datos de negocio; desactivar el acceso y conservar documentos, fichajes y autoría. La retención y cualquier anonimización se definirán solo cuando existan requisitos explícitos. | Los usuarios pueden ser autores de albaranes, facturas, pedidos, fichajes y otros registros que deben seguir existiendo. |
| Diálogo de cierre | Ofrecer **Finalizar jornada y cerrar sesión**, **Cerrar sesión sin registrar salida** y **Cancelar**. Cancelar mantiene la sesión abierta. | Distingue la decisión de fichaje de la decisión de abandonar la sesión. |
| Fallo de red al salir | No afirmar que la salida se registró. Informar del error y permitir reintentar o elegir explícitamente cerrar sesión sin registrar salida; no crear una salida automáticamente. | Evita resultados ambiguos entre el estado local y el servidor y respeta que la salida requiere confirmación. |
| Trabajo que cruza medianoche | En la primera versión, cada fecha local corresponde a una jornada independiente. | Evita introducir reglas de turnos nocturnos no solicitadas. |

No quedan decisiones funcionales pendientes para el alcance de esta primera versión. La configuración regional futura, las políticas de retención que requieran requisitos específicos y las funcionalidades fuera de alcance se abordarán cuando formen parte de una etapa posterior.

## 9. Relación con la documentación del proyecto

La documentación de alto nivel de Deneb está en [DOCUMENTACION_TECNICO_FUNCIONAL.md](./DOCUMENTACION_TECNICO_FUNCIONAL.md). Este documento complementa esa vista durante el diseño y la implementación; no sustituye la documentación del comportamiento ya desplegado.
