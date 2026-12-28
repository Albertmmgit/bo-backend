# 📖 Documentación de la API REST - Backend NestJS

Documentación completa y actualizada de la API del sistema de gestión para concesionario y talleres (Autenticación JWT, Recuperación de Contraseña, Cambio Obligatorio de Primer Ingreso, Control de Roles, Carrocería, Renting, Informes y Estadísticas, Garantías y Administración).

---

## 🌐 Configuración General

- **URL Base:** `http://localhost:3000/api`
- **Formato de Intercambio:** `JSON` (`application/json`)
- **CORS:** Habilitado para todos los orígenes (`origin: true`, métodos: `GET,HEAD,PUT,PATCH,POST,DELETE`)
- **Puerto por defecto:** `3000`
- **Seguridad:** JSON Web Tokens (JWT) con estándar `Authorization: Bearer <token>` y contraseñas hasheadas con `bcryptjs` (salt 10).

---

## 📑 Índice de Endpoints

1. [Autenticación, JWT, Recuperación y Roles (`/api/auth`)](#1-módulo-de-autenticación-y-roles-apiauth)
2. [Tableros, Columnas y Tarjetas (`/api/tableros`)](#2-módulo-de-tableros-apitableros)
3. [Informes y Métricas Operativas (`/api/informes`)](#3-módulo-de-informes-y-estadísticas-apiinformes)
4. [Tarjetas Archivadas (`/api/archivadas`)](#4-módulo-de-tarjetas-archivadas-apiarchivadas)
5. [Garantías (`/api/garantias`)](#5-módulo-de-garantías-apigarantias)
6. [Etiquetas (`/api/etiquetas`)](#6-módulo-de-etiquetas-apietiquetas)
7. [Usuarios y Administración (`/api/usuarios`)](#7-módulo-de-usuarios-apiusuarios)
8. [Modelos de Datos](#8-modelos-de-datos)

---

## 1. Módulo de Autenticación y Roles (`/api/auth`)

Gestiona el ciclo de vida de usuarios, autenticación mediante JWT, política de **cambio de contraseña en primer ingreso**, sistema de **recuperación de contraseña con código temporal** y autorización RBAC.

### Acceso y sesiones
- La clave de las sesiones es `JWT_SECRET`, en `backend/.env` (32 caracteres o más). Sin ella el servidor no arranca. Al cambiarla, todos tienen que volver a entrar.
- Las contraseñas tienen 8 caracteres como mínimo. Los usuarios nuevos reciben una provisional al azar, que se enseña una sola vez a quien los crea.
- Con la contraseña provisional (`debeCambiarPassword: true`) solo responden `cambiar-password` y `perfil`; el resto devuelve `403`.
- Al cambiar una contraseña dejan de valer las sesiones que esa persona tuviera abiertas (`401`).
- **Usuario demo** para pruebas: `demo@concesionario.com` / `Demo-12345`, administrador general. Se crea al arrancar con `NODE_ENV=development`; con cualquier otro valor se desactiva. Para quitarlo del todo: borrar `prepararUsuarioDemo` (`database-seeder.service.ts`), `entrarComoDemo` y su botón (`pages/login`) y el usuario en Administración.
- Límites cada 15 minutos (`429` al superarlos). Se guardan en memoria y se ponen a cero al reiniciar el servidor:

| Qué | Máximo |
| :--- | :--- |
| Entradas fallidas por correo y ordenador | 10 |
| Entradas fallidas por ordenador | 100 |
| Códigos de recuperación pedidos por correo | 3 |
| Códigos probados por correo | 5 |

---

### 1.1 Iniciar Sesión (Login)
- **Método:** `POST`
- **Ruta:** `/api/auth/login`
- **Cuerpo (Body):**
  ```json
  {
    "email": "carlos.ruiz@taller.com",
    "password": "MiPassword2026!"
  }
  ```
- **Respuesta:** `200 OK`
  ```json
  {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "token_type": "Bearer",
    "expires_in": "8h",
    "debeCambiarPassword": false,
    "user": {
      "id": "usr-2",
      "nombre": "Carlos Ruiz",
      "email": "carlos.ruiz@taller.com",
      "rol": "Administrador de sección",
      "seccion": "carroceria",
      "estado": "Activo",
      "avatarColor": "#8e44ad",
      "ultimoAcceso": "Hoy, 18:15",
      "debeCambiarPassword": false
    }
  }
  ```

---

### 1.2 Cambiar la Contraseña
- **Método:** `POST`
- **Ruta:** `/api/auth/cambiar-password`
- **Cabeceras:** `Authorization: Bearer <access_token>`
- **Cuerpo (Body):**
  ```json
  {
    "nuevaPassword": "MiPasswordDefinitiva2026!"
  }
  ```
- Fuera del primer ingreso hace falta también `passwordActual`. Si es incorrecta, o la nueva es igual, `400`.
- **Respuesta:** `200 OK` con un `access_token` nuevo: el anterior deja de valer.

---

### 1.3 Solicitar Recuperación de Contraseña
- **Método:** `POST`
- **Ruta:** `/api/auth/recuperar-password`
- **Cuerpo (Body):** `{ "email": "maria.lopez@taller.com" }`
- Envía por correo un código de 6 dígitos que vale 15 minutos. Si el correo (`SMTP_*`) no está configurado, el código solo aparece en el registro del servidor.
- **Respuesta:** `200 OK`, igual exista o no la cuenta.

---

### 1.4 Restablecer Contraseña con Código
- **Método:** `POST`
- **Ruta:** `/api/auth/restablecer-password`
- **Cuerpo (Body):** `{ "email": "maria.lopez@taller.com", "token": "825443", "nuevaPassword": "NuevaPassword2026!" }`
- **Respuesta:** `200 OK`

---

### 1.5 Registro / Generación de Usuarios por Admin
- **Método:** `POST`
- **Ruta:** `/api/auth/register`
- **Cuerpo (Body):**
  ```json
  {
    "nombre": "Elena Sánchez",
    "email": "elena@taller.com",
    "password": "PasswordProvisional123",
    "rol": "Usuario de sección",
    "seccion": "carroceria",
    "avatarColor": "#e91e63"
  }
  ```
- **Respuesta:** `201 Created`

---

### 1.6 Perfil y Verificación de Token
- **Perfil:** `GET /api/auth/perfil` (o `/me`) con cabecera `Authorization: Bearer <token>`.
- **Verificar validez:** `GET /api/auth/verificar-token`.

---

### 1.7 Control de Acceso por Roles (RBAC)
Cada usuario tiene un rol y, salvo el administrador general, una sección (`renting`, `carroceria` o `garantias`). El servidor lo comprueba en cada petición y responde `403` si no hay permiso.

| Acción | Administrador general | Administrador de sección | Usuario de sección |
| :--- | :--- | :--- | :--- |
| Ver tableros, tarjetas, completadas e incidencias | Todas | Su sección | Su sección |
| Comentar | Todas | Su sección | Su sección |
| Crear, modificar, ordenar y eliminar columnas y tarjetas; archivar, restaurar, marcar pagos y resolver incidencias | Todas | Su sección | No |
| Asignar tarjetas y gestionar las automatizaciones de un tablero | Todas | Su sección | No |
| Crear, modificar y eliminar tableros | Sí | No | No |
| Cambiar el catálogo de etiquetas (es común a las secciones) | Sí | No | No |
| Añadir, cambiar y eliminar las incidencias que se pueden anotar | Todas | Su sección | No |
| Garantías: importar, editar y enviar expedientes, anotar y editar incidencias | Sí | Si su sección es Garantías | No |

En **renting**, cada usuario de sección es de un taller (`tableroId`) y se aplica a él, no a la sección entera: solo ve su tablero (ni el general ni los de otros talleres), con sus incidencias y completadas, y además de comentar puede **crear, modificar y mover** sus tarjetas. No puede completarlas, eliminarlas, asignarlas ni cambiar columnas.
| Informes (`/api/informes`) y usuarios | Sí | No | No |

- `@Roles('Administrador general')`: `GET /api/auth/solo-admin`
- `@Roles('Administrador general', 'Administrador de sección')`: `GET /api/auth/gestion-taller`

---

## 2. Módulo de Tableros (`/api/tableros`)

Gestiona los tableros Kanban, sus columnas y tarjetas para **Carrocería** y **Renting**.

### 2.0 Tablero general de renting
El tablero con `general: true` devuelve las tarjetas de todos los talleres. No son copias: cada una está guardada solo en su taller y el general las reúne al leerlas, así que cualquier cambio se ve en los dos.

- En él, cada tarjeta incluye `tableroId` y `tableroNombre`, los de su taller.
- Todas las operaciones con tarjetas admiten el id del general y actúan sobre el taller de la tarjeta. Para crear hay que indicar `tableroId` en el cuerpo (`400` si falta). Al moverlas se puede usar el id de la columna del general o el de la del taller.
- **Las columnas son comunes**: añadir, renombrar, ordenar o eliminar una en cualquiera de estos tableros lo hace en todos (`ColumnaEntity.comunId` las relaciona). No se puede eliminar si tiene tarjetas en algún taller (`409`).
- Sus automatizaciones se aplican a las tarjetas de todos los talleres.
- No se puede eliminar (`409`). Los tableros nuevos de renting se crean con sus columnas.

### 2.1 Tableros
- `GET /api/tableros`: Lista los tableros a los que el usuario tiene acceso.
  - Query opcional: `?tipo=carroceria` o `?tipo=renting`.
- `GET /api/tableros/buscar?q=...&tipo=...`: Búsqueda global de tarjetas por título (OR) o descripción.
- `GET /api/tableros/:id`: Detalle de un tablero por su identificador.
- `POST /api/tableros`: Crear un taller de renting (`nombre`, `tipo`, `descripcion`, `icono`, `color`) con las columnas del tablero general. El servidor asigna el id. Carrocería solo tiene un tablero, *Backoffice Carrocería* (id `1`): crear otro devuelve 409.
- `PUT /api/tableros/:id`: Editar nombre, descripción, icono y color. No toca columnas ni tarjetas.
- `DELETE /api/tableros/:id`: Eliminar un tablero completo. El general y el de carrocería no se pueden eliminar (409). Los usuarios de ese taller se quedan sin él hasta que se les asigne otro.

Los datos se validan (`400` si no son correctos). Una columna o tarjeta que pertenece a otro tablero responde `404`, y un ID ya ocupado, `409`.

### 2.2 Columnas
- `POST /api/tableros/:id/columnas`: Añadir una columna nueva al flujo.
- `PUT /api/tableros/:id/columnas/:columnaId`: Editar nombre o color de una columna.
- `PATCH /api/tableros/:id/orden-columnas`: Cambiar el orden. Cuerpo: `{ "columnas": [ids de todas las columnas en el orden nuevo] }`.
- `DELETE /api/tableros/:id/columnas/:columnaId`: Eliminar una columna del tablero.

### 2.3 Tarjetas
En cada columna van por `fechaCreacion`: las más antiguas arriba y las nuevas abajo. No se pueden colocar a mano.

Crear, editar, mover y asignar devuelven el tablero con lo que hayan cambiado sus automatizaciones.
- `POST /api/tableros/:id/columnas/:columnaId/tarjetas`: Añadir tarjeta a una columna.
- `PUT /api/tableros/:id/columnas/:columnaId/tarjetas/:tarjetaId`: Editar tarjeta (soporta también `/api/tableros/:id/tarjetas/:tarjetaId`).
- `DELETE /api/tableros/:id/columnas/:columnaId/tarjetas/:tarjetaId`: Eliminar tarjeta (soporta también `/api/tableros/:id/tarjetas/:tarjetaId`).
  - Basta con enviar los campos que cambian. `asignadoA` se ignora: tiene su propia ruta.
- `PATCH /api/tableros/:id/tarjetas/:tarjetaId/asignar`: Elegir quién la lleva. Body: `{ "usuarioId": "usr-3" }`, o `null` para dejarla sin responsable. Responde `400` si la persona no está activa o no tiene acceso a la sección. Se le avisa con una notificación de tipo `tarjeta`, salvo que se la asigne a sí misma.
- `GET /api/tableros/:id/tarjetas/:tarjetaId/historial`: Creación, movimientos, asignaciones y cambios automáticos, lo más reciente primero (100 como máximo).
- `POST /api/tableros/:id/mover-tarjeta`: Mover tarjeta a otra columna.
  - Body: `{ "tarjetaId": "t1", "origenColumnaId": "c1-1", "destinoColumnaId": "c1-2" }`
- `POST /api/tableros/:id/tarjetas/:tarjetaId/comentarios`: Añadir nota técnica o comentario.
  - Body: `{ "texto": "Hola @María López", "menciones": ["usr-3"], "enviarEmail": true }`. El autor se toma del token.
  - Cada usuario activo mencionado recibe una notificación y, si `enviarEmail` es `true` y hay SMTP configurado, un email.
  - Body: `{ "autor": "Carlos Ruiz", "texto": "Pieza recibida en almacén.", "colorAvatar": "#8e44ad" }`

### 2.4 Automatizaciones
Reglas de un tablero: cuando pasa algo con una tarjeta, se hacen unas acciones.

- `GET` y `POST /api/tableros/:id/automatizaciones`, `PUT` y `DELETE /api/tableros/:id/automatizaciones/:reglaId`.
- `PATCH /api/tableros/:id/automatizaciones/:reglaId/activa`: `{ "activa": false }` la deja en pausa.
- Cuerpo: `{ "disparador": "entra_columna", "columnaId": "c1-2", "acciones": [{ "tipo": "poner_etiqueta", "etiquetaId": "e1" }] }`.

| `disparador` | Cuándo |
| :--- | :--- |
| `entra_columna` | La tarjeta entra en `columnaId`, también si se crea en ella. |
| `crear` | Se crea una tarjeta en el tablero |
| `incidencia` | Se anota la `incidencia` indicada o, si es `null`, cualquiera |
| `dias_en_columna` | La tarjeta lleva `dias` días naturales seguidos en `columnaId` |

La última se revisa cada minuto y se aplica una sola vez por estancia en la columna (`automatizaciones_aplicadas`). Los días en la columna se cuentan en la tabla `estancias` (ver 3.4).

| `tipo` de acción | Campos |
| :--- | :--- |
| `poner_etiqueta`, `quitar_etiqueta` | `etiquetaId` |
| `asignar` | `usuarioId` |
| `quitar_responsable` | — |
| `avisar` | `usuarioId`, `texto` opcional |
| `crear_tarea` | `usuarioId`, `texto`, `dias` |

En `avisar` y `crear_tarea`, `usuarioId` puede ser `responsable`: quien lleve la tarjeta en ese momento. Las reglas se aplican por orden de creación y lo que cambia una no dispara otras. Si una etiqueta o persona ya no existe, esa acción se omite y consta en el historial. Al eliminar una columna se eliminan sus reglas.

**Carga directa en la base de datos (Power Automate):** cada minuto se aplican las reglas a las tarjetas nuevas, que son las que tienen `tarjetas.reglasAplicadas` a 0, su valor por defecto. No hay que rellenar esa columna. Los cambios hechos directamente en la base de datos sobre tarjetas que ya existían (columna o incidencia) no disparan `entra_columna` ni `incidencia`; las reglas por tiempo sí los tienen en cuenta.

---

## 3. Módulo de Informes y Estadísticas (`/api/informes`)

Calcula y expone métricas operativas de taller en tiempo real.

### 3.1 Resumen Ejecutivo y Métricas KPI
- **Método:** `GET`
- **Ruta:** `/api/informes/resumen`
- **Query Params opcionales:** `?modulo=todos` | `?modulo=carroceria` | `?modulo=renting`
- **Respuesta:** `200 OK`
  ```json
  {
    "modulo": "todos",
    "metricas": [
      {
        "title": "Tarjetas Activas en Tableros",
        "value": "27",
        "trend": "En los tableros",
        "trendUp": true,
        "icon": "🚗",
        "color": "#3b82f6"
      },
      {
        "title": "Tarjetas Archivadas (Histórico)",
        "value": "5",
        "trend": "Completadas",
        "trendUp": true,
        "icon": "📁",
        "color": "#10b981"
      },
      {
        "title": "Tiempo Medio Creación → Archivo",
        "value": "3.5 días",
        "trend": "Sobre 5 completadas",
        "trendUp": true,
        "icon": "⏱️",
        "color": "#8b5cf6"
      },
      {
        "title": "Tasa Global de Incidencias",
        "value": "12.5%",
        "trend": "6 de 12 tarjetas",
        "trendUp": true,
        "icon": "⚠️",
        "color": "#f59e0b"
      }
    ],
    "totalActivas": 27,
    "totalArchivadas": 5,
    "tiempoMedioHoras": 85,
    "tasaIncidenciasPorcentaje": 12.5
  }
  ```

### 3.2 Informe de Tiempos de Resolución
- **Método:** `GET`
- **Ruta:** `/api/informes/tiempos`
- **Query Params opcionales:** `?modulo=todos` | `?modulo=carroceria` | `?modulo=renting`
- **Respuesta:** `200 OK` (Array con cálculo exacto de días, horas y texto formateado como *"2 días, 8 horas"*).

### 3.3 Informe de Incidencias
- **Método:** `GET`
- **Ruta:** `/api/informes/incidencias`
- **Query Params opcionales:** `?modulo=todos` | `?modulo=carroceria` | `?modulo=renting`
- **Respuesta:** `200 OK` (Estadísticas agrupadas por tipo, porcentaje y lista de tarjetas afectadas).

---

### 3.4 Tiempos por columna (Renting)
- **Endpoint:** `GET /informes/renting/columnas` · administradores generales y de la sección Renting.
- **Parámetros opcionales:** `tablero` (nombre), `desde` y `hasta` (entrada en la columna; `hasta` no se incluye).
- **Respuesta:** `{ abiertas, medidas }`. `abiertas` son las tarjetas en curso, con la columna donde están y desde cuándo. `medidas` resume por columna los pasos ya terminados: `n` y los `dias` que suman. Los que no se han medido desde el principio (`completa: false`) no cuentan.
- Se guardan en `estancias` al crear, mover, archivar o restaurar y en una revisión cada minuto, que recoge también los cambios hechos directamente en la base de datos.
- `completa: false`: la tarjeta ya estaba en la columna cuando se empezó a medir (22/12/2026), así que lleva más tiempo del que se sabe.

### 3.5 Totales de las completadas
- **Endpoint:** `GET /informes/completadas` · administradores; el de sección, solo de la suya.
- **Parámetros opcionales:** `seccion`, `tablero` (nombre), `desde` y `hasta` (fecha de creación; `hasta` no se incluye).
- **Respuesta:** número de tarjetas (`n`), `dias` que suman, `minimo`, `mediana` y `maximo`; los mismos totales `porTablero`, `porSeccion`, `porMesCreacion` y `porMesCierre` (mes = año × 12 + mes, de 0 a 11), los `tableros` con completadas y las `ultimas` 200.

---

## Informes diarios por email (`/api/informes-diarios`)
Solo administrador general. Se envían de lunes a viernes a su `hora`, una vez al día por persona, y solo a quien tiene algo pendiente. Necesitan `SMTP_*` y `APP_URL` en `backend/.env`; sin ellos se pueden configurar, pero no se envían.

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/informes-diarios` | `{ emailDisponible, informes }`, cada uno con el resultado de sus últimos `envios` |
| `POST` | `/informes-diarios` | Crea un informe |
| `PUT` | `/informes-diarios/:id` | Lo cambia, activa o pausa |
| `DELETE` | `/informes-diarios/:id` | Lo elimina |
| `POST` | `/informes-diarios/vista-previa/:usuarioId` | Con los datos del informe, `{ asunto, html }` que recibiría ahora; no envía ni guarda nada |

```json
{
  "nombre": "Pendientes de carrocería",
  "activo": true,
  "hora": "08:00",
  "destinatarios": ["usr-2"],
  "contenido": ["incidencias", "paradas", "tareas", "menciones"],
  "alcance": "usuarios",
  "usuarios": ["usr-2", "usr-3"],
  "seccion": null
}
```
- `alcance`: `propio` (cada uno lo suyo), `usuarios` (lo de las personas de `usuarios`) o `seccion` (todo lo de `seccion`, también sin asignar).
- Nadie recibe datos de una sección que no puede ver. Los recordatorios personales solo le llegan a su dueño y no salen en la vista previa de otro.
- Si falla el correo se reintenta cada 15 minutos, hasta 3 horas después de la hora. Al guardarlo pasada la hora, empieza al día siguiente.

---

## Plantillas de mensajes (`/api/plantillas`)
| Método | Ruta | Quién |
|---|---|---|
| `GET` | `/plantillas?seccion=` | Quien ve la sección. Devuelve las suyas y las comunes (`seccion: null`) |
| `POST` / `PUT /:id` / `DELETE /:id` | `/plantillas` | Administradores de la sección; las comunes, solo el general |

Cuerpo: `{ seccion, titulo, texto }`. El texto admite `{titulo}` (la OR), `{empresa}`, `{factura}` e `{incidencia}`, que rellena la pantalla.

---

## 4. Módulo de Tarjetas Archivadas (`/api/archivadas`)

Gestiona las tarjetas archivadas tras marcar el check redondo.

Las completadas se acumulan año tras año en la misma tabla, así que nunca se envían todas: los listados van por páginas y los totales los calcula el servidor. Los índices de `tarjetas` por `archivada`, `fechaPago` y `fechaArchivado` mantienen rápidas estas consultas.

- `GET /api/archivadas`: Una página de las completadas que ve el usuario, `{ tarjetas, total }`. Cada tarjeta lleva `numComentarios` y `ultimoComentario` en lugar de `comentarios`. Todos los parámetros son opcionales:
  - `pago` (`pendientes` | `pagadas`), `seccion` (`renting` | `carroceria`), `tableroId` (con el general, todos los talleres), `empresa` y `taller`, el número de taller (`-` para las que no lo tienen).
  - `desde` y `hasta`: fecha y hora ISO en que se completó; `hasta` no se incluye.
  - `texto`: en el título, la descripción, la factura, la tramitación, la empresa, el número de taller, la columna y las etiquetas, sin distinguir mayúsculas ni acentos.
  - `antiguasPrimero=true`, `saltar` (cuántas se tienen ya) y `limite` (50 si no se indica, 200 como máximo).
- `GET /api/archivadas/resumen`: `{ total, pendientes, sinNumero, masAntigua, tableros, empresas, talleres }`, los totales del cobro y los valores para los filtros.
- `GET /api/archivadas/total?tableroId=...`: `{ total }`, cuántas hay de un tablero.
- `GET /api/archivadas/:id`: La tarjeta con todos sus comentarios.
- `POST /api/archivadas/archivar`: Archiva la tarjeta tal como está guardada y la devuelve. `404` si ya no está en el tablero.
  - Body: `{ "tableroId": "1", "tarjetaId": "t-1" }`
- `POST /api/archivadas/:id/restaurar`: Restaura la tarjeta en ese tablero, en su columna de origen. Con el general, en su taller.
  - Body: `{ "tableroId": "1" }`
- `PATCH /api/archivadas/:id/pago`: Marca o desmarca como pagada (`{ "pagada": true }`). Guarda la fecha y quién lo hizo.
- `PATCH /api/archivadas/:id/facturacion`: Cambia los datos de facturación de una completada y lo anota en su historial. Mismos permisos que el pago.
  - Body: `{ "factura": "FAC-2026-001", "metodoTramitacion": "Peritación", "empresa": "Seguros Norte" }`. Los tres son obligatorios; vacío (`""`) para dejarlo sin indicar.
- `GET /api/archivadas/empresas`: Empresas ya usadas en las tarjetas que ve el usuario, activas o completadas, por orden alfabético.
- `DELETE /api/archivadas/:id`: Eliminación definitiva del archivo.

---

## Incidencias de cada sección (`/api/incidencias`)

Incidencias que se pueden anotar en cada sección. Cada una tiene `id`, `descripcion` (100 caracteres como máximo) y `seccion` (`renting`, `carroceria` o `garantias`).

- `GET /api/incidencias?seccion=renting`: Las de la sección, para quien tenga acceso a ella.
- `POST /api/incidencias`: Crea una (`{ "descripcion": "Permiso caducado", "seccion": "renting" }`). La pantalla envía la sección del módulo en el que se crea. Devuelve 409 si ya existe en esa sección, sin distinguir mayúsculas ni acentos.
- `PUT /api/incidencias/:id`: Cambia la `descripcion`, también en las tarjetas, el seguimiento, las garantías y las automatizaciones de la sección que la tengan. La sección no se puede cambiar.
- `DELETE /api/incidencias/:id`: La elimina. Lo que ya esté anotado conserva su descripción. Devuelve 409 si la usa una automatización.

Crear, cambiar y eliminar es para los administradores de la sección y los administradores generales. Al anotar una incidencia en una tarjeta o un expediente, la API devuelve 400 si no es de su sección.

## Formas de tramitación de cada sección (`/api/formas-tramitacion`)

Las que se pueden elegir en `metodoTramitacion` de las tarjetas de Renting y Carrocería. Mismas rutas, permisos y respuestas que `/api/incidencias` (las dos usan `src/catalogos`):

- `GET /api/formas-tramitacion?seccion=carroceria`, `POST` (`{ "descripcion", "seccion" }`), `PUT /:id` (`{ "descripcion" }`) y `DELETE /:id`.
- Al cambiar una descripción, cambia también en las tarjetas de la sección, en curso y completadas. Al eliminarla, las que ya la tienen la conservan.
- Crear una tarjeta o cambiar su forma de tramitación por otra que no esté en la lista devuelve 400. La que ya tiene se acepta siempre.
- Lo que se cargue directamente en la base de datos no pasa por esta comprobación.

---

## Seguimiento de incidencias de tarjetas (`/api/incidencias-tarjeta`)

El historial se rellena solo: anotar una incidencia en una tarjeta abre un registro, cambiarla lo corrige y volver a `Sin incidencia` lo da por resuelto.

- `GET /api/incidencias-tarjeta?tipo=renting`: Lista las incidencias de un módulo (`renting` o `carroceria`).
- `PATCH /api/incidencias-tarjeta/:id`: Resuelve o reabre (`{ "estado": "RESUELTA" }` o `PENDIENTE`) y actualiza la tarjeta. Devuelve 409 si la tarjeta ya tiene otra pendiente.

---

## 5. Módulo de Garantías (`/api/garantias`)

Reproduce el Excel de garantías. Las columnas con fórmula no se guardan: se calculan al leer (`backend/src/garantias/reglas.ts`).

- `GET /api/garantias`: Lista todos los expedientes.
- `GET /api/garantias/:expediente`: Detalle de un expediente por su número interno.
- `PUT /api/garantias`: Guardado por lotes (botón *"Enviar Cambios"*). De cada expediente se envía el número y solo los campos que cambian: `[{ "expediente": "GAR-2026-0001", "matricula": "1234KBC" }]`. Solo modifica los `PENDIENTE` y devuelve esos.
- `PUT /api/garantias/:expediente`: Actualización de un expediente individual, también enviado. No cambia su número ni su envío.
- `POST /api/garantias`: Creación de un nuevo expediente. `409` si el número ya existe.
- `POST /api/garantias/importar`: Carga expedientes de un Excel (`{ "items": [...] }`). Con `fechaEnvio` (`AAAA-MM-DD`) entran como `ENVIADO` y sin ella como `PENDIENTE`. No repite los que ya existen (misma OR, matrícula y campaña).
- `PATCH /api/garantias/estado-envio`: Cambia el envío (`{ "expedientes": ["GAR-2026-0001"], "estadoEnvio": "ENVIADO" }`). Valores: `PENDIENTE`, `ENVIADO` y `MANUAL` (completado a mano en el CRM). Un estado de reclamación `PENDIENTE DE ENVIAR` pasa a `ENVIADO`, y al revés.

Campos: `or`, `fechaApertura`, `taller`, `matricula`, `tipo` (`C` campaña, `W` mecánica o vacío para que lo decida la descripción), `descripcion`, `fichero`, `estadoReclamacion`, `motivo`, `observaciones`, `ultimoFichaje`; en campañas `campana` y `estadoCampana`; en mecánica `estadoQuiter`, `estadoWris` y `observacionesAdicionales`.

Los expedientes no se borran. Todos están en Campañas o en Mecánica, según su tipo; las campañas `PENDIENTE`, también en Expedientes. **Carga directa en la base de datos (Power Automate):** una fila de `expedientes_garantia` con `fechaEnvio` pasa a enviada al leerla; sin ella, queda sin enviar.

### PWA (`/api/pwa-garantia`)

- `GET /api/pwa-garantia`: Lista las PWA. `estadoOrGm` es el estado de reclamación de esa OR en Mecánica, o `NO ESTA`.
- `POST /api/pwa-garantia` y `PUT /api/pwa-garantia/:id`: Crea o modifica una (`or`, `fechaOr`, `envioPwa`, `taller`, `matricula`, `bastidor`, `descripcion`, `motivo`, `costo`, `estado`, `numeroAutorizacion`, `fechaAprobacion`, `detalle`, `observaciones`).
- `DELETE /api/pwa-garantia/:id`: La elimina.
- `POST /api/pwa-garantia/importar`: Carga las de un Excel. No repite las que tienen la misma OR, motivo y envío.

### Incidencias (`/api/incidencias-garantia`)

- `GET /api/incidencias-garantia`: Lista las incidencias con sus comentarios y las columnas calculadas: `estadoCampana`, `estadoGarantiaMecanica`, `estado` (`RESUELTA`, `CADUCADA` o vacío), `diasParaCaducar`, `tiempoDesdeNotificacion`, `caducada`, `pendiente` y `fechaLimite`.
- `POST /api/incidencias-garantia`: Anota una incidencia en un expediente (`{ "expediente": "GAR-2026-0001", "incidencia": "OPERADOR NO FICHADO" }`) o solo con la `or`. Devuelve 409 si el expediente ya tiene una pendiente.
- `PATCH /api/incidencias-garantia/:id`: Cambia `or`, `fecha`, `taller`, `tipo`, `incidencia`, `comunicacion`, `listo`, `fechaResolucion`, `ultimoFichaje`, `observaciones` o `incidenciaComunicada`. `listo` la cierra y pone la fecha de resolución si no se indica.
- `POST /api/incidencias-garantia/importar`: Carga las de un Excel. No repite las que tienen la misma OR, incidencia y fecha.
- `POST /api/incidencias-garantia/:id/comentarios`: Añade un comentario (`{ "texto", "menciones": ["usr-2"], "enviarEmail": true }`) y avisa a los mencionados.

---

## 6. Módulo de Etiquetas (`/api/etiquetas`)

- `GET /api/etiquetas`: Lista de etiquetas disponibles.
- `POST /api/etiquetas`: Crear nueva etiqueta (`{ "texto": "Híbrido", "color": "#10b981" }`).
- `PUT /api/etiquetas/:id`: Modificar texto o color de una etiqueta, también en las tarjetas que la tienen.
- `DELETE /api/etiquetas/:id`: Eliminar etiqueta y quitarla de las tarjetas.

El texto no se puede repetir (`409`) ni quedar vacío, y el color debe ser hexadecimal (`400`).

---

## 7. Módulo de Usuarios (`/api/usuarios`)

- `GET /api/usuarios`: Lista todos los usuarios sanitizados (sin hashes de contraseña).
- `GET /api/usuarios/:id`: Obtener el detalle de un usuario específico.
- `POST /api/usuarios`: Crear usuario. Sin `password` la respuesta incluye `passwordProvisional`, que tendrá que cambiar al entrar y no se puede volver a consultar.
- `POST /api/usuarios/:id/password-provisional`: Contraseña nueva para quien ha perdido la suya. Devuelve `{ passwordProvisional }` y cierra sus sesiones.
- `PUT /api/usuarios/:id`: Modificar campos del usuario (nombre, rol, sección, taller, contraseña). `tableroId` es obligatorio en los usuarios de sección de renting. Siempre debe quedar un administrador general activo (`409`).
- `PATCH /api/usuarios/:id/toggle-estado`: Alternar rápidamente el estado entre `Activo` e `Inactivo`.
- `DELETE /api/usuarios/:id`: Eliminar usuario del sistema.

---

### Mi día y plazos (cualquier rol autenticado)

- `GET /api/mi-dia`: Tarjetas asignadas al usuario e incidencias pendientes en las que está etiquetado o cuya tarjeta tiene asignada. Un usuario de sección recibe todas las pendientes de su sección (`etiquetados` indica en cuáles está), salvo las que ya se han marcado como resueltas en el DMS. Lo más urgente primero.
- `GET /api/mi-dia?alcance=equipo`: Todo lo pendiente de las secciones que administra; vacío para un usuario de sección.

- `POST /api/mi-dia/incidencias/:id/avisar-resuelta`: Cualquier usuario de la sección, esté o no etiquetado, indica que ya está resuelta en el DMS. Publica un comentario que avisa a quienes hayan etiquetado a alguien en ella y a los administradores de la sección (o a los generales, si no hay nadie). La incidencia sigue `PENDIENTE` hasta que un administrador la cierra; si después etiquetan a alguien que no sea de los avisados, el aviso queda anulado.

Los plazos están en `backend/src/common/plazos.ts` y son **provisionales**:

| Qué | Plazo en días naturales |
| :--- | :--- |
| Incidencia de una tarjeta, desde que se anota | 5 |
| Incidencia de garantía, desde el último fichaje | 30 |
| Incidencia de garantía sin último fichaje, desde su fecha | 10 |
| Tarjeta parada: sin cambios ni comentarios | 5 |

Las tarjetas no tienen fecha límite. La de las incidencias (`fechaLimite`, `AAAA-MM-DD`) se calcula al leerlas.

El servidor revisa los plazos al arrancar y cada hora, y crea una notificación de tipo `plazo`: para los responsables y etiquetados de una incidencia, el día anterior o el mismo día y cuando ha vencido; para quien lleva una tarjeta, cuando está parada. No repite avisos ni envía emails.

### Tareas de la agenda (cualquier rol autenticado)

- `GET /api/tareas`: Las tareas del usuario: pendientes y hechas en los últimos 7 días. `editable` indica si puede cambiarlas.
- `GET /api/tareas?alcance=equipo`: También las de las personas a las que puede asignar; vacío para un usuario de sección.
- `GET /api/tareas/asignables`: Personas activas a las que puede asignar tareas.
- `POST /api/tareas` y `PUT /api/tareas/:id`: `{ titulo, notas?, fecha: "AAAA-MM-DD", hora?: "HH:MM", asignadaAId }`.
- `PATCH /api/tareas/:id/hecha`: `{ hecha: true | false }`.
- `DELETE /api/tareas/:id`

| Acción | Quién |
| :--- | :--- |
| Asignar | Administrador general, a cualquiera. Administrador de sección, a los de su sección. Cualquiera, a sí mismo |
| Cambiar o eliminar | El administrador que la creó y los administradores generales. Los recordatorios personales, solo su dueño |
| Marcar como hecha o reabrir | Quien la tiene asignada y quien puede cambiarla |

Los recordatorios que cada uno se pone a sí mismo solo los ve él.

Se crea una notificación de tipo `tarea` al asignarla, al completarla o reabrirla otra persona, al llegar su día y hora (se revisa cada minuto) y al día siguiente si sigue pendiente. No se envían emails.

### Usuarios mencionables y notificaciones (cualquier rol autenticado)

- `GET /api/usuarios/mencionables?seccion=...`: Usuarios activos con acceso a esa sección o, con `&tableroId=...`, a ese tablero (id, nombre, rol y color), sin email.
- `GET /api/notificaciones`: Últimas 30 notificaciones propias y total sin leer.
- `GET /api/notificaciones/config`: Indica si el envío de email está configurado.
- `PATCH /api/notificaciones/:id/leida`: Marca una notificación propia como leída.
- `PATCH /api/notificaciones/leidas`: Marca todas las propias como leídas.

El email se configura en `backend/.env` con las variables `SMTP_*`, `MAIL_FROM` y `APP_URL` (ver `.env.example`).

---

## 8. Modelos de Datos

### Usuario
```typescript
export type RolUsuario = 
  | 'Administrador general'
  | 'Administrador de sección'
  | 'Usuario de sección';

export type Seccion = 'renting' | 'carroceria' | 'garantias';

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  password?: string;
  rol: RolUsuario;
  seccion?: Seccion | null; // vacía en el administrador general
  tableroId?: string | null; // taller de los usuarios de renting
  estado: 'Activo' | 'Inactivo';
  avatarColor: string;
  ultimoAcceso: string;
  debeCambiarPassword?: boolean;
}
```

### Tablero, Columna y Tarjeta
```typescript
export interface Tablero {
  id: string;
  nombre: string;
  descripcion: string;
  color: string;
  colorDark: string;
  icono: string;
  tipo?: 'carroceria' | 'renting';
  general?: boolean; // reúne las tarjetas de los talleres
  columnas: Columna[];
}

export interface Columna {
  id: string;
  nombre: string;
  color: string;
  tarjetas: Tarjeta[];
}

export interface Tarjeta {
  id: string;
  titulo: string; // «OR: 12345»
  descripcionDetalle?: string;
  etiquetas: Etiqueta[];
  fechaCreacion: string | Date;
  fechaArchivado?: string | Date;
  incidencia?: string;
  factura?: string;
  metodoTramitacion?: string;
  taller?: string; // número de taller, como "501" o "B01" (máx. 20). Columna `taller` de `tarjetas`: la rellena la carga de datos
  empresa?: string; // a quién se factura
  fechaPago?: string | Date | null; // sin fecha: pendiente de pago
  pagadaPor?: string;
  comentarios: Comentario[];
  asignadoA?: { id: string; nombre: string; iniciales: string; colorAvatar: string } | null;
  tableroId?: string; // solo en el tablero general: el taller
  tableroNombre?: string;
}
```

**Título de las tarjetas.** Siempre es `OR: ` y el número de la orden de reparación: letras, cifras, `.`, `/` o `-`, sin espacios y hasta 30 caracteres. Al crear o editar por la API se admite `12345`, `or 12345` u `O/R:12345` y se guarda `OR: 12345`; cualquier otro texto devuelve 400. La carga que escribe directamente en la base de datos (Power Automate) no pasa por aquí: debe escribir `titulo` ya con ese formato.

---

## 🗄️ Capa de Persistencia y Base de Datos (SQLite + TypeORM)

La API cuenta con una capa de persistencia relacional completa mediante **TypeORM** y **SQLite**:

- **Motor de base de datos:** SQLite embebido (`database.sqlite` en la raíz del backend). No requiere configurar servidores externos ni contenedores Docker.
- **Entidades relacionales (`src/database/entities/`):**
  - `UsuarioEntity` (`usuarios`): Gestión de cuentas, roles, hashes bcrypt, tokens de recuperación y estado de primer acceso.
  - `TableroEntity` (`tableros`): Tableros de taller con relación `OneToMany` a columnas.
  - `ColumnaEntity` (`columnas`): Columnas ordenadas con relación `ManyToOne` al tablero y `OneToMany` a tarjetas.
  - `TarjetaEntity` (`tarjetas`): Tarjetas con metadatos, etiquetas JSON, incidencias y relación `OneToMany` a comentarios.
  - `ComentarioEntity` (`comentarios`): Comentarios con autor, fecha e iniciales asociados a la tarjeta.
  - `AutomatizacionEntity` (`automatizaciones`), `AutomatizacionAplicadaEntity` (`automatizaciones_aplicadas`) e `HistorialTarjetaEntity` (`historial_tarjetas`): Reglas de cada tablero e historial de cada tarjeta.
  - `EtiquetaEntity` (`etiquetas`): Catálogo de etiquetas disponibles.
  - `IncidenciaEntity` (`incidencias`): Incidencias que se pueden anotar en cada sección (`descripcion` y `seccion`).
  - `ExpedienteGarantiaEntity` (`expedientes_garantia`): Campañas y garantías mecánicas, enviadas o no.
  - `PwaGarantiaEntity` (`pwa_garantia`) e `IncidenciaGarantiaEntity` (`incidencias_garantia`): Las hojas PWA e incidencias del Excel de garantías.
- **Auto-Seeder (`DatabaseSeederService`):**
  Al arrancar la aplicación (`onApplicationBootstrap`) con `NODE_ENV=development`, si las tablas están vacías, se pueblan automáticamente los 5 usuarios demo, tableros de Carrocería y Renting, tarjetas de ejemplo, etiquetas y garantías de ejemplo inventadas. Los cambios de datos que se aplican una sola vez (`actualizarDatos`) se controlan con `PRAGMA user_version`.

---

## 🌍 Publicar en internet

El front va en Netlify (`netlify.toml`) y el backend en Render. La base de datos es un archivo.

### Versión de pruebas (gratis)

`backend/render.yaml` usa el plan gratuito de Render, que no tiene disco: el servidor se duerme tras 15 minutos sin uso y, cada vez que arranca, **los datos vuelven a los de ejemplo**. Las pantallas lo avisan. Mientras alguien tenga la aplicación abierta no se duerme.

Con `MODO_PRUEBAS=true` y la base vacía se crean los datos de ejemplo y estos usuarios, todos con la contraseña de `CLAVE_PRUEBAS`. Si ya hay usuarios no se toca nada.

| Correo | Rol |
| :--- | :--- |
| `alberto@concesionario.com` | Administrador general |
| `marta.vidal@renting.com` | Administrador de sección · Rentings |
| `laura.gomez@renting.com` | Usuario de Rentings · Taller 1 |
| `pablo.serra@renting.com` | Usuario de Rentings · Taller 2 |
| `carlos.ruiz@taller.com` | Administrador de sección · Carrocería |
| `maria.lopez@taller.com` | Usuario de Carrocería |
| `elena.ortiz@garantias.com` | Administrador de sección · Garantías |

1. **Render:** *New > Blueprint*, elegir el repositorio del backend y rellenar `CLAVE_PRUEBAS` (12 caracteres como mínimo, que no se use en otro sitio) y `ALLOWED_ORIGINS` y `APP_URL` (la dirección de la web en Netlify, con `https://`).
2. **Netlify:** crear la variable `API_URL` con la dirección que da Render y volver a publicar.

### Versión definitiva

Usar `backend/render.produccion.yaml` (al crear el Blueprint, en *Blueprint Path*) y quitar `MODO_PRUEBAS` de `netlify.toml`.

Con `NODE_ENV=production` el servidor no crea datos de ejemplo, desactiva el usuario demo, anula las contraseñas de ejemplo que sigan puestas y, si nadie puede administrar todavía, prepara el administrador de `ADMIN_EMAIL` y `ADMIN_PASSWORD` (12 caracteres como mínimo; tendrá que cambiarla al entrar).

1. **Render:** *New > Blueprint*, elegir el repositorio del backend y rellenar lo que pide:
   - `ADMIN_EMAIL` y `ADMIN_PASSWORD`: el primer administrador.
   - `ALLOWED_ORIGINS` y `APP_URL`: la dirección de la web en Netlify, con `https://`.
   - `SMTP_*` y `MAIL_FROM`: el correo de los avisos. Se pueden dejar vacíos; entonces no se envían.
2. **Netlify:** crear la variable `API_URL` con la dirección que da Render acabada en `/api` y volver a publicar. Mientras falte, Netlify no publica versiones nuevas.
3. **Comprobar `TRUST_PROXY`:** indica cuántos proxies hay delante, para que el límite de intentos distinga a cada persona. Si el valor no es correcto, todos comparten el mismo límite.

Render guarda una copia diaria del disco durante 7 días. Al actualizar el servidor hay unos segundos sin servicio.

---

## 🚀 Puesta en Marcha Rápida

```bash
cd backend
npm run start:dev
```
La API creará automáticamente `database.sqlite` (si no existe), sincronizará el esquema relacional, precargará los datos semilla y estará lista y escuchando en: `http://localhost:3000/api`
