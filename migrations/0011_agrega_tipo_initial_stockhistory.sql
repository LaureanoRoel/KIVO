-- 0011: agrega el valor INITIAL al tipo de movimiento de stock (stockMovementType).
-- Sirve para registrar el stock con el que arranca una variante al darla de alta (#42): el alta no es
-- una reposición, y con RESTOCK las métricas de reposiciones saldrían infladas y después no se
-- podrían separar. Solo lo genera el backend al crear el producto o la variante;
-- PATCH .../stock no lo acepta.
--
-- Idempotente: IF NOT EXISTS evita el error si el valor ya está.
-- Ejecutarla sola, sin otras sentencias en el mismo bloque: un valor nuevo de un tipo enum no se puede
-- usar en la misma transacción en la que se agrega.

ALTER TYPE public."stockMovementType" ADD VALUE IF NOT EXISTS 'INITIAL';