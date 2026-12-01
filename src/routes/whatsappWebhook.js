const express = require('express');
const { verifyChallenge, receive } = require('../controllers/whatsappWebhookController');

// Público a propósito: lo llama Meta, sin JWT. La seguridad es la firma X-Hub-Signature-256
// (POST) y el token de verificación (GET). Se monta en app.js, antes del router con auth.
const router = express.Router();

router.get('/', verifyChallenge);
router.post('/', receive);

module.exports = router;
