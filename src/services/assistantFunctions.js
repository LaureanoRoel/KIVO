const obtenerProductos = async ({ supabase, businessId }) => {
    const { data, error } = await supabase
        .from('products')
        .select(`
            id,
            name,
            description,
            category,
            productVariants (
                id,
                name,
                price,
                stock,
                minimumStock,
                trackStock,
                attributes,
                isActive
            )
        `)
        .eq('businessId', businessId)
        .eq('isActive', true);

    if (error) throw error;

    return data;
};


// Clientes del emprendimiento
const obtenerClientes = async ({ supabase, businessId }) => {
    const { data, error } = await supabase
        .from('clients')
        .select('id, name, phoneNumber, address, notes')
        .eq('businessId', businessId);

    if (error) throw error;

    return data;
};


// Pedidos del emprendimiento
const obtenerPedidos = async ({ supabase, businessId }) => {
    const { data, error } = await supabase
        .from('orders')
        .select(`
            id,
            orderNumber,
            status,
            purchaseStatus,
            total,
            createdAt,
            deliveryMode,
            expectedDate,
            notes,
            clients (
                id,
                name,
                phoneNumber
            ),
            orderDetail (
                quantity,
                unitPrice,
                productVariants (
                    name,
                    products (
                        name
                    )
                )
            )
        `)
        .eq('businessId', businessId)
        .order('createdAt', { ascending: false })
        .limit(50);

    if (error) throw error;

    return data;
};


module.exports = {
    obtenerProductos,
    obtenerClientes,
    obtenerPedidos,
};