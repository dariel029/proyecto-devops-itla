const express = require('express');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const MAX_TITULO_LENGTH = 120;
const DEFAULT_DB_PATH = path.join(__dirname, '..', 'data', 'tareas.db');

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(error) {
      if (error) return reject(error);
      resolve(this);
    });
  });
}

function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) return reject(error);
      resolve(row);
    });
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) return reject(error);
      resolve(rows);
    });
  });
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function createApp(options = {}) {
  const app = express();
  const configuredDbPath = options.dbPath || process.env.DB_PATH;
  const dbPath = configuredDbPath || (process.env.NODE_ENV === 'test' ? ':memory:' : DEFAULT_DB_PATH);

  if (dbPath !== ':memory:' && !dbPath.startsWith('file:')) {
    fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  }

  const db = new sqlite3.Database(dbPath);
  const dbReady = run(db, `
    CREATE TABLE IF NOT EXISTS tareas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      completada INTEGER NOT NULL DEFAULT 0
    )
  `);
  app.locals.ready = dbReady;
  const metricas = { solicitudes: 0, errores: 0, inicio: Date.now() };

  app.use((req, res, next) => {
    metricas.solicitudes += 1;
    const inicio = Date.now();
    res.on('finish', () => {
      if (res.statusCode >= 400) metricas.errores += 1;
      const alerta = metricas.errores > 0 ? 'ERRORES_DETECTADOS' : null;
      const nivel = res.statusCode >= 500 ? 'error' : (res.statusCode >= 400 ? 'warn' : 'info');
      if (process.env.NODE_ENV !== 'test') {
        console.log(JSON.stringify({
          nivel,
          metodo: req.method,
          ruta: req.path,
          estado: res.statusCode,
          ms: Date.now() - inicio,
          timestamp: new Date().toISOString(),
          alerta
        }));
      }
    });
    next();
  });

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/health', asyncRoute(async (req, res) => {
    await dbReady;
    await get(db, 'SELECT 1 AS disponible');
    res.json({ estado: 'ok' });
  }));

  app.get('/metrics', asyncRoute(async (req, res) => {
    await dbReady;
    const row = await get(db, 'SELECT COUNT(*) AS total FROM tareas');
    const alertas = metricas.errores > 0
      ? [{ codigo: 'ERRORES_HTTP_MAYOR_A_CERO', totalErrores: metricas.errores }]
      : [];
    const memoria = process.memoryUsage();
    res.json({
      solicitudes: metricas.solicitudes,
      errores: metricas.errores,
      tareas: row.total,
      segundosActivo: Math.floor((Date.now() - metricas.inicio) / 1000),
      memoria: { rssBytes: memoria.rss, heapUsedBytes: memoria.heapUsed },
      estado: alertas.length > 0 ? 'degradado' : 'ok',
      alertas
    });
  }));

  app.get('/api/tareas', asyncRoute(async (req, res) => {
    await dbReady;
    const tareas = await all(db, 'SELECT id, titulo, completada FROM tareas ORDER BY id');
    res.json(tareas.map(tarea => ({ ...tarea, completada: Boolean(tarea.completada) })));
  }));

  app.post('/api/tareas', asyncRoute(async (req, res) => {
    const titulo = typeof req.body?.titulo === 'string' ? req.body.titulo.trim() : '';
    if (!titulo) return res.status(400).json({ error: 'El título es obligatorio' });
    if (titulo.length > MAX_TITULO_LENGTH) {
      return res.status(400).json({ error: `El título no puede superar ${MAX_TITULO_LENGTH} caracteres` });
    }

    await dbReady;
    const result = await run(db, 'INSERT INTO tareas (titulo) VALUES (?)', [titulo]);
    const tarea = await get(db, 'SELECT id, titulo, completada FROM tareas WHERE id = ?', [result.lastID]);
    res.status(201).json({ ...tarea, completada: Boolean(tarea.completada) });
  }));

  app.patch('/api/tareas/:id', asyncRoute(async (req, res) => {
    await dbReady;
    const result = await run(db, `
      UPDATE tareas
      SET completada = CASE WHEN completada = 0 THEN 1 ELSE 0 END
      WHERE id = ?
    `, [Number(req.params.id)]);
    if (result.changes === 0) return res.status(404).json({ error: 'Tarea no encontrada' });

    const tarea = await get(db, 'SELECT id, titulo, completada FROM tareas WHERE id = ?', [Number(req.params.id)]);
    res.json({ ...tarea, completada: Boolean(tarea.completada) });
  }));

  app.delete('/api/tareas/:id', asyncRoute(async (req, res) => {
    await dbReady;
    const id = Number(req.params.id);
    const tarea = await get(db, 'SELECT id, titulo, completada FROM tareas WHERE id = ?', [id]);
    if (!tarea) return res.status(404).json({ error: 'Tarea no encontrada' });
    await run(db, 'DELETE FROM tareas WHERE id = ?', [id]);
    res.json({ eliminada: { ...tarea, completada: Boolean(tarea.completada) } });
  }));

  app.use((req, res) => res.status(404).json({ error: 'Recurso no encontrado' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    console.error(JSON.stringify({
      nivel: status >= 500 ? 'error' : 'warn',
      mensaje: error.message,
      metodo: req.method,
      ruta: req.path,
      timestamp: new Date().toISOString()
    }));
    res.status(status).json({ error: status >= 500 ? 'Error interno del servidor' : 'Solicitud no válida' });
  });

  app.locals.close = async () => {
    await dbReady;
    await new Promise((resolve, reject) => {
      db.close(error => (error ? reject(error) : resolve()));
    });
  };

  return app;
}

module.exports = { createApp };
