CREATE OR REPLACE FUNCTION public.create_client_with_vehicles(
  p_business_id uuid,
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_address text,
  p_whatsapp text,
  p_observations text,
  p_vehicles jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  v_client public.clients%ROWTYPE;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Autenticación requerida.' USING ERRCODE = '28000';
  END IF;

  IF NOT private.has_business_role(p_business_id, ARRAY['ADMIN', 'EMPLOYEE']::text[]) THEN
    RAISE EXCEPTION 'No tienes acceso activo a este negocio.' USING ERRCODE = '42501';
  END IF;

  IF p_vehicles IS NULL OR jsonb_typeof(p_vehicles) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'La lista de vehículos no es válida.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_vehicles) AS v(plate text, type text, brand text, model text, color text, observations text)
    WHERE char_length(btrim(COALESCE(v.plate, ''))) NOT BETWEEN 1 AND 10
       OR btrim(v.plate) !~ '^[A-Za-z0-9 ]+$'
       OR v.type NOT IN ('Moto', 'Carro', 'Camioneta')
       OR char_length(btrim(COALESCE(v.brand, ''))) NOT BETWEEN 1 AND 60
       OR char_length(btrim(COALESCE(v.model, ''))) NOT BETWEEN 1 AND 60
       OR char_length(COALESCE(v.color, '')) > 40
       OR char_length(COALESCE(v.observations, '')) > 500
  ) THEN
    RAISE EXCEPTION 'Uno o más vehículos tienen datos no válidos.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.clients (
    business_id, first_name, last_name, phone, address, whatsapp, observations
  )
  VALUES (
    p_business_id,
    btrim(p_first_name),
    btrim(COALESCE(p_last_name, '')),
    btrim(p_phone),
    NULLIF(btrim(COALESCE(p_address, '')), ''),
    NULLIF(btrim(COALESCE(p_whatsapp, '')), ''),
    NULLIF(btrim(COALESCE(p_observations, '')), '')
  )
  RETURNING * INTO v_client;

  INSERT INTO public.vehicles (
    business_id, client_id, plate, type, brand, model, color, observations
  )
  SELECT
    p_business_id,
    v_client.id,
    upper(btrim(v.plate)),
    btrim(v.type),
    btrim(v.brand),
    btrim(v.model),
    NULLIF(btrim(COALESCE(v.color, '')), ''),
    NULLIF(btrim(COALESCE(v.observations, '')), '')
  FROM jsonb_to_recordset(p_vehicles) AS v(
    plate text, type text, brand text, model text, color text, observations text
  );

  RETURN to_jsonb(v_client);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_client_with_vehicles(uuid, text, text, text, text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_client_with_vehicles(uuid, text, text, text, text, text, text, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.search_clients_page(
  p_business_id uuid,
  p_query text DEFAULT '',
  p_active boolean DEFAULT NULL,
  p_page_size integer DEFAULT 25,
  p_page integer DEFAULT 1
)
RETURNS TABLE (items jsonb, total_count bigint)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_query text;
  v_phone_query text;
  v_items jsonb;
  v_total bigint;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autenticación requerida.' USING ERRCODE = '28000';
  END IF;

  IF NOT private.has_business_role(p_business_id, ARRAY['ADMIN', 'EMPLOYEE']::text[]) THEN
    RAISE EXCEPTION 'No tienes acceso activo a este negocio.' USING ERRCODE = '42501';
  END IF;

  IF p_page_size IS NULL OR p_page_size NOT BETWEEN 1 AND 100
     OR p_page IS NULL OR p_page < 1 THEN
    RAISE EXCEPTION 'La paginación solicitada no es válida.' USING ERRCODE = '22023';
  END IF;

  v_query := regexp_replace(
    lower(normalize(btrim(COALESCE(p_query, '')), NFD)) COLLATE "C",
    '[^a-z0-9]',
    '',
    'g'
  );
  IF btrim(COALESCE(p_query, '')) <> '' AND v_query = '' THEN
    RETURN QUERY SELECT '[]'::jsonb, 0::bigint;
    RETURN;
  END IF;
  v_phone_query := CASE
    WHEN v_query ~ '^57[0-9]{10}$' THEN substr(v_query, 3)
    ELSE v_query
  END;

  WITH filtered AS (
    SELECT c.*
    FROM public.clients c
    WHERE c.business_id = p_business_id
      AND (p_active IS NULL OR c.active = p_active)
      AND (
        v_query = ''
        OR regexp_replace(
          lower(normalize(concat_ws(' ', c.first_name, c.last_name, c.phone, c.whatsapp), NFD)) COLLATE "C",
          '[^a-z0-9]',
          '',
          'g'
        ) LIKE '%' || v_query || '%'
        OR regexp_replace(COALESCE(c.phone, ''), '[^0-9]', '', 'g') LIKE '%' || v_phone_query || '%'
        OR regexp_replace(COALESCE(c.whatsapp, ''), '[^0-9]', '', 'g') LIKE '%' || v_phone_query || '%'
        OR EXISTS (
          SELECT 1
          FROM public.vehicles v
          WHERE v.business_id = p_business_id
            AND v.client_id = c.id
            AND v.normalized_plate LIKE '%' || v_query || '%'
        )
      )
  )
  SELECT count(*) INTO v_total FROM filtered;

  WITH filtered AS (
    SELECT c.*
    FROM public.clients c
    WHERE c.business_id = p_business_id
      AND (p_active IS NULL OR c.active = p_active)
      AND (
        v_query = ''
        OR regexp_replace(
          lower(normalize(concat_ws(' ', c.first_name, c.last_name, c.phone, c.whatsapp), NFD)) COLLATE "C",
          '[^a-z0-9]',
          '',
          'g'
        ) LIKE '%' || v_query || '%'
        OR regexp_replace(COALESCE(c.phone, ''), '[^0-9]', '', 'g') LIKE '%' || v_phone_query || '%'
        OR regexp_replace(COALESCE(c.whatsapp, ''), '[^0-9]', '', 'g') LIKE '%' || v_phone_query || '%'
        OR EXISTS (
          SELECT 1
          FROM public.vehicles v
          WHERE v.business_id = p_business_id
            AND v.client_id = c.id
            AND v.normalized_plate LIKE '%' || v_query || '%'
        )
      )
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(page_rows)), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT f.*
    FROM filtered f
    ORDER BY f.first_name, f.last_name, f.id
    LIMIT p_page_size
    OFFSET (p_page::bigint - 1) * p_page_size
  ) AS page_rows;

  RETURN QUERY SELECT v_items, v_total;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_clients_page(uuid, text, boolean, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_clients_page(uuid, text, boolean, integer, integer) TO authenticated;

DROP POLICY IF EXISTS clients_insert_members ON public.clients;
CREATE POLICY clients_insert_members ON public.clients FOR INSERT TO authenticated
WITH CHECK (
  private.has_business_role(business_id, ARRAY['ADMIN', 'EMPLOYEE']::text[])
  AND (active OR private.has_business_role(business_id, ARRAY['ADMIN']::text[]))
);

DROP POLICY IF EXISTS vehicles_insert_members ON public.vehicles;
CREATE POLICY vehicles_insert_members ON public.vehicles FOR INSERT TO authenticated
WITH CHECK (
  private.has_business_role(business_id, ARRAY['ADMIN', 'EMPLOYEE']::text[])
  AND (active OR private.has_business_role(business_id, ARRAY['ADMIN']::text[]))
);
