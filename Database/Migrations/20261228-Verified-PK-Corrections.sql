BEGIN;

SET LOCAL lock_timeout = '5s';

SET LOCAL statement_timeout = '30s';

CREATE OR REPLACE FUNCTION livexa_gift_rt.allowed(p_room text, p_recipient uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT p_recipient <> auth.uid()
    AND public.livexa_can_access_live_realtime(p_room) IS TRUE
    AND public.livexa_can_view_account_content(p_recipient) IS TRUE
    AND EXISTS (
        SELECT 1
        FROM public.live_rooms r
        WHERE r.room_name = p_room
          AND r.status = 'active'
          AND r.ended_at IS NULL
          AND public.livexa_can_view_account_content(r.host_id) IS TRUE
          AND (
              (
                  r.mode IN ('solo','multiGuest','pk')
                  AND r.host_id = p_recipient
              )
              OR (
                  r.mode = 'multiGuest'
                  AND EXISTS (
                      SELECT 1
                      FROM public.live_audio_guest_seats s
                      WHERE s.room_id = r.id
                        AND s.guest_user_id = p_recipient
                  )
              )
          )
    );
$function$;

CREATE OR REPLACE FUNCTION public.verify_solo_live_gift(p_transaction_id uuid, p_room_name text)
 RETURNS TABLE(transaction_id uuid, gift_id text, quantity integer, room_name text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    gt.transaction_id,
    gt.gift_id,
    gt.quantity,
    lr.room_name
  FROM public.gift_transactions gt
  JOIN public.live_rooms lr
    ON lr.room_name = gt.room_id
   AND lr.host_id = gt.recipient_id
  WHERE gt.transaction_id = p_transaction_id
    AND gt.room_id = p_room_name
    AND gt.status = 'completed'
    AND gt.total_coin_cost > 0
    AND lr.status = 'active'
    AND lr.ended_at IS NULL
    AND lr.mode IN ('solo', 'pk')
    AND auth.uid() IS NOT NULL
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.verify_solo_gift_comment(p_transaction_id uuid, p_room_name text)
 RETURNS TABLE(transaction_id uuid, gift_id text, quantity integer, sender_id uuid, username text, display_name text, avatar_url text, gifter_level smallint)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT
        gt.transaction_id,
        gt.gift_id,
        gt.quantity,
        gt.sender_id,
        p.username,
        p.display_name,
        p.avatar_url,
        lvl.level
    FROM public.gift_transactions gt
    JOIN public.live_rooms lr
      ON lr.room_name = gt.room_id
     AND lr.host_id = gt.recipient_id
    JOIN public.profiles p
      ON p.id = gt.sender_id
    JOIN public.gift_wallets gw
      ON gw.user_id = gt.sender_id
    CROSS JOIN LATERAL (
        SELECT t.level
        FROM public.gifter_level_thresholds t
        WHERE t.min_lifetime_coins <= gw.lifetime_spent_gift_coins
        ORDER BY t.min_lifetime_coins DESC
        LIMIT 1
    ) lvl
    WHERE gt.transaction_id = p_transaction_id
      AND gt.room_id = p_room_name
      AND gt.status = 'completed'
      AND gt.total_coin_cost > 0
      AND lr.status = 'active'
      AND lr.ended_at IS NULL
      AND lr.mode IN ('solo', 'pk')
      AND auth.uid() IS NOT NULL
    LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.verify_pk_gift_notification(p_transaction_id uuid, p_room_name text)
 RETURNS TABLE(transaction_id uuid, gift_id text, quantity integer, sender_id uuid, recipient_id uuid, username text, display_name text, avatar_url text, gifter_level smallint, previous_level smallint)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    gt.transaction_id,
    gt.gift_id,
    gt.quantity,
    gt.sender_id,
    gt.recipient_id,
    p.username,
    p.display_name,
    p.avatar_url,
    current_level.level,
    previous_level_lookup.level
  FROM public.gift_transactions gt
  JOIN public.live_rooms lr
    ON lr.room_name = gt.room_id
  JOIN public.pk_matches m
    ON (m.room_id = lr.id OR m.opponent_live_room_id = lr.id)
   AND m.status IN ('active', 'ended')
   AND gt.recipient_id IN (m.host_id, m.opponent_id)
  JOIN public.profiles p
    ON p.id = gt.sender_id
  JOIN public.gifter_level_transaction_snapshots snap
    ON snap.transaction_id = gt.transaction_id
  CROSS JOIN LATERAL (
    SELECT t.level
    FROM public.gifter_level_thresholds t
    WHERE t.min_lifetime_coins <= snap.coins_after
    ORDER BY t.min_lifetime_coins DESC
    LIMIT 1
  ) current_level
  CROSS JOIN LATERAL (
    SELECT t.level
    FROM public.gifter_level_thresholds t
    WHERE t.min_lifetime_coins <= snap.coins_before
    ORDER BY t.min_lifetime_coins DESC
    LIMIT 1
  ) previous_level_lookup
  WHERE gt.transaction_id = p_transaction_id
    AND gt.room_id = p_room_name
    AND gt.status = 'completed'
    AND gt.total_coin_cost > 0
     AND m.started_at IS NOT NULL
     AND gt.created_at >= m.started_at
     AND (m.ended_at IS NULL OR gt.created_at <= m.ended_at)
    AND auth.uid() IS NOT NULL
    AND (
      auth.uid() IN (m.host_id, m.opponent_id, gt.sender_id)
      OR EXISTS (
        SELECT 1
        FROM public.live_session_viewers v
        WHERE v.room_id = lr.id
          AND v.viewer_id = auth.uid()
      )
    )
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION livexa_gift_rt.allowed(text,uuid) FROM PUBLIC, anon, authenticated, service_role;

COMMIT;