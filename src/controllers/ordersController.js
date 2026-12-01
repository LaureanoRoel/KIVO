const orderService = require('../services/orderService');
const { AppError } = require('../middlewares/errorHandler');

class OrdersController {
  async getAll(req, res, next) {
    try {
      const { data, error } = await req.supabase
        .from('orders')
        .select('*, clients(name, phoneNumber), orderDetail(*)')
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
        .from('orders')
        .select('*, clients(name, phoneNumber), orderDetail(*, productVariants(name))')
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
      const order = await orderService.createOrder(req.businessId, req.body, req.supabase);
      res.status(201).json(order);
    } catch (err) {
      next(err);
    }
  }

  // Completa datos de entrega que el pedido no tenía al crearse (ej: llegó
  // por WhatsApp sin dirección y se completa después). No toca items,
  // status, total ni stock — para eso están confirm, cancel, updateStatus
  // y markPayment. validateOrderDetails ya exige al menos un campo.
  async updateDetails(req, res, next) {
    try {
      const { data, error } = await req.supabase
        .from('orders')
        .update(req.body)
        .eq('id', req.params.id)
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

  async confirm(req, res, next) {
    try {
      const order = await orderService.confirmOrder(req.params.id, req.businessId, req.supabase);
      res.json(order);
    } catch (err) {
      next(err);
    }
  }

  async cancel(req, res, next) {
    try {
      const order = await orderService.cancelOrder(req.params.id, req.businessId, req.supabase);
      res.json(order);
    } catch (err) {
      next(err);
    }
  }

  // SOLO las transiciones que no tocan stock. PENDING->IN_PROGRESS tiene que
  // pasar por /confirm (confirmar_pedido descuenta stock) y cualquier cosa
  // ->CANCELLED tiene que pasar por /cancel (cancelar_pedido lo restituye).
  // Si este endpoint aceptara esos dos valores, alguien podría cambiar el
  // estado de un pedido sin que el stock se mueva, dejando todo inconsistente.
  // (validateOrderStatus ya filtra esto antes de llegar acá; este chequeo es
  // una segunda barrera.)
  async updateStatus(req, res, next) {
    try {
      const { status } = req.body;
      const allowed = ['COMPLETED', 'DELIVERED'];
      if (!allowed.includes(status)) {
        throw new AppError('Transición de estado no permitida desde este endpoint', 400);
      }

      const { data, error } = await req.supabase
        .from('orders')
        .update({ status })
        .eq('id', req.params.id)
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

  async markPayment(req, res, next) {
    try {
      const { purchaseStatus } = req.body;
      if (!['PENDING', 'PAID'].includes(purchaseStatus)) {
        throw new AppError('purchaseStatus inválido', 400);
      }

      const { data, error } = await req.supabase
        .from('orders')
        .update({ purchaseStatus })
        .eq('id', req.params.id)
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

module.exports = new OrdersController();