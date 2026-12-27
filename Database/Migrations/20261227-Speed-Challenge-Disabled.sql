BEGIN;
SET LOCAL lock_timeout = '8s';
SET LOCAL statement_timeout = '120s';
-- Quiesce gift and match writes during migration; run only when no current battle.
LOCK TABLE public.gift_transactions, public.pk_matches IN SHARE ROW EXCLUSIVE MODE;
DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM public.pk_matches WHERE status='active' AND started_at IS NOT NULL AND clock_timestamp()<started_at+interval '4 minutes') THEN
    RAISE EXCEPTION 'SPEED06: wait until active PK battles end';
  END IF;
  IF to_regnamespace('livexa_speed06') IS NOT NULL OR to_regprocedure('public.livexa_speed06_state(uuid)') IS NOT NULL THEN RAISE EXCEPTION 'SPEED06 already exists; do not rerun'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.pk_apply_verified_gift()') AND prosecdef AND btrim(replace(prosrc,E'\r\n',E'\n'),E'\n\r ') = btrim(replace($expected$DECLARE
  v_match public.pk_matches%ROWTYPE;
  v_existing public.pk_gift_score_ledger%ROWTYPE;
  v_boost public.pk_boost_state%ROWTYPE;
  v_now timestamptz := clock_timestamp();
  v_base bigint;
  v_awarded bigint;
  v_matches integer;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'completed' AND NEW.status IN ('refunded','reversed') THEN
      SELECT * INTO v_existing FROM public.pk_gift_score_ledger
      WHERE transaction_id = NEW.transaction_id FOR UPDATE;
      IF FOUND AND v_existing.voided_at IS NULL THEN
        UPDATE public.pk_gift_score_ledger SET voided_at = v_now
        WHERE transaction_id = NEW.transaction_id AND voided_at IS NULL;
        UPDATE public.pk_matches SET
          host_score = GREATEST(0, host_score - CASE WHEN host_id = v_existing.recipient_id THEN v_existing.awarded_points ELSE 0 END),
          opponent_score = GREATEST(0, opponent_score - CASE WHEN opponent_id = v_existing.recipient_id THEN v_existing.awarded_points ELSE 0 END)
        WHERE id = v_existing.match_id;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status <> 'completed' OR NEW.room_id IS NULL THEN RETURN NEW; END IF;
  v_base := NEW.total_coin_cost;
  IF v_base <= 0 THEN RETURN NEW; END IF;

  SELECT count(*) INTO v_matches
  FROM public.pk_matches pm JOIN public.live_rooms lr ON lr.id = pm.room_id
  WHERE (
      lr.room_name = NEW.room_id
      OR EXISTS (
        SELECT 1
        FROM public.live_rooms opponent_room
        WHERE (opponent_room.id = pm.opponent_live_room_id OR pm.opponent_live_room_id IS NULL)
          AND opponent_room.room_name = NEW.room_id
          AND opponent_room.host_id = pm.opponent_id
          AND NEW.recipient_id = pm.opponent_id
          AND opponent_room.status = 'active'
      )
    )
    AND lr.status = 'active'
    AND pm.status = 'active' AND NEW.recipient_id IN (pm.host_id, pm.opponent_id)
    AND pm.started_at IS NOT NULL AND NEW.created_at >= pm.started_at
    AND NEW.created_at < pm.started_at + interval '4 minutes'
    AND v_now < pm.started_at + interval '4 minutes';
  IF v_matches = 0 THEN RETURN NEW; END IF;
  IF v_matches <> 1 THEN RAISE EXCEPTION 'Ambiguous active PK match'; END IF;

  SELECT pm.* INTO v_match
  FROM public.pk_matches pm JOIN public.live_rooms lr ON lr.id = pm.room_id
  WHERE (
      lr.room_name = NEW.room_id
      OR EXISTS (
        SELECT 1
        FROM public.live_rooms opponent_room
        WHERE (opponent_room.id = pm.opponent_live_room_id OR pm.opponent_live_room_id IS NULL)
          AND opponent_room.room_name = NEW.room_id
          AND opponent_room.host_id = pm.opponent_id
          AND NEW.recipient_id = pm.opponent_id
          AND opponent_room.status = 'active'
      )
    )
    AND lr.status = 'active'
    AND pm.status = 'active' AND NEW.recipient_id IN (pm.host_id,pm.opponent_id)
    AND pm.started_at IS NOT NULL AND NEW.created_at >= pm.started_at
    AND NEW.created_at < pm.started_at + interval '4 minutes'
    AND v_now < pm.started_at + interval '4 minutes'
  FOR UPDATE OF pm;
  IF NOT FOUND THEN RETURN NEW; END IF;

  -- Refresh server time after obtaining the match lock.
  v_now := clock_timestamp();
  IF v_now >= v_match.started_at + interval '4 minutes' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.pk_boost_state(match_id, recipient_id)
  VALUES(v_match.id, NEW.recipient_id) ON CONFLICT DO NOTHING;
  SELECT * INTO v_boost FROM public.pk_boost_state
  WHERE match_id = v_match.id AND recipient_id = NEW.recipient_id FOR UPDATE;

  -- A boost expires on server time, independent of client clocks or network delay.
  IF v_boost.boost_until IS NOT NULL AND v_now >= v_boost.boost_until THEN
    v_boost.tier := 1;
    v_boost.charge_points := 0;
    v_boost.boost_until := NULL;
  END IF;

  v_awarded := v_base * v_boost.tier;
  INSERT INTO public.pk_gift_score_ledger
    (transaction_id, match_id, recipient_id, sender_id, base_points, awarded_points)
  VALUES(NEW.transaction_id,v_match.id,NEW.recipient_id,NEW.sender_id,v_base,v_awarded)
  ON CONFLICT (transaction_id) DO NOTHING;
  IF NOT FOUND THEN RETURN NEW; END IF;

  UPDATE public.pk_matches SET
    host_score = host_score + CASE WHEN host_id = NEW.recipient_id THEN v_awarded ELSE 0 END,
    opponent_score = opponent_score + CASE WHEN opponent_id = NEW.recipient_id THEN v_awarded ELSE 0 END
  WHERE id = v_match.id;

  IF v_boost.tier = 1 THEN
    v_boost.charge_points := v_boost.charge_points + v_base;
    IF v_boost.charge_points >= 100 THEN
      v_boost.tier := 2;
      v_boost.charge_points := 0;
      v_boost.boost_until := v_now + interval '8 seconds';
    END IF;
  ELSIF v_boost.tier = 2 THEN
    v_boost.charge_points := v_boost.charge_points + v_base;
    IF v_boost.charge_points >= 500 THEN
      v_boost.tier := 3;
      v_boost.charge_points := 0;
      v_boost.boost_until := v_now + interval '8 seconds';
    END IF;
  END IF;

  UPDATE public.pk_boost_state SET tier=v_boost.tier, charge_points=v_boost.charge_points,
    boost_until=v_boost.boost_until, updated_at=v_now
  WHERE match_id=v_match.id AND recipient_id=NEW.recipient_id;
  RETURN NEW;
