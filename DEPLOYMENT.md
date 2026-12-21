# Despliegue con Docker y Oracle Autonomous

## Estado comprobado

Las cuatro imágenes se construyeron en Docker. Los tres servicios se conectaron con Wallet a la base Oracle Autonomous **NEXOFOROS9** (Always Free, Oracle 19c, región Santiago). El esquema de aplicación tiene las cinco categorías y se migraron 10 usuarios, 7 temas y 9 comentarios. La aplicación completa pasó 36 comprobaciones de integración contra esta base, incluidas autenticación, moderación y recuperación de contraseña mediante Mailpit. Los registros temporales de las pruebas se eliminaron.

## Base de datos

1. En Oracle Cloud, comprueba que `NEXOFOROS9` figure como disponible. Descarga su Wallet desde **Database connection** y extráelo en `wallet/`, fuera del control de versiones.
2. Crea un usuario de aplicación con cuota de almacenamiento y permisos `CREATE SESSION`, `CREATE TABLE` y `CREATE SEQUENCE`. Usa esa cuenta para los servicios; reserva `ADMIN` para administrar la base.
3. En el esquema nuevo ejecuta, en orden, `database/01_schema.sql`, `database/02_seed.sql` y `database/05_password_recovery.sql`. El último script se aplica una sola vez. Un esquema existente solo necesita las migraciones que aún no tenga.
4. Usa el alias `nexoforos9_low` de `wallet/tnsnames.ora` en `DB_URL`. Dentro de Docker la ruta es `/app/wallet`, con independencia de la ubicación del proyecto en el equipo anfitrión.

La conexión usa JDBC Thin con mTLS y Wallet, siguiendo la [documentación de Oracle](https://docs.oracle.com/en/cloud/paas/autonomous-database/serverless/adbsb/connect-jdbc-thin-wallet.html). Mantén la validación del certificado. En Linux los archivos del Wallet deben ser legibles por el usuario `spring` del contenedor; no los publiques ni les concedas permisos de escritura globales.

Always Free permite un máximo de 30 sesiones simultáneas, según sus [restricciones de recursos](https://docs.oracle.com/en/cloud/paas/autonomous-database/serverless/adbsb/autonomous-always-free.html). Cada servicio usa como máximo cinco conexiones y mantiene una inactiva como mínimo: una instancia de cada servicio suma hasta 15 conexiones. Ajusta `DB_POOL_MAX_SIZE` y `DB_POOL_MIN_IDLE` al agregar réplicas u otros clientes para respetar el límite total.

## Configuración y arranque

El servidor necesita Docker Engine con Compose, acceso saliente a Oracle y al servidor SMTP, y capacidad para construir Angular y tres aplicaciones Java. El despliegue conserva los datos en Oracle; recrear los contenedores no reinicia el esquema.

```sh
cp cloud.env.example cloud.env
```

Completa `cloud.env` con la cuenta de aplicación, un secreto JWT aleatorio de al menos 32 bytes, el alias del Wallet y las credenciales SMTP. Configura `RECOVERY_FRONTEND_URL` con el origen público de Angular, sin ruta adicional. Los tres servicios comparten el mismo secreto JWT. En Linux restringe el archivo con `chmod 600 cloud.env`.

```sh
docker compose --env-file cloud.env config --quiet
docker compose --env-file cloud.env up -d --build --wait --wait-timeout 180
docker compose --env-file cloud.env ps
```

Publica el frontend mediante el puerto 80. Mantén 8081, 8082 y 8083 accesibles solo desde el servidor: Compose los enlaza a `127.0.0.1`. Nginx distribuye las solicitudes a `/users/api`, `/forum/api` y `/admin/api`; `/admin` sigue siendo una ruta de Angular. Para uso público con cuentas reales, configura un dominio y HTTPS mediante un proxy con certificado válido delante del puerto HTTP.

Los servicios verifican su conexión con Oracle antes de iniciar el frontend. `SMTP_HEALTH_ENABLED=true` también exige que SMTP responda; úsalo con correo configurado en el servidor. En local puede ser `false` cuando la recuperación por correo no se está utilizando. Esto no simula envíos ni vuelve operativa una cuenta SMTP ausente.

## Comprobación del despliegue

Desde el servidor:

```sh
curl --fail http://127.0.0.1:8081/actuator/health
curl --fail http://127.0.0.1:8082/actuator/health
curl --fail http://127.0.0.1:8083/actuator/health
curl --fail http://127.0.0.1/forum/api/categories
```

Desde otro equipo abre la URL pública y comprueba registro, inicio de sesión, perfil, búsqueda, publicación, comentario y recuperación de contraseña. Con una cuenta `ADMIN`, oculta y restaura un tema y un comentario. Comprueba en Oracle que los cambios se persistieron. La recuperación requiere recibir el correo y usar el enlace una sola vez. Conserva la URL y evidencia de la instancia para la presentación.

Si falla el arranque, consulta `docker compose --env-file cloud.env logs --tail=100`. Un error de capacidad al crear Autonomous debe resolverse en OCI antes de probar JDBC; cambiar variables de Spring no proporciona capacidad al servicio.

## Detención

```sh
docker compose --env-file cloud.env down
```

Esto detiene la aplicación. No detiene ni elimina la máquina virtual, discos o base de datos del proveedor; administra esos recursos por separado para evitar cargos.
