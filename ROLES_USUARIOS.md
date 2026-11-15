# Deneb - plan de acción: niveles de acceso de usuarios

**Estado:** implementación terminada y aceptada funcionalmente por el usuario.
Pendiente únicamente la prueba de concurrencia/migración contra MySQL desechable.  
**Fecha:** 2026-11-07.

Documento de trabajo para permitir elegir el nivel de acceso al crear usuarios
y cambiarlo posteriormente. Las etapas se marcarán como completadas únicamente
cuando se hayan ejecutado y verificado sus criterios de aceptación.

## 1. Objetivo y alcance acordado

Mantener dos niveles de acceso:

- **Usuario:** acceso a las funciones habituales de la aplicación.
- **Administrador:** acceso a las funciones habituales y a las funciones de
  administración de su empresa.

Administrador no significa únicamente gestor de usuarios: podrá recibir nuevas
capacidades administrativas conforme crezca Deneb. En esta entrega no se añaden
privilegios de negocio ni roles personalizados.

### Requisitos

| ID | Requisito |
|---|---|
| REQ-001 | Elegir Usuario o Administrador en el alta administrativa; Usuario es el valor predeterminado. |
| REQ-002 | Mostrar el nivel actual en listado/detalle y cambiarlo desde el detalle mediante una acción independiente del perfil. |
| REQ-003 | Sólo un administrador activo puede asignar/cambiar niveles de cuentas activas de su empresa; el servidor valida autorización y valores. |
| REQ-004 | Impedir cambiar el propio nivel y conservar al menos un administrador activo por empresa, tanto al cambiar niveles como al deshabilitar cuentas, incluso con operaciones concurrentes. |
| REQ-005 | Los cambios de permisos se aplican a las siguientes peticiones de sesiones abiertas; la interfaz actualiza sus permisos sin simular éxito ni cerrar sesión por un 403. |
| REQ-006 | Registrar quién cambió el nivel, cuándo, usuario afectado y nivel anterior/nuevo, en la misma transacción que el cambio. |
| REQ-007 | Preservar registro inicial de empresa, usuarios existentes, baja lógica, referencias, fichaje y navegación actual. |
| REQ-008 | Mantener diseño de fichas, botones redondeados, retorno, confirmaciones y feedback de carga/error; documentar y verificar el resultado. |

### Fuera de alcance

- Roles o permisos personalizados y selección múltiple de roles.
- Reactivación de usuarios.
- Edición del propio rol desde Mi perfil.
- Pantalla de consulta/exportación de auditoría o motivo obligatorio del cambio.
- Historial general de bajas/reactivaciones; la auditoría de esta entrega se
  limita a asignaciones iniciales administrativas y cambios de nivel.
- Modificar el fichaje laboral o trasladar automáticamente el desarrollo al
  scaffolder. Su actualización requerirá un alcance posterior explícito.

## 2. Punto de partida verificado

- `AccountService.createUser` asigna siempre `ROLE_USER`; `registerCompany`
  crea el primer administrador con `ROLE_ADMIN`.
- Los roles existen en `roles` y `users_roles`; no hace falta reemplazar ese modelo.
- `UserResponse` y los modelos de usuario del frontend no incluyen nivel de acceso.
  La respuesta de autenticación sí incluye roles por separado.
- `BearerTokenFilter` ya carga el usuario y sus autoridades de la base de datos
  en cada petición. Debe conservarse y probarse esta propiedad, no introducir
  un segundo mecanismo de revocación innecesario.
- El frontend conserva roles en su sesión: un cambio realizado por otro
  administrador puede dejar menú/guards desactualizados hasta sincronizarlos.
- La baja actual deshabilita la cuenta e impide autobaja; habrá que integrar
  la protección del último administrador en ese mismo caso de uso.

## 3. Etapas y tareas

### Decisiones técnicas cerradas (etapa 1)

- Nivel único `USER`/`ADMIN` en contratos, asociado a `ROLE_USER`/`ROLE_ADMIN`
  en las tablas existentes. Una cuenta con ambos roles existentes se representa
  como ADMIN; una transición deja el rol del nivel elegido. Roles desconocidos
  o ausencia de roles se consideran un error de datos, no un default silencioso.
- Alta: `POST /api/users`, campo opcional `accessLevel`, por omisión USER.
  El registro público mantiene ADMIN inicial y no admite selección de nivel.
