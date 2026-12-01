const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middlewares/auth');

// Healthcheck (sin auth)
router.get('/', (req, res) => {
  res.json({
    message: 'API Gestor de Pedidos funcionando correctamente 🚀',
    version: '1.0.0',
  });
});

// /business usa su propio auth más liviano (verifyToken, ver routes/business.js):
// un usuario recién registrado todavía no tiene ningún emprendimiento, así que
// NO puede pasar por el authMiddleware completo de abajo (lo rechazaría con 403
// antes de dejarlo crear el primero). Por eso se monta ANTES de la línea
// router.use(authMiddleware).
router.use('/business', require('./business'));

// Rutas protegidas: requieren JWT + tener un emprendimiento resuelto → req.businessId
router.use(authMiddleware);

// Rutas de recursos (todas filtran por businessId para aislamiento multi-tenant)
router.use('/orders', require('./orders'));
router.use('/products', require('./products'));
router.use('/clients', require('./clients'));
router.use('/assistant', require('./assistant'));
router.use('/inbox', require('./inbox'));

module.exports = router;