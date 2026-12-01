-- Migración 0001: completa el esquema para habilitar auth + aislamiento
-- y agrega trazabilidad pedido -> movimiento de stock.
-- Ejecutar en el SQL editor de Supabase.

-- 1. Vincular cada emprendimiento con el usuario de Supabase Auth que lo creó.
alter table emprendimientos
  add column if not exists user_id uuid references auth.users(id);

create unique index if not exists emprendimientos_user_id_key
  on emprendimientos(user_id);

-- 2. Baja lógica de productos (el MVP pide activar/desactivar, no borrar).
alter table productos
  add column if not exists activo boolean not null default true;

-- 3. Trazabilidad: desde qué pedido se originó un movimiento de stock.
-- Nullable porque un ajuste manual no viene de ningún pedido.
alter table historial_stock
  add column if not exists pedido_id uuid references pedidos(id);

-- 4. Función que confirma un pedido: descuenta stock y lo registra,
-- todo en una sola transacción (si algo falla, no queda nada a medias).
create or replace function confirmar_pedido(p_pedido_id uuid)
returns pedidos
language plpgsql
as $$
declare
  v_pedido pedidos%rowtype;
  v_item record;
  v_stock integer;
begin
  select * into v_pedido from pedidos where id = p_pedido_id for update;

  if not found then
    raise exception 'Pedido % no encontrado', p_pedido_id;
  end if;

  if v_pedido.estado <> 'recibido' then
    raise exception 'El pedido no está en estado recibido';
  end if;

  for v_item in
    select variante_id, cantidad
    from detalles_pedido
    where pedido_id = p_pedido_id
  loop
    select stock_disponible into v_stock
    from variantes_producto
    where id = v_item.variante_id
    for update;

    if v_stock < v_item.cantidad then
      raise exception 'Stock insuficiente para la variante %', v_item.variante_id;
    end if;

    update variantes_producto
      set stock_disponible = stock_disponible - v_item.cantidad
      where id = v_item.variante_id;

    insert into historial_stock (variante_id, cantidad, tipo_movimiento, pedido_id)
    values (v_item.variante_id, -v_item.cantidad, 'venta', p_pedido_id);
  end loop;

  update pedidos
    set estado = 'en_preparacion'
    where id = p_pedido_id
    returning * into v_pedido;

  return v_pedido;
end;
$$;

-- 5. Función que cancela un pedido y restituye stock si ya estaba confirmado.
create or replace function cancelar_pedido(p_pedido_id uuid)
returns pedidos
language plpgsql
as $$
declare
  v_pedido pedidos%rowtype;
  v_item record;
begin
  select * into v_pedido from pedidos where id = p_pedido_id for update;

  if not found then
    raise exception 'Pedido % no encontrado', p_pedido_id;
  end if;

  if v_pedido.estado in ('entregado', 'cancelado') then
    raise exception 'No se puede cancelar un pedido en estado %', v_pedido.estado;
  end if;

  if v_pedido.estado in ('en_preparacion', 'listo') then
    for v_item in
      select variante_id, cantidad from detalles_pedido where pedido_id = p_pedido_id
    loop
      update variantes_producto
        set stock_disponible = stock_disponible + v_item.cantidad
        where id = v_item.variante_id;

      insert into historial_stock (variante_id, cantidad, tipo_movimiento, pedido_id)
      values (v_item.variante_id, v_item.cantidad, 'devolución', p_pedido_id);
    end loop;
  end if;

  update pedidos set estado = 'cancelado' where id = p_pedido_id
  returning * into v_pedido;

  return v_pedido;
end;
$$;

-- Pendiente en una migración futura: políticas de RLS por emprendimiento_id
-- sobre cada tabla (productos, variantes_producto, clientes, pedidos,
-- detalles_pedido, historial_stock), usando auth.uid() contra
-- emprendimientos.user_id. El código de la API ya filtra por
-- emprendimiento_id como primera barrera, RLS sería la segunda.
