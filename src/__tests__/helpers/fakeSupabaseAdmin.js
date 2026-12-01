// Base de mentira en memoria para probar el webhook sin Supabase. Imita lo justo del cliente:
// from().select().eq().in().maybeSingle()/single(), insert().select().single() y update().eq().
// Respeta los índices únicos de la migración 0015 (error 23505, igual que Postgres).

const DEFAULTS = {
  contacts: { name: null, phoneNumber: null, bsuid: null, clientId: null, stage: 'NUEVO' },
  conversations: { aiEnabled: false, unreadCount: 0, lastInboundAt: null, lastMessageAt: null, notes: '' },
  messages: { status: 'SENT' },
};

const UNIQUE = {
  contacts: [
    (a, b) => a.businessId === b.businessId && a.phoneNumber && a.phoneNumber === b.phoneNumber,
    (a, b) => a.businessId === b.businessId && a.bsuid && a.bsuid === b.bsuid,
  ],
  conversations: [(a, b) => a.businessId === b.businessId && a.contactId === b.contactId],
  messages: [(a, b) => a.waMessageId && a.waMessageId === b.waMessageId],
};

function createFakeAdmin(seed = {}) {
  const tables = { whatsappConfig: [], contacts: [], conversations: [], messages: [], ...seed };
  const failures = [];
  let seq = 0;
  const log = [];

  const conflicts = (table, row, ignore) =>
    (UNIQUE[table] || []).some((fn) => tables[table].some((r) => r !== ignore && fn(row, r)));

  function builder(table) {
    const st = { op: 'select', filters: [], row: null, patch: null, single: null };
    const match = (r) => st.filters.every((f) => f(r));

    const run = async () => {
      log.push({ table, op: st.op });
      const failIdx = failures.findIndex((f) => f.table === table && f.op === st.op);
      if (failIdx >= 0) return { data: null, error: failures.splice(failIdx, 1)[0].error };

      if (st.op === 'insert') {
        const row = { id: `${table}-${++seq}`, ...(DEFAULTS[table] || {}), ...st.row };
        if (conflicts(table, row)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        tables[table].push(row);
        return { data: { ...row }, error: null };
      }
      if (st.op === 'update') {
        const rows = tables[table].filter(match);
        for (const r of rows) {
          if (conflicts(table, { ...r, ...st.patch }, r)) {
            return { data: null, error: { code: '23505', message: 'duplicate key' } };
          }
        }
        rows.forEach((r) => Object.assign(r, st.patch));
        return { data: null, error: null };
      }
      const rows = tables[table].filter(match).map((r) => ({ ...r }));
      if (st.single === 'maybe') {
        return rows.length > 1
          ? { data: null, error: { code: 'PGRST116', message: 'varias filas' } }
          : { data: rows[0] ?? null, error: null };
      }
      if (st.single === 'one') {
        return rows.length === 1
          ? { data: rows[0], error: null }
          : { data: null, error: { code: 'PGRST116', message: 'sin filas' } };
      }
      return { data: rows, error: null };
    };

    const api = {
      select: () => api,
      eq: (col, val) => (st.filters.push((r) => r[col] === val), api),
      in: (col, vals) => (st.filters.push((r) => vals.includes(r[col])), api),
      insert: (row) => ((st.op = 'insert'), (st.row = row), api),
      update: (patch) => ((st.op = 'update'), (st.patch = patch), api),
      maybeSingle: () => ((st.single = 'maybe'), run()),
      single: () => ((st.single = 'one'), run()),
      then: (res, rej) => run().then(res, rej),
    };
    return api;
  }

  return {
    from: (table) => builder(table),
    tables,
    log,
    // Hace fallar la próxima operación (insert, update o select) sobre esa tabla.
    failNext: (table, op, error) => failures.push({ table, op, error }),
  };
}

module.exports = { createFakeAdmin };
