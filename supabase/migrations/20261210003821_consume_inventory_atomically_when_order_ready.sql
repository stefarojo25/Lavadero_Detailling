CREATE OR REPLACE FUNCTION private.consume_inventory_when_order_ready()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status = 'READY'
     AND OLD.status IS DISTINCT FROM 'READY'
     AND NEW.inventory_consumed_at IS NULL THEN
    PERFORM private.consume_order_inventory(NEW.id);
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.consume_inventory_when_order_ready() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS orders_consume_inventory_on_ready ON public.orders;
CREATE TRIGGER orders_consume_inventory_on_ready
AFTER UPDATE OF status ON public.orders
FOR EACH ROW
WHEN (NEW.status = 'READY' AND OLD.status IS DISTINCT FROM 'READY')
EXECUTE FUNCTION private.consume_inventory_when_order_ready();
