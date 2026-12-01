// Prueba de /api/clients con un cliente de Supabase simulado (sin base real).
const request = require('supertest');

const llamadas = [];
let respuesta = { data: null, error: null };

// Cliente falso: guarda cada paso de la cadena y devuelve `respuesta` al final.
function mockSupabase() {
  const q = {
    from: (t) => { llamadas.push(['from', t]); return q; },
    select: (...a) => { llamadas.push(['select', ...a]); return q; },
    insert: (p) => { llamadas.push(['insert', p]); return q; },
    update: (p) => { llamadas.push(['update', p]); return q; },
    eq: (c, v) => { llamadas.push(['eq', c, v]); return q; },
    or: (f) => { llamadas.push(['or', f]); return q; },
    order: (...a) => { llamadas.push(['order', ...a]); return q; },
    single: () => Promise.resolve(respuesta),
    maybeSingle: () => Promise.resolve(respuesta),
    then: (ok, ko) => Promise.resolve(respuesta).then(ok, ko),
  };
  return q;
}

jest.mock('../middlewares/auth', () => ({
  authMiddleware: (req, res, next) => {
    req.supabase = mockSupabase();
    req.businessId = 'biz-1';
    req.user = { id: 'user-1' };
    next();
  },
  verifyToken: (req, res, next) => next(),
}));

const app = require('../app');
const paso = (nombre) => llamadas.filter((l) => l[0] === nombre);

beforeEach(() => {
  llamadas.length = 0;
  respuesta = { data: null, error: null };
});

describe('POST /api/clients', () => {
  test('guarda el teléfono solo con dígitos y el businessId del token', async () => {
    respuesta = { data: { id: 'c1' }, error: null };
    const res = await request(app).post('/api/clients').send({
      name: '  Camila Ríos ', phoneNumber: '+54 9 11 5555-0101', businessId: 'otro-negocio',
    });
    expect(res.status).toBe(201);
    const [, payload] = paso('insert')[0];
    expect(payload).toEqual({
      name: 'Camila Ríos', phoneNumber: '5491155550101', address: null, notes: null, businessId: 'biz-1',
    });
  });

  test('sin nombre da 400 con mensaje claro', async () => {
    const res = await request(app).post('/api/clients').send({ phoneNumber: '5491155550101' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
    expect(res.body.details.name).toBeDefined();
    expect(paso('insert')).toHaveLength(0);
  });

  test('teléfono muy corto da 400', async () => {
    const res = await request(app).post('/api/clients').send({ name: 'Ana', phoneNumber: '123' });
    expect(res.status).toBe(400);
    expect(res.body.details.phoneNumber).toBeDefined();
  });

  test('teléfono repetido en el mismo emprendimiento da 409', async () => {
    respuesta = { data: null, error: { code: '23505', message: 'duplicate key' } };
    const res = await request(app).post('/api/clients').send({ name: 'Ana', phoneNumber: '5491155550101' });
    expect(res.status).toBe(409);
  });
});

describe('PATCH /api/clients/:id', () => {
  test('body vacío da 400', async () => {
    const res = await request(app).patch('/api/clients/c1').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Mandá al menos un campo para actualizar');
  });

  test('no deja cambiar businessId ni otros campos', async () => {
    respuesta = { data: { id: 'c1' }, error: null };
    const res = await request(app).patch('/api/clients/c1').send({ name: 'Nuevo', businessId: 'otro', id: 'x' });
    expect(res.status).toBe(200);
    expect(paso('update')[0][1]).toEqual({ name: 'Nuevo' });
    expect(paso('eq')).toContainEqual(['eq', 'businessId', 'biz-1']);
  });

  test('cliente de otro emprendimiento da 404', async () => {
    respuesta = { data: null, error: null };
    const res = await request(app).patch('/api/clients/c1').send({ name: 'Nuevo' });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Cliente no encontrado');
  });

  test('PUT ya no existe', async () => {
    const res = await request(app).put('/api/clients/c1').send({ name: 'Nuevo' });
    expect(res.status).toBe(404);
  });
});

describe('GET /api/clients', () => {
  test('siempre filtra por el businessId del token', async () => {
    respuesta = { data: [], error: null };
    const res = await request(app).get('/api/clients');
    expect(res.status).toBe(200);
    expect(paso('eq')).toContainEqual(['eq', 'businessId', 'biz-1']);
    expect(paso('or')).toHaveLength(0);
  });

  test('"García, Ana (x)" no rompe el filtro con comas ni paréntesis', async () => {
    respuesta = { data: [], error: null };
    await request(app).get('/api/clients').query({ search: 'García, Ana (x)' });
    const [, filtro] = paso('or')[0];
    expect(filtro).toBe('name.ilike.%García  Ana  x%');
    expect(filtro.split(',')).toHaveLength(1);
  });

  test('busca el teléfono solo con dígitos', async () => {
    respuesta = { data: [], error: null };
    await request(app).get('/api/clients').query({ search: '+54 11' });
    expect(paso('or')[0][1]).toBe('name.ilike.%+54 11%,phoneNumber.ilike.%5411%');
  });

  test('GET /api/clients/:id responde 404 si no es de este emprendimiento', async () => {
    respuesta = { data: null, error: null };
    const res = await request(app).get('/api/clients/c1');
    expect(res.status).toBe(404);
  });
});
