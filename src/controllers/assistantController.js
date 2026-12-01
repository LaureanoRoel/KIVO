const { consultarMensaje } = require('../services/assistantService');

const consultarAsistente = async (req, res, next) => {
    try {
        const { message } = req.body;

        const respuesta = await consultarMensaje({
            message,
            businessId: req.businessId,
            supabase: req.supabase,
        });

        return res.status(200).json(respuesta);

    } catch (error) {
        next(error);
    }
};

module.exports = { consultarAsistente };