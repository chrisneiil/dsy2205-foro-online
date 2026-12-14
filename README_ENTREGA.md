# Nexo Foro en línea · DSY2205 Semana 8

Nexo es un foro web adaptable conectado a tres microservicios Spring Boot y una base Oracle compartida. Las cuentas, publicaciones, comentarios y acciones administrativas se guardan en Oracle a través de las APIs.

## Incluye

- Frontend Angular 21 con Bootstrap, navegación responsive, formularios validados, perfil y panel de administración.
- `users-service`: registro, acceso JWT, consulta/edición de perfil y operaciones administrativas de usuarios.
- `forum-service`: categorías, temas, comentarios, búsqueda y reportes.
- `moderation-service`: consulta, ocultamiento y restauración de temas y comentarios para el rol `ADMIN`.
- Scripts SQL, colección y entorno Postman, arquetipo Maven, Dockerfiles, Compose y configuración Nginx.
- Pruebas de Angular con Karma y Jasmine, y configuración para SonarQube local.

## Arquitectura

Los tres servicios backend se organizan por capas `controller`, `service`, `repository`, `model`, `dto` y `security`. El frontend separa `pages`, `models`, `core` (clientes HTTP y token) y `services` (estado de sesión y foro).

## Verificación local

Sigue las instrucciones del [README](README.md) para iniciar Oracle, los tres microservicios y Angular. En `frontend`, ejecuta `npm run test:coverage` para correr las pruebas y generar el informe LCOV. Con SonarQube iniciado localmente, configura el token de análisis y ejecuta `npm run sonar`.

En la revisión final pasaron 90 pruebas de Angular. SonarQube registró 92,8 % de cobertura y un Quality Gate aprobado. Con Oracle XE se comprobó el inicio de sesión administrativo, el ocultamiento y la restauración de una conversación desde Angular, y el restablecimiento de contraseña con un correo capturado en Mailpit.

## Alcance de la verificación

El aprovisionamiento de la base Autonomous informó falta de capacidad en la región. La conexión con Oracle Cloud sigue pendiente de validación. El README explica cómo conectar los tres servicios cuando la instancia y su Wallet estén disponibles.

El restablecimiento por correo usa un enlace de un solo uso, con vigencia de 15 minutos. La demostración local usa Mailpit como buzón SMTP. Para entregar correos reales hay que configurar un servidor SMTP autenticado.

## Configuración sensible

El archivo `local-oracle.properties`, `.env`, Wallet de Oracle, tokens y credenciales reales se configuran localmente y no se incluyen en Git ni en el ZIP.
