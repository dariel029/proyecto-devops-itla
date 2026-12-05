# Lista de Tareas DevOps — Electiva 1 (ITLA 2026-C-3)

Aplicación web con Node.js/Express, frontend estático, pruebas automatizadas con Jest/Supertest, contenedor Docker y pipeline CI/CD en GitHub Actions[cite: 3, 4, 5].

## Endpoints disponibles
- `GET /health` — Estado de salud del servicio (`{ "estado": "ok" }`).
- `GET /metrics` — Métricas básicas (`solicitudes`, `errores`, `tareas`, `segundosActivo`, `alertas`).
- `GET /api/tareas` — Lista todas las tareas.
- `POST /api/tareas` — Crea una tarea (`{ "titulo": "..." }`, máx. 120 caracteres).
- `PATCH /api/tareas/:id` — Alterna el estado `completada`.
- `DELETE /api/tareas/:id` — Elimina una tarea por `id`.

## Ejecución local
```bash
npm install
npm run lint
npm test
npm start