# Nexo Foro en línea

Aplicación Full Stack para DSY2205, evaluación final de la semana 9. Continúa Nexo Foro e incorpora pruebas del frontend y de los tres servicios backend, análisis con SonarQube y despliegue mediante Docker.

## Componentes

| Componente | Responsabilidad | Puerto local |
|---|---|---:|
| `frontend` | Interfaz Angular adaptable; consume autenticación y foro mediante HTTP | 4200 o 80 con Docker |
| `users-service` | Registro, autenticación JWT, perfiles y administración de usuarios | 8081 |
| `forum-service` | Categorías, temas, comentarios, búsquedas y reportes | 8082 |
| `moderation-service` | Administración de temas y comentarios; requiere rol `ADMIN` | 8083 |
| `database` | Esquema Oracle, categorías iniciales y consultas de verificación | — |
| `postman` | Colección y entorno para recorrer las APIs | — |

## Estructura y responsabilidades

El backend sigue una arquitectura por capas. Los controladores reciben y validan las solicitudes HTTP; los servicios contienen las reglas de negocio; los repositorios acceden a Oracle; las entidades representan las tablas; y los DTO definen el contrato público de la API. La autorización JWT se mantiene en la capa de seguridad.

El frontend separa páginas, modelos, clientes HTTP y estado. `UsersApi`, `ForumApi` y el cliente de moderación llaman a sus servicios; los stores adaptan las respuestas del backend al modelo de pantalla; y las páginas muestran el estado y las validaciones. El token se conserva en el navegador y un interceptor lo agrega a las operaciones protegidas.

## Funcionalidades

- Consultar las cinco categorías y conversaciones guardadas en Oracle; buscar y filtrar por categoría.
- Registrar usuarios, iniciar sesión con correo o nombre de usuario y modificar el perfil.
- Crear temas y respuestas persistentes.
- Distinguir `USER` y `ADMIN` a partir del token emitido por `users-service`.
- Mostrar a `ADMIN` usuarios, temas y comentarios, y guardar acciones de moderación en Oracle mediante un servicio independiente.
- Validar formularios y contraseña: entre 10 y 64 caracteres, mayúscula, minúscula, número y símbolo.
- Adaptar la interfaz a móvil, tablet y escritorio mediante Bootstrap y estilos propios.

La recuperación de contraseña envía un enlace de un solo uso al correo registrado. El enlace vence en 15 minutos.

## Ejecutar localmente

Se requiere JDK 17, Node.js 22.12 o superior, Oracle disponible y el archivo local de configuración. En un esquema nuevo ejecuta `database/01_schema.sql`, `database/02_seed.sql` y `database/05_password_recovery.sql`. En un esquema existente aplica `05_password_recovery.sql` una sola vez para añadir la recuperación.

1. Copia `local-oracle.properties.example` a `local-oracle.properties` y configura `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` y `JWT_SECRET`. No compartas ese archivo.
2. En una terminal, desde `users-service`, ejecuta `mvn spring-boot:run`.
3. En otra terminal, desde `forum-service`, ejecuta `mvn spring-boot:run`.
4. En otra terminal, desde `moderation-service`, ejecuta `mvn spring-boot:run`.
5. Desde `frontend`, instala dependencias y arranca Angular:

```powershell
npm ci
npm start
```

Abre `http://localhost:4200`. El proxy local conecta `/users/api`, `/forum/api` y `/admin/api` con los tres servicios. Para iniciar sesión, usa una cuenta existente en la base de datos o crea una desde el formulario de registro. La cuenta de administrador debe tener el rol `ADMIN` en Oracle.

### Recuperar la contraseña

Configura el servidor de correo en `local-oracle.properties` con las propiedades SMTP del ejemplo. Para enviar correos reales usa un servidor SMTP autenticado con STARTTLS, un remitente admitido por el proveedor y la URL HTTPS pública de Angular en `RECOVERY_FRONTEND_URL`. En Compose estas opciones se leen desde `.env`.

