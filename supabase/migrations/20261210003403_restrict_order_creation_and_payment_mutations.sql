-- Every order must start in the RECEIVED state without prior inventory consumption.
DROP POLICY IF EXISTS orders_insert_staff ON public.orders;
CREATE POLICY orders_insert_staff
ON public.orders
FOR INSERT
TO authenticated
WITH CHECK (
  status = 'RECEIVED'
  AND inventory_consumed_at IS NULL
  AND (
    private.has_business_role(business_id, ARRAY['ADMIN']::text[])
    OR (
      private.has_business_role(business_id, ARRAY['EMPLOYEE']::text[])
      AND created_by = (SELECT auth.uid())
      AND assigned_to = (SELECT auth.uid())
    )
  )
);

-- Order lines can only be attached to a newly received, unconsumed order.
DROP POLICY IF EXISTS order_items_insert_staff ON public.order_items;
CREATE POLICY order_items_insert_staff
ON public.order_items
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.id = order_items.order_id
      AND o.business_id = order_items.business_id
      AND o.status = 'RECEIVED'
      AND o.inventory_consumed_at IS NULL
      AND (
        private.has_business_role(order_items.business_id, ARRAY['ADMIN']::text[])
        OR (
          private.has_business_role(order_items.business_id, ARRAY['EMPLOYEE']::text[])
          AND o.created_by = (SELECT auth.uid())
          AND o.assigned_to = (SELECT auth.uid())
        )
      )
  )
);

-- Payments are append-only financial records: administrators may only
-- confirm/void/refund and attach a register or reference, not rewrite their
-- amount, order, tenant, creator or timestamps.
REVOKE UPDATE ON TABLE public.payments FROM authenticated;
GRANT UPDATE (status, cash_register_id, reference)
ON TABLE public.payments TO authenticated;

CREATE OR REPLACE FUNCTION private.guard_payment_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF ROW(
    NEW.id, NEW.business_id, NEW.order_id, NEW.amount,
    NEW.method, NEW.received_by, NEW.paid_at, NEW.created_at
  ) IS DISTINCT FROM ROW(
    OLD.id, OLD.business_id, OLD.order_id, OLD.amount,
    OLD.method, OLD.received_by, OLD.paid_at, OLD.created_at
  ) THEN
    RAISE EXCEPTION 'Los datos originales del pago son inmutables.'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
    (OLD.status = 'PENDING' AND NEW.status IN ('CONFIRMED', 'VOIDED'))
    OR (OLD.status = 'CONFIRMED' AND NEW.status = 'REFUNDED')
  ) THEN
    RAISE EXCEPTION 'Transición de estado de pago no permitida: % -> %.', OLD.status, NEW.status
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.guard_payment_update() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS payments_guard_immutable_fields ON public.payments;
CREATE TRIGGER payments_guard_immutable_fields
BEFORE UPDATE ON public.payments
FOR EACH ROW
EXECUTE FUNCTION private.guard_payment_update();
