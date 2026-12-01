const express = require('express');
const router = express.Router();
const productsController = require('../controllers/productsController');
const { validateProduct, validateProductUpdate, validateStockAdjustment } = require('../middlewares/validate');
const { checkProductImage } = require('../middlewares/validateImageUrl');

router.get('/', productsController.getAll.bind(productsController));
router.get('/active', productsController.getActive.bind(productsController));
router.get('/variants/:variantId/stock-history', productsController.stockHistory.bind(productsController));
router.get('/:id', productsController.getById.bind(productsController));
router.post('/', validateProduct, checkProductImage, productsController.create.bind(productsController));
router.patch('/:id', validateProductUpdate, checkProductImage, productsController.update.bind(productsController));
router.patch('/:id/deactivate', productsController.deactivate.bind(productsController));
router.patch('/variants/:variantId/stock', validateStockAdjustment, productsController.adjustStock.bind(productsController));

module.exports = router;