END;$expected$,E'\r\n',E'\n'),E'\n\r ')) THEN RAISE EXCEPTION 'SPEED06 dependency changed: public.pk_apply_verified_gift()'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('livexa_pu05.score()') AND prosecdef AND btrim(replace(prosrc,E'\r\n',E'\n'),E'\n\r ') = btrim(replace($expected$DECLARE r livexa_pu05.requests%ROWTYPE; a livexa_pu05.activations%ROWTYPE; l public.pk_gift_score_ledger%ROWTYPE;
 h boolean; final_points bigint; delta bigint;
BEGIN
 SELECT * INTO r FROM livexa_pu05.requests WHERE actor_id=NEW.sender_id AND request_id=NEW.idempotency_key AND state='executing';
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF NEW.status<>'completed' OR NEW.recipient_id<>r.creator_id OR NEW.room_id IS DISTINCT FROM r.origin_name
 OR NEW.gift_id<>r.gift_id OR NEW.quantity<>r.quantity
 OR clock_timestamp()>=r.ticket_until THEN RAISE EXCEPTION 'Glove gift authorization expired or mismatched'; END IF;
 SELECT x.* INTO a FROM livexa_pu05.activations x JOIN public.livexa_pk_powerup_inventory i ON i.id=x.inventory_id
 WHERE x.id=r.activation_id AND x.match_id=r.match_id AND x.creator_id=r.creator_id AND x.expires_at>clock_timestamp() AND i.revoked_at IS NULL
 FOR SHARE OF i;
 IF NOT FOUND OR a.expires_at<=clock_timestamp() OR r.ticket_until<=clock_timestamp() THEN RAISE EXCEPTION 'Glove expired or revoked'; END IF;
 SELECT * INTO l FROM public.pk_gift_score_ledger WHERE transaction_id=NEW.transaction_id FOR UPDATE;
 IF NOT FOUND OR l.match_id<>r.match_id OR l.recipient_id<>r.creator_id OR l.sender_id<>r.actor_id OR l.voided_at IS NOT NULL
 OR l.base_points<>NEW.total_coin_cost OR l.base_points<=0 THEN RAISE EXCEPTION 'Verified PK score missing'; END IF;
 h:=random()<0.30;
 final_points:=CASE WHEN h THEN l.base_points*5 ELSE l.awarded_points END;
 delta:=final_points-l.awarded_points;
 IF NOT EXISTS(SELECT 1 FROM public.pk_matches WHERE id=r.match_id AND status='active' AND clock_timestamp()<started_at+interval '4 minutes') THEN RAISE EXCEPTION 'PK ended during gift'; END IF;
 IF delta<>0 THEN
 UPDATE public.pk_gift_score_ledger SET awarded_points=final_points WHERE transaction_id=NEW.transaction_id;
 UPDATE public.pk_matches SET host_score=host_score+CASE WHEN host_id=r.creator_id THEN delta ELSE 0 END,
 opponent_score=opponent_score+CASE WHEN opponent_id=r.creator_id THEN delta ELSE 0 END
 WHERE id=r.match_id AND status='active' AND clock_timestamp()<started_at+interval '4 minutes';
 IF NOT FOUND THEN RAISE EXCEPTION 'PK ended during gift'; END IF;
 END IF;
 UPDATE livexa_pu05.requests SET transaction_id=NEW.transaction_id,hit=h,awarded_points=final_points WHERE actor_id=r.actor_id AND request_id=r.request_id;
 RETURN NEW;
END$expected$,E'\r\n',E'\n'),E'\n\r ')) THEN RAISE EXCEPTION 'SPEED06 dependency changed: livexa_pu05.score()'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.livexa_can_access_live_realtime(text)') AND prosecdef AND btrim(replace(prosrc,E'\r\n',E'\n'),E'\n\r ') = btrim(replace($expected$SELECT
        auth.uid() IS NOT NULL
        AND public.livexa_current_session_is_active()
        AND EXISTS (
            SELECT 1
            FROM public.live_rooms lr
            WHERE lr.room_name = p_room_name
              AND lr.status = 'active'
              AND (
                  lr.host_id = auth.uid()

                  OR EXISTS (
                      SELECT 1
                      FROM public.live_session_viewers v
                      WHERE v.room_id = lr.id
                        AND v.viewer_id = auth.uid()
                  )

                  OR EXISTS (
                      SELECT 1
                      FROM public.pk_matches m
                      WHERE m.room_id = lr.id
                        AND m.status = 'active'
                        AND auth.uid() IN (
                            m.host_id,
                            m.opponent_id
                        )
                  )

                  OR EXISTS (
                      SELECT 1
                      FROM public.live_invites i
                      WHERE i.room_name = lr.room_name
                        AND i.inviter_id = lr.host_id
                        AND i.invitee_id = auth.uid()
                        AND i.invite_type = 'cohost'
                        AND i.status = 'accepted'
                        AND i.cohost_ended_at IS NULL
                  )

                  OR EXISTS (
                      SELECT 1
                      FROM public.live_audio_guest_seats s
                      WHERE s.room_id = lr.id
                        AND s.guest_user_id = auth.uid()
                  )
              )
        );$expected$,E'\r\n',E'\n'),E'\n\r ')) THEN RAISE EXCEPTION 'SPEED06 dependency changed: public.livexa_can_access_live_realtime(text)'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.can_access_pk_gift_channel(text)') AND prosecdef AND btrim(replace(prosrc,E'\r\n',E'\n'),E'\n\r ') = btrim(replace($expected$SELECT EXISTS (
    SELECT 1
    FROM public.live_rooms lr
    WHERE lr.room_name = p_room_name
       AND lr.status = 'active'
      AND EXISTS (SELECT 1 FROM public.pk_matches active_match
                  WHERE active_match.room_id = lr.id
                    AND active_match.status = 'active')
      AND auth.uid() IS NOT NULL
      AND (
        lr.host_id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.live_session_viewers v
          WHERE v.room_id = lr.id
            AND v.viewer_id = auth.uid()
        )
        OR EXISTS (
          SELECT 1
          FROM public.pk_matches m
          WHERE m.room_id = lr.id
            AND m.status = 'active'
            AND auth.uid() IN (m.host_id, m.opponent_id)
        )
      )
  );$expected$,E'\r\n',E'\n'),E'\n\r ')) THEN RAISE EXCEPTION 'SPEED06 dependency changed: public.can_access_pk_gift_channel(text)'; END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='public.pk_apply_verified_gift()'::regprocedure AND pg_get_userbyid(proowner)=current_user) THEN RAISE EXCEPTION 'Run as existing scoring function owner'; END IF;
  IF to_regprocedure('public.livexa_current_session_is_active()') IS NULL OR to_regprocedure('public.livexa_user_policy_access_allowed(uuid)') IS NULL OR to_regprocedure('public.livexa_can_view_account_content(uuid)') IS NULL THEN RAISE EXCEPTION 'Missing session/access dependencies'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.gift_transactions'::regclass AND tgname='pk_verified_gift_insert' AND tgfoid='public.pk_apply_verified_gift()'::regprocedure AND tgtype=5 AND tgenabled IN ('O','A'))
     OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.gift_transactions'::regclass AND tgname='pk_verified_gift_void' AND tgfoid='public.pk_apply_verified_gift()'::regprocedure AND tgtype=17 AND tgenabled IN ('O','A'))
     OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.gift_transactions'::regclass AND tgname='z_livexa_pu05_score' AND tgfoid='livexa_pu05.score()'::regprocedure AND tgtype=5 AND tgenabled IN ('O','A')) THEN RAISE EXCEPTION 'Existing scoring/refund/Glove triggers mismatch'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.pk_gift_score_ledger'::regclass AND contype='p' AND pg_get_constraintdef(oid)='PRIMARY KEY (transaction_id)')
    OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.pk_boost_state'::regclass AND contype='p' AND pg_get_constraintdef(oid)='PRIMARY KEY (match_id, recipient_id)')
    OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.pk_matches'::regclass AND contype IN ('p','u') AND pg_get_constraintdef(oid) IN ('PRIMARY KEY (id)','UNIQUE (id)'))
    OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.gift_transactions'::regclass AND contype='p' AND pg_get_constraintdef(oid)='PRIMARY KEY (transaction_id)') THEN RAISE EXCEPTION 'Scoring uniqueness dependency missing'; END IF;
