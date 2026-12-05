# Pipeline CI/CD

El workflow `.github/workflows/ci.yml` se ejecuta en cada `push` y `pull_request` dirigido a `main`. Usa GitHub-hosted runners y servicios gratuitos; no necesita una suscripción a Azure.

## Etapas

1. **Checkout y runtime:** descarga el código y prepara Node.js 20 con caché npm.
2. **Instalación:** `npm install` instala dependencias según el manifiesto y lockfile.
3. **Análisis estático:** `npm run lint` ejecuta ESLint sobre `src/` y `tests/`.
4. **Pruebas:** `npm test` ejecuta Jest/Supertest y aplica los mínimos globales de 80% para ramas, funciones, líneas y sentencias.
5. **Artefacto Pages:** configura Pages y empaqueta `public/`. El frontend se despliega solo en push a `main`, después de superar la validación.
6. **Imagen Docker:** Buildx construye la imagen en pushes y pull requests. Solo en push a `main` se autentica y publica en `ghcr.io/dariel029/proyecto-devops-itla` con las etiquetas `latest` y el SHA del commit.

Si lint, pruebas, cobertura o build de la imagen fallan, el job falla y el despliegue no continúa.

## Permisos y credenciales

El workflow declara `contents: read`, `packages: write`, `pages: write` e `id-token: write`. GHCR utiliza el `GITHUB_TOKEN` efímero del job; no se guarda un token personal en el repositorio. Pages usa los permisos OIDC requeridos por `actions/deploy-pages`.

## Configuración inicial y revisión

- En la configuración del repositorio, habilite GitHub Pages y seleccione GitHub Actions como fuente.
- Tras la primera publicación, revise en Packages la visibilidad deseada de la imagen. Si se distribuirá públicamente, establezca el paquete como público.
- En **Actions**, revise logs de `build-test` y `deploy-pages`. La publicación solo ocurre en pushes directos/integrados a `main`, no en pull requests.
- Use la etiqueta con SHA para reproducir una versión específica; `latest` sigue la publicación más reciente de `main`.
