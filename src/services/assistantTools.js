const { Type } = require('@google/genai');

const assistantTools = [
    {
        functionDeclarations: [
            {
                name: 'obtenerProductos',
                description: 'Consulta los productos activos del emprendimiento, incluyendo sus variantes, precios y stock.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {},
                },
            },
            {
                name: 'obtenerClientes',
                description: 'Consulta los clientes registrados en el emprendimiento, incluyendo sus datos de contacto.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {},
                },
            },
            {
                name: 'obtenerPedidos',
                description: 'Consulta los últimos pedidos del emprendimiento, incluyendo su estado, cobro, cliente y productos solicitados.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {},
                },
            },
        ],
    },
];

module.exports = assistantTools;