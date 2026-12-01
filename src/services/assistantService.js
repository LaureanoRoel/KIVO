const gemini = require('../config/gemini');
const assistantTools = require('./assistantTools');
const { formatearResultados } = require('./assistantFormatter');

const {
    obtenerProductos,
    obtenerClientes,
    obtenerPedidos,
} = require('./assistantFunctions');

const MODEL = 'gemini-3.5-flash-lite';

// Funciones que Gemini tiene permitido solicitar.
const AVAILABLE_FUNCTIONS = {
    obtenerProductos,
    obtenerClientes,
    obtenerPedidos,
};

const SYSTEM_PROMPT = `
    Sos un asistente inteligente para la gestión de pequeños emprendimientos.

    Tu función es ayudar al usuario a consultar información sobre:
    - Productos y variantes.
    - Stock y alertas de bajo stock.
    - Pedidos y sus estados.
    - Ventas y cobros.
    - Clientes.

    Reglas:
    - Utilizá las herramientas disponibles cuando necesites consultar información.
    - No inventes datos ni supongas resultados.
    - Si no podés identificar una entidad con seguridad, pedí una aclaración.
    - Si la consulta no requiere acceder a la base de datos, respondé directamente.
    - Respondé en español, de manera clara y concisa.
`;

const consultarMensaje = async ({ message, businessId, supabase }) => {

    // 1. Enviar el mensaje y las herramientas a Gemini.
    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: message,
        config: {
            systemInstruction: SYSTEM_PROMPT,
            tools: assistantTools,
        },
    });

    // 2. Obtener las partes de la respuesta.
    const parts = response.candidates?.[0]?.content?.parts || [];

    // 3. Identificar las funciones solicitadas por Gemini.
    const functionCalls = parts
        .filter(part => part.functionCall)
        .map(part => part.functionCall);

    // 4. Si Gemini respondió directamente, devolver el mensaje.
    if (functionCalls.length === 0) {
        return {
            type: 'message',
            message: response.text || 'No pude generar una respuesta.',
        };
    }

    // 5. Limitar la cantidad de funciones que puede solicitar.
    if (functionCalls.length > 3) {
        throw new Error('Se solicitó una cantidad excesiva de funciones');
    }

    // 6. Ejecutar las funciones solicitadas.
    const results = [];

    for (const call of functionCalls) {
        const functionName = call.name;
        const assistantFunction = AVAILABLE_FUNCTIONS[functionName];

        // Verificar que la función esté permitida.
        if (!assistantFunction) {
            throw new Error(`Función no permitida: ${functionName}`);
        }

        // Verificar los argumentos.
        const args = call.args || {};

        if (
            typeof args !== 'object' ||
            args === null ||
            Array.isArray(args)
        ) {
            throw new Error('Argumentos inválidos');
        }

        // Ejecutar la función con el cliente y negocio autenticados.
        const result = await assistantFunction({
            ...args,
            supabase,
            businessId,
        });

        results.push({
            function: functionName,
            data: result,
        });
    }

    // 7. Formatear los resultados
    const formattedResults = formatearResultados(results);

    // 8. Devolver la respuesta
    return {
        type: 'data',
        results: formattedResults,
    };
};

module.exports = { consultarMensaje };
