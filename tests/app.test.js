const request = require('supertest');
const { createApp } = require('../src/app');

describe('API de tareas', () => {
  let app;
  beforeEach(() => { app = createApp(); });

  test('GET /health responde ok', async () => {
    const r = await request(app).get('/health');
    expect(r.status).toBe(200);
    expect(r.body.estado).toBe('ok');
  });

  test('POST /api/tareas crea una tarea', async () => {
    const r = await request(app).post('/api/tareas').send({ titulo: 'Configurar pipeline' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ id: 1, titulo: 'Configurar pipeline', completada: false });
  });

  test('POST /api/tareas sin título devuelve 400', async () => {
    const r = await request(app).post('/api/tareas').send({});
    expect(r.status).toBe(400);
  });

  test('POST /api/tareas con título mayor a 120 caracteres devuelve 400', async () => {
    const tituloLargo = 'a'.repeat(121);
    const r = await request(app).post('/api/tareas').send({ titulo: tituloLargo });
    expect(r.status).toBe(400);
  });

  test('PATCH /api/tareas/:id alterna completada', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Escribir pruebas' });
    const r = await request(app).patch('/api/tareas/1');
    expect(r.body.completada).toBe(true);
  });

  test('PATCH de una tarea inexistente devuelve 404', async () => {
    const r = await request(app).patch('/api/tareas/99');
    expect(r.status).toBe(404);
  });

  test('DELETE /api/tareas/:id elimina una tarea existente', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Tarea temporal' });
    const del = await request(app).delete('/api/tareas/1');
    expect(del.status).toBe(200);
    expect(del.body.eliminada.id).toBe(1);

    const lista = await request(app).get('/api/tareas');
    expect(lista.body).toHaveLength(0);
  });

  test('DELETE /api/tareas/:id inexistente devuelve 404', async () => {
    const r = await request(app).delete('/api/tareas/999');
    expect(r.status).toBe(404);
  });

  test('GET /metrics cuenta solicitudes, tareas y alertas', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Medir' });
    const r = await request(app).get('/metrics');
    expect(r.body.tareas).toBe(1);
    expect(r.body.solicitudes).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(r.body.alertas)).toBe(true);
  });
});