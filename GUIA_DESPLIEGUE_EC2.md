# Guía de despliegue de Deneb en EC2

Guía para preparar una instancia Ubuntu 24.04 con MySQL local, backend Spring
Boot y frontend Angular servido por Nginx. Está pensada para una primera
instalación de pruebas con acceso privado. No contiene contraseñas ni claves.

## Arquitectura y seguridad

- MySQL y Spring Boot se ejecutan en la instancia EC2.
- MySQL solo debe escuchar en `127.0.0.1`; no abras el puerto 3306 en AWS.
- Spring Boot solo debe escuchar en `127.0.0.1:8080`; no abras el puerto 8080.
- Nginx sirve Angular en el puerto 80 y reenvía `/api` a Spring Boot.
- Limita el puerto 22 del Security Group a tu IP pública (`IP/32`).
- Para la primera prueba sin dominio, deja también cerrado el puerto 80 y accede
  mediante un túnel SSH (consulta “Prueba privada”).
- No subas `.env`, claves privadas, contraseñas ni tokens al servidor web o al
  repositorio.

La instancia Canopus consultada tiene 1 vCPU, unos 2 GiB de RAM y un volumen
raíz de unos 6.8 GiB. Ese disco es demasiado justo como referencia: para
Deneb, considera al menos 20 GiB y comprueba el uso con `df -h`. Una instancia
de 2 GiB puede servir para pruebas de poco uso; vigila memoria y disco y
replantea el tamaño antes de producción.

## 1. Comprobaciones iniciales

Conéctate por SSH/PuTTY y confirma Ubuntu, disco, servicios y puertos:

```bash
cat /etc/os-release
lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS
df -h /
sudo ss -lntp
```

Actualiza Ubuntu e instala los componentes:

```bash
sudo apt update
sudo apt upgrade -y
sudo apt install -y mysql-server openjdk-21-jre-headless nginx
```

Activa los servicios:

```bash
sudo systemctl enable --now mysql
sudo systemctl enable --now nginx
```

Si modificaste el tamaño del volumen EBS en AWS, verifica con `lsblk` si
Ubuntu ya ve todo el espacio. No ejecutes comandos de redimensionado hasta
identificar el dispositivo y el tipo de sistema de archivos. Sigue el
procedimiento de AWS para extender la partición/sistema de archivos de ese
dispositivo; no reduzcas el volumen.

## 2. MySQL

Comprueba que MySQL está activo y limitado a localhost:

```bash
sudo systemctl status mysql
sudo ss -lntp | grep 3306
```

Es correcto ver `127.0.0.1:3306` y `127.0.0.1:33060`. No es correcto que MySQL
escuche en `0.0.0.0:3306` o `[::]:3306` para esta arquitectura. No abras los
puertos 3306 ni 33060 en el Security Group.

### Base de datos y cuentas

La separación recomendada es:

1. `deneb_app`: uso normal de la aplicación, DML.
2. `deneb_migrator`: migraciones Flyway, con permisos DDL solo en `deneb`.
3. `deneb_dba`: administración del esquema `deneb`, por ejemplo desde MySQL
   Workbench mediante túnel SSH.
4. `root@localhost`: cuenta administrativa local de MySQL; no se usa desde la
   aplicación.

Genera tres contraseñas diferentes con `openssl` en EC2. Ejecuta el comando
una vez por cada usuario y guarda cada resultado en un gestor de contraseñas:

```bash
openssl rand -hex 32
```

Al ejecutar los `CREATE USER` de abajo, sustituye cada marcador por el
resultado correspondiente. No ejecutes las sentencias con el texto
`REEMPLAZAR_SECRETO_...` literalmente. No compartas las contraseñas ni las
añadas a archivos del repositorio. Abre MySQL localmente sin guardar el
historial interactivo:

```bash
sudo env MYSQL_HISTFILE=/dev/null mysql
```

En el prompt `mysql>`, sustituye cada valor de ejemplo por su contraseña. No
incluyas los signos `<` o `>`:

```sql
CREATE DATABASE deneb
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

CREATE USER 'deneb_app'@'localhost' IDENTIFIED BY 'REEMPLAZAR_SECRETO_APP';
CREATE USER 'deneb_migrator'@'localhost' IDENTIFIED BY 'REEMPLAZAR_SECRETO_MIGRATOR';
CREATE USER 'deneb_dba'@'localhost' IDENTIFIED BY 'REEMPLAZAR_SECRETO_DBA';

GRANT SELECT, INSERT, UPDATE, DELETE
  ON deneb.* TO 'deneb_app'@'localhost';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES
  ON deneb.* TO 'deneb_migrator'@'localhost';

GRANT ALL PRIVILEGES
  ON deneb.* TO 'deneb_dba'@'localhost';

SHOW GRANTS FOR 'deneb_app'@'localhost';
SHOW GRANTS FOR 'deneb_migrator'@'localhost';
SHOW GRANTS FOR 'deneb_dba'@'localhost';
EXIT;
```

