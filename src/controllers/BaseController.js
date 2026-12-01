// Controller base para tablas que tienen businessId directamente
// (products, clients, orders). Cada método filtra siempre por
// req.businessId: esa es la barrera de aislamiento multi-tenant.
class BaseController {
  constructor(tableName) {
    this.tableName = tableName;
  }

  async getAll(req, res, next) {
    try {
      const { data, error } = await req.supabase
        .from(this.tableName)
        .select('*')
        .eq('businessId', req.businessId)
        .order('createdAt', { ascending: false });

      if (error) throw error;
      res.json(data);
    } catch (err) {
      next(err);
    }
  }

  async getById(req, res, next) {
    try {
      const { id } = req.params;
      const { data, error } = await req.supabase
        .from(this.tableName)
        .select('*')
        .eq('id', id)
        .eq('businessId', req.businessId)
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'No encontrado' });
      res.json(data);
    } catch (err) {
      next(err);
    }
  }

  async create(req, res, next) {
    try {
      const payload = { ...req.body, businessId: req.businessId };
      const { data, error } = await req.supabase
        .from(this.tableName)
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  }

  async update(req, res, next) {
    try {
      const { id } = req.params;
      const { data, error } = await req.supabase
        .from(this.tableName)
        .update(req.body)
        .eq('id', id)
        .eq('businessId', req.businessId)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'No encontrado' });
      res.json(data);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = BaseController;