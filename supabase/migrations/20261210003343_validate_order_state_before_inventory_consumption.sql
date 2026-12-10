CREATE OR REPLACE FUNCTION private.consume_order_inventory(target_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_business_id uuid;
  v_status text;
  v_assigned_to uuid;
  v_consumed_at timestamptz;
  rec record;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Autenticación requerida.' USING ERRCODE = '28000';
  END IF;

  SELECT o.business_id, o.status, o.assigned_to, o.inventory_consumed_at
    INTO v_business_id, v_status, v_assigned_to, v_consumed_at
  FROM public.orders o
  WHERE o.id = target_order_id
  FOR UPDATE;

  IF v_business_id IS NULL THEN
    RAISE EXCEPTION 'Orden no encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT private.has_business_role(v_business_id, ARRAY['ADMIN','EMPLOYEE']::text[]) THEN
    RAISE EXCEPTION 'No tienes permisos para procesar esta orden.' USING ERRCODE = '42501';
  END IF;

  IF private.has_business_role(v_business_id, ARRAY['EMPLOYEE']::text[])
     AND NOT private.has_business_role(v_business_id, ARRAY['ADMIN']::text[])
     AND v_assigned_to IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Solo puedes procesar órdenes asignadas a ti.' USING ERRCODE = '42501';
  END IF;

  IF v_consumed_at IS NOT NULL THEN
    RETURN;
  END IF;

  IF v_status <> 'READY' THEN
    RAISE EXCEPTION 'El inventario solo se consume cuando la orden pasa a lista para entregar.' USING ERRCODE = '22023';
  END IF;

  FOR rec IN
    SELECT
      (x.value->>'inventory_item_id')::uuid AS item_id,
      SUM((x.value->>'quantity')::numeric * oi.quantity)::numeric(14,3) AS required_qty
    FROM public.order_items oi
    CROSS JOIN LATERAL jsonb_array_elements(oi.recipe_snapshot) x(value)
    WHERE oi.order_id = target_order_id
      AND oi.business_id = v_business_id
    GROUP BY (x.value->>'inventory_item_id')::uuid
  LOOP
    IF rec.item_id IS NULL OR rec.required_qty IS NULL OR rec.required_qty <= 0 THEN
      RAISE EXCEPTION 'La receta guardada en la orden no es válida.' USING ERRCODE = '22023';
    END IF;

    UPDATE public.inventory_items
       SET current_stock = current_stock - rec.required_qty,
           updated_at = now()
     WHERE id = rec.item_id
       AND business_id = v_business_id
       AND current_stock >= rec.required_qty;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Inventario insuficiente para el insumo %.', rec.item_id USING ERRCODE = '23514';
    END IF;

    INSERT INTO public.inventory_movements
      (business_id, inventory_item_id, movement_type, quantity, order_id, created_by, note)
    VALUES
      (v_business_id, rec.item_id, 'CONSUMPTION', rec.required_qty, target_order_id, (SELECT auth.uid()), 'Consumo automático por orden');
  END LOOP;

  UPDATE public.orders
     SET inventory_consumed_at = now(),
         updated_at = now()
   WHERE id = target_order_id
     AND business_id = v_business_id
     AND inventory_consumed_at IS NULL;
END;
$function$;

REVOKE ALL ON FUNCTION private.consume_order_inventory(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.consume_order_inventory(uuid) TO authenticated;
