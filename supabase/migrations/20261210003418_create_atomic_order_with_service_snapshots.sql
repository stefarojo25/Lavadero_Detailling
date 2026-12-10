CREATE OR REPLACE FUNCTION public.create_order_with_items(
  p_business_id uuid,
  p_client_id uuid,
  p_vehicle_id uuid,
  p_items jsonb,
  p_discount numeric DEFAULT 0,
  p_notes text DEFAULT NULL,
  p_assigned_to uuid DEFAULT NULL
)
RETURNS TABLE (order_id uuid, order_number bigint, consultation_code character)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_role text;
  v_assigned_to uuid;
  v_subtotal numeric(14,2);
  v_total numeric(14,2);
  v_order_id uuid;
  v_order_number bigint;
  v_consultation_code character(4);
  v_item jsonb;
  v_service record;
  v_quantity numeric(12,3);
  v_line_total numeric(14,2);
  v_recipe jsonb;
  v_count integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autenticación requerida.' USING ERRCODE = '28000';
  END IF;

  SELECT bm.role INTO v_role
  FROM public.business_memberships bm
  WHERE bm.business_id = p_business_id AND bm.user_id = v_user_id AND bm.status = 'active';

  IF v_role IS NULL OR v_role NOT IN ('ADMIN', 'EMPLOYEE') THEN
    RAISE EXCEPTION 'No tienes acceso activo a este negocio.' USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 20 THEN
    RAISE EXCEPTION 'La orden debe incluir entre 1 y 20 servicios.' USING ERRCODE = '22023';
  END IF;
  IF p_discount IS NULL OR p_discount < 0 THEN
    RAISE EXCEPTION 'El descuento no puede ser negativo.' USING ERRCODE = '22023';
  END IF;

  IF v_role = 'EMPLOYEE' THEN
    IF p_discount <> 0 THEN
      RAISE EXCEPTION 'Solo el administrador puede aplicar descuentos.' USING ERRCODE = '42501';
    END IF;
    IF p_assigned_to IS NOT NULL AND p_assigned_to <> v_user_id THEN
      RAISE EXCEPTION 'El empleado solo puede asignarse sus propias órdenes.' USING ERRCODE = '42501';
    END IF;
    v_assigned_to := v_user_id;
  ELSE
    v_assigned_to := COALESCE(p_assigned_to, v_user_id);
    IF NOT EXISTS (
      SELECT 1 FROM public.business_memberships bm
      WHERE bm.business_id = p_business_id AND bm.user_id = v_assigned_to
        AND bm.status = 'active' AND bm.role IN ('ADMIN','EMPLOYEE')
    ) THEN
      RAISE EXCEPTION 'El responsable seleccionado no pertenece activamente al negocio.' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.clients c WHERE c.id = p_client_id AND c.business_id = p_business_id) THEN
    RAISE EXCEPTION 'El cliente no pertenece a este negocio.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.vehicles v
    WHERE v.id = p_vehicle_id AND v.business_id = p_business_id AND v.client_id = p_client_id
  ) THEN
    RAISE EXCEPTION 'El vehículo no pertenece al cliente seleccionado.' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(s.base_price * x.quantity), 0)::numeric(14,2)
  INTO v_subtotal
  FROM jsonb_to_recordset(p_items) AS x(service_id uuid, quantity numeric)
  JOIN public.services s ON s.id = x.service_id AND s.business_id = p_business_id AND s.active = true
  WHERE x.quantity > 0 AND x.quantity <= 100;

  SELECT COUNT(*) INTO v_count
  FROM jsonb_to_recordset(p_items) AS x(service_id uuid, quantity numeric)
  WHERE x.service_id IS NULL OR x.quantity IS NULL OR x.quantity <= 0 OR x.quantity > 100;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'Uno o más servicios o cantidades no son válidos.' USING ERRCODE = '22023';
  END IF;

  SELECT COUNT(*) INTO v_count
  FROM jsonb_to_recordset(p_items) AS x(service_id uuid, quantity numeric)
  LEFT JOIN public.services s ON s.id = x.service_id AND s.business_id = p_business_id AND s.active = true
  WHERE s.id IS NULL;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'Uno o más servicios no están activos o no pertenecen al negocio.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_items) AS x(service_id uuid, quantity numeric)
    JOIN public.service_recipes sr ON sr.business_id = p_business_id AND sr.service_id = x.service_id
    JOIN public.inventory_items ii ON ii.business_id = sr.business_id AND ii.id = sr.inventory_item_id
    WHERE ii.active = false
  ) THEN
    RAISE EXCEPTION 'Uno de los servicios tiene insumos inactivos en su receta.' USING ERRCODE = '22023';
  END IF;

  IF v_subtotal <= 0 OR p_discount > v_subtotal THEN
    RAISE EXCEPTION 'El subtotal o descuento de la orden no es válido.' USING ERRCODE = '22023';
  END IF;
  v_total := v_subtotal - p_discount;

  INSERT INTO public.orders (
    business_id, client_id, vehicle_id, created_by, assigned_to,
    status, subtotal, discount, total, notes
  )
  VALUES (
    p_business_id, p_client_id, p_vehicle_id, v_user_id, v_assigned_to,
    'RECEIVED', v_subtotal, p_discount, v_total, NULLIF(btrim(p_notes), '')
  )
  RETURNING id, orders.order_number, orders.consultation_code
  INTO v_order_id, v_order_number, v_consultation_code;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_quantity := (v_item->>'quantity')::numeric;
    SELECT s.id, s.name, s.base_price INTO v_service
    FROM public.services s
    WHERE s.id = (v_item->>'service_id')::uuid AND s.business_id = p_business_id AND s.active = true;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'inventory_item_id', sr.inventory_item_id,
      'quantity', sr.quantity
    )), '[]'::jsonb)
    INTO v_recipe
    FROM public.service_recipes sr
    WHERE sr.business_id = p_business_id AND sr.service_id = v_service.id;

    v_line_total := (v_service.base_price * v_quantity)::numeric(14,2);
    INSERT INTO public.order_items (
      business_id, order_id, service_id, service_name, quantity,
      unit_price, line_total, recipe_snapshot
    )
    VALUES (
      p_business_id, v_order_id, v_service.id, v_service.name, v_quantity,
      v_service.base_price, v_line_total, v_recipe
    );
  END LOOP;

  RETURN QUERY SELECT v_order_id, v_order_number, v_consultation_code;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_order_with_items(uuid,uuid,uuid,jsonb,numeric,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_with_items(uuid,uuid,uuid,jsonb,numeric,text,uuid) TO authenticated;