- Cambio: `PUT /api/users/{id}/access-level`, cuerpo
  `{ "accessLevel": "ADMIN", "expectedAccessLevel": "USER" }`. Ambos obligatorios.
  Respuesta: usuario actualizado con `accessLevel`; conflicto 409 si el nivel
  anterior no coincide. Un reintento cuyo destino ya es el vigente devuelve
  éxito sin nuevo evento; no sobrescribe un cambio distinto.
- `UserResponse` incorpora `accessLevel`, también para el perfil. La sesión
  reconcilia sus roles desde ese nivel verificado por el servidor.
- V3 añade `user_access_events`: actor, destinatario, empresa, instante UTC,
  nivel previo nullable (alta) y nuevo. FK restrictivas; sin backfill inventado.
- Alta administrativa, cambios y bajas bloquean primero la fila de empresa;
  después verifican actor activo/ADMIN y estado vigente mediante consultas
  con bloqueo. El contador de administradores usa lectura actual con bloqueo,
  no un snapshot anterior de MySQL. Todas las operaciones mantienen ese orden.
- Perfil vigente se consulta al restaurar sesión y al entrar a navegación
  administrativa; un 403 protegido dispara reconciliación sin repetir la
  operación fallida ni cerrar sesión. No polling ni promesa de actualización
  de un navegador inactivo.
- Las pruebas HTTP se ejecutan con contexto Spring/MockMvc y BD H2 aislada.
  MySQL y navegador real se documentarán por separado según evidencia disponible.

### Etapa 1 - Cerrar diseño técnico

**Requisitos:** todos. **Dependencias:** ninguna.

- [x] T001 [Plan:1.1] Definir contratos de alta/cambio/respuesta sobre `backend/web-adapters/src/main/java/com/arinno/deneb/web/contract/AuthContracts.java`, `UserResponse.java` y `backend/web-adapters/src/main/java/com/arinno/deneb/web/user/UserController.java`: valores permitidos, predeterminado compatible para altas sin nivel, endpoint específico de cambio, errores y respuestas.
- [x] T002 [Plan:1.2] Concretar en este documento la representación de nivel único sobre los roles existentes, la auditoría persistente, restricciones, estrategia de bloqueo por empresa y sincronización de sesión del frontend. Revisar datos existentes sin normalizarlos silenciosamente.

**Aceptación:** diseño definido antes de escribir implementación; se explicitan
semántica de cambio sin efecto, comportamiento ante concurrencia y compatibilidad.
Un cambio al mismo nivel no debe generar un evento de cambio ficticio.

### Etapa 2 - Dominio, persistencia y reglas de protección

**Requisitos:** REQ-003, REQ-004, REQ-006, REQ-007. **Dependencias:** etapa 1.

- [x] T003 [Plan:2.1] Añadir transición explícita del nivel en `backend/organization/src/main/java/com/arinno/deneb/organization/domain/UserAccount.java` y consultas/bloqueos necesarios en `backend/organization/src/main/java/com/arinno/deneb/organization/persistence/CompanyRepository.java` y `UserAccountRepository.java`.
- [x] T004 [Plan:2.2] Implementar en `backend/organization/src/main/java/com/arinno/deneb/organization/application/AccountService.java` asignación, cambio y protección del último administrador compartida con `deactivateUser`. Serializar operaciones relevantes por empresa y releer estado/permisos del actor dentro de la transacción, evitando autorizar con un estado anterior al bloqueo.
- [x] T005 [Plan:2.3] Añadir persistencia de auditoría en el módulo `organization` y una nueva migración en `backend/main/src/main/resources/db/migration/`, con nombres/esquema cerrados en T002. No reescribir V1 ni V2; conservar IDs, roles y registros existentes.

**Aceptación:** cambio y auditoría son atómicos. Dos administradores no pueden
dejar simultáneamente una empresa sin administrador activo al degradarse o
deshabilitarse entre sí. Un fallo revierte ambos registros. No se auditan éxitos
que no ocurrieron ni se modifica el historial de fichaje.

### Etapa 3 - API y permisos efectivos

**Requisitos:** REQ-001, REQ-002, REQ-003, REQ-005, REQ-007. **Dependencias:** etapa 2.

