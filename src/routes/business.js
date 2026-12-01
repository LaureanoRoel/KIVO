const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middlewares/auth');
const businessController = require('../controllers/businessController');
const { validateBusiness, validateBusinessUpdate } = require('../middlewares/validate');
// Alcanza con estar logueado: un usuario recién registrado todavía no
// tiene ningún emprendimiento, así que no puede pasar por authMiddleware
// (ese exige tener uno y respondería 403 antes de llegar acá).
router.use(verifyToken);

router.get('/', businessController.list.bind(businessController));
router.post('/', validateBusiness, businessController.create.bind(businessController));
router.patch('/:id', validateBusinessUpdate, businessController.update.bind(businessController));
module.exports = router;