# ActelGrup Onboarding — Frontend

Aplicación web estática de onboarding para ActelGrup. Está construida únicamente con HTML, CSS y JavaScript puro (módulos ES), sin build, sin dependencias externas y sin backend incluido en este repositorio.

## Estructura

```text
frontend/
  pages/
    index.html          Acceso (login)
    dashboard.html      Panel según rol
    activities.html     Actividades
    schedule.html       Calendario
    configuration.html  Configuración (solo administración)
  js/
    config.js           Configuración de entorno, rutas y modo demo
    session.js          Sesión en sessionStorage y protección de rutas
    api.js              Cliente HTTP con timeout y manejo de 401/403
    auth.js             Autenticación simulada (demo) o contra la API
    login.js            Lógica de la pantalla de acceso
    app.js              Vistas, estado y acciones de la aplicación
    demo-data.js        Datos locales de ejemplo
    demo-store.js       Persistencia y reinicio de los datos del modo demo
    data-normalize.js   Validación y normalización de datos de la API y demo
  css/general.css       Estilos, temas y diseño responsive
  ico/                  Iconos
  img/                  Imágenes
```

## Ejecución local

Los módulos ES no funcionan abriendo los HTML con `file://`. Sirve la carpeta `frontend` por HTTP, por ejemplo:

```powershell
cd frontend
python -m http.server 5500
```

Después abre:

```text
http://localhost:5500/pages/index.html
```

En `localhost` la aplicación detecta automáticamente el entorno de desarrollo, pero el modo demo arranca **desactivado**: la aplicación usa la API real hasta que un administrador lo activa en Configuración.

## Modo demo y entorno

La configuración de arranque vive en `frontend/js/config.js`:

- **Desarrollo**: se detecta en `localhost`, `127.0.0.1` o `::1`. El modo demo está disponible pero desactivado por defecto; se usa la API real hasta que un administrador lo activa en Configuración.
- **Producción**: cualquier otro host. El modo demo queda siempre deshabilitado, no se muestra el selector de rol, no se muestran las credenciales de prueba y no se envía la cabecera `X-Actel-Role`.
- El administrador puede activar o desactivar el modo demo **únicamente desde Configuración → Modo demo** (no hay botón de activación en el panel principal, el panel de error ni ninguna otra pantalla). Al cambiarlo se recarga la aplicación: activarlo prepara la sesión de administrador de prueba; desactivarlo pasa a usar la API real.
- El estado del modo demo se guarda en `localStorage` con la clave `actelDemoEnabled` y solo lo modifica el control de Configuración. No hay ninguna otra acción de la interfaz que lo active.
- Mientras el modo demo está activo se usan datos locales y la autenticación simulada `admin / admin`; no se consulta la API.
- Los cambios realizados en modo demo (estados, avisos y configuración visual) se guardan en `localStorage` con la clave `actelDemoState`. El botón **Restablecer datos** de Configuración → Modo demo borra esos cambios y recupera los datos de ejemplo originales.
- Si el modo demo está desactivado y la API no responde, se muestra un estado de error con botón de reintento. En desarrollo, un administrador puede ir a Configuración y activar allí el modo demo; el panel de error no muestra ningún botón para activarlo.

### Configuración en tiempo de ejecución

Se puede sobrescribir la configuración antes de cargar los módulos mediante `window.ACTEL_CONFIG`:

```html
<script>
  // Ejemplo de configuración en tiempo de ejecución.
  window.ACTEL_CONFIG = {
    environment: "production", // "development" | "production"
    apiBaseUrl: "https://api.ejemplo.com/api",
  };
</script>
```

Opciones reconocidas:

| Opción | Uso |
| --- | --- |
| `environment` | Fuerza `"development"` o `"production"`. |
| `apiBaseUrl` | URL base de la API. |

La URL base de la API también se puede cambiar desde **Configuración** o desde **Personalización visual** del panel de administración; se guarda en `localStorage` con la clave `actelApiBaseUrl`. En el panel principal, el botón **Guardar cambios** de la sección «Personalización visual» aplica el texto de bienvenida, el tema, la visibilidad de avisos y la URL base.

## Contrato de API esperado

Base por defecto: `http://localhost:8080/api`.

| Método | Ruta | Uso |
| --- | --- | --- |
| `POST` | `/auth/login` | Recibe `{ dni, password }` y devuelve `{ role, employeeId, token, mentorId }`. `mentorId` es necesario para el rol `mentor`; si no llega, se usa `employeeId` como alternativa. |
| `GET` | `/employees` | Lista de empleados; cada empleado incluye `mentorId` para indicar su mentor asignado. |
| `GET` | `/tasks` | Lista de actividades. |
| `GET` | `/statuses` | Estados disponibles. |
| `GET` | `/warnings` | Avisos. |
| `GET` | `/view-config` | Configuración visual. |
| `PATCH` | `/tasks/{id}/status` | Cambia el estado de una actividad: `{ status }`. |
| `POST` | `/warnings` | Crea un aviso. |
| `DELETE` | `/warnings/{id}` | Elimina un aviso. |
| `PATCH` | `/view-config` | Guarda texto de bienvenida, tema y visibilidad de avisos. |

