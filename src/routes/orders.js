const express = require('express');
const router = express.Router();
const ordersController = require('../controllers/ordersController');
const {
  validateOrder,
  validateOrderDetails,
  validateOrderStatus,
  validatePaymentStatus,
} = require('../middlewares/validate');

router.get('/', ordersController.getAll.bind(ordersController));
router.get('/:id', ordersController.getById.bind(ordersController));
router.post('/', validateOrder, ordersController.create.bind(ordersController));
router.patch('/:id', validateOrderDetails, ordersController.updateDetails.bind(ordersController));
router.patch('/:id/confirm', ordersController.confirm.bind(ordersController));
router.patch('/:id/cancel', ordersController.cancel.bind(ordersController));
router.patch('/:id/status', validateOrderStatus, ordersController.updateStatus.bind(ordersController));
router.patch('/:id/payment', validatePaymentStatus, ordersController.markPayment.bind(ordersController));

module.exports = router;