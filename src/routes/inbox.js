const express = require('express');
const router = express.Router();

const inbox = require('../controllers/inboxController');

// Bandeja de WhatsApp (todas las rutas pasan antes por authMiddleware, ver routes/index.js)
router.get('/account', inbox.getAccount);
router.get('/conversations', inbox.listConversations);
router.get('/conversations/:id/messages', inbox.listMessages);
router.get('/conversations/:id/orders', inbox.listConversationOrders);
router.post('/conversations/:id/messages', inbox.sendMessage);
router.patch('/conversations/:id', inbox.updateConversation);

module.exports = router;