`deneb_dba` no tiene permisos globales. Úsala solo para administración y
mantén MySQL accesible únicamente desde la instancia. Para conectarte desde
Workbench, configura un túnel SSH; no cambies `bind-address` ni abras 3306.

### Limitación actual de Flyway

En la configuración actual del proyecto, [application.yml](backend/main/src/main/resources/application.yml)
activa Flyway al arrancar Spring y configura un único datasource (`DB_URL`,
`DB_USERNAME`, `DB_PASSWORD`). Por ello, el backend necesita permisos de
migración durante el arranque. Para esta primera prueba privada, configura el
backend con `deneb_migrator`; `deneb_app` queda creado para una futura
separación.

Esto significa que el proceso de aplicación tendrá temporalmente permisos DDL.
No es la separación final recomendada para producción. Antes de producción,
habrá que ejecutar Flyway como paso separado del despliegue y configurar el
backend para usar `deneb_app` en tiempo de ejecución.

## 3. Construir y desplegar el backend

En tu PC Windows, desde la raíz del repositorio, construye el backend:

```powershell
.\backend\mvnw.cmd -f backend\pom.xml -B -pl main -am -DskipTests package
```

El JAR esperado es:

```text
backend\main\target\deneb-app-0.1.0-SNAPSHOT.jar
```

Transfiérelo por SFTP/WinSCP a `/tmp/deneb-app.jar` en EC2. No transfieras el
archivo `.env` del PC. En EC2 crea un usuario de sistema y el directorio de
despliegue:

```bash
sudo adduser --system --group --home /opt/deneb --no-create-home deneb
sudo install -d -o root -g deneb -m 750 /opt/deneb
sudo install -o root -g deneb -m 640 /tmp/deneb-app.jar /opt/deneb/deneb-app.jar
```

Crea el archivo de entorno:

```bash
sudo install -d -o root -g root -m 700 /etc/deneb
sudo nano /etc/deneb/deneb.env
```

Contenido (reemplaza el marcador por la contraseña de `deneb_migrator`):

```ini
DB_URL=jdbc:mysql://127.0.0.1:3306/deneb
DB_USERNAME=deneb_migrator
DB_PASSWORD=REEMPLAZAR_SECRETO_MIGRATOR
SERVER_PORT=8080
SERVER_ADDRESS=127.0.0.1
DENEB_JWT_SECRET_BASE64=REEMPLAZAR_POR_SECRETO_BASE64
DENEB_ATTENDANCE_ZONE=Europe/Madrid
```

Genera un secreto JWT independiente de las contraseñas de MySQL. Debe ser
aleatorio, contener al menos 32 bytes antes de codificarlo y mantenerse estable
entre reinicios:

```bash
openssl rand -base64 48
```

Copia el resultado en `DENEB_JWT_SECRET_BASE64` dentro de
`/etc/deneb/deneb.env`. No lo guardes en el repositorio ni lo publiques en el
historial de comandos. Protege el archivo:

```bash
sudo chown root:root /etc/deneb/deneb.env
sudo chmod 600 /etc/deneb/deneb.env
```

Crea el servicio systemd:

```bash
sudo nano /etc/systemd/system/deneb.service
```

Contenido:

```ini
[Unit]
Description=Deneb Spring Boot
After=network.target mysql.service
Requires=mysql.service

[Service]
User=deneb
Group=deneb
WorkingDirectory=/opt/deneb
EnvironmentFile=/etc/deneb/deneb.env
ExecStart=/usr/bin/java -Xms256m -Xmx768m -jar /opt/deneb/deneb-app.jar
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Activa y verifica el servicio:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now deneb
sudo systemctl status deneb
sudo journalctl -u deneb -n 100 --no-pager
```

Comprueba que el puerto de Spring solo escucha en localhost y que el health
check responde:

```bash
sudo ss -lntp | grep 8080
curl -i http://127.0.0.1:8080/actuator/health
```

La salida del puerto debe indicar `127.0.0.1:8080`, no `0.0.0.0:8080`. Si el
servicio falla, revisa `journalctl` y corrige el error antes de abrir puertos.

## 4. Construir el frontend y configurarlo en Nginx

En tu PC, desde PowerShell:

```powershell
Set-Location .\frontend
npm ci
npm run build
```

El contenido compilado suele quedar en `frontend\dist\deneb\browser`. Transfiere
el contenido de esa carpeta a `/tmp/deneb-frontend/` en EC2. No subas
`node_modules` ni archivos `.env`.

Antes de transferirlo, crea el directorio de destino en EC2 con tu usuario SSH:

```bash
mkdir -p /tmp/deneb-frontend
chmod 755 /tmp/deneb-frontend
```

