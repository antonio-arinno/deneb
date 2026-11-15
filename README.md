# Deneb

Guía de configuración, ejecución y pruebas del proyecto.

Para conocer las funcionalidades implementadas, la arquitectura, los datos, los límites y la evolución prevista, consulta la [documentación técnico-funcional](./DOCUMENTACION_TECNICO_FUNCIONAL.md). Las decisiones y el seguimiento de implementación del fichaje laboral están en el [documento de trabajo de fichaje](./FICHAJE_LABORAL.md). Los resultados y limitaciones de una ejecución concreta de validación están en el [informe de validación](./runtime-validation-report.md).

El diseño de autorización actual y el criterio para ampliarlo al incorporar
nuevas capacidades se describen en el apartado **Seguridad y límites conocidos**
de la documentación técnico-funcional.

La elección y el cambio de niveles de acceso están implementados y se siguen en
el [plan de acción de roles de usuarios](./ROLES_USUARIOS.md), con evidencia de
pruebas y verificaciones de entorno pendientes.

El alta administrativa permite Usuario/Administrador y el detalle ofrece el
cambio confirmado. El backend aplica la migración Flyway V3 de auditoría al
arrancar; se recomienda backup y revisión de migraciones antes de desplegar.
Reiniciar el backend desde Spring Boot Dashboard y recargar el frontend para
probar esta entrega con MySQL local. No se ha reiniciado el proceso del usuario.

Las pruebas de interfaz `npm run test:e2e -- user-access.ui.spec.ts` simulan toda
la API, no requieren backend ni escriben en la base de datos. Cubren alta, cambio,
cancelación, móvil y dos sesiones. Las reglas reales de API/persistencia se
comprueban por separado en `UserAccessIntegrationTest` con Spring/MockMvc y H2;
no equivalen a una ejecución navegador-API contra MySQL.

## Requisitos

- JDK 21.
- Node.js 22.12 o posterior compatible con Angular 21 y npm 10.
- MySQL 8 y una base de datos vacía `deneb` para ejecutar la aplicación con su configuración normal. El usuario de migración necesita permisos DDL; para el runtime se recomienda una cuenta con privilegios limitados.

## Configuración

La aplicación necesita las variables de entorno `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET_BASE64` y `CORS_ALLOWED_ORIGIN`. El archivo `.env.example` documenta los nombres; Spring no carga archivos `.env` automáticamente.

Para desarrollo desde VS Code, la configuración F5 activa explícitamente el perfil `dev` y carga `.env` desde la raíz de Deneb. Ese perfil usa `DENEB_DB_URL`, `DENEB_DB_USERNAME` y `DENEB_DB_PASSWORD`; completa sus placeholders localmente. La clave `JWT_SECRET_BASE64` debe estar disponible en el entorno de VS Code o configurada localmente en `.env`. Git ignora el `.env`.

En PowerShell, configura las variables necesarias para el perfil normal antes de arrancar la aplicación. Sustituye el usuario y la contraseña de MySQL por valores locales:

```powershell
$env:DB_URL = 'jdbc:mysql://localhost:3306/deneb'
$env:DB_USERNAME = 'deneb'
$env:DB_PASSWORD = '<tu-secreto-local>'
$env:JWT_SECRET_BASE64 = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$env:CORS_ALLOWED_ORIGIN = 'http://localhost:4200'
```

La clave JWT debe contener al menos 32 bytes, permanecer estable entre instancias y protegerse fuera del repositorio. Genera un valor apropiado para el entorno y no guardes secretos en el código, pruebas, logs, frontend ni control de versiones.

Para iniciar desde terminal con el perfil `dev`, define `DENEB_DB_URL`, `DENEB_DB_USERNAME` y `DENEB_DB_PASSWORD` en esa terminal y activa `dev` (por ejemplo, con `--spring.profiles.active=dev` al ejecutar el JAR). La carga de `.env` se configura para VS Code y no es automática desde una terminal cualquiera.

## Ejecución local

Desde la raíz del repositorio, verifica el backend y arranca el JAR cuando MySQL y las variables de entorno estén configurados:

```powershell
.\backend\mvnw.cmd -B clean verify
java -jar backend\main\target\deneb-app-0.1.0-SNAPSHOT.jar
```

En otra terminal, desde `frontend`:

```powershell
npm ci
npm test -- --watch=false
npm run build
npm start
```

El servidor Angular usa `frontend/proxy.conf.json` para enviar `/api` a `http://localhost:8080`. Para otra topología configura el proxy y el origen CORS explícitamente. En producción, sirve Angular bajo HTTPS y configura proxy inverso, CORS y TLS para el entorno.

## Pruebas

### Pruebas backend y frontend

El backend ejecuta las pruebas de integración mediante Maven y Flyway contra H2 en modo de compatibilidad MySQL. H2 permite probar de forma aislada y no sustituye la verificación de migraciones contra MySQL.

```powershell
.\backend\mvnw.cmd -B clean verify
Set-Location .\frontend
npm ci
npm test -- --watch=false
npm run build
```

### Pruebas E2E con Playwright

La suite de navegador requiere Chromium y un backend de pruebas aislado. No reutilices una base de datos con datos existentes: el perfil `test` usa H2 en memoria.

En una terminal PowerShell, desde la raíz del repositorio, inicia el backend:

```powershell
$env:JWT_SECRET_BASE64 = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$env:SERVER_PORT = '8080'
$env:CORS_ALLOWED_ORIGIN = 'http://localhost:4200'
Set-Location .\backend
.\mvnw.cmd -B -pl main -am spring-boot:run -Dspring-boot.run.profiles=test -Dspring-boot.run.useTestClasspath=true
```

Con el backend de pruebas activo, ejecuta desde otra terminal:

```powershell
Set-Location .\frontend
npm run test:e2e
```

Playwright inicia el servidor Angular de desarrollo y prueba flujos de registro/inicio de sesión, persistencia del perfil/cambio de contraseña y aislamiento multiempresa/administración paginada.

La prueba focalizada de notificaciones no requiere backend:

```powershell
npm run test:e2e -- error-snackbar.spec.ts
```

Comprueba mensajes de error de login, ausencia de duplicados, estilo, posición y cierre del Snackbar en escritorio y móvil. Intercepta una respuesta HTTP 401 controlada y no escribe datos. Si Chrome no está instalado, `PLAYWRIGHT_CHROMIUM_EXECUTABLE` permite indicar un navegador Chromium local, por ejemplo Microsoft Edge.

La integración continua ejecuta verificación Maven, pruebas y build Angular, y E2E contra el backend aislado con H2. Consulta el [informe de validación](./runtime-validation-report.md) para los resultados concretos y las limitaciones conocidas de la última ejecución documentada.
