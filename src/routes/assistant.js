const { Router } = require('express');
const { validateAssistant } = require('../middlewares/validateAssistant');
const { consultarAsistente } = require('../controllers/assistantController');

const router = Router();

router.post('/', validateAssistant, consultarAsistente);

module.exports = router;