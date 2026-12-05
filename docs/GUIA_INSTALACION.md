# Guía de instalación

## Requisitos

- Node.js 20 o superior y npm para desarrollo local.
- Docker solo si se desea ejecutar el contenedor localmente.
- Una cuenta gratuita de GitHub para CI/CD, GHCR y GitHub Pages. No se requiere Azure.

SQLite se instala como dependencia npm (`sqlite3`); no hace falta levantar un servidor de base de datos.

## Instalar y ejecutar localmente

Desde la raíz del proyecto:

```sh
npm install
npm run lint
npm test
npm start
```

La aplicación escucha por defecto en el puerto `3000`. El puerto se puede cambiar con `PORT`. La base predeterminada es `data/tareas.db`, creada automáticamente al iniciar. Para usar otra ubicación, configure `DB_PATH`:

```sh
# PowerShell
$env:DB_PATH = ".\data\desarrollo.db"
npm start

# Linux/macOS
DB_PATH=./data/desarrollo.db npm start
```

En pruebas, el valor predeterminado es `:memory:` para que cada instancia comience aislada. Para probar persistencia con archivo, la suite crea y elimina un archivo temporal.

## Ejecutar con Docker

El Dockerfile instala las herramientas nativas temporalmente para construir `sqlite3` en Alpine, luego las elimina. El proceso corre como `node`, escucha en el puerto `3000` y verifica `GET /health` mediante `HEALTHCHECK`.

```sh
docker build -t proyecto-devops-itla .
docker run --rm -p 3000:3000 -v tareas-data:/app/data proyecto-devops-itla
```

El volumen `tareas-data` preserva la base al reemplazar el contenedor. Para un archivo local en vez de un volumen administrado, monte un directorio en `/app/data`.

## Usar la imagen publicada

La imagen se publica al hacer push a `main`:

```sh
docker pull ghcr.io/dariel029/proyecto-devops-itla:latest
docker run --rm -p 3000:3000 -v tareas-data:/app/data ghcr.io/dariel029/proyecto-devops-itla:latest
```

Cada publicación también recibe la etiqueta del SHA de GitHub Actions. Si el paquete está configurado como privado, autentíquese con GitHub Container Registry usando un token con permiso de lectura de paquetes; para distribución pública, configure la visibilidad del paquete como pública en GHCR.

## GitHub Pages

El workflow sube el contenido de `public/` como artefacto y lo despliega a Pages solo tras un push exitoso a `main`. Habilite Pages para el repositorio y seleccione GitHub Actions como origen si todavía no está habilitado. El frontend en Pages es estático y no puede acceder a la SQLite del contenedor.
