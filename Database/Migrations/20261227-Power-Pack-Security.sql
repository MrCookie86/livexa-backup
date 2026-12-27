BEGIN;
SET LOCAL lock_timeout='8s';
SET LOCAL statement_timeout='120s';
LOCK TABLE public.pk_matches IN SHARE ROW EXCLUSIVE MODE;
DO $guard$
BEGIN
 IF EXISTS(SELECT 1 FROM public.pk_matches WHERE status='active' AND started_at IS NOT NULL AND clock_timestamp()<started_at+interval '4 minutes') THEN RAISE EXCEPTION 'POWER03: Wait until active PK battles end'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.livexa_pu07_display(uuid,uuid,uuid,uuid,text,text,boolean)') AND prosecdef AND md5(btrim(replace(prosrc,E'\r\n',E'\n'),E'\n\r '))='7dbfbc84240797ee25c907852e9314a7') THEN RAISE EXCEPTION 'POWER03 dependency changed: public.livexa_pu07_display(uuid,uuid,uuid,uuid,text,text,boolean)'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.livexa_get_pk_powerup_backpack()') AND prosecdef AND md5(btrim(replace(prosrc,E'\r\n',E'\n'),E'\n\r '))='2c0379c84eb5bd9b6e7283cedc757e81') THEN RAISE EXCEPTION 'POWER03 dependency changed: public.livexa_get_pk_powerup_backpack()'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.livexa_pu05_state(uuid,uuid,uuid,uuid,text,text)') AND prosecdef AND md5(btrim(replace(prosrc,E'\r\n',E'\n'),E'\n\r '))='0f41ef29960d051a87e6c5a5f9302f48') THEN RAISE EXCEPTION 'POWER03 dependency changed: public.livexa_pu05_state(uuid,uuid,uuid,uuid,text,text)'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('livexa_pu05.scope(uuid,uuid,uuid,uuid,text,text)') AND prosecdef AND md5(btrim(replace(prosrc,E'\r\n',E'\n'),E'\n\r '))='aef5827e8472315feeaf9b5a5a1ad7fc') THEN RAISE EXCEPTION 'POWER03 dependency changed: livexa_pu05.scope(uuid,uuid,uuid,uuid,text,text)'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.livexa_can_access_live_realtime(text)') AND prosecdef AND md5(btrim(replace(prosrc,E'\r\n',E'\n'),E'\n\r '))='c1ca314df02d3aae913f5374dd7a575a') THEN RAISE EXCEPTION 'POWER03 dependency changed: public.livexa_can_access_live_realtime(text)'; END IF;

 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc WHERE oid='public.livexa_pu07_display(uuid,uuid,uuid,uuid,text,text,boolean)'::regprocedure AND pg_get_userbyid(proowner)=current_user) THEN RAISE EXCEPTION 'Run as existing display function owner'; END IF;
 IF to_regprocedure('public.livexa_power03_backpack(uuid,text)') IS NOT NULL THEN RAISE EXCEPTION 'POWER03 already installed'; END IF;
 IF has_function_privilege('anon','public.livexa_pu07_display(uuid,uuid,uuid,uuid,text,text,boolean)','EXECUTE') OR has_function_privilege('authenticated','public.livexa_pu07_display(uuid,uuid,uuid,uuid,text,text,boolean)','EXECUTE') OR NOT has_function_privilege('service_role','public.livexa_pu07_display(uuid,uuid,uuid,uuid,text,text,boolean)','EXECUTE') THEN RAISE EXCEPTION 'Existing display ACL unsafe'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION public.livexa_pu07_display(p_actor uuid, p_session uuid, p_match uuid, p_creator uuid, p_origin text, p_stream text, p_host boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE m public.pk_matches%ROWTYPE; own_origin text; a livexa_pu05.activations%ROWTYPE;
 t timestamptz; snapshot jsonb; hits jsonb; opponent_expiry timestamptz;
BEGIN
 IF p_actor IS NULL OR p_session IS NULL OR p_match IS NULL OR p_creator IS NULL OR p_stream IS NULL OR p_host IS NULL
 OR public.livexa_push_session_is_active(p_actor,p_session) IS NOT TRUE
 OR public.livexa_user_policy_access_allowed(p_actor) IS NOT TRUE THEN
  RAISE EXCEPTION 'Display session denied' USING ERRCODE='42501';
 END IF;
 t:=clock_timestamp();
 IF p_host THEN
  IF p_actor IS DISTINCT FROM p_creator OR p_origin IS NOT NULL THEN RAISE EXCEPTION 'Host display denied' USING ERRCODE='42501'; END IF;
  SELECT pm.* INTO m FROM public.pk_matches pm
  JOIN public.live_rooms lr ON lr.id=pm.room_id
  WHERE pm.id=p_match AND pm.status='active' AND pm.started_at IS NOT NULL
  AND t>=pm.started_at AND t<pm.started_at+interval '4 minutes'
  AND lr.status='active' AND lr.host_id=pm.host_id AND lr.room_name=p_stream
  AND p_actor IN (pm.host_id,pm.opponent_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Host PK scope denied' USING ERRCODE='42501'; END IF;
  SELECT lr.room_name INTO own_origin FROM public.live_rooms lr
  WHERE lr.status='active' AND lr.host_id=p_actor
    AND lr.id=CASE WHEN p_actor=m.host_id THEN m.room_id ELSE m.opponent_live_room_id END;
  IF NOT FOUND THEN RAISE EXCEPTION 'Host origin unavailable' USING ERRCODE='42501'; END IF;
  SELECT x.* INTO a FROM livexa_pu05.activations x
  JOIN public.livexa_pk_powerup_inventory i ON i.id=x.inventory_id
  WHERE x.match_id=m.id AND x.creator_id=p_creator AND x.origin_name=own_origin
    AND x.expires_at>t AND i.revoked_at IS NULL ORDER BY x.expires_at DESC LIMIT 1;
  snapshot:=jsonb_build_object('activationId',a.id,'expiresAt',a.expires_at,'serverNow',t);
 ELSE
  -- Reuse the original viewer-only scope and state gates without weakening either.
  snapshot:=public.livexa_pu05_state(p_actor,p_session,p_match,p_creator,p_origin,p_stream);
  own_origin:=p_origin;
 END IF;
 -- Only recent, committed, non-voided 5x outcomes. No payment receipt, user ID, wallet or ticket.
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',h.transaction_id,'points',h.awarded_points) ORDER BY h.created_at,h.transaction_id),'[]'::jsonb)
 INTO hits FROM (
  SELECT r.transaction_id,r.awarded_points,g.created_at
  FROM livexa_pu05.requests r
  JOIN public.gift_transactions g ON g.transaction_id=r.transaction_id
  JOIN public.pk_gift_score_ledger l ON l.transaction_id=r.transaction_id
  WHERE r.match_id=p_match AND r.creator_id=p_creator AND r.origin_name=own_origin
    AND r.state='done' AND r.hit IS TRUE AND g.status='completed'
    AND l.match_id=p_match AND l.recipient_id=p_creator AND l.sender_id=r.actor_id
    AND l.voided_at IS NULL AND l.awarded_points=r.awarded_points AND l.base_points>0
    AND l.awarded_points=l.base_points*5
    AND g.created_at>=t-interval '8 seconds' AND g.created_at<=t
  ORDER BY g.created_at DESC,r.transaction_id DESC LIMIT 8
 ) h;
 -- POWER03: same verified match; return only the opposite team's expiry.
 -- Existing own-side state and all hit/activation/payment scope rules remain intact.
 SELECT max(x.expires_at) INTO opponent_expiry
 FROM public.pk_matches pm
 JOIN public.live_rooms lr ON lr.id=CASE WHEN p_creator=pm.host_id THEN pm.opponent_live_room_id ELSE pm.room_id END
 JOIN livexa_pu05.activations x ON x.match_id=pm.id AND x.creator_id=lr.host_id AND x.origin_name=lr.room_name
 JOIN public.livexa_pk_powerup_inventory i ON i.id=x.inventory_id AND i.creator_id=x.creator_id
 WHERE pm.id=p_match AND pm.status='active' AND pm.started_at IS NOT NULL
   AND p_creator IN(pm.host_id,pm.opponent_id)
   AND lr.host_id=CASE WHEN p_creator=pm.host_id THEN pm.opponent_id ELSE pm.host_id END
   AND lr.status='active' AND x.expires_at>t AND t<pm.started_at+interval '4 minutes'
   AND i.revoked_at IS NULL AND i.powerup_type='boosting-glove';
 RETURN snapshot||jsonb_build_object('hits',hits,'opponentExpiresAt',opponent_expiry);
END $function$;

-- Scoped inventory read: only existing owner inventory, exact active origin, verified session/access.
CREATE FUNCTION public.livexa_power03_backpack(p_creator uuid,p_origin text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid:=auth.uid();
BEGIN
 IF v_uid IS NULL OR p_creator IS NULL OR p_origin IS NULL
 OR public.livexa_current_session_is_active() IS NOT TRUE
 OR public.livexa_user_policy_access_allowed(v_uid) IS NOT TRUE
 OR public.livexa_can_view_account_content(p_creator) IS NOT TRUE
 OR public.livexa_can_access_live_realtime(p_origin) IS NOT TRUE
 OR NOT EXISTS(SELECT 1 FROM public.live_rooms lr WHERE lr.room_name=p_origin AND lr.host_id=p_creator AND lr.status='active')
 THEN RAISE EXCEPTION 'Power Pack scope denied' USING ERRCODE='42501'; END IF;
 RETURN COALESCE((SELECT jsonb_agg(jsonb_build_object('id',i.id,'creator_id',i.creator_id,'powerup_type',i.powerup_type,'earned_at',i.earned_at,'expires_at',i.expires_at) ORDER BY i.expires_at,i.id)
 FROM public.livexa_pk_powerup_inventory i WHERE i.owner_id=v_uid AND i.creator_id=p_creator AND i.consumed_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now()),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.livexa_power03_backpack(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.livexa_power03_backpack(uuid,text) TO authenticated;
DO $verify$
BEGIN
 IF has_function_privilege('anon','public.livexa_power03_backpack(uuid,text)','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.livexa_power03_backpack(uuid,text)','EXECUTE')
 OR has_function_privilege('authenticated','public.livexa_pu07_display(uuid,uuid,uuid,uuid,text,text,boolean)','EXECUTE')
 OR has_function_privilege('anon','public.livexa_pu07_display(uuid,uuid,uuid,uuid,text,text,boolean)','EXECUTE')
 THEN RAISE EXCEPTION 'POWER03 access verification failed'; END IF;
END $verify$;
COMMIT;
