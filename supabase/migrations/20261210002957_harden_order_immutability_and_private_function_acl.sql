-- Restrict direct invocation of internal trigger functions.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;

-- Expose only the membership helpers and the inventory RPC implementation
-- to authenticated sessions. SECURITY DEFINER bodies retain an empty search_path.
GRANT EXECUTE ON FUNCTION private.has_business_role(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_active_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.consume_order_inventory(uuid) TO authenticated;

-- Orders are immutable after creation except for workflow status.
-- The inventory consumption timestamp can only be changed by the trusted
-- SECURITY DEFINER inventory routine (whose effective current_user is postgres).
CREATE OR REPLACE FUNCTION private.guard_order_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  IF ROW(
    NEW.business_id, NEW.order_number, NEW.client_id, NEW.vehicle_id,
    NEW.created_by, NEW.assigned_to, NEW.subtotal, NEW.discount, NEW.total,
    NEW.notes, NEW.consultation_code, NEW.inventory_consumed_at, NEW.created_at
  ) IS DISTINCT FROM ROW(
    OLD.business_id, OLD.order_number, OLD.client_id, OLD.vehicle_id,
    OLD.created_by, OLD.assigned_to, OLD.subtotal, OLD.discount, OLD.total,
    OLD.notes, OLD.consultation_code, OLD.inventory_consumed_at, OLD.created_at
  ) THEN
    RAISE EXCEPTION 'Una orden guardada no puede modificarse; solo se permite cambiar su estado.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.guard_order_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS orders_guard_immutable_fields ON public.orders;
CREATE TRIGGER orders_guard_immutable_fields
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION private.guard_order_update();
