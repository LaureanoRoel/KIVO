// Middleware centralizado de manejo de errores

const errorHandler = (err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] Error:`, err.message);
  
  // Errores de validación Zod
  if (err.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validación fallida',
      details: err.flatten().fieldErrors
    });
  }

  // Errores de Supabase/PostgreSQL
  if (err.code) {
    switch (err.code) {
      case '23505': // unique_violation (registro duplicado)
        return res.status(409).json({ error: 'Registro duplicado' });
      case '23503': // foreign_key_violation (referencia inválida)
        return res.status(400).json({ error: 'Referencia inválida' });
      case '23514': // check_violation (dato inválido)
        return res.status(400).json({ error: 'Dato inválido' });
      case '42P01': // undefined_table (tabla inexistente)
        return res.status(500).json({ error: 'Error de configuración' });
      default:
        return res.status(500).json({ error: 'Error de base de datos' });
    }
  }

  // Error genérico
  const status = err.status || 500;
  const message = status === 500 ? 'Error interno del servidor' : err.message;
  
  res.status(status).json({ error: message });
};

// Clase de error personalizada
class AppError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.status = status;
    this.name = 'AppError';
  }
}

module.exports = { errorHandler, AppError };