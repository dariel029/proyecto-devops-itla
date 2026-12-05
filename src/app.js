// Aplicación web mínima: lista de tareas en memoria + endpoints de salud, métricas y alertas.
const express = require('express');
const path = require('path');

const MAX_TITULO_LENGTH = 120;

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  let siguienteId = 1;
  const tareas = [];
  const metricas = { solicitudes: 0, errores: 0, inicio: Date.now() };

  // Registro (log) JSON estructurado de cada solicitud: base para monitoreo y alertas.
  app.use((req, res, next) => {
    metricas.solicitudes++;
    const t0 = Date.now();
    res.on('finish', () => {
      if (res.statusCode >= 500) metricas.errores++;
      const duracionMs = Date.now() - t0;
      const alerta = metricas.errores > 0 ? 'ERRORES_DETECTADOS' : null;
      if (process.env.NODE_ENV !== 'test') {
        console.log(JSON.stringify({
          nivel: res.statusCode >= 500 ? 'error' : 'info',
          metodo: req.method,
          ruta: req.path,
          estado: res.statusCode,
          ms: duracionMs,
          alerta
        }));
      }
    });
    next();
  });

  app.get('/health', (req, res) => res.json({ estado: 'ok' }));

  app.get('/metrics', (req, res) => {
    const alertas = [];
    if (metricas.errores > 0) {
      alertas.push({ codigo: 'ERRORES_5XX_MAYOR_A_CERO', totalErrores: metricas.errores });
    }
    res.json({
      solicitudes: metricas.solicitudes,
      errores: metricas.errores,
      tareas: tareas.length,
      segundosActivo: Math.round((Date.now() - metricas.inicio) / 1000),
      alertas
    });
  });

  app.get('/api/tareas', (req, res) => res.json(tareas));

  app.post('/api/tareas', (req, res) => {
    const titulo = (req.body && typeof req.body.titulo === 'string') ? req.body.titulo.trim() : '';
    if (!titulo) {
      return res.status(400).json({ error: 'El título es obligatorio' });
    }
    if (titulo.length > MAX_TITULO_LENGTH) {
      return res.status(400).json({ error: `El título no puede superar ${MAX_TITULO_LENGTH} caracteres` });
    }
    const tarea = { id: siguienteId++, titulo, completada: false };
    tareas.push(tarea);
    res.status(201).json(tarea);
  });

  app.patch('/api/tareas/:id', (req, res) => {
    const tarea = tareas.find(t => t.id === Number(req.params.id));
    if (!tarea) return res.status(404).json({ error: 'Tarea no encontrada' });
    tarea.completada = !tarea.completada;
    res.json(tarea);
  });

  app.delete('/api/tareas/:id', (req, res) => {
    const id = Number(req.params.id);
    const indice = tareas.findIndex(t => t.id === id);
    if (indice === -1) return res.status(404).json({ error: 'Tarea no encontrada' });
    const [eliminada] = tareas.splice(indice, 1);
    res.json({ eliminada });
  });

  return app;
}

module.exports = { createApp };
