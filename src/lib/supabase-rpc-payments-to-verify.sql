-- Paiements à vérifier (page admin) : emails, noms et montants, réservés aux admins.
-- Copie de la fonction en place dans Supabase.
CREATE OR REPLACE FUNCTION public.rpc_payments_to_verify()
 RETURNS TABLE(notification_id uuid, user_id uuid, user_email character varying, user_username text, user_full_name text, total_amount numeric, notified_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Réservé aux admins
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Accès refusé : réservé aux administrateurs' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT
      pn.id as notification_id,
      pn.user_id,
      u.email as user_email,
      p.username as user_username,
      (p.first_name || ' ' || p.last_name) as user_full_name,
      pn.total_amount::numeric,
      pn.notified_at
    FROM public.payment_notifications pn
    JOIN auth.users u ON u.id = pn.user_id
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE pn.status = 'payment_pending'  -- CORRECTION : 'pending' -> 'payment_pending'
    ORDER BY pn.notified_at ASC;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.rpc_payments_to_verify() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_payments_to_verify() TO authenticated;
