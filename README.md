# Lista de Tareas DevOps — ITLA

Proyecto de Electiva 1: Introducción a DevOps. Incluye una API Node.js/Express con persistencia SQLite, una interfaz estática, pruebas automatizadas con cobertura, análisis estático, Docker y CI/CD con GitHub Actions. El flujo usa servicios gratuitos de GitHub; no requiere Azure ni cuentas pagas.

## Arquitectura

- **Aplicación:** Node.js 20 y Express; la API y el frontend estático se sirven desde el mismo proceso.
- **Persistencia:** SQLite crea automáticamente la tabla `tareas`. En producción, el archivo predeterminado es `data/tareas.db`; `DB_PATH` permite cambiarlo. En `NODE_ENV=test` se usa `:memory:` cuando no se especifica otra ruta.
- **Contenedor:** imagen Alpine ligera publicada en GitHub Container Registry (GHCR).
- **Calidad y entrega:** ESLint y Jest/Supertest validan el código. GitHub Actions prueba cada push/PR a `main`, construye la imagen y publica GHCR y GitHub Pages al integrar cambios a `main`.

## API

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/health` | Confirma disponibilidad de SQLite: `{"estado":"ok"}`. |
| `GET` | `/metrics` | Solicitudes, errores HTTP, tareas, segundos activo, memoria, estado y alertas. |
| `GET` | `/api/tareas` | Lista las tareas almacenadas. |
| `POST` | `/api/tareas` | Crea una tarea con JSON `{"titulo":"..."}` (entre 1 y 120 caracteres). |
| `PATCH` | `/api/tareas/:id` | Alterna el estado `completada`. |
| `DELETE` | `/api/tareas/:id` | Elimina la tarea y la devuelve bajo `eliminada`. |

Las respuestas de validación son `400`; una tarea inexistente produce `404`. Los logs de solicitudes se escriben como JSON en stdout e incluyen nivel, método, ruta, estado, duración, timestamp y alerta. `/metrics` activa estado `degradado` y una alerta cuando se registra al menos una respuesta HTTP de error (`4xx` o `5xx`).

## Desarrollo local

Requiere Node.js 20 o superior y npm. No es necesario instalar SQLite por separado.

```sh
npm install
npm run lint
npm test
npm start
```

La aplicación queda disponible en `http://localhost:3000`. Para seleccionar dónde guardar la base de datos, defina `DB_PATH` antes de iniciar (por ejemplo, `DB_PATH=./data/dev.db`). El directorio se crea automáticamente. Para pruebas aisladas, Jest utiliza una base en memoria y la suite verifica persistencia real mediante un archivo temporal.

## Docker y GHCR

La construcción de la imagen instala las dependencias nativas requeridas por SQLite durante la etapa de instalación de paquetes y elimina las herramientas de compilación después. El proceso corre como el usuario no privilegiado `node`; la base reside en `/app/data/tareas.db`.

```sh
docker build -t proyecto-devops-itla .
docker run --rm -p 3000:3000 -v tareas-data:/app/data proyecto-devops-itla
```

Para descargar la imagen publicada (si es pública):

```sh
docker pull ghcr.io/dariel029/proyecto-devops-itla:latest
docker run --rm -p 3000:3000 -v tareas-data:/app/data ghcr.io/dariel029/proyecto-devops-itla:latest
```

También se publica una etiqueta inmutable con el SHA del commit. Si GHCR solicita autenticación, inicie sesión con una cuenta GitHub que tenga acceso al paquete. Consulte [la guía de instalación](docs/GUIA_INSTALACION.md) para alternativas de configuración.

## CI/CD y operación

La explicación de los jobs y permisos está en [Pipeline CI/CD](docs/PIPELINE_CICD.md). Para interpretar `/health`, `/metrics`, los logs y responder a alertas, consulte el [Manual de operaciones](docs/MANUAL_OPERACIONES.md). La [Guía de instalación](docs/GUIA_INSTALACION.md) amplía los pasos para Windows, Linux, macOS y Docker. Las decisiones y aprendizajes del proyecto se documentan en [Lecciones aprendidas](docs/LECCIONES_APRENDIDAS.md).

GitHub Pages publica solo el frontend estático; la API y la base SQLite se ejecutan en el contenedor. Pages no proporciona un backend Node persistente.
