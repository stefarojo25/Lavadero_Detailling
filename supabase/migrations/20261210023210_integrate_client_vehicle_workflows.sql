
-- Client and vehicle workflow RPCs aligned with the deployed schema.
-- Existing restrictive foreign keys protect all historical references.
CREATE OR REPLACE FUNCTION public.create_client_with_vehicles(
 p_business_id uuid,p_full_name text,p_phone text DEFAULT NULL,p_whatsapp text DEFAULT NULL,p_notes text DEFAULT NULL,p_vehicles jsonb DEFAULT '[]'::jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO ''
AS $function$
DECLARE v_client public.clients%ROWTYPE;
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Autenticación requerida.' USING ERRCODE='28000'; END IF;
 IF NOT private.has_business_role(p_business_id,ARRAY['ADMIN','EMPLOYEE']::text[]) THEN RAISE EXCEPTION 'No tienes acceso activo a este negocio.' USING ERRCODE='42501'; END IF;
 IF char_length(btrim(COALESCE(p_full_name,''))) NOT BETWEEN 2 AND 160 THEN RAISE EXCEPTION 'El nombre completo debe tener entre 2 y 160 caracteres.' USING ERRCODE='22023'; END IF;
 IF char_length(COALESCE(p_phone,''))>30 OR char_length(COALESCE(p_whatsapp,''))>30 OR char_length(COALESCE(p_notes,''))>500 THEN RAISE EXCEPTION 'Los datos superan la longitud permitida.' USING ERRCODE='22023'; END IF;
 IF p_vehicles IS NULL OR jsonb_typeof(p_vehicles) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'La lista de vehículos no es válida.' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_vehicles) AS v(plate text,vehicle_type text,make text,model text,color text,notes text)
 WHERE char_length(btrim(COALESCE(v.plate,''))) NOT BETWEEN 1 AND 10 OR btrim(v.plate)!~'^[A-Za-z0-9 ]+$'
 OR v.vehicle_type IS NULL OR v.vehicle_type NOT IN ('CAR','MOTORCYCLE','SUV','PICKUP','VAN','TRUCK','OTHER')
 OR char_length(btrim(COALESCE(v.make,''))) NOT BETWEEN 1 AND 60 OR char_length(btrim(COALESCE(v.model,''))) NOT BETWEEN 1 AND 60
 OR char_length(COALESCE(v.color,''))>40 OR char_length(COALESCE(v.notes,''))>500) THEN
 RAISE EXCEPTION 'Uno o más vehículos tienen datos no válidos.' USING ERRCODE='22023'; END IF;
 INSERT INTO public.clients(business_id,full_name,phone,whatsapp,notes,created_by)
 VALUES(p_business_id,btrim(p_full_name),NULLIF(btrim(COALESCE(p_phone,'')),''),NULLIF(btrim(COALESCE(p_whatsapp,'')),''),NULLIF(btrim(COALESCE(p_notes,'')),''),auth.uid()) RETURNING * INTO v_client;
 INSERT INTO public.vehicles(business_id,client_id,plate,vehicle_type,make,model,color,notes)
 SELECT p_business_id,v_client.id,upper(btrim(v.plate)),v.vehicle_type,btrim(v.make),btrim(v.model),NULLIF(btrim(COALESCE(v.color,'')),''),NULLIF(btrim(COALESCE(v.notes,'')),'')
 FROM jsonb_to_recordset(p_vehicles) AS v(plate text,vehicle_type text,make text,model text,color text,notes text);
 RETURN to_jsonb(v_client);
END;$function$;
REVOKE ALL ON FUNCTION public.create_client_with_vehicles(uuid,text,text,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_client_with_vehicles(uuid,text,text,text,text,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.search_clients_page(p_business_id uuid,p_query text DEFAULT '',p_page_size integer DEFAULT 25,p_page integer DEFAULT 1)
RETURNS TABLE(items jsonb,total_count bigint) LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO ''
AS $function$
DECLARE v_query text;v_phone_query text;v_items jsonb;v_total bigint;
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Autenticación requerida.' USING ERRCODE='28000'; END IF;
 IF NOT private.has_business_role(p_business_id,ARRAY['ADMIN','EMPLOYEE']::text[]) THEN RAISE EXCEPTION 'No tienes acceso activo a este negocio.' USING ERRCODE='42501'; END IF;
 IF p_page_size IS NULL OR p_page_size NOT BETWEEN 1 AND 100 OR p_page IS NULL OR p_page<1 THEN RAISE EXCEPTION 'La paginación solicitada no es válida.' USING ERRCODE='22023'; END IF;
 v_query:=regexp_replace(lower(normalize(btrim(COALESCE(p_query,'')),NFD)) COLLATE "C",'[^a-z0-9]','','g');
 IF btrim(COALESCE(p_query,''))<>'' AND v_query='' THEN RETURN QUERY SELECT '[]'::jsonb,0::bigint;RETURN;END IF;
 v_phone_query:=CASE WHEN v_query~'^57[0-9]{10}$' THEN substr(v_query,3) ELSE v_query END;
 WITH filtered AS(SELECT c.* FROM public.clients c WHERE c.business_id=p_business_id AND(
 v_query='' OR regexp_replace(lower(normalize(concat_ws(' ',c.full_name,c.phone,c.whatsapp),NFD)) COLLATE "C",'[^a-z0-9]','','g') LIKE '%'||v_query||'%'
 OR regexp_replace(COALESCE(c.phone,''),'[^0-9]','','g') LIKE '%'||v_phone_query||'%' OR regexp_replace(COALESCE(c.whatsapp,''),'[^0-9]','','g') LIKE '%'||v_phone_query||'%'
 OR EXISTS(SELECT 1 FROM public.vehicles v WHERE v.business_id=p_business_id AND v.client_id=c.id AND upper(COALESCE(v.plate_normalized,'')) LIKE '%'||upper(v_query)||'%')))
 SELECT count(*) INTO v_total FROM filtered;
 WITH filtered AS(SELECT c.* FROM public.clients c WHERE c.business_id=p_business_id AND(
 v_query='' OR regexp_replace(lower(normalize(concat_ws(' ',c.full_name,c.phone,c.whatsapp),NFD)) COLLATE "C",'[^a-z0-9]','','g') LIKE '%'||v_query||'%'
 OR regexp_replace(COALESCE(c.phone,''),'[^0-9]','','g') LIKE '%'||v_phone_query||'%' OR regexp_replace(COALESCE(c.whatsapp,''),'[^0-9]','','g') LIKE '%'||v_phone_query||'%'
 OR EXISTS(SELECT 1 FROM public.vehicles v WHERE v.business_id=p_business_id AND v.client_id=c.id AND upper(COALESCE(v.plate_normalized,'')) LIKE '%'||upper(v_query)||'%')))
 SELECT COALESCE(jsonb_agg(to_jsonb(page_rows)),'[]'::jsonb) INTO v_items FROM(SELECT f.* FROM filtered f ORDER BY f.full_name,f.id LIMIT p_page_size OFFSET(p_page::bigint-1)*p_page_size) page_rows;
 RETURN QUERY SELECT v_items,v_total;
END;$function$;
REVOKE ALL ON FUNCTION public.search_clients_page(uuid,text,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.search_clients_page(uuid,text,integer,integer) TO authenticated;
