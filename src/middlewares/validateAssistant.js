const { z } = require('zod');

const assistantSchema = z.object({
    message: z
        .string({
            required_error: 'El mensaje es obligatorio',
            invalid_type_error: 'El mensaje debe ser un texto',
        })
        .trim()
        .min(1, 'El mensaje no puede estar vacío')
        .max(2000, 'El mensaje no puede superar los 2000 caracteres'),
});

const validateAssistant = (req, res, next) => {
    const result = assistantSchema.safeParse(req.body);

    if (!result.success) {
        const details = {};

        for (const issue of result.error.issues) {
            const field = issue.path[0] || 'body';

            if (!details[field]) details[field] = [];

            details[field].push(issue.message);
        }

        return res.status(400).json({
            error: 'Datos inválidos',
            details,
        });
    }

    req.body = result.data;
    next();
};

module.exports = { validateAssistant };