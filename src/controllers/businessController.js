const { AppError } = require('../middlewares/errorHandler');

// "Pastelería Ana" -> "pasteleria-ana" (misma lógica que ya usa Frontend
// en sus mocks, src/services/auth.js, función crearSlug).
function slugify(name) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// Busca un slug libre a partir del nombre. No es 100% a prueba de carreras
// (dos registros simultáneos con el mismo nombre podrían chocar), pero el
// UNIQUE de business.slug en la base es la garantía final: si pasa, el
// insert falla con 23505 y el errorHandler ya lo traduce a un 409 claro.
async function generarSlugUnico(supabaseClient, name) {
  const base = slugify(name) || 'emprendimiento';
  let candidato = base;
  let sufijo = 1;

  while (true) {
    const { data, error } = await supabaseClient
      .from('business')
      .select('id')
      .eq('slug', candidato)
      .maybeSingle();

    if (error) throw error;
    if (!data) return candidato;

    sufijo += 1;
    candidato = `${base}-${sufijo}`;
  }
}

class BusinessController {
  // GET /business — lista los emprendimientos del usuario logueado.
  // Usa verifyToken (no authMiddleware): un usuario con 0 emprendimientos
  // tiene que poder llamar esto igual y recibir un array vacío, no un 403.
  async list(req, res, next) {
    try {
      const { data, error } = await req.supabase
        .from('business')
        .select('id, name, slug, isActive, whatsapp, deliveryModes, logoUrl, greetingMessage, createdAt')
        .eq('userId', req.user.id)
        .order('createdAt', { ascending: true });

      if (error) throw error;
      res.json(data);
    } catch (err) {
      next(err);
    }
  }

  // POST /business — crea un emprendimiento para el usuario logueado
  // (primero en el registro, o el 2°/3° desde el switcher). El trigger
  // check_max_business_per_user bloquea el 4° en la base, como resguardo
  // final aunque el frontend ya limite a 3 en su UI.
  async create(req, res, next) {
    try {
      const { name, whatsapp, deliveryModes, logoUrl, greetingMessage } = req.body;

      const slug = await generarSlugUnico(req.supabase, name);

      const { data, error } = await req.supabase
        .from('business')
        .insert({
          userId: req.user.id,
          name,
          slug,
          whatsapp: whatsapp || null,
          deliveryModes: deliveryModes || [],
          logoUrl: logoUrl || null,
          greetingMessage: greetingMessage || '',
        })
        .select()
        .single();

      if (error) {
        // El trigger de "máximo 3 emprendimientos" lanza su propia
        // excepción; Postgres la expone con el código P0001.
        if (error.code === 'P0001') {
          throw new AppError(error.message, 400);
        }
        throw error;
      }

      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  }

    // PATCH /business/:id — edita datos del emprendimiento. Solo el dueño:
  // se filtra por userId además de la RLS. El slug no cambia.
  async update(req, res, next) {
    try {
      const { data, error } = await req.supabase
        .from('business')
        .update(req.body)
        .eq('id', req.params.id)
        .eq('userId', req.user.id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new AppError('Emprendimiento no encontrado', 404);

      res.json(data);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new BusinessController();