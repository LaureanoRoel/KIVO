const express = require('express');
const router = express.Router();

const customerController = require('../controllers/CustomerController');
const { validateClient, validateClientUpdate } = require('../middlewares/validate');

// GET /api/clients?search=texto  → lista (y busca por nombre o teléfono)
router.get('/', customerController.search.bind(customerController));
router.get('/:id', customerController.getById.bind(customerController));
router.post('/', validateClient, customerController.create.bind(customerController));
router.patch('/:id', validateClientUpdate, customerController.update.bind(customerController));

module.exports = router;