Para la demostración local, abre [Mailpit](https://mailpit.ax/) con `mailpit.exe --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025`. Usa `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`, `SMTP_AUTH=false`, `SMTP_STARTTLS=false` y `RECOVERY_FROM=nexo@example.test`. Reinicia `users-service`, solicita un enlace desde Angular y abre el correo de prueba en `http://127.0.0.1:8025`. Sigue el enlace, elige una contraseña e inicia sesión otra vez.

### Conectar Oracle Cloud

La instancia Autonomous `NEXOFOROS9` está disponible y se verificó con los tres servicios. Descarga su Wallet y extráelo en una ruta local. Usa el alias de `tnsnames.ora` en `DB_URL`, por ejemplo `jdbc:oracle:thin:@nexoforos9_low?TNS_ADMIN=C:/oracle/wallet/NEXOFOROS9`, y configura las credenciales del usuario de aplicación. El esquema ya se preparó en la instancia usada para esta evaluación; al desplegar en otra, ejecuta los scripts SQL en ese esquema. Para Compose, coloca el Wallet en `wallet/` y usa `TNS_ADMIN=/app/wallet`. Los tres servicios incluyen el driver JDBC y Oracle PKI.

## Pruebas unitarias y SonarQube local

Las pruebas del frontend usan Karma y Jasmine. Ejecuta estas comprobaciones desde `frontend`:

```powershell
npm ci
npm test
npm run test:coverage
```

`npm test` mantiene Karma en modo de observación. `npm run test:coverage` ejecuta una sola pasada en Chrome sin interfaz, genera los reportes HTML y LCOV en `frontend/coverage/frontend`, y falla si la cobertura global queda bajo 80% en sentencias, ramas, funciones o líneas.

Para revisar el análisis estático, inicia una instancia local de SonarQube Server en `http://localhost:9000` (sin Docker). El scanner de Sonar se instala junto con las dependencias de `npm ci`; la configuración lee `coverage/frontend/lcov.info`. En Windows, la versión actual de SonarQube Community Build requiere JDK 21 o 25. Después de ejecutar las pruebas con cobertura, configura el token en PowerShell y ejecuta el análisis:

```powershell
$env:SONAR_TOKEN = "tu-token-local"
npm run sonar
```

El reporte de cobertura se genera antes del análisis; SonarQube no ejecuta las pruebas ni calcula la cobertura por sí mismo.

### Backend

Desde la raíz del proyecto, ejecuta cada servicio con Maven:

```powershell
mvn.cmd -B -ntp -f users-service/pom.xml clean verify
mvn.cmd -B -ntp -f forum-service/pom.xml clean verify
mvn.cmd -B -ntp -f moderation-service/pom.xml clean verify
```

También puedes ejecutar `scripts/Test-Backend.ps1` para revisar los tres servicios. Cada compilación exige al menos 80 % de líneas y 80 % de ramas con JaCoCo, sin exclusiones de cobertura. Los informes HTML y XML quedan en `SERVICIO/target/site/jacoco/`. Las pruebas cubren reglas de negocio, controladores HTTP, validaciones, autorización por roles, emisión y lectura de JWT y recuperación de contraseña. El repositorio JDBC de recuperación se prueba con H2; la integración real se comprueba contra Oracle.

Con SonarQube iniciado y `SONAR_TOKEN` definido, ejecuta `scripts/Test-Backend.ps1 -Sonar`. El análisis importa JaCoCo y los resultados de JUnit en tres proyectos separados: `nexo-foro-users-service`, `nexo-foro-forum-service` y `nexo-foro-moderation-service`. También puedes analizar un servicio después de `verify`:

```powershell
mvn.cmd -B -ntp -f users-service/pom.xml org.sonarsource.scanner.maven:sonar-maven-plugin:5.5.0.6356:sonar
```

La revisión registró 32 pruebas backend aprobadas. SonarQube mostró 98,5 % de cobertura en usuarios, 97,8 % en foro y 97,9 % en moderación; las ramas alcanzaron 100 % en los tres proyectos. Estos valores corresponden a la revisión y se recalculan al ejecutar los análisis.

## Ejecutar con Docker

1. Copia `.env.example` a `.env` y define `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` y un `JWT_SECRET` propio de al menos 32 bytes.
2. Si usas Autonomous Database, coloca el Wallet en la carpeta local ignorada `wallet/` y configura la URL Oracle para usarlo.
3. Desde la raíz del proyecto ejecuta:

```powershell
docker compose up --build
```

El frontend estará en `http://localhost`; puedes cambiar el puerto con `HTTP_PORT`. Los servicios quedan publicados solo en la interfaz local en `http://localhost:8081`, `http://localhost:8082` y `http://localhost:8083`. Para enviar solicitudes por Nginx, usa `/users/api`, `/forum/api` y `/admin/api`. El Wallet y `.env` se excluyen de Git y del paquete de entrega.

Los controles de salud comprueban Oracle antes de arrancar Angular. El correo es opcional en local; para comprobar también SMTP configura `SMTP_HEALTH_ENABLED=true` junto con sus credenciales. El procedimiento para un servidor y Oracle Autonomous está en [DEPLOYMENT.md](DEPLOYMENT.md). La conexión con Oracle Cloud se verificó con 36 comprobaciones HTTP locales y 36 adicionales desde la URL pública de AWS Academy.

## Entrega

El ZIP incluye fuentes Angular y Spring Boot, scripts SQL, colección y entorno de Postman, arquetipo Maven, los README del proyecto y configuración Docker. No debe incluir `.env`, `local-oracle.properties`, Wallet ni archivos de compilación.
