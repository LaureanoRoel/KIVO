
const FORMATTERS = {
    obtenerProductos: (products) => {
        if (products.length === 0) {
            return 'No tenés productos registrados.';
        }

        const cantidadVariantes = products.reduce(
            (total, product) => total + product.productVariants.length,
            0
        );

        const detalle = products.map(product => {
            const variantes = product.productVariants.map(variant =>
                `${variant.name}: $${variant.price}, stock ${variant.stock}`
            ).join('. ');

            return `${product.name}: ${variantes}`;
        }).join('. ');

        return `Tenés ${products.length} productos activos y ${cantidadVariantes} variantes. ${detalle}.`;
    },

    obtenerClientes: (clients) => {
        if (clients.length === 0) {
            return 'Todavía no tenés clientes registrados.';
        }

        const detalle = clients.map(client =>
            `${client.name}${client.phoneNumber ? ` (teléfono: ${client.phoneNumber})` : ''}`
        ).join(', ');

        return `Tenés ${clients.length} clientes registrados. Tus clientes son: ${detalle}.`;
    },

    obtenerPedidos: (orders) => {
        if (orders.length === 0) {
            return 'No encontré pedidos registrados.';
        }

        const pendientes = orders.filter(
            order => order.status === 'PENDING'
        ).length;

        const enProceso = orders.filter(
            order => order.status === 'IN_PROGRESS'
        ).length;

        const completados = orders.filter(
            order => order.status === 'COMPLETED'
        ).length;

        const entregados = orders.filter(
            order => order.status === 'DELIVERED'
        ).length;

        const cancelados = orders.filter(
            order => order.status === 'CANCELLED'
        ).length;

        return `Encontré ${orders.length} pedidos. 
        ${pendientes} pendientes, 
        ${enProceso} en proceso, 
        ${completados} completados, 
        ${entregados} entregados y 
        ${cancelados} cancelados.`;
    },
};

const formatearResultados = (results) => {
    return results.map(({ function: functionName, data }) => {
        const formatter = FORMATTERS[functionName];

        if (!formatter) {
            throw new Error(`No existe un formateador para ${functionName}`);
        }

        return {
            function: functionName,
            message: formatter(data),
            data,
        };
    });
};

module.exports = { formatearResultados };
