# Nexo Foro en línea · DSY2205 EFT Semana 9

Nexo es un foro web adaptable conectado a tres microservicios Spring Boot y una base Oracle compartida. Las cuentas, publicaciones, comentarios y acciones administrativas se guardan en Oracle a través de las APIs.

## Incluye

- Frontend Angular 21 con Bootstrap, navegación responsive, formularios validados, perfil y panel de administración.
- `users-service`: registro, acceso JWT, consulta/edición de perfil y operaciones administrativas de usuarios.
- `forum-service`: categorías, temas, comentarios, búsqueda y reportes.
- `moderation-service`: consulta, ocultamiento y restauración de temas y comentarios para el rol `ADMIN`.
- Scripts SQL, colección y entorno Postman, arquetipo Maven, Dockerfiles, Compose y configuración Nginx.
- Pruebas de Angular con Karma y Jasmine; pruebas backend con JUnit, Mockito y Spring Security; JaCoCo y configuración para SonarQube local.
- Procedimiento de despliegue con Docker y Oracle Autonomous en `DEPLOYMENT.md`, plantilla `cloud.env.example` sin credenciales y opción de Mailpit privado para demostrar el correo.

## Arquitectura

Los tres servicios backend se organizan por capas `controller`, `service`, `repository`, `model`, `dto` y `security`. El frontend separa `pages`, `models`, `core` (clientes HTTP y token) y `services` (estado de sesión y foro).

## Verificación local

Sigue las instrucciones del [README](README.md) para iniciar Oracle, los tres microservicios y Angular. En `frontend`, ejecuta `npm run test:coverage` para correr las pruebas y generar el informe LCOV. Con SonarQube iniciado localmente, configura el token de análisis y ejecuta `npm run sonar`.

En la revisión final pasaron 90 pruebas de Angular. SonarQube registró 92,8 % de cobertura y un Quality Gate aprobado. Con Oracle XE se comprobó el inicio de sesión administrativo, el ocultamiento y la restauración de una conversación desde Angular, y el restablecimiento de contraseña con un correo capturado en Mailpit.

La ampliación backend incorpora 32 pruebas aprobadas. SonarQube registró 98,5 % de cobertura en usuarios, 97,8 % en foro y 97,9 % en moderación. Maven falla si cualquier servicio queda bajo 80 % de líneas o de ramas. Las cuatro imágenes Docker se construyeron y los servicios se conectaron tanto con Oracle XE como con Oracle Autonomous.

Con los cuatro contenedores activos se aprobaron 36 comprobaciones HTTP contra Oracle XE y otras 36 contra Oracle Autonomous: rutas de Angular, registro, acceso, perfil, categorías, búsqueda y reporte, publicaciones y comentarios, rechazo de operaciones sin permisos, ocultamiento y restauración, correo de recuperación en Mailpit, cambio de contraseña y rechazo del enlace ya consumido. Las cuentas y publicaciones temporales se retiraron al terminar.

## Alcance de la verificación

La base `NEXOFOROS9` quedó disponible en Oracle Cloud. Se creó un usuario de aplicación independiente de `ADMIN`, se aplicaron los scripts SQL y se migraron 10 usuarios, 7 temas y 9 comentarios. La conexión mTLS con Wallet y la persistencia de los tres servicios se comprobaron mediante la prueba de integración. El despliegue público en AWS Academy pasó otras 36 comprobaciones HTTP en `http://3.80.102.26` el 21 de diciembre de 2026. La IP puede cambiar al reiniciar el laboratorio.

El restablecimiento por correo usa un enlace de un solo uso, con vigencia de 15 minutos. Las demostraciones local y AWS usan Mailpit como buzón SMTP privado. Para entregar correos reales hay que configurar un servidor SMTP autenticado.

## Configuración sensible

El archivo `local-oracle.properties`, `.env`, Wallet de Oracle, tokens y credenciales reales se configuran localmente y no se incluyen en Git ni en el ZIP.