END
$preflight$;
CREATE SCHEMA livexa_speed06;
REVOKE ALL ON SCHEMA livexa_speed06 FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE livexa_speed06.policy (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false,
 start_min_sec integer NOT NULL DEFAULT 75 CHECK(start_min_sec BETWEEN 5 AND 200),
 start_max_sec integer NOT NULL DEFAULT 105 CHECK(start_max_sec BETWEEN 5 AND 200),
 mission_sec integer NOT NULL DEFAULT 10 CHECK(mission_sec BETWEEN 5 AND 60),
 bonus_sec integer NOT NULL DEFAULT 30 CHECK(bonus_sec BETWEEN 5 AND 60),
 chance_bps integer NOT NULL DEFAULT 7500 CHECK(chance_bps BETWEEN 0 AND 10000),
 triple_bps integer NOT NULL DEFAULT 2500 CHECK(triple_bps BETWEEN 0 AND 10000),
 unique_bps integer NOT NULL DEFAULT 5000 CHECK(unique_bps BETWEEN 0 AND 10000),
 points_target bigint NOT NULL DEFAULT 100 CHECK(points_target BETWEEN 1 AND 1000000),
 gifters_target integer NOT NULL DEFAULT 3 CHECK(gifters_target BETWEEN 1 AND 100),
 CHECK(start_max_sec>=start_min_sec AND start_max_sec+mission_sec+bonus_sec<=240)
);
INSERT INTO livexa_speed06.policy DEFAULT VALUES;
-- Record a single scheduling decision even when a challenge is not chosen.
CREATE TABLE livexa_speed06.decisions (
 match_id uuid PRIMARY KEY REFERENCES public.pk_matches(id) ON DELETE CASCADE,
 decided_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE livexa_speed06.missions (
 match_id uuid NOT NULL REFERENCES public.pk_matches(id) ON DELETE CASCADE,
 recipient_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('gifters','points')),
 target bigint NOT NULL CHECK(target>0),
 multiplier integer NOT NULL CHECK(multiplier IN (2,3)),
 starts_at timestamptz NOT NULL,
 mission_ends_at timestamptz NOT NULL,
 match_ends_at timestamptz NOT NULL,
 bonus_seconds integer NOT NULL CHECK(bonus_seconds BETWEEN 5 AND 60),
 progress bigint NOT NULL DEFAULT 0 CHECK(progress>=0),
 completed_at timestamptz,
 boost_until timestamptz,
 revoked_at timestamptz,
 PRIMARY KEY(match_id,recipient_id),
 CHECK(starts_at<mission_ends_at AND mission_ends_at<=match_ends_at),
 CHECK((completed_at IS NULL)=(boost_until IS NULL))
);
CREATE TABLE livexa_speed06.contributions (
 transaction_id uuid PRIMARY KEY REFERENCES public.pk_gift_score_ledger(transaction_id) ON DELETE CASCADE,
 match_id uuid NOT NULL,
 recipient_id uuid NOT NULL,
 FOREIGN KEY(match_id,recipient_id) REFERENCES livexa_speed06.missions(match_id,recipient_id) ON DELETE CASCADE
);
CREATE INDEX speed06_contribution_mission ON livexa_speed06.contributions(match_id,recipient_id);
ALTER TABLE livexa_speed06.policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE livexa_speed06.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE livexa_speed06.decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE livexa_speed06.contributions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA livexa_speed06 FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION livexa_speed06.schedule_match() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p livexa_speed06.policy%ROWTYPE; t timestamptz; k text; goal bigint; tier integer;
BEGIN
 IF NEW.status<>'active' OR NEW.started_at IS NULL OR NEW.host_id=NEW.opponent_id THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
  IF OLD.status='active' AND OLD.started_at IS NOT DISTINCT FROM NEW.started_at THEN RETURN NEW; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM livexa_speed06.missions WHERE match_id=NEW.id) THEN RETURN NEW; END IF;
 SELECT * INTO p FROM livexa_speed06.policy WHERE singleton;
 IF NOT FOUND OR NOT p.enabled THEN RETURN NEW; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.live_rooms WHERE id=NEW.room_id AND host_id=NEW.host_id AND status='active')
 OR NOT EXISTS(SELECT 1 FROM public.live_rooms WHERE id=NEW.opponent_live_room_id AND host_id=NEW.opponent_id AND status='active') THEN RETURN NEW; END IF;
 INSERT INTO livexa_speed06.decisions(match_id) VALUES(NEW.id) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF random()*10000>=p.chance_bps THEN RETURN NEW; END IF;
 t:=NEW.started_at+make_interval(secs=>p.start_min_sec+floor(random()*(p.start_max_sec-p.start_min_sec+1))::integer);
 IF t<=clock_timestamp() THEN RETURN NEW; END IF;
 k:=CASE WHEN random()*10000<p.unique_bps THEN 'gifters' ELSE 'points' END;
 goal:=CASE WHEN k='gifters' THEN p.gifters_target ELSE p.points_target END;
 tier:=CASE WHEN random()*10000<p.triple_bps THEN 3 ELSE 2 END;
 INSERT INTO livexa_speed06.missions(match_id,recipient_id,kind,target,multiplier,starts_at,mission_ends_at,match_ends_at,bonus_seconds)
 SELECT NEW.id,side,k,goal,tier,t,t+make_interval(secs=>p.mission_sec),NEW.started_at+interval '4 minutes',p.bonus_sec
 FROM unnest(ARRAY[NEW.host_id,NEW.opponent_id]) AS sides(side) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER livexa_speed06_schedule_match AFTER INSERT OR UPDATE OF status,started_at ON public.pk_matches
 FOR EACH ROW EXECUTE FUNCTION livexa_speed06.schedule_match();

