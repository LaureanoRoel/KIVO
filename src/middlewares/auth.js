const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

// Valida el Bearer token contra Supabase Auth y arma un cliente de Supabase
// con ese JWT (para que, cuando estén habilitadas las políticas RLS, se
// apliquen con la identidad real del usuario). Lo usan tanto verifyToken
// como authMiddleware, para no repetir la misma lógica dos veces.
async function verifyUser(req) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const err = new Error('Token requerido');
    err.status = 401;
    throw err;
  }

  const token = authHeader.split(' ')[1];

  const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const {
    data: { user },
    error,
  } = await supabaseClient.auth.getUser(token);

  if (error || !user) {
    const err = new Error('Token inválido o expirado');
    err.status = 401;
    throw err;
  }

  return { user, supabaseClient };
}

// Solo exige estar logueado. NO requiere tener un emprendimiento todavía.
// Hace falta para /business: un usuario recién registrado no tiene ningún
// emprendimiento, así que no puede pasar por el authMiddleware completo
// (ese lo rechazaría con 403 antes de dejarlo crear el primero).
const verifyToken = async (req, res, next) => {
  try {
    const { user, supabaseClient } = await verifyUser(req);
    req.user = user;
    req.supabase = supabaseClient;
    next();
  } catch (err) {
    return res.status(err.status || 401).json({ error: err.message });
  }
};

// Verifica el JWT y además resuelve a qué emprendimiento(s) pertenece el
// usuario. Un usuario puede tener hasta 3 (ver trigger
// check_max_business_per_user en la migración). Como puede haber más de
// uno, el front tiene que indicar CUÁL está activo en cada request con el
// header "X-Business-Id". Si el usuario tiene un solo emprendimiento, el
// header es opcional (se usa ese directamente, para no romper nada).
const authMiddleware = async (req, res, next) => {
  try {
    const { user, supabaseClient } = await verifyUser(req);

    // Trae TODOS los emprendimientos del usuario, no uno solo.
    const { data: businesses, error: bizError } = await supabaseClient
      .from('business')
      .select('id, name, slug')
      .eq('userId', user.id);

    if (bizError) {
      return res.status(500).json({ error: 'Error al resolver el emprendimiento' });
    }

    if (!businesses || businesses.length === 0) {
      return res.status(403).json({ error: 'Este usuario aún no configuró un emprendimiento' });
    }

    const requestedBusinessId = req.headers['x-business-id'];
    let activeBusiness;

    if (requestedBusinessId) {
      // El front pidió un emprendimiento puntual: tiene que ser uno de los
      // que realmente le pertenecen al usuario autenticado.
      activeBusiness = businesses.find((b) => b.id === requestedBusinessId);
      if (!activeBusiness) {
        return res.status(403).json({ error: 'Ese emprendimiento no existe o no te pertenece' });
      }
    } else if (businesses.length === 1) {
      // Un solo emprendimiento: no hace falta que el front mande el header.
      activeBusiness = businesses[0];
    } else {
      // Varios emprendimientos y no especificó cuál: no podemos adivinar.
      return res.status(400).json({
        error: 'Tenés más de un emprendimiento: indicá cuál usar con el header X-Business-Id',
        businesses, // para que el front arme el selector sin otra llamada
      });
    }

    req.user = user;
    req.businessId = activeBusiness.id;
    req.businesses = businesses; // disponible por si algún endpoint lo necesita (ej. el switcher)
    req.supabase = supabaseClient;
    next();
  } catch (err) {
    return res.status(err.status || 401).json({ error: err.message || 'Error de autenticación' });
  }
};

// Middleware de control de acceso basado en roles
// Asume que el rol está en user_metadata o se obtiene de una tabla de perfiles
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'No autenticado' });

  const userRole = req.user.user_metadata?.role || 'customer';

  if (!roles.includes(userRole)) {
    return res.status(403).json({ error: 'Permisos insuficientes' });
  }
  next();
};

module.exports = { authMiddleware, verifyToken, requireRole };