En WinSCP, copia el contenido de `browser` directamente dentro de
`/tmp/deneb-frontend/`, incluidas las carpetas `assets` y `media`; no crees
otra carpeta `browser` dentro del destino. Comprueba la transferencia con:

```bash
ls -la /tmp/deneb-frontend
```

En EC2, instala los archivos estáticos:

```bash
sudo install -d -o root -g root -m 755 /var/www/deneb
sudo cp -a /tmp/deneb-frontend/. /var/www/deneb/
```

Crea el sitio de Nginx:

```bash
sudo nano /etc/nginx/sites-available/deneb
```

Contenido:

```nginx
server {
    listen 80;
    server_name _;

    root /var/www/deneb;
    index index.html;
    server_tokens off;

    location /api {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Habilita el sitio. Si el enlace ya existe, comprueba que apunta a
`/etc/nginx/sites-available/deneb` en vez de crearlo de nuevo:

```bash
sudo ln -s /etc/nginx/sites-available/deneb /etc/nginx/sites-enabled/deneb
```

Si está habilitado el sitio por defecto de Nginx, deshabilítalo para que no
intercepte la petición dirigida a Deneb:

```bash
if [ -L /etc/nginx/sites-enabled/default ]; then
  sudo unlink /etc/nginx/sites-enabled/default
fi
```

Valida la configuración antes de recargar Nginx:

```bash
sudo nginx -t
sudo systemctl reload nginx
sudo systemctl status nginx
```

El frontend debe invocar la API mediante rutas relativas `/api/...`. El proxy
de `frontend/proxy.conf.json` solo es para el servidor de desarrollo Angular;
en EC2 el proxy inverso es Nginx. Al servir frontend y API bajo el mismo
origen, no hace falta exponer Spring ni habilitar CORS para el navegador.

## 5. Prueba privada mediante túnel SSH

Mantén el puerto 80 cerrado en el Security Group durante la prueba privada.
En PuTTY configura **Connection → SSH → Tunnels**:

- **Source port:** `8081`
- **Destination:** `127.0.0.1:80`
- Selecciona **Local** y pulsa **Add**.

Abre la sesión SSH y visita `http://localhost:8081` en tu PC. El acceso web
viaja dentro del túnel SSH; el puerto 22 debe seguir limitado a tu IP.

## 6. Publicación posterior con dominio

Cuando decidas hacer pública la aplicación:

1. Configura un registro DNS para el dominio/subdominio hacia la IP de EC2.
   Considera asignar una Elastic IP para que la dirección no cambie al detener
   e iniciar la instancia.
2. Cambia `server_name _;` en Nginx por el dominio real.
3. Abre los puertos 80 y 443 en el Security Group solo si la web debe ser
   pública. Mantén 22 restringido a tu IP y deja cerrados 3306 y 8080.
4. Configura HTTPS con Certbot y el plugin de Nginx, y verifica la renovación
   del certificado.
5. Antes de producción, separa Flyway del usuario de ejecución, establece
   backups automáticos de MySQL y prueba la restauración, monitorización,
   actualizaciones y recuperación de la instancia.

## 7. Actualizaciones posteriores

Para publicar una nueva versión:

1. Construye el nuevo JAR y frontend en tu PC.
2. Transfiere el JAR nuevo a `/tmp/deneb-app.jar` y el frontend nuevo a
   `/tmp/deneb-frontend/`.
3. En EC2 instala el JAR y reinicia el backend:

   ```bash
   sudo install -o root -g deneb -m 640 /tmp/deneb-app.jar /opt/deneb/deneb-app.jar
   sudo systemctl restart deneb
   sudo systemctl status deneb
   sudo journalctl -u deneb -n 100 --no-pager
   ```

4. Copia los archivos estáticos nuevos y recarga Nginx:

   ```bash
   sudo cp -a /tmp/deneb-frontend/. /var/www/deneb/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

Revisa primero el resultado de cada despliegue y los logs si aparece un error.

## 8. Detener y volver a iniciar la instancia EC2

Para apagar temporalmente el servidor, usa **Detener instancia** en AWS, no
**Terminar instancia**. Al detenerla, Ubuntu apagará MySQL, Nginx y Deneb; si
se configuraron como servicios habilitados, se iniciarán de nuevo al arrancar.
El volumen EBS conserva los datos y puede seguir generando coste.

Después de iniciar la instancia, consulta su IP pública actual en la consola
EC2; si no tiene Elastic IP, puede haber cambiado. Conéctate por SSH y
comprueba los servicios:

```bash
sudo systemctl is-active mysql nginx deneb
```

Cada uno debería responder `active`. Si alguno no está activo, intenta
iniciarlo y vuelve a comprobar:

```bash
sudo systemctl start mysql nginx deneb
sudo systemctl is-active mysql nginx deneb
```

Si un servicio no inicia, revisa su estado y los logs antes de seguir:

```bash
sudo systemctl status mysql nginx deneb --no-pager
sudo journalctl -u deneb -n 100 --no-pager
```