CREATE FUNCTION livexa_speed06.rooms_active(mid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.pk_matches m
 JOIN public.live_rooms a ON a.id=m.room_id AND a.host_id=m.host_id AND a.status='active'
 JOIN public.live_rooms b ON b.id=m.opponent_live_room_id AND b.host_id=m.opponent_id AND b.status='active'
 WHERE m.id=mid AND m.status='active')
$$;
CREATE FUNCTION livexa_speed06.active_tier(mid uuid,rid uuid,t timestamptz) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT multiplier FROM livexa_speed06.missions
 WHERE match_id=mid AND recipient_id=rid AND completed_at IS NOT NULL
 AND revoked_at IS NULL AND t>=completed_at AND t<boost_until AND livexa_speed06.rooms_active(mid)),1)
$$;
CREATE FUNCTION livexa_speed06.recount(mid uuid,rid uuid,k text) RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN k='gifters' THEN count(DISTINCT l.sender_id)
 ELSE coalesce(sum(l.base_points),0)::bigint END
 FROM livexa_speed06.contributions c JOIN public.pk_gift_score_ledger l USING(transaction_id)
 WHERE c.match_id=mid AND c.recipient_id=rid AND l.match_id=mid AND l.recipient_id=rid AND l.voided_at IS NULL
$$;
CREATE FUNCTION livexa_speed06.record_gift(mid uuid,rid uuid,tid uuid,t timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m livexa_speed06.missions%ROWTYPE; n bigint;
BEGIN
 SELECT * INTO m FROM livexa_speed06.missions WHERE match_id=mid AND recipient_id=rid FOR UPDATE;
 IF NOT FOUND OR t<m.starts_at OR t>=m.mission_ends_at OR m.completed_at IS NOT NULL OR m.revoked_at IS NOT NULL THEN RETURN; END IF;
 IF NOT livexa_speed06.rooms_active(mid) THEN RETURN; END IF;
 INSERT INTO livexa_speed06.contributions(transaction_id,match_id,recipient_id)
 SELECT l.transaction_id,mid,rid FROM public.pk_gift_score_ledger l
 JOIN public.gift_transactions g USING(transaction_id)
 WHERE l.transaction_id=tid AND l.match_id=mid AND l.recipient_id=rid AND l.voided_at IS NULL
 AND l.base_points>0 AND g.created_at>=m.starts_at AND g.created_at<m.mission_ends_at
 ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RETURN; END IF;
 n:=livexa_speed06.recount(mid,rid,m.kind);
 UPDATE livexa_speed06.missions SET progress=n,
 completed_at=CASE WHEN n>=m.target THEN t ELSE NULL END,
 boost_until=CASE WHEN n>=m.target THEN least(t+make_interval(secs=>m.bonus_seconds),m.match_ends_at) ELSE NULL END
 WHERE match_id=mid AND recipient_id=rid;
END $$;
CREATE FUNCTION livexa_speed06.refund_gift(mid uuid,rid uuid,tid uuid,t timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m livexa_speed06.missions%ROWTYPE; n bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM livexa_speed06.contributions WHERE transaction_id=tid AND match_id=mid AND recipient_id=rid) THEN RETURN; END IF;
 SELECT * INTO m FROM livexa_speed06.missions WHERE match_id=mid AND recipient_id=rid FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 n:=livexa_speed06.recount(mid,rid,m.kind);
 UPDATE livexa_speed06.missions SET progress=n,
 revoked_at=CASE WHEN m.completed_at IS NOT NULL AND n<m.target THEN coalesce(m.revoked_at,clock_timestamp()) ELSE m.revoked_at END
 WHERE match_id=mid AND recipient_id=rid;
END $$;
CREATE FUNCTION livexa_speed06.side_state(mid uuid,rid uuid,t timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object(
 'kind',kind,'target',target,'progress',least(progress,target),'multiplier',multiplier,
 'starts_at',floor(extract(epoch FROM starts_at)*1000)::bigint,
 'mission_ends_at',floor(extract(epoch FROM mission_ends_at)*1000)::bigint,
 'completed',completed_at IS NOT NULL,
 'boost_until',floor(extract(epoch FROM boost_until)*1000)::bigint,
 'revoked',revoked_at IS NOT NULL)
 FROM livexa_speed06.missions
 WHERE match_id=mid AND recipient_id=rid AND t>=starts_at
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA livexa_speed06 FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.livexa_speed06_state(p_match_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.pk_matches%ROWTYPE; hn text; oname text; t timestamptz:=statement_timestamp(); uid uuid:=auth.uid();
BEGIN
 IF uid IS NULL OR public.livexa_current_session_is_active() IS NOT TRUE OR public.livexa_user_policy_access_allowed(uid) IS NOT TRUE THEN RETURN NULL; END IF;
 SELECT * INTO m FROM public.pk_matches WHERE id=p_match_id AND status='active'
 AND started_at IS NOT NULL AND t>=started_at AND t<started_at+interval '4 minutes';
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT room_name INTO hn FROM public.live_rooms WHERE id=m.room_id AND host_id=m.host_id AND status='active';
 SELECT room_name INTO oname FROM public.live_rooms WHERE id=m.opponent_live_room_id AND host_id=m.opponent_id AND status='active';
 IF hn IS NULL OR oname IS NULL THEN RETURN NULL; END IF;
 IF uid NOT IN (m.host_id,m.opponent_id) AND NOT (
   (public.livexa_can_access_live_realtime(hn) IS TRUE AND public.livexa_can_view_account_content(m.host_id) IS TRUE)
   OR (public.livexa_can_access_live_realtime(oname) IS TRUE AND public.livexa_can_view_account_content(m.opponent_id) IS TRUE)
 ) THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('match_id',m.id,'server_now',floor(extract(epoch FROM t)*1000)::bigint,
 'host',livexa_speed06.side_state(m.id,m.host_id,t),'opponent',livexa_speed06.side_state(m.id,m.opponent_id,t));
END $$;
REVOKE ALL ON FUNCTION public.livexa_speed06_state(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.livexa_speed06_state(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pk_apply_verified_gift()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_match public.pk_matches%ROWTYPE;
  v_existing public.pk_gift_score_ledger%ROWTYPE;
  v_boost public.pk_boost_state%ROWTYPE;
  v_now timestamptz := clock_timestamp();
  v_base bigint;
  v_awarded bigint;
  v_matches integer;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'completed' AND NEW.status IN ('refunded','reversed') THEN
      SELECT * INTO v_existing FROM public.pk_gift_score_ledger
      WHERE transaction_id = NEW.transaction_id FOR UPDATE;
      IF FOUND AND v_existing.voided_at IS NULL THEN
        UPDATE public.pk_gift_score_ledger SET voided_at = v_now
        WHERE transaction_id = NEW.transaction_id AND voided_at IS NULL;
        UPDATE public.pk_matches SET
          host_score = GREATEST(0, host_score - CASE WHEN host_id = v_existing.recipient_id THEN v_existing.awarded_points ELSE 0 END),
          opponent_score = GREATEST(0, opponent_score - CASE WHEN opponent_id = v_existing.recipient_id THEN v_existing.awarded_points ELSE 0 END)
        WHERE id = v_existing.match_id;
        PERFORM livexa_speed06.refund_gift(v_existing.match_id, v_existing.recipient_id, NEW.transaction_id, v_now);
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status <> 'completed' OR NEW.room_id IS NULL THEN RETURN NEW; END IF;
  v_base := NEW.total_coin_cost;
  IF v_base <= 0 THEN RETURN NEW; END IF;

  SELECT count(*) INTO v_matches
  FROM public.pk_matches pm JOIN public.live_rooms lr ON lr.id = pm.room_id
  WHERE (
      lr.room_name = NEW.room_id
      OR EXISTS (
        SELECT 1
        FROM public.live_rooms opponent_room
        WHERE (opponent_room.id = pm.opponent_live_room_id OR pm.opponent_live_room_id IS NULL)
          AND opponent_room.room_name = NEW.room_id
          AND opponent_room.host_id = pm.opponent_id
          AND NEW.recipient_id = pm.opponent_id
          AND opponent_room.status = 'active'
      )
    )
    AND lr.status = 'active'
    AND pm.status = 'active' AND NEW.recipient_id IN (pm.host_id, pm.opponent_id)
    AND pm.started_at IS NOT NULL AND NEW.created_at >= pm.started_at
    AND NEW.created_at < pm.started_at + interval '4 minutes'
    AND v_now < pm.started_at + interval '4 minutes';
  IF v_matches = 0 THEN RETURN NEW; END IF;
  IF v_matches <> 1 THEN RAISE EXCEPTION 'Ambiguous active PK match'; END IF;

  SELECT pm.* INTO v_match
  FROM public.pk_matches pm JOIN public.live_rooms lr ON lr.id = pm.room_id
  WHERE (
      lr.room_name = NEW.room_id
      OR EXISTS (
        SELECT 1
        FROM public.live_rooms opponent_room
        WHERE (opponent_room.id = pm.opponent_live_room_id OR pm.opponent_live_room_id IS NULL)
          AND opponent_room.room_name = NEW.room_id
          AND opponent_room.host_id = pm.opponent_id
          AND NEW.recipient_id = pm.opponent_id
          AND opponent_room.status = 'active'
      )
    )
    AND lr.status = 'active'
    AND pm.status = 'active' AND NEW.recipient_id IN (pm.host_id,pm.opponent_id)
    AND pm.started_at IS NOT NULL AND NEW.created_at >= pm.started_at
    AND NEW.created_at < pm.started_at + interval '4 minutes'
    AND v_now < pm.started_at + interval '4 minutes'
  FOR UPDATE OF pm;
  IF NOT FOUND THEN RETURN NEW; END IF;

  -- Refresh server time after obtaining the match lock.
  v_now := clock_timestamp();
  IF v_now >= v_match.started_at + interval '4 minutes' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.pk_boost_state(match_id, recipient_id)
  VALUES(v_match.id, NEW.recipient_id) ON CONFLICT DO NOTHING;
  SELECT * INTO v_boost FROM public.pk_boost_state
  WHERE match_id = v_match.id AND recipient_id = NEW.recipient_id FOR UPDATE;

  -- A boost expires on server time, independent of client clocks or network delay.
  IF v_boost.boost_until IS NOT NULL AND v_now >= v_boost.boost_until THEN
    v_boost.tier := 1;
    v_boost.charge_points := 0;
    v_boost.boost_until := NULL;
  END IF;

  -- SPEED06: highest applicable tier, no stacking; evaluate before recording this gift.
  v_awarded := v_base * GREATEST(v_boost.tier,
    livexa_speed06.active_tier(v_match.id, NEW.recipient_id, v_now));
  INSERT INTO public.pk_gift_score_ledger
    (transaction_id, match_id, recipient_id, sender_id, base_points, awarded_points)
  VALUES(NEW.transaction_id,v_match.id,NEW.recipient_id,NEW.sender_id,v_base,v_awarded)
  ON CONFLICT (transaction_id) DO NOTHING;
  IF NOT FOUND THEN RETURN NEW; END IF;

  PERFORM livexa_speed06.record_gift(v_match.id, NEW.recipient_id, NEW.transaction_id, v_now);

  UPDATE public.pk_matches SET
    host_score = host_score + CASE WHEN host_id = NEW.recipient_id THEN v_awarded ELSE 0 END,
    opponent_score = opponent_score + CASE WHEN opponent_id = NEW.recipient_id THEN v_awarded ELSE 0 END
  WHERE id = v_match.id;

  IF v_boost.tier = 1 THEN
    v_boost.charge_points := v_boost.charge_points + v_base;
    IF v_boost.charge_points >= 100 THEN
      v_boost.tier := 2;
      v_boost.charge_points := 0;
      v_boost.boost_until := v_now + interval '8 seconds';
    END IF;
  ELSIF v_boost.tier = 2 THEN
    v_boost.charge_points := v_boost.charge_points + v_base;
    IF v_boost.charge_points >= 500 THEN
      v_boost.tier := 3;
      v_boost.charge_points := 0;
      v_boost.boost_until := v_now + interval '8 seconds';
    END IF;
  END IF;

  UPDATE public.pk_boost_state SET tier=v_boost.tier, charge_points=v_boost.charge_points,
    boost_until=v_boost.boost_until, updated_at=v_now
  WHERE match_id=v_match.id AND recipient_id=NEW.recipient_id;
  RETURN NEW;
END;
$function$;
DO $verify$
BEGIN
 IF EXISTS(SELECT 1 FROM livexa_speed06.policy WHERE enabled)
 OR has_schema_privilege('authenticated','livexa_speed06','USAGE')
 OR has_function_privilege('anon','public.livexa_speed06_state(uuid)','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.livexa_speed06_state(uuid)','EXECUTE')
 OR EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='livexa_speed06' AND c.relkind='r' AND NOT c.relrowsecurity)
 THEN RAISE EXCEPTION 'SPEED06 security verification failed'; END IF;
END $verify$;

COMMIT;

-- Read-only, safe to run after installation.
SELECT 'policy' AS item, to_jsonb(p) AS result FROM livexa_speed06.policy p
UNION ALL
SELECT 'scoring-bridge', jsonb_build_object('speed06_award',position('livexa_speed06.active_tier' IN prosrc)>0,'mission_record',position('livexa_speed06.record_gift' IN prosrc)>0,'refund_record',position('livexa_speed06.refund_gift' IN prosrc)>0)
FROM pg_proc WHERE oid='public.pk_apply_verified_gift()'::regprocedure
UNION ALL
SELECT 'private-access',jsonb_build_object('authenticated_schema',has_schema_privilege('authenticated','livexa_speed06','USAGE'),'anon_rpc',has_function_privilege('anon','public.livexa_speed06_state(uuid)','EXECUTE'),'authenticated_rpc',has_function_privilege('authenticated','public.livexa_speed06_state(uuid)','EXECUTE'))
UNION ALL
SELECT 'schedule-trigger',jsonb_build_object('enabled',tgenabled) FROM pg_trigger WHERE tgrelid='public.pk_matches'::regclass AND tgname='livexa_speed06_schedule_match';