Los listados pueden devolver un array directo o un objeto con `content`, `data` o `items`. Las peticiones autenticadas envían `Authorization: Bearer <token>`.

Las respuestas se validan y normalizan en `data-normalize.js` antes de usarse:

- Se descartan empleados, actividades, avisos y estados sin identificador o duplicados.
- Los campos de texto se convierten a cadena y se recortan; los valores ausentes usan textos por defecto.
- Los estados desconocidos en una actividad se sustituyen por `not_started` (o por el primer estado disponible). `/statuses` puede devolver cadenas o `{ value, label }`.
- Un tema no reconocido se normaliza a `green`; `showWarnings` solo acepta booleanos.
- Al crear un aviso se normaliza la respuesta del servidor; si la API no devuelve el aviso, se compone localmente con los datos del formulario.
- Todos los textos se escapan al renderizarse en el HTML.
- Se conserva `mentorId` en empleados y en la sesión del mentor para filtrar por asignación.

### Alcance del rol mentor

- Un mentor solo ve los empleados cuyo `mentorId` coincide con el `mentorId` de su sesión.
- Su panel, sus estadísticas, sus avisos, la lista de actividades y el calendario se limitan a esos empleados asignados.
- El formulario de avisos solo ofrece empleados asignados y las acciones de borrado/creación se rechazan en el cliente si el aviso pertenece a un empleado no asignado.
- Si la sesión del mentor no incluye identificador o no tiene empleados asignados, se muestra un estado vacío y no se carga ningún equipo (cierre seguro).
- El rol administrador sigue viendo todos los empleados y actividades; el rol empleado solo ve sus propios datos y avisos.
- Si la API aún no devuelve `mentorId` en `/auth/login` ni en `/employees`, el mentor no verá empleados hasta que el backend añada esa relación.

En producción la autorización se basa en el token firmado y el rol de la identidad autenticada en el servidor (implementado en `API`). La cabecera `X-Actel-Role` solo se envía en modo demo de desarrollo y la ignora el backend real.

## Integración con la API Spring Boot y PostgreSQL

El proyecto `API` (carpeta `../API`) está conectado al servidor PostgreSQL indicado y sirve todos los endpoints del contrato anterior:

- Base de datos: `jdbc:postgresql://10.2.150.206:5432/postgres`, usuario `postgres`, contraseña `1234` (sobrescribible con `ACTEL_DB_URL`, `ACTEL_DB_USER` y `ACTEL_DB_PASSWORD`).
- Arranque: `cd ../API && .\mvnw.cmd spring-boot:run` (o `java -jar target/API-0.0.1-SNAPSHOT.jar`). Escucha en `http://localhost:8080/api`.
- Al arrancar crea, de forma idempotente y sin tocar el esquema original `NO TOCAR/bbdd_innova_app/onboarding_dam2.sql`, tres tablas propias: `actel_view_config`, `actel_mentor_warnings` y `actel_task_states`.
- Autenticación: `POST /auth/login` valida `national_id` (DNI) y `password_hash` bcrypt de `users`, y devuelve un token HMAC-SHA256 firmado (`Authorization: Bearer <token>`). El servidor valida el token en cada petición y deriva el rol de `app_role`: `admin_hr` → `admin`, `manager` → `mentor` (con `mentorId` = `users.id` para filtrar por `onboardings.manager_id`), `employee` → `employee`.
- Permisos en servidor: el mentor solo recibe empleados/tareas/avisos de su equipo y solo puede crear o eliminar avisos de esos empleados (`403` en otro caso); solo `admin` puede cambiar estados de actividades y la configuración visual; el empleado solo ve sus propios datos. Todas las lecturas requieren token válido (`401` si falta o es inválido).
- CORS: por defecto permite orígenes `http://localhost:*` y `http://127.0.0.1:*` con `Authorization`; en despliegue se restringe con `ACTEL_CORS_ORIGINS`. El secreto de firma se configura con `ACTEL_TOKEN_SECRET`.
- Credenciales de prueba de la base de datos (contraseña `Test1234!` para los nueve usuarios):
  - Administrador: DNI `12345678Z` (Marta Soler Pons).
  - Mentores: `23456789D` (Laura Martí Gil) y `34567890V` (Jordi Puig Ferrer).
  - Empleados: `45678901G`, `56789012B`, `67890123B`, `78901234X`, `X1234567L`, `Y7654321G`.

## Seguridad

- La protección de rutas, el filtrado por mentor y el cierre de sesión del frontend son controles de experiencia de usuario; **no sustituyen la autorización del servidor**.
- El backend debe validar el token en cada petición, aplicar el rol correspondiente y limitar los datos que devuelve a cada usuario (por ejemplo, un empleado solo debería recibir sus propias actividades y un mentor solo los empleados, actividades y avisos de sus empleados asignados).
- Las operaciones de escritura del mentor (`POST /warnings`, `DELETE /warnings/{id}`, `PATCH /tasks/{id}/status`) deben validar en el servidor que el empleado o aviso pertenece a su equipo y responder `403` si no es así.
- No se deben guardar secretos, credenciales reales ni claves de base de datos en el frontend.
- El token se almacena en `sessionStorage` y se elimina al cerrar sesión o al recibir un `401`.
- La integración con PostgreSQL debe hacerse a través de la API; el frontend solo conoce la URL base y el contrato HTTP.