- [x] T006 [Plan:3.1] Conectar contratos y endpoint en `backend/web-adapters/src/main/java/com/arinno/deneb/web/user/UserController.java`; incluir el nivel en `UserResponse.java` y `backend/web-adapters/src/main/java/com/arinno/deneb/web/mapping/UserResponseMapper.java`, conservando mappers puros y sin N+1/paginación en memoria.
- [x] T007 [Plan:3.2] Verificar `backend/security/src/main/java/com/arinno/deneb/security/jwt/BearerTokenFilter.java` y `backend/security/src/main/java/com/arinno/deneb/security/identity/AccountPrincipal.java`: las autoridades vigentes gobiernan peticiones con JWT anteriores tanto tras promoción como tras retirada de ADMIN.

**Aceptación:** sólo ADMIN del tenant puede operar; valores inválidos, autobaja
de nivel y conflictos tienen errores explícitos. Perfil/registro público no
aceptan cambios de permisos. Un usuario degradado conserva acceso habitual,
pero recibe 403 al intentar nuevas operaciones administrativas con su JWT anterior.
Las peticiones ya completadas no se deshacen retroactivamente.

### Etapa 4 - Alta con selector y consulta de nivel

**Requisitos:** REQ-001, REQ-002, REQ-008. **Dependencias:** etapa 3.

- [x] T008 [Plan:4.1] Actualizar modelos/servicio en `frontend/src/app/features/users/data/`, `frontend/src/app/shared/models/` y contenedor `frontend/src/app/features/users/form/user-form.component.ts`.
- [x] T009 [Plan:4.2] Integrar selector administrativo Usuario/Administrador y textos acordados en los componentes de alta de usuarios; no añadirlo al registro público ni al formulario de perfil. Mantener validación, errores por campo y bloqueo de doble envío.
- [x] T010 [Plan:4.3] Mostrar nivel con etiquetas legibles en `frontend/src/app/features/users/ui/users-card/` y `frontend/src/app/shared/ui/user-card/`, manteniendo la ficha compacta y el retorno de `frontend/src/app/features/users/detail/`.

**Aceptación:** Usuario aparece seleccionado inicialmente; ambas altas llegan
con el nivel correcto al detalle. No hay selector de permisos en Mi perfil ni
en el registro público; no se duplican formularios compartidos innecesariamente.

### Etapa 5 - Cambio posterior y sincronización de sesión

**Requisitos:** REQ-002, REQ-003, REQ-005, REQ-008. **Dependencias:** etapa 4.

- [x] T011 [Plan:5.1] Añadir acción «Cambiar nivel de acceso» en `frontend/src/app/features/users/detail/`, con confirmación de usuario/nivel anterior/nuevo y advertencia al asignar ADMIN. Cancelar no envía cambios; errores permiten reintento.
- [x] T012 [Plan:5.2] Sincronizar roles efectivos en `frontend/src/app/core/auth/auth-session.service.ts`, sus contratos y guards, junto con `frontend/src/app/core/http/` y `frontend/src/app/layout/private/`. Reutilizar consulta de identidad vigente al restaurar/entrar en sesión y revalidar permisos ante 403 protegido, sin polling, bucles de reintento ni cierre de sesión por falta de permiso.

**Aceptación:** se informa éxito sólo con respuesta del servidor. Si cambian
permisos en otra sesión, la siguiente comprobación de identidad/permiso actualiza
menú y guards; si una pantalla administrativa ya no está permitida, lleva a
Inicio con explicación. No se promete actualización instantánea de un navegador
inactivo sin una petición al servidor. El 401 protegido mantiene su manejo
actual, distinto del 403.

### Etapa 6 - Verificación y aceptación funcional

**Requisitos:** todos. **Dependencias:** etapas 2 a 5.

- [x] T013 [Plan:6.1] Añadir pruebas backend bajo `backend/main/src/test/java/com/arinno/deneb/` para altas USER/ADMIN, cambio, auditoría, rechazo de valores/permisos/otro tenant/autocambio, preservación de datos y JWT previos. Incluir cambios y bajas concurrentes y rollback de auditoría.
- [x] T014 [Plan:6.2] Añadir pruebas frontend junto a los componentes modificados y en `frontend/src/app/features/form-state-flows.spec.ts`: valor predeterminado, confirmación/cancelación, pending/error/reintento, representación y sincronización de permisos.
- [x] T015 [Plan:6.3] Validar el flujo en navegador con cuentas de prueba aisladas, dos sesiones y empresas distintas; extender pruebas de `frontend/e2e/`. Comprobar desktop/móvil, navegación, perfil, registro, paginación y fichaje. Ejecutar primero pruebas focalizadas y luego verificación global de los módulos afectados/build. El usuario confirma que ejecutó las pruebas con MySQL y que son correctas.

