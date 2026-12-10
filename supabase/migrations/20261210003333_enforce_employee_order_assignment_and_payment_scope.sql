-- Employees can create orders only for themselves and cannot mutate
-- another employee's assigned work.
DROP POLICY IF EXISTS orders_insert_staff ON public.orders;
CREATE POLICY orders_insert_staff
ON public.orders
FOR INSERT
TO authenticated
WITH CHECK (
  private.has_business_role(business_id, ARRAY['ADMIN']::text[])
  OR (
    private.has_business_role(business_id, ARRAY['EMPLOYEE']::text[])
    AND created_by = (SELECT auth.uid())
    AND assigned_to = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS orders_update_staff ON public.orders;
CREATE POLICY orders_update_staff
ON public.orders
FOR UPDATE
TO authenticated
USING (
  private.has_business_role(business_id, ARRAY['ADMIN']::text[])
  OR (
    private.has_business_role(business_id, ARRAY['EMPLOYEE']::text[])
    AND assigned_to = (SELECT auth.uid())
  )
)
WITH CHECK (
  private.has_business_role(business_id, ARRAY['ADMIN']::text[])
  OR (
    private.has_business_role(business_id, ARRAY['EMPLOYEE']::text[])
    AND assigned_to = (SELECT auth.uid())
  )
);

-- An employee may add order lines only to their own newly created order.
DROP POLICY IF EXISTS order_items_insert_staff ON public.order_items;
CREATE POLICY order_items_insert_staff
ON public.order_items
FOR INSERT
TO authenticated
WITH CHECK (
  private.has_business_role(business_id, ARRAY['ADMIN']::text[])
  OR (
    private.has_business_role(business_id, ARRAY['EMPLOYEE']::text[])
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.business_id = order_items.business_id
        AND o.status = 'RECEIVED'
        AND o.inventory_consumed_at IS NULL
        AND o.created_by = (SELECT auth.uid())
        AND o.assigned_to = (SELECT auth.uid())
    )
  )
);

-- Employee payment reports are limited to their own assigned orders,
-- only after the service is ready/delivered, and never enter a cash register
-- before administrator confirmation.
DROP POLICY IF EXISTS payments_insert_staff ON public.payments;
CREATE POLICY payments_insert_staff
ON public.payments
FOR INSERT
TO authenticated
WITH CHECK (
  private.has_business_role(business_id, ARRAY['ADMIN']::text[])
  OR (
    private.has_business_role(business_id, ARRAY['EMPLOYEE']::text[])
    AND received_by = (SELECT auth.uid())
    AND status = 'PENDING'
    AND cash_register_id IS NULL
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = payments.order_id
        AND o.business_id = payments.business_id
        AND o.assigned_to = (SELECT auth.uid())
        AND o.status IN ('READY', 'DELIVERED')
        AND payments.amount <= o.total
    )
  )
);

-- Employees only need to read their own still-pending reports.
DROP POLICY IF EXISTS payments_select_admin_or_own_pending ON public.payments;
CREATE POLICY payments_select_admin_or_own_pending
ON public.payments
FOR SELECT
TO authenticated
USING (
  private.has_business_role(business_id, ARRAY['ADMIN']::text[])
  OR (
    private.has_business_role(business_id, ARRAY['EMPLOYEE']::text[])
    AND received_by = (SELECT auth.uid())
    AND status = 'PENDING'
  )
);
