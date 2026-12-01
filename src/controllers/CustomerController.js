const BaseController = require('./BaseController');

class CustomerController extends BaseController {
  constructor() {
    super('clients');
  }

  // El body ya viene validado y limpio por validateClient (solo name, phoneNumber,
  // address y notes; el teléfono ya con solo dígitos). businessId sale del token.
  async create(req, res, next) {
    try {
      const { name, phoneNumber, address, notes } = req.body;

      const { data, error } = await req.supabase
        .from(this.tableName)
        .insert({
          name,
          phoneNumber,
          address: address || null,
          notes: notes || null,
          businessId: req.businessId,
        })
        .select()
        .single();

      // Un teléfono repetido en el mismo emprendimiento lo rechaza la base
      // (UNIQUE businessId + phoneNumber) y el errorHandler lo traduce a 409.
      if (error) throw error;

      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  }

  // req.body ya pasó por validateClientUpdate: solo trae campos permitidos.
  async update(req, res, next) {
    try {
      const { data, error } = await req.supabase
        .from(this.tableName)
        .update(req.body)
        .eq('id', req.params.id)
        .eq('businessId', req.businessId)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Cliente no encontrado' });

      res.json(data);
    } catch (err) {
      next(err);
    }
  }

  async search(req, res, next) {
    try {
      const { search } = req.query;

      let query = req.supabase
        .from(this.tableName)
        .select('*')
        .eq('businessId', req.businessId);

      if (typeof search === 'string' && search.trim()) {
        // Los caracteres , ( ) " \ * % _ tienen significado dentro de .or(...):
        // si el texto los trae (ej: "García, Ana"), rompen el filtro. Se sacan.
        const texto = search.replace(/[,()"\\*%_]/g, ' ').trim();
        // El teléfono se guarda solo con dígitos, así que se busca con los dígitos.
        const digitos = search.replace(/\D/g, '');

        const filtros = [];
        if (texto) filtros.push(`name.ilike.%${texto}%`);
        if (digitos) filtros.push(`phoneNumber.ilike.%${digitos}%`);
        if (filtros.length) query = query.or(filtros.join(','));
      }

      const { data, error } = await query.order('name', { ascending: true });

      if (error) throw error;
      res.json(data);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new CustomerController();