## Diseño adaptable

- El contenedor principal, cabecera y pie usan un ancho máximo contenido (`--content-max: 1200px`) y márgenes laterales fluidos (`--gutter: clamp(12px, 2.2vw, 24px)`), para evitar que la interfaz se estire en monitores grandes y mantener márgenes razonables en móvil.
- La tipografía base es estable (`16px`) y se evita el zoom automático de texto en navegadores móviles (`text-size-adjust`); `body` usa `min-height: 100dvh` con respaldo `100vh` y ajuste de palabras largas.
- Las rejillas de tarjetas usan `auto-fit` con ancho mínimo de 18 rem, reorganizándose de 1 columna en móvil a varias columnas según el espacio disponible sin crecer en exceso.
- En anchos de 820 px o menos la navegación ocupa una fila propia; a 640 px las estadísticas pasan a una columna; a 520 px se apilan calendario, siguiente paso, avisos y modo demo, y los controles táctiles (navegación, botones, selectores) tienen al menos 40 px de alto.
- Por debajo de 420 px la tarjeta de bienvenida apila el anillo de progreso; por debajo de 380 px la cabecera reorganiza el selector de rol y el cierre de sesión a ancho completo, se reducen rellenos y la tipografía de navegación para aprovechar el espacio.
- En móviles en horizontal (altura ≤ 480 px y orientación landscape) la cabecera deja de ser fija para no restar espacio útil a la lectura, y el fondo del login deja de usar `fixed`.

## Comprobaciones manuales

1. Abrir `pages/dashboard.html` sin sesión: debe redirigir a `pages/index.html`.
2. En desarrollo, con modo demo desactivado, el login usa la API real y no muestra credenciales de prueba. Para probar sin backend, activarlo únicamente desde Configuración → Modo demo (en el panel de administrador, sección Modo demo) y entrar con `admin / admin`: debe mostrar el panel de administración y el selector de rol. El panel principal no debe mostrar controles para activar o desactivar el modo demo.
3. En el panel principal de administración, cambiar el texto de bienvenida o el tema y pulsar **Guardar cambios**: debe mostrarse «Configuración guardada.» y conservarse el cambio.
4. Navegar entre Panel, Actividades, Calendario y Configuración; Configuración solo debe aparecer para administración.
5. Cambiar de rol en modo demo y comprobar que las vistas y la navegación se adaptan.
6. Cerrar sesión: debe volver al login y no permitir acceder de nuevo al panel sin iniciar sesión.
7. Desactivar el modo demo desde Configuración: debe recargar usando la API real, ocultar el aviso de credenciales de prueba y dejar de mostrar el selector de rol. El modo demo solo debe poder activarse de nuevo desde Configuración (nunca desde el panel principal, el panel de error, el login, la consola ni un flag de arranque).
8. Con el modo demo desactivado y la API caída, debe mostrarse el panel de error con el botón de reintento y un enlace a Configuración para administradores (no datos de ejemplo ni botón directo de activación); en Configuración, el panel de modo demo permite reactivarlo.
9. Con la API disponible, comprobar la carga de datos y las mutaciones de estado, avisos y configuración.
10. En modo demo, cambiar al rol Mentor: debe mostrar solo los empleados y avisos de su mentor asignado (Laura y Marc para Marta; no Núria), y el formulario de aviso solo debe listar a sus empleados.
11. Con la API real, iniciar sesión como mentor y comprobar que solo aparecen sus empleados asignados, sus actividades y sus avisos; si falta `mentorId`, debe mostrarse «Sin empleados asignados».
12. Probar la interfaz a varios anchos (móvil pequeño 280–320 px, móvil 360–412 px, tableta 768 px, portátil 1366 px, escritorio 1440/1920 px y pantallas grandes, además de móvil en horizontal): no debe haber desplazamiento horizontal, el contenido debe mantenerse en un ancho razonable (máximo contenido ~1200 px) y las tarjetas, cabecera, pie y controles deben adaptarse con botones/selectores táctiles de al menos 40 px en móvil.
13. Revisar la navegación por teclado (incluido el enlace «Saltar al contenido principal» al pulsar Tab al inicio) y que el botón Guardar cambios del panel principal sea accesible y funcione con teclado.
14. Con la API de `../API` y PostgreSQL activos, entrar con `12345678Z` / `Test1234!` (admin), `23456789D` / `Test1234!` (mentor) y `45678901G` / `Test1234!` (empleado): comprobar que los datos proceden de PostgreSQL, que el mentor solo ve su equipo y puede publicar/borrar avisos, que solo el admin cambia estados y configuración, y que un DNI o contraseña incorrectos devuelven `401`.