**Aceptación:** evidencia de cada regla, especialmente concurrencia y autoridad
vigente. Ejecutar migración/concurrencia en MySQL desechable cuando esté disponible;
H2 no se presenta como prueba equivalente. No usar datos productivos ni declarar
como realizadas verificaciones bloqueadas por el entorno.

### Etapa 7 - Documentación y cierre

**Requisitos:** REQ-007, REQ-008. **Dependencias:** etapa 6.

- [x] T016 [Plan:7.1] Actualizar `DOCUMENTACION_TECNICO_FUNCIONAL.md`, `README.md` y este documento con contratos, permisos, auditoría, comportamiento de sesiones, resultados y limitaciones reales.
- [x] T017 [Plan:7.2] Revisar criterios de aceptación con el usuario y marcar cierre explícito; dejar pendientes claramente identificados, sin dar etapas por completadas sólo por compilar. El usuario confirma: «yo tambien lo he probado, la nueva funcionadad es correcta».

## 4. Cobertura del plan

| Requisito | Tareas | Evidencia prevista |
|---|---|---|
| REQ-001 | T001, T006, T008, T009, T013, T014 | Alta UI/API con ambos niveles y default USER. |
| REQ-002 | T001, T004, T006, T010, T011, T013, T014 | Consulta y cambio específico de nivel. |
| REQ-003 | T002, T003, T004, T006, T011, T013 | Validación backend, tenant y autoridad vigente. |
| REQ-004 | T002, T003, T004, T013, T015 | Autobloqueo y pruebas concurrentes de cambio/baja. |
| REQ-005 | T002, T007, T012, T013, T014, T015 | JWT anterior y dos sesiones con UI sincronizada. |
| REQ-006 | T002, T004, T005, T013 | Eventos persistentes y rollback transaccional. |
| REQ-007 | T002, T003, T005, T007, T013, T015, T016, T017 | Migración y regresión sin pérdida de identidad/fichaje. |
| REQ-008 | T009, T010, T011, T012, T014, T015, T016, T017 | UX responsive, feedback, retorno y documentación. |

## 5. Seguimiento y evidencia

| Etapa | Estado |
|---|---|
| 1. Diseño | Completada. Contratos y reglas cerrados en este documento. |
| 2. Dominio/persistencia | Completada; V3 y transacciones verificadas con H2. |
| 3. API/permisos | Completada; respuestas HTTP y JWT anteriores probados con MockMvc. |
| 4. Alta/consulta | Completada; selector y representación probados. |
| 5. Cambio/sesión | Completada; confirmación, errores y reconciliación probados. |
| 6. Validación | Completada: automatización, MySQL y aceptación funcional del usuario. |
| 7. Documentación/cierre | Completada y aceptada por el usuario. |

- Backend: `clean verify` correcto; 9 pruebas (4 nuevas de acceso, 3 existentes
  de integración y 2 de fechas de fichaje). Incluye alta por defecto y ADMIN,
  promoción/degradación con JWT anterior, tenant/autocambio, conflicto esperado,
  auditoría, rollback, conservación de fichaje/roles y cambio/baja concurrentes.
- Frontend: 65 pruebas Angular correctas y build de producción correcto.
- Navegador: 3 pruebas Playwright con Chrome local y API completamente simulada:
  alta ADMIN, cancelación y cambio; diálogo/ficha móvil sin desbordamiento y
  autocambio bloqueado; dos sesiones con retirada de ADMIN y retorno a Inicio
  sin perder el token. No escriben en la BD y no demuestran integración MySQL.
- El build mantiene el aviso previo del presupuesto inicial de 600 kB:
  bundle inicial de 749,30 kB; no se aumentó el límite para ocultarlo.
- No se ejecutó la aplicación Java ni se reinició el backend del usuario. La V3
  se aplicará mediante Flyway en su siguiente arranque. No se modificó el scaffolder.
- El usuario ha probado la funcionalidad con MySQL y confirma que las pruebas
  son correctas. Esta verificación fue ejecutada por el usuario; no se atribuye
  a los comandos de validación automatizada ejecutados desde esta sesión.

La etapa 6 queda completada con las comprobaciones del usuario. No queda
pendiente la verificación adicional de MySQL.
