const request = require('supertest');
const app = require('../app');

describe('Healthcheck', () => {
  test('GET /api should respond 200', async () => {
    const res = await request(app).get('/api');
    expect(res.status).toBe(200);
    expect(res.body.message).toContain('API');
  });
});

describe('Auth protection', () => {
  test('GET /api/orders without token should respond 401', async () => {
    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Token requerido');
  });
});

describe('Unknown routes', () => {
  test('GET /nonexistent should respond 404', async () => {
    const res = await request(app).get('/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Ruta no encontrada');
  });
});