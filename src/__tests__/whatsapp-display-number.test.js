// Pruebas de syncDisplayNumber: pedirle a Meta el número visible de la cuenta. Sin Meta ni Supabase.

const { createFakeAdmin } = require('./helpers/fakeSupabaseAdmin');
const { syncDisplayNumber } = require('../services/whatsappSender');

const BIZ = 'aaaaaaaa-0000-0000-0000-000000000001';
const PHONE_ID = 'phone-id-ana';
const fakeFetch = (status, body) => jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });

let admin;
beforeEach(() => {
  admin = createFakeAdmin({
    whatsappConfig: [{ id: 'cfg-1', businessId: BIZ, PHONE_NUMBER_ID: PHONE_ID, ACCESS_TOKEN: 'TOKEN-SECRETO', isActive: true, displayPhoneNumber: null }],
  });
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('syncDisplayNumber', () => {
  test('le pregunta a Meta con el id del número y el token, guarda el número y lo devuelve', async () => {
    const fetchImpl = fakeFetch(200, { display_phone_number: '+54 9 11 5120-9900', id: PHONE_ID });
    const r = await syncDisplayNumber(admin, BIZ, { fetchImpl });
    expect(r).toBe('+54 9 11 5120-9900');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toContain(`/${PHONE_ID}?fields=display_phone_number`);
    expect(init.headers.Authorization).toBe('Bearer TOKEN-SECRETO');
    expect(admin.tables.whatsappConfig[0].displayPhoneNumber).toBe('+54 9 11 5120-9900');
  });

  test('si Meta rechaza (token vencido) devuelve null, no guarda y no filtra el token', async () => {
    const fetchImpl = fakeFetch(401, { error: { code: 190, type: 'OAuthException', message: 'token TOKEN-SECRETO vencido' } });
    const r = await syncDisplayNumber(admin, BIZ, { fetchImpl });
    expect(r).toBeNull();
    expect(admin.tables.whatsappConfig[0].displayPhoneNumber).toBeNull();
    expect(JSON.stringify(console.error.mock.calls)).not.toContain('TOKEN-SECRETO');
  });

  test('si Meta responde sin número no guarda nada', async () => {
    const r = await syncDisplayNumber(admin, BIZ, { fetchImpl: fakeFetch(200, {}) });
    expect(r).toBeNull();
    expect(admin.tables.whatsappConfig[0].displayPhoneNumber).toBeNull();
  });

  test('un emprendimiento sin WhatsApp configurado no llama a Meta', async () => {
    const fetchImpl = fakeFetch(200, { display_phone_number: '+54 9 11 0000-0000' });
    const r = await syncDisplayNumber(admin, 'otro-emprendimiento', { fetchImpl });
    expect(r).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('una cuenta desactivada no llama a Meta', async () => {
    admin.tables.whatsappConfig[0].isActive = false;
    const fetchImpl = fakeFetch(200, { display_phone_number: '+54 9 11 0000-0000' });
    expect(await syncDisplayNumber(admin, BIZ, { fetchImpl })).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('si no hay red devuelve null sin tirar error', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error('ECONNRESET TOKEN-SECRETO'));
    expect(await syncDisplayNumber(admin, BIZ, { fetchImpl })).toBeNull();
    expect(JSON.stringify(console.error.mock.calls)).not.toContain('TOKEN-SECRETO');
  });
});
