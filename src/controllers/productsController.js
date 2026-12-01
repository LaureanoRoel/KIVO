const BaseController = require('./BaseController');
const productService = require('../services/productService');
const { AppError } = require('../middlewares/errorHandler');

class ProductsController extends BaseController {
  constructor() {
    super('products');
  }

  // Sobreescribe el create genérico: un producto trae sus variantes.
  async create(req, res, next) {
    try {
      const product = await productService.createProduct(req.businessId, req.body, req.supabase);
      res.status(201).json(product);
    } catch (err) {
      next(err);
    }
  }

  async getActive(req, res, next) {
    try {
      const { data, error } = await req.supabase
        .from('products')
        .select('*, productVariants(*)')
        .eq('businessId', req.businessId)
        .eq('isActive', true)
        .order('name', { ascending: true });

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
        .from('products')
        .select('*, productVariants(*)')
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

  // Baja lógica: el MVP pide desactivar, no borrar.
  async deactivate(req, res, next) {
    try {
      const { id } = req.params;
      const { data, error } = await req.supabase
        .from('products')
        .update({ isActive: false })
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

  // Ajuste manual de stock (reposición, pérdida, devolución), con su
  // registro correspondiente en stock_history.
  async adjustStock(req, res, next) {
    try {
      const { variantId } = req.params;
      const { quantity, type } = req.body;

      if (typeof quantity !== 'number' || quantity === 0) {
        return res.status(400).json({ error: 'Cantidad inválida' });
      }
      const validTypes = ['RESTOCK', 'LOSS', 'RETURN', 'ADJUSTMENT', 'PRODUCTION', 'SALE'];
      if (!validTypes.includes(type)) {
        return res.status(400).json({ error: 'Tipo de movimiento inválido' });
      }

      const { data: variant, error: variantError } = await req.supabase
        .from('productVariants')
        .select('id, stock, trackStock, products!inner(businessId)')
        .eq('id', variantId)
        .eq('products.businessId', req.businessId)
        .maybeSingle();

      if (variantError) throw variantError;
      if (!variant) return res.status(404).json({ error: 'Variante no encontrada' });

      const newStock = variant.stock + quantity;
      if (newStock < 0 && variant.trackStock) {
        return res.status(400).json({ error: 'El ajuste dejaría el stock en negativo para un item trackeado' });
      }

      const { error: updateError } = await req.supabase
        .from('productVariants')
        .update({ stock: newStock })
        .eq('id', variantId);

      if (updateError) throw updateError;

      const { error: stockHistoryError } = await req.supabase
        .from('stockHistory')
        .insert({ productVariantId: variantId, quantity, type });

      if (stockHistoryError) throw stockHistoryError;

      res.json({ variantId, stock: newStock });
    } catch (err) {
      next(err);
    }
  }
    // Historial de movimientos de una variante (más nuevos primero).
  // Primero se verifica que la variante sea de este emprendimiento.
  async stockHistory(req, res, next) {
    try {
      const { variantId } = req.params;
      const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);

      const { data: variant, error: variantError } = await req.supabase
        .from('productVariants')
        .select('id, products!inner(businessId)')
        .eq('id', variantId)
        .eq('products.businessId', req.businessId)
        .maybeSingle();

      if (variantError) throw variantError;
      if (!variant) return res.status(404).json({ error: 'Variante no encontrada' });

      const { data, error } = await req.supabase
        .from('stockHistory')
        .select('id, quantity, type, createdAt')
        .eq('productVariantId', variantId)
        .order('createdAt', { ascending: false })
        .limit(limit);

      if (error) throw error;
      res.json(data);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ProductsController();