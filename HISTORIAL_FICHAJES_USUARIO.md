# Plan de trabajo: historial de fichajes por usuario

**Estado:** aprobado e implementado.  
**Alcance:** fases 1 a 5 ejecutadas; incluye verificación backend H2 y frontend.

## 1. Objetivo

Mostrar el historial de `attendance_days` en:

1. **Mi perfil**, limitado a los fichajes del usuario autenticado.
2. **Detalle de usuario**, para que `ROLE_ADMIN` consulte los fichajes de un usuario de su propia organización.

La presentación será una tabla Angular Material sin filtros ni edición, con paginación, estados de carga, error y vacío. Se conservarán los límites modulares actuales y el aislamiento multiempresa aplicado en el servidor.

## 2. Criterios y decisiones propuestas

- **API diferenciada por caso de uso:** `GET /api/attendance/history` para el usuario autenticado y `GET /api/users/{id}/attendance` para administración. Se evita aceptar un identificador de usuario en la ruta de perfil y se hace explícito el permiso distinto de cada operación.
- **Paginación del servidor:** ambos endpoints aceptarán `page` (por defecto `0`) y `size` (por defecto `20`, máximo `100`) y responderán con el contrato `PageResponse` ya utilizado por el listado de usuarios. El orden será por fecha local descendente; se añadirá un desempate estable si hiciera falta.
- **Límite entre módulos:** `attendance` seguirá sin depender de `organization`. El adaptador web obtendrá el usuario mediante `AccountService.getUser(companyId, id)` antes de pedir el historial por `userId` a `AttendanceService`. La identidad y el `companyId` procederán de `AccountPrincipal`, nunca de parámetros del navegador. Los usuarios inexistentes, deshabilitados o de otra organización quedarán indistinguibles y devolverán `404`, conforme al comportamiento actual de `AccountService`.
- **Contrato del registro:** exponer fecha local (`localDate`, derivada de `workDate`), `clockInAt` y `clockOutAt` como instantes UTC. Una salida nula representa una jornada en curso. El historial no registrará ni alterará fichajes.
- **Formato:** la fecha se tratará como fecha civil, sin desplazarla de día por conversiones de zona; las horas de entrada y salida se presentarán en `Europe/Madrid`, reutilizando `attendanceTime()`. La duración será tiempo transcurrido entre ambos instantes UTC, sin descontar descansos. Para una jornada abierta, la salida mostrará **«En curso»** y la duración no se presentará como total final (marcador vacío).
- **Componente compartido:** crear un componente visual standalone en `shared` que reciba la página de registros y emita cambios de página. Los componentes de perfil y detalle conservarán la responsabilidad de cargar sus datos y gestionar errores de red por separado.

## 3. Fases de implementación

### Fase 1 — Consulta de historial en `attendance`

- Añadir a `AttendanceDayRepository` una consulta paginada por `userId`, ordenada por fecha local descendente.
- Añadir a `AttendanceService` una operación de solo lectura que delegue la consulta y no importe tipos ni servicios de `organization`.
- Definir el DTO HTTP del historial en `web-adapters`, incluyendo la fecha local y los instantes UTC, y adaptar el resultado paginado al `PageResponse` existente.
- No tocar las operaciones actuales de acceso, salida, reapertura ni el contrato de `GET /api/attendance/today`.

### Fase 2 — Endpoints y autorización multiempresa

- Incorporar `GET /api/attendance/history?page=0&size=20`, obteniendo el `userId` exclusivamente de `@AuthenticationPrincipal`.
- Incorporar `GET /api/users/{id}/attendance?page=0&size=20`, protegido con `@PreAuthorize("hasRole('ADMIN')")`.
- Antes de consultar fichajes administrativos, resolver el usuario con la organización del principal mediante `AccountService.getUser(companyId, id)`. Así se mantiene el `404` para objetivos externos, inexistentes o deshabilitados y no se filtra su existencia.
- Validar los parámetros de página con los límites y convenciones del listado de usuarios.

### Fase 3 — Modelo, servicio y componente Angular Material

- Añadir el modelo frontend de registro/página y métodos de lectura en los servicios de datos de perfil y usuarios (o un servicio de historial si reduce duplicación sin ocultar las dos rutas).
- Crear una tabla standalone reutilizable en `frontend/src/app/shared`, con columnas **Fecha**, **Hora de entrada**, **Hora de salida** y **Duración / Total de horas**, y paginador Angular Material.
- Reutilizar `attendanceTime()` para mostrar instantes en `Europe/Madrid`; implementar la duración a partir de los instantes, no de las horas locales formateadas.
- Mantener estados accesibles de carga, error con reintento, lista vacía y paginación; no añadir filtros ni acciones de edición.

### Fase 4 — Integración en las dos pantallas

- En Mi perfil, cargar historial propio junto al perfil sin impedir que la ficha de usuario siga disponible si falla la petición del historial. Proporcionar reintento independiente.
- En el detalle administrativo, consultar el historial del `id` de la ruta una vez identificada la cuenta. Un error del historial no debe ocultar la ficha ni sus acciones actuales.
- Comprobar el comportamiento responsive y que la paginación solicite la página correspondiente al servidor en ambas pantallas.

### Fase 5 — Pruebas y documentación

- Añadir pruebas de integración backend con H2 para permisos, aislamiento multiempresa, orden, paginación, lista vacía y salida nula.
- Añadir pruebas frontend para los servicios/endpoints, tabla, formateo Madrid (incluidos cambios estacionales), duración, estado «En curso», paginación, errores/reintento e integración de perfil y detalle.
- Adaptar o añadir cobertura E2E de acceso al perfil y consulta administrativa si el entorno E2E existente permite verificar estos recorridos sin depender de datos externos.
- Actualizar `DOCUMENTACION_TECNICO_FUNCIONAL.md` tras implementar y verificar: actores y flujos, pantallas, API, arquitectura/límites de seguridad, decisiones funcionales y evidencia de pruebas con su alcance.

## 4. Verificación prevista

- Backend: desde `backend`, ejecutar `.\mvnw.cmd -pl main -am test` (incluye los módulos requeridos y la integración H2 del módulo `main`).
- Frontend: desde `frontend`, ejecutar `npm test` y `npm run build`.
- E2E: ejecutar los casos Playwright pertinentes si hay backend de pruebas disponible junto con el servidor frontend.
- Revisar que el `git diff` final incluya únicamente la implementación acordada, sus pruebas y las actualizaciones documentales directamente relacionadas.

## 5. Resultado de ejecución

El plan fue aprobado en su totalidad y se implementaron las fases descritas. Validación realizada el 2026-11-14:

- Backend: `.\mvnw.cmd -pl main -am test`, correcto (10 pruebas; incluye 3 pruebas de integración H2 para historial, permisos, paginación y aislamiento multiempresa).
- Frontend: `npm test`, correcto (74 pruebas en 19 archivos).
- Frontend: `npm run build`, correcto; bundle inicial de 749,35 kB, por encima del presupuesto de advertencia de 600 kB.
- Playwright y MySQL no se ejecutaron; la configuración Playwright del workspace inicia sólo el frontend y no dispone de un backend de pruebas configurado para esta ejecución.
