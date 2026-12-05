const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { createApp } = require('../src/app');

describe('API de tareas', () => {
  let app;

  beforeEach(() => {
    app = createApp({ dbPath: ':memory:' });
  });

  afterEach(async () => {
    await app.locals.close();
  });

  test('GET /health confirma que SQLite está disponible', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.estado).toBe('ok');
  });

  test('GET /metrics informa estado saludable antes del primer error', async () => {
    const response = await request(app).get('/metrics');
    expect(response.body.estado).toBe('ok');
    expect(response.body.errores).toBe(0);
    expect(response.body.alertas).toEqual([]);
  });

  test('POST y GET crean y listan tareas', async () => {
    const created = await request(app).post('/api/tareas').send({ titulo: 'Configurar pipeline' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ id: 1, titulo: 'Configurar pipeline', completada: false });

    const listed = await request(app).get('/api/tareas');
    expect(listed.body).toEqual([created.body]);
  });

  test('POST rechaza un título vacío o ausente', async () => {
    expect((await request(app).post('/api/tareas').send({})).status).toBe(400);
    expect((await request(app).post('/api/tareas').send({ titulo: '   ' })).status).toBe(400);
  });

  test('POST rechaza títulos mayores a 120 caracteres', async () => {
    const response = await request(app).post('/api/tareas').send({ titulo: 'a'.repeat(121) });
    expect(response.status).toBe(400);
  });

  test('PATCH alterna completada y devuelve 404 para tareas inexistentes', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Escribir pruebas' });
    const updated = await request(app).patch('/api/tareas/1');
    expect(updated.status).toBe(200);
    expect(updated.body.completada).toBe(true);
    expect((await request(app).patch('/api/tareas/99')).status).toBe(404);
  });

  test('DELETE elimina una tarea y devuelve 404 cuando no existe', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Tarea temporal' });
    const deleted = await request(app).delete('/api/tareas/1');
    expect(deleted.status).toBe(200);
    expect(deleted.body.eliminada.id).toBe(1);
    expect((await request(app).get('/api/tareas')).body).toHaveLength(0);
    expect((await request(app).delete('/api/tareas/999')).status).toBe(404);
  });

  test('GET /metrics expone métricas, memoria y alerta tras un error HTTP', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Medir' });
    await request(app).get('/api/tareas/999');
    const response = await request(app).get('/metrics');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      errores: 1,
      tareas: 1,
      estado: 'degradado'
    });
    expect(response.body.solicitudes).toBeGreaterThanOrEqual(3);
    expect(response.body.segundosActivo).toEqual(expect.any(Number));
    expect(response.body.memoria.rssBytes).toBeGreaterThan(0);
    expect(response.body.alertas[0].codigo).toBe('ERRORES_HTTP_MAYOR_A_CERO');
  });

  test('una solicitud JSON mal formada devuelve 400', async () => {
    const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const response = await request(app)
        .post('/api/tareas')
        .set('Content-Type', 'application/json')
        .send('{"titulo":');
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Solicitud no válida');
    } finally {
      errorLog.mockRestore();
    }
  });

  test('los errores de SQLite se registran y responden con 500', async () => {
    const brokenApp = createApp();
    const originalNodeEnv = process.env.NODE_ENV;
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await brokenApp.locals.close();
      process.env.NODE_ENV = 'production';
      const responses = await Promise.all([
        request(brokenApp).get('/health'),
        request(brokenApp).get('/api/tareas'),
        request(brokenApp).post('/api/tareas').send({ titulo: 'Fallará' })
      ]);
      expect(responses.map(response => response.status)).toEqual([500, 500, 500]);
      expect(errorLog).toHaveBeenCalled();
      expect(log).toHaveBeenCalled();
    } finally {
      if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = originalNodeEnv;
      log.mockRestore();
      errorLog.mockRestore();
    }
  });

  test('las tareas persisten entre conexiones SQLite al usar una ruta de archivo', async () => {
    const dbPath = path.join(os.tmpdir(), `tareas-${process.pid}-${Date.now()}.db`);
    const firstApp = createApp({ dbPath });
    try {
      await request(firstApp).post('/api/tareas').send({ titulo: 'Persistir' });
      await firstApp.locals.close();

      const secondApp = createApp({ dbPath });
      try {
        const response = await request(secondApp).get('/api/tareas');
        expect(response.body).toMatchObject([{ id: 1, titulo: 'Persistir', completada: false }]);
      } finally {
        await secondApp.locals.close();
      }
    } finally {
      if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    }
  });
});
