// Prueba de la imagen de producto (imageUrl) en /api/products con un cliente de
// Supabase simulado (sin base real).
process.env.SUPABASE_URL = 'https://proyecto.supabase.co';

const request = require('supertest');

const llamadas = [];
let respuesta = { data: null, error: null };

function mockSupabase() {
  const q = {
    from: (t) => { llamadas.push(['from', t]); return q; },
    select: (...a) => { llamadas.push(['select', ...a]); return q; },
    insert: (p) => { llamadas.push(['insert', p]); return q; },
    update: (p) => { llamadas.push(['update', p]); return q; },
    delete: () => { llamadas.push(['delete']); return q; },
    eq: (c, v) => { llamadas.push(['eq', c, v]); return q; },
    single: () => Promise.resolve(respuesta),
    maybeSingle: () => Promise.resolve(respuesta),
    then: (ok, ko) => Promise.resolve(respuesta).then(ok, ko),
  };
  return q;
}

const NEGOCIO = 'aaaaaaaa-0000-0000-0000-000000000001';
const OTRO_NEGOCIO = 'bbbbbbbb-0000-0000-0000-000000000002';
const BASE = 'https://proyecto.supabase.co/storage/v1/object/public/product-images';
const urlDe = (carpeta, archivo) => `${BASE}/${carpeta}/${archivo}`;

jest.mock('../middlewares/auth', () => ({
  authMiddleware: (req, res, next) => {
    req.supabase = mockSupabase();
    req.businessId = 'aaaaaaaa-0000-0000-0000-000000000001';
    req.user = { id: 'user-1' };
    next();
  },
  verifyToken: (req, res, next) => next(),
}));

const app = require('../app');
const paso = (nombre) => llamadas.filter((l) => l[0] === nombre);

const producto = (extra = {}) => ({
  name: 'Vela de noche',
  variants: [{ name: 'Única', price: 1500 }],
  ...extra,
});

beforeEach(() => {
  llamadas.length = 0;
  respuesta = { data: { id: 'p1' }, error: null };
});

describe('POST /api/products con imageUrl', () => {
  test('guarda la imagen si es de la carpeta del emprendimiento', async () => {
    const imageUrl = urlDe(NEGOCIO, 'vela-de-noche.jpg');
    const res = await request(app).post('/api/products').send(producto({ imageUrl }));
    expect(res.status).toBe(201);
    const [, payload] = paso('insert')[0];
    expect(payload).toMatchObject({ businessId: NEGOCIO, name: 'Vela de noche', imageUrl });
  });

  test('sin imageUrl todo sigue igual y no manda el campo', async () => {
    const res = await request(app).post('/api/products').send(producto());
    expect(res.status).toBe(201);
    const [, payload] = paso('insert')[0];
    expect(payload.imageUrl).toBeUndefined();
  });

  test('acepta una subcarpeta y la extensión en mayúsculas', async () => {
    const res = await request(app)
      .post('/api/products')
      .send(producto({ imageUrl: urlDe(NEGOCIO, 'velas/vela-1.PNG') }));
    expect(res.status).toBe(201);
  });

  test.each([
    ['carpeta de otro emprendimiento', urlDe(OTRO_NEGOCIO, 'x.jpg')],
    ['intento de salir de la carpeta con ..', urlDe(NEGOCIO, `../${OTRO_NEGOCIO}/x.jpg`)],
    ['intento de salir de la carpeta con %2e%2e', urlDe(NEGOCIO, `%2e%2e/${OTRO_NEGOCIO}/x.jpg`)],
    ['sitio externo', `https://sitio-malo.com/storage/v1/object/public/product-images/${NEGOCIO}/x.jpg`],
    ['http en vez de https', urlDe(NEGOCIO, 'x.jpg').replace('https', 'http')],
    ['otro bucket', `https://proyecto.supabase.co/storage/v1/object/public/otro/${NEGOCIO}/x.jpg`],
    ['archivo que no es imagen', urlDe(NEGOCIO, 'x.svg')],
    ['con parámetros', `${urlDe(NEGOCIO, 'x.jpg')}?token=1`],
    ['con espacios o caracteres codificados', urlDe(NEGOCIO, 'mi%20vela.jpg')],
    ['sin carpeta', `${BASE}/x.jpg`],
    ['texto que no es URL', 'hola'],
  ])('rechaza con 400: %s', async (_caso, imageUrl) => {
    const res = await request(app).post('/api/products').send(producto({ imageUrl }));
    expect(res.status).toBe(400);
    expect(res.body.details.imageUrl).toBeDefined();
    expect(paso('insert')).toHaveLength(0);
  });
});

describe('PATCH /api/products/:id', () => {
  test('actualiza la imagen y deja pasar solo los campos permitidos', async () => {
    const imageUrl = urlDe(NEGOCIO, 'nueva.webp');
    const res = await request(app)
      .patch('/api/products/p1')
      .send({ imageUrl, name: 'Vela nueva', businessId: OTRO_NEGOCIO, id: 'otro', createdAt: 'hoy' });
    expect(res.status).toBe(200);
    const [, payload] = paso('update')[0];
    expect(payload).toEqual({ imageUrl, name: 'Vela nueva' });
  });

  test('imageUrl null quita la imagen', async () => {
    const res = await request(app).patch('/api/products/p1').send({ imageUrl: null });
    expect(res.status).toBe(200);
    expect(paso('update')[0][1]).toEqual({ imageUrl: null });
  });

  test('rechaza la imagen de otro emprendimiento y no actualiza nada', async () => {
    const res = await request(app)
      .patch('/api/products/p1')
      .send({ imageUrl: urlDe(OTRO_NEGOCIO, 'x.jpg') });
    expect(res.status).toBe(400);
    expect(res.body.details.imageUrl).toBeDefined();
    expect(paso('update')).toHaveLength(0);
  });

  test('con el body vacío da 400', async () => {
    const res = await request(app).patch('/api/products/p1').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Mandá al menos un campo para actualizar');
  });

  test('un body con solo campos desconocidos da 400', async () => {
    const res = await request(app).patch('/api/products/p1').send({ businessId: OTRO_NEGOCIO });
    expect(res.status).toBe(400);
    expect(paso('update')).toHaveLength(0);
  });

  test('sigue pudiendo dar de baja y renombrar sin imagen', async () => {
    const res = await request(app).patch('/api/products/p1').send({ isActive: false, description: null });
    expect(res.status).toBe(200);
    expect(paso('update')[0][1]).toEqual({ isActive: false, description: null });
  });
});
