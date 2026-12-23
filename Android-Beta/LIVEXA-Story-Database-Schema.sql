--
-- PostgreSQL database dump
--

\restrict uVCzzcHexezBayV10ZgzNjwbMXJlEb9ff0dcuOXkox5s3tFj2Gl1Kj2Tb23E40Q

-- Dumped from database version 17.11
-- Dumped by pg_dump version 17.11

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: storage; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA storage;


--
-- Name: buckettype; Type: TYPE; Schema: storage; Owner: -
--

CREATE TYPE storage.buckettype AS ENUM (
    'STANDARD',
    'ANALYTICS',
    'VECTOR'
);


--
-- Name: accept_pk_match(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.accept_pk_match(p_match_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_updated integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;

  UPDATE public.pk_matches m
  SET status = 'active', started_at = now()
  WHERE m.id = p_match_id AND m.status = 'pending'
    AND m.initiator_id IS NOT NULL
    AND m.initiator_id <> auth.uid()
    AND auth.uid() IN (m.host_id, m.opponent_id)
    AND m.invitation_expires_at > now()
    AND EXISTS (
      SELECT 1 FROM public.live_rooms r
      WHERE r.id = m.room_id AND r.status = 'active' AND r.ended_at IS NULL
    )
    AND EXISTS (
      SELECT 1 FROM public.live_invites i
      JOIN public.live_rooms r ON r.id = m.room_id
      WHERE i.room_name = r.room_name
        AND i.inviter_id = m.host_id
        AND i.invitee_id = m.opponent_id
        AND i.invite_type = 'cohost' AND i.status = 'accepted' AND i.cohost_ended_at IS NULL
    );

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;


--
-- Name: accept_rewarded_ad_callback_on_insert(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.accept_rewarded_ad_callback_on_insert() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    PERFORM public.accept_rewarded_ad_claim(NEW.id);

    RETURN NEW;
END;
$$;


--
-- Name: accept_rewarded_ad_claim(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.accept_rewarded_ad_claim(p_callback_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_callback public.rewarded_ad_provider_callbacks%ROWTYPE;
    v_session public.rewarded_ad_sessions%ROWTYPE;
    v_now timestamptz;
BEGIN
    PERFORM 1
    FROM public.rewarded_ad_settings
    WHERE id = 1
    FOR UPDATE;

    SELECT *
    INTO STRICT v_callback
    FROM public.rewarded_ad_provider_callbacks
    WHERE id = p_callback_id
    FOR UPDATE;

    IF v_callback.accepted_at IS NOT NULL THEN
        RETURN jsonb_build_object(
            'status', 'already_accepted'
        );
    END IF;

    SELECT *
    INTO STRICT v_session
    FROM public.rewarded_ad_sessions
    WHERE id = v_callback.session_id
    FOR UPDATE;

    v_now := clock_timestamp();

    IF v_callback.processing_status NOT IN ('pending', 'failed') THEN
        RAISE EXCEPTION 'Callback not eligible';
    END IF;

    IF v_session.status NOT IN ('pending', 'verified', 'expired') THEN
        RAISE EXCEPTION 'Session not eligible';
    END IF;

    IF v_now >= v_session.recovery_until THEN
        RAISE EXCEPTION 'Reward recovery window closed';
    END IF;

    IF v_callback.provider IS DISTINCT FROM v_session.provider THEN
        RAISE EXCEPTION 'Provider mismatch';
    END IF;

    IF v_callback.ad_unit_id IS DISTINCT FROM v_session.expected_ad_unit_id THEN
        RAISE EXCEPTION 'Advertisement unit mismatch';
    END IF;

    IF v_callback.provider_event_at < v_session.created_at
       OR v_callback.provider_event_at > v_session.expires_at
       OR v_callback.provider_event_at > v_now THEN
        RAISE EXCEPTION 'Invalid advertisement event time';
    END IF;

    IF v_session.provider_transaction_id IS NOT NULL
       AND v_session.provider_transaction_id
           IS DISTINCT FROM v_callback.provider_transaction_id THEN
        RAISE EXCEPTION 'Provider transaction mismatch';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.rewarded_ad_transactions
        WHERE session_id = v_session.id
    ) THEN
        RAISE EXCEPTION 'Reward already credited';
    END IF;

    UPDATE public.rewarded_ad_provider_callbacks
    SET accepted_at = v_now
    WHERE id = p_callback_id;

    RETURN jsonb_build_object(
        'status', 'accepted',
        'session_id', v_session.id,
        'reward_coins', v_session.reward_coins
    );
END;
$$;


--
-- Name: ack_live_gallery_playback(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ack_live_gallery_playback(p_transaction_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_gift record;
  v_week_start date;
BEGIN
  -- Only signed-in users can acknowledge their own received gift.
  IF auth.uid() IS NULL OR p_transaction_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT
    gt.transaction_id,
    gt.sender_id,
    gt.recipient_id,
    gt.gift_id,
    gt.quantity,
    gt.created_at
  INTO v_gift
  FROM public.gift_transactions gt
  JOIN public.live_gallery_gifts lg
    ON lg.gift_id = gt.gift_id
  WHERE gt.transaction_id = p_transaction_id
    AND gt.status = 'completed'
    AND gt.recipient_id = auth.uid()
    AND gt.sender_id IS NOT NULL
    AND gt.quantity > 0;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Do not allow delayed acknowledgements for old gifts.
  IF v_gift.created_at > now()
     OR v_gift.created_at < now() - interval '30 minutes'
  THEN
    RETURN false;
  END IF;

  -- Monday 00:00 UTC, derived from the actual transaction.
  v_week_start :=
    date_trunc(
      'week',
      v_gift.created_at AT TIME ZONE 'UTC'
    )::date;

  -- Never count a previous week's transaction in this week.
  IF v_week_start <> date_trunc(
    'week',
    now() AT TIME ZONE 'UTC'
  )::date THEN
    RETURN false;
  END IF;

  INSERT INTO public.live_gallery_weekly_events (
    transaction_id,
    recipient_id,
    sender_id,
    gift_id,
    quantity,
    week_start
  )
  VALUES (
    v_gift.transaction_id,
    v_gift.recipient_id,
    v_gift.sender_id,
    v_gift.gift_id,
    v_gift.quantity,
    v_week_start
  )
  ON CONFLICT (transaction_id) DO NOTHING;

  RETURN true;
END;
$$;


--
-- Name: ack_live_gallery_visual_ready(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ack_live_gallery_visual_ready(p_transaction_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_recipient_id uuid;
  v_room_id text;
BEGIN
  IF auth.uid() IS NULL OR p_transaction_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT gt.recipient_id, gt.room_id
  INTO v_recipient_id, v_room_id
  FROM public.gift_transactions gt
  JOIN public.live_gallery_gifts lg
    ON lg.gift_id = gt.gift_id
  WHERE gt.transaction_id = p_transaction_id
    AND gt.status = 'completed'
    AND gt.created_at >= pg_catalog.now() - interval '30 minutes'
    AND gt.created_at <= pg_catalog.now();

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Actual recipient OR verified active LIVE Host.
  IF v_recipient_id <> auth.uid()
     AND NOT EXISTS (
       SELECT 1
       FROM public.live_rooms lr
       WHERE lr.room_name = v_room_id
         AND lr.host_id = auth.uid()
         AND lr.status = 'active'
     )
  THEN
    RETURN false;
  END IF;

  UPDATE public.live_gallery_weekly_events e
  SET visual_ready_at = COALESCE(
    e.visual_ready_at,
    pg_catalog.now()
  )
  WHERE e.transaction_id = p_transaction_id
    AND e.recipient_id = v_recipient_id;

  RETURN FOUND;
END;
$$;


--
-- Name: admin_create_gift_draft(text, text, text, text, integer, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_create_gift_draft(p_gift_id text, p_display_name text, p_category text, p_rarity text, p_coin_price integer, p_duration_ms integer, p_display_order integer DEFAULT 0) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = auth.uid()
          AND role = 'super_admin'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
    END IF;

    IF p_gift_id IS NULL
       OR p_gift_id !~ '^[a-z0-9][a-z0-9-]{2,79}$' THEN
        RAISE EXCEPTION 'Invalid gift ID';
    END IF;

    IF p_display_name IS NULL
       OR char_length(trim(p_display_name)) NOT BETWEEN 2 AND 80 THEN
        RAISE EXCEPTION 'Invalid gift name';
    END IF;

    IF p_category IS NULL OR p_category NOT IN (
        'Popular', 'Standard', 'Luxury', 'Love',
        'Special', 'Exclusive', 'Legend'
    ) THEN
        RAISE EXCEPTION 'Invalid category';
    END IF;

    IF p_rarity IS NULL OR p_rarity NOT IN (
        'Common', 'Rare', 'Epic', 'Legendary'
    ) THEN
        RAISE EXCEPTION 'Invalid rarity';
    END IF;

    IF p_coin_price IS NULL OR p_coin_price <= 0 THEN
        RAISE EXCEPTION 'Invalid coin price';
    END IF;

    IF p_duration_ms IS NULL OR p_duration_ms <= 0 THEN
        RAISE EXCEPTION 'Invalid duration';
    END IF;

    IF p_display_order IS NULL OR p_display_order < 0 THEN
        RAISE EXCEPTION 'Invalid display order';
    END IF;

    INSERT INTO public.gift_catalog (
        gift_id,
        display_name,
        category,
        rarity,
        coin_price,
        duration_ms,
        display_order,
        asset_source,
        asset_version,
        enabled,
        sendable,
        asset_ready,
        updated_at
    )
    VALUES (
        p_gift_id,
        trim(p_display_name),
        p_category,
        p_rarity,
        p_coin_price,
        p_duration_ms,
        p_display_order,
        'remote',
        1,
        false,
        false,
        false,
        now()
    );

    RETURN jsonb_build_object(
        'success', true,
        'gift_id', p_gift_id,
        'status', 'draft'
    );
END;
$_$;


--
-- Name: admin_get_active_live_hosts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_active_live_hosts() RETURNS TABLE(room_name text, host_id uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
    ) THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    RETURN QUERY
    SELECT DISTINCT lr.room_name::text, lr.host_id
    FROM public.live_rooms lr
    WHERE lr.status = 'active';
END;
$$;


--
-- Name: admin_get_active_live_rooms(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_active_live_rooms() RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = auth.uid()
          AND role = 'super_admin'
          AND is_active = TRUE
    ) THEN
        RAISE EXCEPTION 'Access denied'
            USING ERRCODE = '42501';
    END IF;

    RETURN (
        SELECT COUNT(DISTINCT room_name)
        FROM public.live_rooms
        WHERE status = 'active'
    );
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: gift_catalog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gift_catalog (
    gift_id text NOT NULL,
    display_name text NOT NULL,
    coin_price integer NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    sendable boolean DEFAULT false NOT NULL,
    asset_ready boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    category text,
    rarity text,
    thumbnail_url text,
    animation_url text,
    audio_url text,
    animation_config_url text,
    duration_ms integer,
    display_order integer DEFAULT 0 NOT NULL,
    asset_version integer DEFAULT 1 NOT NULL,
    asset_source text DEFAULT 'bundled'::text NOT NULL,
    CONSTRAINT gift_catalog_coin_price_check CHECK (((coin_price >= 1) AND (coin_price <= 99999))),
    CONSTRAINT gift_catalog_gift_id_check CHECK ((gift_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$'::text))
);


--
-- Name: admin_get_gift_catalog(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_gift_catalog() RETURNS SETOF public.gift_catalog
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = auth.uid()
          AND role = 'super_admin'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Unauthorized'
        USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT g.*
    FROM public.gift_catalog g
    ORDER BY g.coin_price, g.display_name, g.gift_id;
END;
$$;


--
-- Name: admin_get_monthly_revenue(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_monthly_revenue() RETURNS numeric
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
    ) THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    RETURN (
        SELECT COALESCE(SUM(cr.amount_paid), 0)
        FROM public.coin_recharges cr
        WHERE cr.status = 'credited'
          AND cr.verified_at IS NOT NULL
          AND cr.credited_at IS NOT NULL
          AND cr.provider <> 'development_test'
          AND cr.provider_transaction_id IS NOT NULL
          AND cr.amount_paid > 0
          AND upper(cr.currency) = 'USD'
          AND cr.verified_at >= date_trunc('month', now(), 'UTC')
          AND cr.verified_at <= now()
    );
END;
$$;


--
-- Name: admin_get_online_users(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_online_users() RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
    ) THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    RETURN (
        SELECT COUNT(DISTINCT up.user_id)
        FROM public.user_presence up
        WHERE up.last_seen >= now() - interval '90 seconds'
    );
END;
$$;


--
-- Name: admin_get_remote_gift_preview(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_remote_gift_preview(p_gift_id text) RETURNS SETOF public.gift_catalog
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = auth.uid()
          AND role = 'super_admin'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Super Admin access required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT g.*
    FROM public.gift_catalog g
    WHERE g.gift_id = p_gift_id
      AND g.asset_source = 'remote'
      AND g.enabled = false
      AND g.sendable = false
      AND g.asset_ready = false
      AND g.thumbnail_url IS NOT NULL
      AND g.animation_url IS NOT NULL;
END;
$$;


--
-- Name: admin_get_rewarded_ad_analytics(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_rewarded_ad_analytics() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_today date := (now() AT TIME ZONE 'UTC')::date;
    v_result jsonb;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        JOIN auth.users u ON u.id = ar.user_id
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
          AND (
              u.banned_until IS NULL
              OR u.banned_until <= now()
          )
    ) THEN
        RAISE EXCEPTION 'Super Admin access required'
            USING ERRCODE = '42501';
    END IF;

    SELECT jsonb_build_object(
        'total_rewarded_ads', count(*),
        'total_coins_issued',
            COALESCE(sum(reward_coins), 0),
        'total_unique_users',
            count(DISTINCT user_id),
        'today_rewarded_ads',
            count(*) FILTER (
                WHERE budget_date = v_today
            ),
        'today_coins_issued',
            COALESCE(sum(reward_coins) FILTER (
                WHERE budget_date = v_today
            ), 0),
        'today_unique_users',
            count(DISTINCT user_id) FILTER (
                WHERE budget_date = v_today
            ),
        'home_rewarded_ads',
            count(*) FILTER (WHERE placement = 'home'),
        'solo_live_rewarded_ads',
            count(*) FILTER (WHERE placement = 'solo_live'),
        'multi_guest_rewarded_ads',
            count(*) FILTER (WHERE placement = 'multi_guest'),
        'pk_battle_rewarded_ads',
            count(*) FILTER (WHERE placement = 'pk_battle')
    )
    INTO v_result
    FROM public.rewarded_ad_transactions;

    RETURN v_result || jsonb_build_object(
        'revenue_available', false,
        'total_revenue', NULL
    );
END;
$$;


--
-- Name: rewarded_ad_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rewarded_ad_audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    admin_user_id uuid NOT NULL,
    action text NOT NULL,
    previous_state jsonb NOT NULL,
    new_state jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rewarded_ad_audit_logs_action_check CHECK ((action = 'update_settings'::text))
);


--
-- Name: admin_get_rewarded_ad_audit_logs(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_rewarded_ad_audit_logs(p_limit integer DEFAULT 50) RETURNS SETOF public.rewarded_ad_audit_logs
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        JOIN auth.users u ON u.id = ar.user_id
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
          AND (
              u.banned_until IS NULL
              OR u.banned_until <= now()
          )
    ) THEN
        RAISE EXCEPTION 'Super Admin access required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT a.*
    FROM public.rewarded_ad_audit_logs a
    ORDER BY a.created_at DESC, a.id DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
END;
$$;


--
-- Name: rewarded_ad_provider_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rewarded_ad_provider_settings (
    provider text NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    android_app_id text,
    android_rewarded_ad_unit_id text,
    ios_app_id text,
    ios_rewarded_ad_unit_id text,
    ssv_verified boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rewarded_ad_provider_settings_check CHECK (((NOT enabled) OR ((ssv_verified = true) AND (((NULLIF(TRIM(BOTH FROM android_app_id), ''::text) IS NOT NULL) AND (NULLIF(TRIM(BOTH FROM android_rewarded_ad_unit_id), ''::text) IS NOT NULL)) OR ((NULLIF(TRIM(BOTH FROM ios_app_id), ''::text) IS NOT NULL) AND (NULLIF(TRIM(BOTH FROM ios_rewarded_ad_unit_id), ''::text) IS NOT NULL)))))),
    CONSTRAINT rewarded_ad_provider_settings_provider_check CHECK ((provider = 'admob'::text))
);


--
-- Name: admin_get_rewarded_ad_provider_settings(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_rewarded_ad_provider_settings() RETURNS SETOF public.rewarded_ad_provider_settings
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        JOIN auth.users u ON u.id = ar.user_id
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
          AND (
              u.banned_until IS NULL
              OR u.banned_until <= now()
          )
    ) THEN
        RAISE EXCEPTION 'Super Admin access required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT *
    FROM public.rewarded_ad_provider_settings
    WHERE provider = 'admob';
END;
$$;


--
-- Name: admin_get_rewarded_ad_reconciliation_queue(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_rewarded_ad_reconciliation_queue(p_limit integer DEFAULT 50) RETURNS TABLE(callback_id uuid, session_id uuid, user_id uuid, reward_coins integer, processing_attempts integer, last_error text, received_at timestamp with time zone, recovery_until timestamp with time zone, reconciliation_reason text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        JOIN auth.users u ON u.id = ar.user_id
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
          AND (
              u.banned_until IS NULL
              OR u.banned_until <= now()
          )
    ) THEN
        RAISE EXCEPTION 'Super Admin access required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT q.*
    FROM public.get_rewarded_ad_reconciliation_queue(
        p_limit
    ) q;
END;
$$;


--
-- Name: rewarded_ad_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rewarded_ad_settings (
    id integer NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    home_enabled boolean DEFAULT false NOT NULL,
    solo_live_enabled boolean DEFAULT false NOT NULL,
    multi_guest_enabled boolean DEFAULT false NOT NULL,
    pk_battle_enabled boolean DEFAULT false NOT NULL,
    coins_per_ad integer DEFAULT 5 NOT NULL,
    daily_ad_limit integer DEFAULT 5 NOT NULL,
    cooldown_seconds integer DEFAULT 300 NOT NULL,
    daily_coin_budget bigint DEFAULT 0 NOT NULL,
    minimum_account_age_days integer DEFAULT 1 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rewarded_ad_settings_coins_per_ad_check CHECK ((coins_per_ad > 0)),
    CONSTRAINT rewarded_ad_settings_cooldown_seconds_check CHECK ((cooldown_seconds >= 0)),
    CONSTRAINT rewarded_ad_settings_daily_ad_limit_check CHECK ((daily_ad_limit > 0)),
    CONSTRAINT rewarded_ad_settings_daily_coin_budget_check CHECK ((daily_coin_budget >= 0)),
    CONSTRAINT rewarded_ad_settings_id_check CHECK ((id = 1)),
    CONSTRAINT rewarded_ad_settings_minimum_account_age_days_check CHECK ((minimum_account_age_days >= 0))
);


--
-- Name: admin_get_rewarded_ad_settings(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_rewarded_ad_settings() RETURNS SETOF public.rewarded_ad_settings
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        JOIN auth.users u ON u.id = ar.user_id
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
          AND (
              u.banned_until IS NULL
              OR u.banned_until <= now()
          )
    ) THEN
        RAISE EXCEPTION 'Super Admin access required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT *
    FROM public.rewarded_ad_settings
    WHERE id = 1;
END;
$$;


--
-- Name: admin_get_total_users(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_total_users() RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = auth.uid()
          AND role = 'super_admin'
          AND is_active = TRUE
    ) THEN
        RAISE EXCEPTION 'Access denied'
            USING ERRCODE = '42501';
    END IF;

    RETURN (
        SELECT COUNT(*)
        FROM auth.users
        WHERE deleted_at IS NULL
    );
END;
$$;


--
-- Name: admin_get_user_audit_logs(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_user_audit_logs(p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = auth.uid()
          AND role = 'super_admin'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Access denied'
        USING ERRCODE = '42501';
    END IF;

    RETURN COALESCE((
        SELECT jsonb_agg(to_jsonb(a) ORDER BY a.created_at DESC)
        FROM (
            SELECT
                l.id,
                l.admin_user_id,
                u.email AS admin_email,
                l.target_user_id,
                l.action,
                l.reason,
                l.previous_state,
                l.new_state,
                l.created_at
            FROM public.admin_audit_logs l
            LEFT JOIN auth.users u
                ON u.id = l.admin_user_id
            WHERE l.target_user_id = p_user_id
            ORDER BY l.created_at DESC, l.id DESC
            LIMIT 50
        ) a
    ), '[]'::jsonb);
END;
$$;


--
-- Name: admin_get_user_transactions(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_user_transactions(p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = auth.uid()
          AND role = 'super_admin'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    RETURN jsonb_build_object(
        'recharges', COALESCE((
            SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC)
            FROM (
                SELECT
                    recharge_id,
                    provider,
                    provider_transaction_id,
                    coin_amount,
                    amount_paid,
                    currency,
                    status,
                    created_at,
                    verified_at,
                    credited_at
                FROM public.coin_recharges
                WHERE user_id = p_user_id
                ORDER BY created_at DESC, recharge_id DESC
                LIMIT 50
            ) r
        ), '[]'::jsonb),

        'gifts_sent', COALESCE((
            SELECT jsonb_agg(to_jsonb(g) ORDER BY g.created_at DESC)
            FROM (
                SELECT
                    transaction_id,
                    recipient_id,
                    gift_id,
                    quantity,
                    coin_price_per_gift,
                    total_coin_cost,
                    room_id,
                    status,
                    created_at
                FROM public.gift_transactions
                WHERE sender_id = p_user_id
                ORDER BY created_at DESC, transaction_id DESC
                LIMIT 50
            ) g
        ), '[]'::jsonb),

        'gifts_received', COALESCE((
            SELECT jsonb_agg(to_jsonb(g) ORDER BY g.created_at DESC)
            FROM (
                SELECT
                    transaction_id,
                    sender_id,
                    gift_id,
                    quantity,
                    coin_price_per_gift,
                    total_coin_cost,
                    room_id,
                    status,
                    created_at
                FROM public.gift_transactions
                WHERE recipient_id = p_user_id
                ORDER BY created_at DESC, transaction_id DESC
                LIMIT 50
            ) g
        ), '[]'::jsonb)
    );
END;
$$;


--
-- Name: admin_get_users(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_get_users() RETURNS TABLE(user_id uuid, email text, username text, display_name text, avatar_url text, registered_at timestamp with time zone, coin_balance bigint, is_online boolean, account_status text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
    ) THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    RETURN QUERY
    SELECT
        u.id,
        u.email::text,
        p.username,
        p.display_name,
        p.avatar_url,
        u.created_at,
        w.coin_balance::bigint,
        EXISTS (
            SELECT 1
            FROM public.user_presence up
            WHERE up.user_id = u.id
              AND up.last_seen >= now() - interval '90 seconds'
        ),
        CASE
            WHEN u.banned_until > now() THEN 'Banned'
            ELSE 'Active'
        END
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    LEFT JOIN public.gift_wallets w ON w.user_id = u.id
    WHERE u.deleted_at IS NULL
    ORDER BY u.created_at DESC;
END;
$$;


--
-- Name: admin_publish_remote_gift(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_publish_remote_gift(p_gift_id text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_gift public.gift_catalog%ROWTYPE;
    v_prefix text;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = auth.uid()
          AND role = 'super_admin'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Super Admin access required'
        USING ERRCODE = '42501';
    END IF;

    SELECT g.* INTO v_gift
    FROM public.gift_catalog g
    WHERE g.gift_id = p_gift_id
      AND g.asset_source = 'remote'
      AND g.enabled = false
      AND g.sendable = false
      AND g.asset_ready = false
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Remote draft gift not found';
    END IF;

    v_prefix := v_gift.gift_id || '/v' ||
                v_gift.asset_version::text || '/';

    IF v_gift.coin_price <= 0
       OR COALESCE(v_gift.duration_ms, 0) <= 0
       OR v_gift.thumbnail_url IS NULL
       OR v_gift.animation_url IS NULL
       OR v_gift.thumbnail_url NOT IN (
           v_prefix || 'thumbnail.png',
           v_prefix || 'thumbnail.webp'
       )
       OR v_gift.animation_url <> v_prefix || 'animation.mp4'
    THEN
        RAISE EXCEPTION 'Invalid gift metadata or asset paths';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM storage.objects
        WHERE bucket_id = 'gift-assets'
          AND name = v_gift.thumbnail_url
    ) OR NOT EXISTS (
        SELECT 1 FROM storage.objects
        WHERE bucket_id = 'gift-assets'
          AND name = v_gift.animation_url
    ) THEN
        RAISE EXCEPTION 'Required gift assets missing';
    END IF;

    IF v_gift.audio_url IS NOT NULL THEN
        IF v_gift.audio_url NOT IN (
            v_prefix || 'audio.mp3',
            v_prefix || 'audio.m4a'
        ) OR NOT EXISTS (
            SELECT 1 FROM storage.objects
            WHERE bucket_id = 'gift-assets'
              AND name = v_gift.audio_url
        ) THEN
            RAISE EXCEPTION 'Invalid audio asset';
        END IF;
    END IF;

    UPDATE public.gift_catalog
    SET enabled = true,
        sendable = true,
        asset_ready = true,
        updated_at = now()
    WHERE gift_id = p_gift_id;

    RETURN jsonb_build_object(
        'success', true,
        'gift_id', p_gift_id,
        'status', 'published'
    );
END;
$$;


--
-- Name: admin_register_gift_assets(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_register_gift_assets(p_gift_id text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_version integer;
    v_prefix text;
    v_thumbnail text;
    v_animation text;
    v_audio text;
    v_config text;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = auth.uid()
          AND role = 'super_admin'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
    END IF;

    SELECT asset_version INTO v_version
    FROM public.gift_catalog
    WHERE gift_id = p_gift_id
      AND asset_source = 'remote'
      AND enabled = false
      AND sendable = false
      AND asset_ready = false
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Editable gift draft not found';
    END IF;

    v_prefix := p_gift_id || '/v' || v_version || '/';

    SELECT name INTO v_thumbnail
    FROM storage.objects
    WHERE bucket_id = 'gift-assets'
      AND name IN (
          v_prefix || 'thumbnail.png',
          v_prefix || 'thumbnail.webp'
      )
    ORDER BY name LIMIT 1;

    SELECT name INTO v_animation
    FROM storage.objects
    WHERE bucket_id = 'gift-assets'
      AND name = v_prefix || 'animation.mp4';

    SELECT name INTO v_audio
    FROM storage.objects
    WHERE bucket_id = 'gift-assets'
      AND name IN (
          v_prefix || 'audio.mp3',
          v_prefix || 'audio.m4a'
      )
    ORDER BY name LIMIT 1;

    SELECT name INTO v_config
    FROM storage.objects
    WHERE bucket_id = 'gift-assets'
      AND name = v_prefix || 'config.json';

    IF v_thumbnail IS NULL OR v_animation IS NULL THEN
        RAISE EXCEPTION 'Required gift assets missing';
    END IF;

    UPDATE public.gift_catalog
    SET thumbnail_url = v_thumbnail,
        animation_url = v_animation,
        audio_url = v_audio,
        animation_config_url = v_config,
        updated_at = now()
    WHERE gift_id = p_gift_id;

    RETURN jsonb_build_object(
        'success', true,
        'gift_id', p_gift_id,
        'asset_version', v_version,
        'status', 'assets_registered'
    );
END;
$$;


--
-- Name: admin_set_user_ban(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_user_ban(p_user_id uuid, p_banned boolean, p_reason text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_admin_id uuid := auth.uid();
    v_previous timestamptz;
    v_new timestamptz;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE user_id = v_admin_id
          AND role = 'super_admin'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    IF p_user_id IS NULL OR p_banned IS NULL THEN
        RAISE EXCEPTION 'Invalid request';
    END IF;

    IF p_user_id = v_admin_id OR EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE user_id = p_user_id
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Protected admin account';
    END IF;

    IF p_reason IS NULL
       OR length(trim(p_reason)) < 5
       OR length(trim(p_reason)) > 500 THEN
        RAISE EXCEPTION 'Reason must contain 5 to 500 characters';
    END IF;

    SELECT banned_until
    INTO v_previous
    FROM auth.users
    WHERE id = p_user_id
      AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User not found';
    END IF;

    IF p_banned = COALESCE(v_previous > now(), false) THEN
        RAISE EXCEPTION 'Account already has requested status';
    END IF;

    v_new := CASE
        WHEN p_banned THEN now() + interval '100 years'
        ELSE NULL
    END;

    UPDATE auth.users
    SET banned_until = v_new,
        updated_at = now()
    WHERE id = p_user_id;

    
        -- ADMIN_BAN_END_LIVE_V1
        IF p_banned THEN
            UPDATE public.live_rooms
            SET status = 'ended',
                ended_at = now()
            WHERE host_id = p_user_id
              AND status = 'active';
        END IF;

        INSERT INTO public.admin_audit_logs (
        
        admin_user_id,
        target_user_id,
        action,
        reason,
        previous_state,
        new_state
    )
    VALUES (
        v_admin_id,
        p_user_id,
        CASE WHEN p_banned THEN 'BAN_USER' ELSE 'UNBAN_USER' END,
        trim(p_reason),
        jsonb_build_object('banned_until', v_previous),
        jsonb_build_object('banned_until', v_new)
    );

    RETURN jsonb_build_object(
        'success', true,
        'user_id', p_user_id,
        'banned', p_banned
    );
END;
$$;


--
-- Name: admin_update_rewarded_ad_provider_settings(text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_update_rewarded_ad_provider_settings(p_android_app_id text, p_android_rewarded_ad_unit_id text, p_ios_app_id text, p_ios_rewarded_ad_unit_id text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
    v_old jsonb;
    v_new jsonb;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        JOIN auth.users u ON u.id = ar.user_id
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
          AND (
              u.banned_until IS NULL
              OR u.banned_until <= now()
          )
    ) THEN
        RAISE EXCEPTION 'Super Admin access required'
            USING ERRCODE = '42501';
    END IF;

    p_android_app_id :=
        NULLIF(btrim(p_android_app_id), '');

    p_android_rewarded_ad_unit_id :=
        NULLIF(btrim(p_android_rewarded_ad_unit_id), '');

    p_ios_app_id :=
        NULLIF(btrim(p_ios_app_id), '');

    p_ios_rewarded_ad_unit_id :=
        NULLIF(btrim(p_ios_rewarded_ad_unit_id), '');

    IF (
        p_android_app_id IS NOT NULL
        AND p_android_app_id !~ '^ca-app-pub-[0-9]{16}~[0-9]{10}$'
    ) OR (
        p_ios_app_id IS NOT NULL
        AND p_ios_app_id !~ '^ca-app-pub-[0-9]{16}~[0-9]{10}$'
    ) THEN
        RAISE EXCEPTION 'Invalid AdMob App ID';
    END IF;

    IF (
        p_android_rewarded_ad_unit_id IS NOT NULL
        AND p_android_rewarded_ad_unit_id !~ '^ca-app-pub-[0-9]{16}/[0-9]{10}$'
    ) OR (
        p_ios_rewarded_ad_unit_id IS NOT NULL
        AND p_ios_rewarded_ad_unit_id !~ '^ca-app-pub-[0-9]{16}/[0-9]{10}$'
    ) THEN
        RAISE EXCEPTION 'Invalid Rewarded Ad Unit ID';
    END IF;

    IF (p_android_app_id IS NULL)
       <> (p_android_rewarded_ad_unit_id IS NULL)
       OR (p_ios_app_id IS NULL)
       <> (p_ios_rewarded_ad_unit_id IS NULL) THEN
        RAISE EXCEPTION 'Complete platform configuration required';
    END IF;

    PERFORM 1
    FROM public.rewarded_ad_settings
    WHERE id = 1
    FOR UPDATE;

    SELECT to_jsonb(s)
    INTO STRICT v_old
    FROM public.rewarded_ad_provider_settings s
    WHERE provider = 'admob'
    FOR UPDATE;

    UPDATE public.rewarded_ad_provider_settings s
    SET android_app_id = p_android_app_id,
        android_rewarded_ad_unit_id =
            p_android_rewarded_ad_unit_id,
        ios_app_id = p_ios_app_id,
        ios_rewarded_ad_unit_id =
            p_ios_rewarded_ad_unit_id,
        enabled = false,
        ssv_verified = false,
        updated_at = now()
    WHERE provider = 'admob'
    RETURNING to_jsonb(s) INTO v_new;

    INSERT INTO public.rewarded_ad_audit_logs (
        admin_user_id,
        action,
        previous_state,
        new_state
    )
    VALUES (
        auth.uid(),
        'update_settings',
        v_old,
        v_new
    );

    RETURN v_new;
END;
$_$;


--
-- Name: admin_update_rewarded_ad_settings(boolean, boolean, boolean, boolean, boolean, integer, integer, integer, bigint, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_update_rewarded_ad_settings(p_enabled boolean, p_home_enabled boolean, p_solo_live_enabled boolean, p_multi_guest_enabled boolean, p_pk_battle_enabled boolean, p_coins_per_ad integer, p_daily_ad_limit integer, p_cooldown_seconds integer, p_daily_coin_budget bigint, p_minimum_account_age_days integer) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_old jsonb;
    v_new jsonb;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_roles ar
        JOIN auth.users u ON u.id = ar.user_id
        WHERE ar.user_id = auth.uid()
          AND ar.role = 'super_admin'
          AND ar.is_active = true
          AND (
              u.banned_until IS NULL
              OR u.banned_until <= now()
          )
    ) THEN
        RAISE EXCEPTION 'Super Admin access required'
            USING ERRCODE = '42501';
    END IF;

    IF p_enabled AND p_daily_coin_budget <= 0 THEN
        RAISE EXCEPTION 'Positive daily budget required';
    END IF;

    SELECT to_jsonb(s)
    INTO STRICT v_old
    FROM public.rewarded_ad_settings s
    WHERE s.id = 1
    FOR UPDATE;

    UPDATE public.rewarded_ad_settings s
    SET
        enabled = p_enabled,
        home_enabled = p_home_enabled,
        solo_live_enabled = p_solo_live_enabled,
        multi_guest_enabled = p_multi_guest_enabled,
        pk_battle_enabled = p_pk_battle_enabled,
        coins_per_ad = p_coins_per_ad,
        daily_ad_limit = p_daily_ad_limit,
        cooldown_seconds = p_cooldown_seconds,
        daily_coin_budget = p_daily_coin_budget,
        minimum_account_age_days = p_minimum_account_age_days,
        updated_at = now()
    WHERE s.id = 1
    RETURNING to_jsonb(s) INTO v_new;

    INSERT INTO public.rewarded_ad_audit_logs (
        admin_user_id,
        action,
        previous_state,
        new_state
    )
    VALUES (
        auth.uid(),
        'update_settings',
        v_old,
        v_new
    );

    RETURN v_new;
END;
$$;


--
-- Name: can_access_dev_test_gift(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_access_dev_test_gift(p_gift_id text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.dev_gift_test_access a
        JOIN public.gift_catalog g
          ON g.gift_id = a.gift_id
        JOIN auth.users u
          ON u.id = a.user_id
        WHERE a.user_id = auth.uid()
          AND a.gift_id = p_gift_id
          AND a.expires_at > now()
          AND (u.banned_until IS NULL OR u.banned_until <= now())
          AND g.asset_source = 'remote'
          AND g.enabled = false
          AND g.sendable = false
          AND g.asset_ready = false
    );
$$;


--
-- Name: can_access_pk_gift_channel(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_access_pk_gift_channel(p_room_name text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT EXISTS (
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
  );
$$;


--
-- Name: can_read_dev_test_gift_asset(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_read_dev_test_gift_asset(p_path text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.gift_catalog g
        WHERE public.can_access_dev_test_gift(g.gift_id)
          AND p_path IN (
              g.thumbnail_url,
              g.animation_url,
              g.audio_url,
              g.animation_config_url
          )
    );
$$;


--
-- Name: claim_gift_livekit_publication(uuid, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.claim_gift_livekit_publication(p_transaction_id uuid, p_room_name text, p_claim_token uuid) RETURNS boolean
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
DECLARE
    v_claimed uuid;
BEGIN
    IF p_transaction_id IS NULL
       OR p_claim_token IS NULL
       OR p_room_name IS NULL
       OR p_room_name !~ '^live-social-[a-zA-Z0-9-]{3,110}$'
    THEN
        RETURN false;
    END IF;

    INSERT INTO public.gift_livekit_publications AS g (
        transaction_id,
        room_name,
        status,
        attempt_count,
        claim_token,
        lease_until
    )
    VALUES (
        p_transaction_id,
        p_room_name,
        'publishing',
        1,
        p_claim_token,
        now() + interval '30 seconds'
    )
    ON CONFLICT (transaction_id)
    DO UPDATE SET
        status = 'publishing',
        attempt_count = g.attempt_count + 1,
        claim_token = EXCLUDED.claim_token,
        lease_until = now() + interval '30 seconds',
        updated_at = now()
    WHERE g.room_name = EXCLUDED.room_name
      AND g.status <> 'published'
      AND (
          g.status = 'pending'
          OR (
              g.status = 'publishing'
              AND g.lease_until < now()
          )
      )
    RETURNING transaction_id INTO v_claimed;

    RETURN v_claimed IS NOT NULL;
END;
$_$;


--
-- Name: create_rewarded_ad_session(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_rewarded_ad_session(p_placement text, p_platform text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_ad_unit_id text;
    v_user_id uuid := auth.uid();
    v_settings public.rewarded_ad_settings%ROWTYPE;
    v_session public.rewarded_ad_sessions%ROWTYPE;
    v_account_created timestamptz;
    v_daily_count bigint;
    v_used_budget bigint;
    v_reserved_budget bigint;
    v_last_reward timestamptz;
    v_day_start timestamptz :=
        date_trunc('day', now(), 'UTC');
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF p_placement IS NULL OR p_placement NOT IN (
        'home', 'solo_live', 'multi_guest', 'pk_battle'
    ) THEN
        RAISE EXCEPTION 'Invalid advertisement placement';
    END IF;

    SELECT *
    INTO STRICT v_settings
    FROM public.rewarded_ad_settings
    WHERE id = 1
    FOR UPDATE;

    IF NOT v_settings.enabled THEN
        RAISE EXCEPTION 'Rewarded ads are disabled';
    END IF;

    IF NOT (
        CASE p_placement
            WHEN 'home' THEN v_settings.home_enabled
            WHEN 'solo_live' THEN v_settings.solo_live_enabled
            WHEN 'multi_guest' THEN v_settings.multi_guest_enabled
            WHEN 'pk_battle' THEN v_settings.pk_battle_enabled
            ELSE false
        END
    ) THEN
        RAISE EXCEPTION 'Advertisement placement disabled';
    END IF;


    IF NOT EXISTS (
        SELECT 1
        FROM public.rewarded_ad_provider_settings
        WHERE provider = 'admob'
          AND enabled = true
          AND ssv_verified = true
    ) THEN
        RAISE EXCEPTION 'Advertisement provider unavailable';
    END IF;


    IF p_platform IS NULL
       OR p_platform NOT IN ('android', 'ios')
    THEN
        RAISE EXCEPTION 'Invalid advertisement platform';
    END IF;

    SELECT CASE p_platform
        WHEN 'android' THEN android_rewarded_ad_unit_id
        WHEN 'ios' THEN ios_rewarded_ad_unit_id
    END
    INTO v_ad_unit_id
    FROM public.rewarded_ad_provider_settings
    WHERE provider = 'admob'
      AND enabled = true
      AND ssv_verified = true
      AND CASE p_platform
          WHEN 'android' THEN
              NULLIF(trim(android_app_id), '') IS NOT NULL
          WHEN 'ios' THEN
              NULLIF(trim(ios_app_id), '') IS NOT NULL
      END;

    IF NULLIF(trim(v_ad_unit_id), '') IS NULL THEN
        RAISE EXCEPTION 'Platform advertisement unavailable';
    END IF;

    SELECT u.created_at
    INTO v_account_created
    FROM auth.users u
    WHERE u.id = v_user_id
      AND (
          u.banned_until IS NULL
          OR u.banned_until <= now()
      );

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Account not eligible';
    END IF;

    IF v_account_created >
        now() - make_interval(
            days => v_settings.minimum_account_age_days
        )
    THEN
        RAISE EXCEPTION 'Minimum account age required';
    END IF;

    UPDATE public.rewarded_ad_sessions
    SET status = 'expired'
    WHERE user_id = v_user_id
      AND status = 'pending'
      AND expires_at <= now();

    UPDATE public.rewarded_ad_sessions
    SET status = 'expired'
    WHERE user_id = v_user_id
      AND status = 'verified'
      AND recovery_until <= now();

    IF EXISTS (
        SELECT 1
        FROM public.rewarded_ad_sessions
        WHERE user_id = v_user_id
          AND status IN ('pending', 'verified')
    ) THEN
        RAISE EXCEPTION 'Active reward session already exists';
    END IF;

    SELECT count(*)
    INTO v_daily_count
    FROM public.rewarded_ad_transactions
    WHERE user_id = v_user_id
      AND budget_date = (now() AT TIME ZONE 'UTC')::date;

    v_daily_count := v_daily_count + (
        SELECT count(*)
        FROM public.rewarded_ad_sessions
        WHERE user_id = v_user_id
          AND (created_at AT TIME ZONE 'UTC')::date =
              (now() AT TIME ZONE 'UTC')::date
          AND (
              (
                  status IN ('pending', 'expired')
                  AND (
        recovery_until > now()
        OR EXISTS (
            SELECT 1
            FROM public.rewarded_ad_provider_callbacks c
            WHERE c.session_id = rewarded_ad_sessions.id
              AND c.accepted_at IS NOT NULL
        )
    )
              )
              OR status = 'verified'
          )
    );

    IF v_daily_count >= v_settings.daily_ad_limit THEN
        RAISE EXCEPTION 'Daily advertisement limit reached';
    END IF;

    SELECT max(created_at)
    INTO v_last_reward
    FROM public.rewarded_ad_transactions
    WHERE user_id = v_user_id;

    IF v_last_reward IS NOT NULL
       AND now() < v_last_reward + make_interval(
           secs => v_settings.cooldown_seconds
       )
    THEN
        RAISE EXCEPTION 'Reward cooldown active';
    END IF;

    SELECT COALESCE(sum(reward_coins), 0)
    INTO v_used_budget
    FROM public.rewarded_ad_transactions
    WHERE budget_date = (now() AT TIME ZONE 'UTC')::date;

    SELECT COALESCE(sum(reward_coins), 0)
    INTO v_reserved_budget
    FROM public.rewarded_ad_sessions
    WHERE (created_at AT TIME ZONE 'UTC')::date =
          (now() AT TIME ZONE 'UTC')::date
      AND (
          (
              status IN ('pending', 'expired')
              AND (
        recovery_until > now()
        OR EXISTS (
            SELECT 1
            FROM public.rewarded_ad_provider_callbacks c
            WHERE c.session_id = rewarded_ad_sessions.id
              AND c.accepted_at IS NOT NULL
        )
    )
          )
          OR status = 'verified'
      );

    IF v_used_budget + v_reserved_budget
       + v_settings.coins_per_ad
       > v_settings.daily_coin_budget
    THEN
        RAISE EXCEPTION 'Daily reward budget unavailable';
    END IF;

    INSERT INTO public.rewarded_ad_sessions (
        user_id,
        placement,
        provider,
        reward_coins,
        platform,
        expected_ad_unit_id,
        expires_at
    )
    VALUES (
        v_user_id,
        p_placement,
        'admob',
        v_settings.coins_per_ad,
        p_platform,
        v_ad_unit_id,
        now() + interval '15 minutes'
    )
    RETURNING * INTO v_session;

    RETURN jsonb_build_object(
        'session_id', v_session.id,
        'placement', v_session.placement,
        'reward_coins', v_session.reward_coins,
        'expires_at', v_session.expires_at
    );
END;
$$;


--
-- Name: credit_verified_coin_recharge(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.credit_verified_coin_recharge(p_recharge_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_user_id uuid;
    v_coin_amount bigint;
BEGIN
    -- Only verified payments qualify.
    -- This update also locks the recharge against duplicate credits.
    UPDATE public.coin_recharges
    SET status = 'credited',
        credited_at = now()
    WHERE recharge_id = p_recharge_id
      AND status = 'verified'
      AND verified_at IS NOT NULL
    RETURNING user_id, coin_amount
    INTO v_user_id, v_coin_amount;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    -- Atomically create or increase the user's wallet balance.
    INSERT INTO public.gift_wallets (
        user_id,
        coin_balance
    )
    VALUES (
        v_user_id,
        v_coin_amount
    )
    ON CONFLICT (user_id)
    DO UPDATE SET
        coin_balance =
            public.gift_wallets.coin_balance
            + EXCLUDED.coin_balance,
        updated_at = now();

    RETURN true;
END;
$$;


--
-- Name: end_live_room(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.end_live_room(p_room_name text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE public.live_rooms
  SET status = 'ended',
      ended_at = now()
  WHERE room_name = p_room_name
    AND host_id = auth.uid()
    AND status = 'active';

  RETURN FOUND;
END;
$$;


--
-- Name: get_dev_test_gift(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_dev_test_gift(p_gift_id text) RETURNS SETOF public.gift_catalog
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF NOT public.can_access_dev_test_gift(p_gift_id) THEN
        RAISE EXCEPTION 'Test gift access denied'
        USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT g.*
    FROM public.gift_catalog g
    WHERE g.gift_id = p_gift_id
      AND g.asset_source = 'remote'
      AND g.enabled = false
      AND g.sendable = false
      AND g.asset_ready = false
      AND g.thumbnail_url IS NOT NULL
      AND g.animation_url IS NOT NULL;
END;
$$;


--
-- Name: get_due_rewarded_ad_callbacks(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_due_rewarded_ad_callbacks(p_limit integer DEFAULT 50) RETURNS TABLE(callback_id uuid)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT c.id
    FROM public.rewarded_ad_provider_callbacks c
    JOIN public.rewarded_ad_sessions s
        ON s.id = c.session_id
    WHERE c.processing_status IN ('pending', 'failed')
      AND c.processing_attempts < 10
      AND (
          c.next_retry_at IS NULL
          OR c.next_retry_at <= now()
      )
      AND s.status IN ('pending', 'verified', 'expired')
      AND (
        s.recovery_until > now()
        OR c.accepted_at IS NOT NULL
    )
    ORDER BY
        COALESCE(c.next_retry_at, c.received_at),
        c.id
    LIMIT LEAST(
        GREATEST(COALESCE(p_limit, 50), 1),
        100
    );
$$;


--
-- Name: get_gallery_visual_ready_status(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_gallery_visual_ready_status(p_transaction_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.gift_transactions t
    JOIN public.live_gallery_weekly_events e
      ON e.transaction_id = t.transaction_id
    WHERE t.transaction_id = p_transaction_id
      AND t.sender_id = (SELECT auth.uid())
      AND t.status = 'completed'
      AND e.visual_ready_at IS NOT NULL
  );
$$;


--
-- Name: get_live_gallery_progress(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_live_gallery_progress(p_user_id uuid) RETURNS TABLE(slot_number integer, gift_id text, target_quantity integer, progress bigint, unlocked boolean, top_gifter_id uuid, top_gifter_quantity bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  IF auth.uid() IS NULL OR p_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH contributions AS (
    SELECT
      e.gift_id,
      e.sender_id,
      SUM(e.quantity)::bigint AS total_sent,
      MIN(t.created_at) AS first_gift_at
    FROM public.live_gallery_weekly_events e
    JOIN public.gift_transactions t
      ON t.transaction_id = e.transaction_id
    WHERE e.recipient_id = p_user_id
      AND t.status = 'completed'
      AND e.week_start =
        date_trunc('week', now() AT TIME ZONE 'UTC')::date
    GROUP BY e.gift_id, e.sender_id
  ),
  ranked AS (
    SELECT
      c.*,
      ROW_NUMBER() OVER (
        PARTITION BY c.gift_id
        ORDER BY
          c.total_sent DESC,
          c.first_gift_at ASC,
          c.sender_id
      ) AS rank_number
    FROM contributions c
  )
  SELECT
    g.slot_number,
    g.gift_id,
    g.target_quantity,
    COALESCE(r.total_sent, 0)::bigint,
    COALESCE(r.total_sent, 0) >= g.target_quantity,
    r.sender_id,
    COALESCE(r.total_sent, 0)::bigint
  FROM public.live_gallery_gifts g
  LEFT JOIN ranked r
    ON r.gift_id = g.gift_id
   AND r.rank_number = 1
  ORDER BY g.slot_number;
END;
$$;


--
-- Name: get_live_gallery_takeover_quote(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_live_gallery_takeover_quote(p_user_id uuid, p_gift_id text) RETURNS TABLE(gift_id text, target_quantity integer, top_gifter_id uuid, top_gifter_quantity bigint, my_quantity bigint, required_quantity bigint, already_top_gifter boolean)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  WITH contributions AS (
    SELECT
      e.sender_id,
      SUM(e.quantity)::bigint AS total_sent,
      MIN(t.created_at) AS first_gift_at
    FROM public.live_gallery_weekly_events e
    JOIN public.gift_transactions t
      ON t.transaction_id = e.transaction_id
    WHERE e.recipient_id = p_user_id
      AND e.gift_id = p_gift_id
      AND t.status = 'completed'
      AND e.week_start =
        date_trunc('week', now() AT TIME ZONE 'UTC')::date
    GROUP BY e.sender_id
  ),
  leader AS (
    SELECT sender_id, total_sent
    FROM contributions
    ORDER BY total_sent DESC, first_gift_at ASC, sender_id
    LIMIT 1
  ),
  own AS (
    SELECT COALESCE(
      (SELECT total_sent
       FROM contributions
       WHERE sender_id = (SELECT auth.uid())),
      0
    )::bigint AS total_sent
  )
  SELECT
    g.gift_id,
    g.target_quantity,
    l.sender_id,
    COALESCE(l.total_sent, 0)::bigint,
    o.total_sent,
    CASE
      WHEN l.sender_id = (SELECT auth.uid())
        AND l.total_sent >= g.target_quantity
        THEN 0::bigint
      ELSE GREATEST(
        1::bigint,
        g.target_quantity::bigint - o.total_sent,
        COALESCE(l.total_sent, 0) - o.total_sent + 1
      )
    END,
    COALESCE(
      l.sender_id = (SELECT auth.uid())
      AND l.total_sent >= g.target_quantity,
      false
    )
  FROM public.live_gallery_gifts g
  CROSS JOIN own o
  LEFT JOIN leader l ON true
  WHERE g.gift_id = p_gift_id
    AND p_user_id IS NOT NULL
    AND (SELECT auth.uid()) IS NOT NULL;
$$;


--
-- Name: get_live_like_count(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_live_like_count(p_room_id uuid) RETURNS bigint
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT COALESCE(
    (SELECT like_count FROM public.live_room_likes
     WHERE room_id = p_room_id), 0
  );
$$;


--
-- Name: get_live_profile_public_gifts(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_live_profile_public_gifts(p_user_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT jsonb_build_object(
    'gifter_level',
    (
      SELECT MAX(t.level)
      FROM public.gift_wallets w
      JOIN public.gifter_level_thresholds t
        ON t.min_lifetime_coins <= w.lifetime_spent_gift_coins
      WHERE w.user_id = p_user_id
    ),
    'received_gifts',
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'gift_id', g.gift_id,
            'name', g.display_name,
            'quantity', g.total_quantity
          )
          ORDER BY g.display_name, g.gift_id
        )
        FROM (
          SELECT
            gt.gift_id,
            gc.display_name,
            SUM(gt.quantity) AS total_quantity
          FROM public.gift_transactions gt
          JOIN public.gift_catalog gc
            ON gc.gift_id = gt.gift_id
          WHERE gt.recipient_id = p_user_id
            AND gt.status = 'completed'
          GROUP BY gt.gift_id, gc.display_name
        ) g
      ),
      '[]'::jsonb
    )
  )
  WHERE auth.uid() IS NOT NULL
    AND p_user_id IS NOT NULL;
$$;


--
-- Name: get_live_room_status(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_live_room_status(p_room_name text) RETURNS TABLE(room_status text, ended_at timestamp with time zone)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT lr.status, lr.ended_at
  FROM public.live_rooms AS lr
  WHERE lr.room_name = p_room_name
    AND auth.uid() IS NOT NULL
  LIMIT 1;
$$;


--
-- Name: get_multi_guest_seat_points(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_multi_guest_seat_points(p_room_name text) RETURNS TABLE(guest_user_id uuid, seat_number integer, points bigint)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  SELECT
    s.guest_user_id,
    s.seat_number,
    COALESCE(SUM(
      CASE
        WHEN gt.status = 'completed'
        THEN ledger.points
        ELSE 0
      END
    ), 0)::bigint AS points
  FROM public.live_rooms lr
  JOIN public.live_audio_guest_seats s
    ON s.room_id = lr.id
  LEFT JOIN public.multi_guest_gift_points_ledger ledger
    ON ledger.room_id = lr.id
   AND ledger.guest_user_id = s.guest_user_id
  LEFT JOIN public.gift_transactions gt
    ON gt.transaction_id = ledger.transaction_id
  WHERE lr.room_name = p_room_name
    AND lr.status = 'active'
    AND lr.mode = 'multiGuest'
  GROUP BY s.id, s.guest_user_id, s.seat_number;
$$;


--
-- Name: get_my_account_status(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_my_account_status() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_banned_until timestamptz;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required'
        USING ERRCODE = '42501';
    END IF;

    SELECT banned_until
    INTO v_banned_until
    FROM auth.users
    WHERE id = auth.uid()
      AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'status', 'restricted'
        );
    END IF;

    RETURN jsonb_build_object(
        'status',
        CASE
            WHEN v_banned_until > now() THEN 'banned'
            ELSE 'active'
        END
    );
END;
$$;


--
-- Name: get_pk_gift_state(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_pk_gift_state(p_match_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_match public.pk_matches%ROWTYPE;
  v_now timestamptz := clock_timestamp();
BEGIN
  SELECT * INTO v_match FROM public.pk_matches WHERE id=p_match_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Match not found'; END IF;
  IF auth.uid() IS NULL OR auth.uid() NOT IN (v_match.host_id,v_match.opponent_id) THEN
    RAISE EXCEPTION 'Not authorized for match' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object(
    'match_id',v_match.id,'status',v_match.status,
    'host_id',v_match.host_id,'opponent_id',v_match.opponent_id,
    'started_at',v_match.started_at,'ended_at',v_match.ended_at,
    'host_score',v_match.host_score,'opponent_score',v_match.opponent_score,
    'host_top3',COALESCE((SELECT jsonb_agg(to_jsonb(z)) FROM (
      SELECT l.sender_id,sum(gt.total_coin_cost) AS points,count(DISTINCT l.transaction_id) AS gifts
      FROM public.pk_gift_score_ledger l JOIN public.gift_transactions gt ON gt.transaction_id=l.transaction_id AND gt.sender_id=l.sender_id AND gt.recipient_id=l.recipient_id WHERE l.match_id=p_match_id AND l.recipient_id=v_match.host_id AND l.voided_at IS NULL AND gt.status='completed'
      GROUP BY l.sender_id ORDER BY points DESC, l.sender_id LIMIT 3
    ) z),'[]'::jsonb),
    'opponent_top3',COALESCE((SELECT jsonb_agg(to_jsonb(z)) FROM (
      SELECT l.sender_id,sum(gt.total_coin_cost) AS points,count(DISTINCT l.transaction_id) AS gifts
      FROM public.pk_gift_score_ledger l JOIN public.gift_transactions gt ON gt.transaction_id=l.transaction_id AND gt.sender_id=l.sender_id AND gt.recipient_id=l.recipient_id WHERE l.match_id=p_match_id AND l.recipient_id=v_match.opponent_id AND l.voided_at IS NULL AND gt.status='completed'
      GROUP BY l.sender_id ORDER BY points DESC, l.sender_id LIMIT 3
    ) z),'[]'::jsonb),
    'host_boost',COALESCE((SELECT jsonb_build_object(
      'multiplier',CASE WHEN v_match.status='active' AND b.boost_until > v_now THEN b.tier ELSE 1 END,
      'remaining_ms',CASE WHEN v_match.status='active' AND b.boost_until > v_now THEN GREATEST(0, round(extract(epoch FROM (b.boost_until-v_now))*1000)) ELSE 0 END,
      'charge_points',CASE WHEN b.boost_until IS NOT NULL AND b.boost_until <= v_now THEN 0 ELSE b.charge_points END
    ) FROM public.pk_boost_state b WHERE b.match_id=p_match_id AND b.recipient_id=v_match.host_id),
    jsonb_build_object('multiplier',1,'remaining_ms',0,'charge_points',0)),
    'opponent_boost',COALESCE((SELECT jsonb_build_object(
      'multiplier',CASE WHEN v_match.status='active' AND b.boost_until > v_now THEN b.tier ELSE 1 END,
      'remaining_ms',CASE WHEN v_match.status='active' AND b.boost_until > v_now THEN GREATEST(0, round(extract(epoch FROM (b.boost_until-v_now))*1000)) ELSE 0 END,
      'charge_points',CASE WHEN b.boost_until IS NOT NULL AND b.boost_until <= v_now THEN 0 ELSE b.charge_points END
    ) FROM public.pk_boost_state b WHERE b.match_id=p_match_id AND b.recipient_id=v_match.opponent_id),
    jsonb_build_object('multiplier',1,'remaining_ms',0,'charge_points',0))
  );
END;
$$;


--
-- Name: get_pk_gift_state_by_room(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_pk_gift_state_by_room(p_room_name text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE v_match_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Login required' USING ERRCODE='42501'; END IF;
  SELECT pm.id INTO v_match_id FROM public.pk_matches pm
  JOIN public.live_rooms lr ON lr.id=pm.room_id
  WHERE lr.room_name=p_room_name AND lr.status='active'
    AND pm.status IN ('active','ended')
    AND auth.uid() IN (pm.host_id,pm.opponent_id)
  ORDER BY (pm.status='active') DESC, pm.started_at DESC NULLS LAST, pm.created_at DESC
  LIMIT 1;
  IF v_match_id IS NULL THEN RAISE EXCEPTION 'No authorized PK match in this room'; END IF;
  RETURN public.get_pk_gift_state(v_match_id);
END;
$$;


--
-- Name: get_pk_win_streaks(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_pk_win_streaks(p_match_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_match public.pk_matches%ROWTYPE;
  v_user uuid;
  v_count integer;
  v_host integer := 0;
  v_opponent integer := 0;
  v_result record;
BEGIN
  SELECT * INTO v_match
  FROM public.pk_matches
  WHERE id = p_match_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PK match not found';
  END IF;

  IF auth.uid() IS NULL OR
     auth.uid() NOT IN (v_match.host_id, v_match.opponent_id) THEN
    RAISE EXCEPTION 'Not authorized'
      USING ERRCODE = '42501';
  END IF;

  FOREACH v_user IN ARRAY
    ARRAY[v_match.host_id, v_match.opponent_id]
  LOOP
    v_count := 0;

    FOR v_result IN
      SELECT host_id, opponent_id, host_score, opponent_score
      FROM public.pk_matches
      WHERE status = 'ended'
        AND ended_at IS NOT NULL
        AND (host_id = v_user OR opponent_id = v_user)
      ORDER BY ended_at DESC, id DESC
    LOOP
      IF
        (v_result.host_id = v_user AND
         v_result.host_score > v_result.opponent_score)
        OR
        (v_result.opponent_id = v_user AND
         v_result.opponent_score > v_result.host_score)
      THEN
        v_count := v_count + 1;
      ELSE
        EXIT;
      END IF;
    END LOOP;

    IF v_user = v_match.host_id THEN
      v_host := v_count;
    ELSE
      v_opponent := v_count;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'host_win_streak', v_host,
    'opponent_win_streak', v_opponent
  );
END;
$$;


--
-- Name: get_remote_gift_catalog(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_remote_gift_catalog() RETURNS TABLE(gift_id text, display_name text, category text, rarity text, coin_price integer, thumbnail_url text, animation_url text, audio_url text, duration_ms integer, display_order integer, asset_version integer)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
    SELECT
        g.gift_id,
        g.display_name,
        g.category,
        g.rarity,
        g.coin_price,
        g.thumbnail_url,
        g.animation_url,
        g.audio_url,
        g.duration_ms,
        g.display_order,
        g.asset_version
    FROM public.gift_catalog g
    WHERE auth.uid() IS NOT NULL
      AND g.asset_source = 'remote'
      AND g.enabled = true
      AND g.sendable = true
      AND g.asset_ready = true
      AND g.thumbnail_url IS NOT NULL
      AND g.animation_url IS NOT NULL
    ORDER BY g.display_order, g.gift_id;
$$;


--
-- Name: get_rewarded_ad_reconciliation_queue(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_rewarded_ad_reconciliation_queue(p_limit integer DEFAULT 50) RETURNS TABLE(callback_id uuid, session_id uuid, user_id uuid, reward_coins integer, processing_attempts integer, last_error text, received_at timestamp with time zone, recovery_until timestamp with time zone, reconciliation_reason text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT
        c.id,
        s.id,
        s.user_id,
        s.reward_coins,
        c.processing_attempts,
        c.last_error,
        c.received_at,
        s.recovery_until,
        CASE
            WHEN c.processing_attempts >= 10
                THEN 'retry_limit_reached'
            WHEN s.recovery_until <= now()
                THEN 'recovery_window_closed'
            ELSE 'session_not_eligible'
        END
    FROM public.rewarded_ad_provider_callbacks c
    JOIN public.rewarded_ad_sessions s
        ON s.id = c.session_id
    WHERE c.processing_status IN ('pending', 'failed')
      AND NOT EXISTS (
          SELECT 1
          FROM public.rewarded_ad_transactions t
          WHERE t.session_id = s.id
      )
      AND (
          c.processing_attempts >= 10
          OR s.recovery_until <= now()
          OR s.status NOT IN ('pending', 'verified', 'expired')
      )
    ORDER BY c.received_at, c.id
    LIMIT LEAST(
        GREATEST(COALESCE(p_limit, 50), 1),
        100
    );
$$;


--
-- Name: get_solo_live_summary(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_solo_live_summary(p_room_name text) RETURNS TABLE(room_status text, duration_seconds bigint, total_unique_viewers bigint, total_received_coins bigint, my_sent_coins bigint)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT
    lr.status,
    GREATEST(
      0,
      EXTRACT(EPOCH FROM (
        COALESCE(lr.ended_at, now()) - lr.created_at
      ))::bigint
    ),
    (
      SELECT COUNT(*)
      FROM public.live_session_viewers AS v
      WHERE v.room_id = lr.id
    ),
    (
      SELECT COALESCE(SUM(gt.total_coin_cost), 0)::bigint
      FROM public.gift_transactions AS gt
      WHERE gt.room_id = lr.room_name
        AND gt.recipient_id = lr.host_id
        AND gt.status = 'completed'
    ),
    (
      SELECT COALESCE(SUM(gt.total_coin_cost), 0)::bigint
      FROM public.gift_transactions AS gt
      WHERE gt.room_id = lr.room_name
        AND gt.sender_id = auth.uid()
        AND gt.status = 'completed'
    )
  FROM public.live_rooms AS lr
  WHERE lr.room_name = p_room_name
    AND auth.uid() IS NOT NULL
    AND (
      lr.host_id = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.live_session_viewers AS v
        WHERE v.room_id = lr.id
          AND v.viewer_id = auth.uid()
      )
    )
  LIMIT 1;
$$;


--
-- Name: get_worldwide_host_ranking(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_worldwide_host_ranking(p_period text DEFAULT 'hourly'::text) RETURNS TABLE(host_id uuid, display_name text, username text, avatar_url text, ranking_points bigint, gifts_received bigint, rank_position bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF p_period NOT IN ('hourly', 'weekly') THEN
        RAISE EXCEPTION 'Invalid ranking period';
    END IF;

    RETURN QUERY
    WITH ranked AS (
        SELECT
            r.host_id,
            r.ranking_points,
            r.gifts_received,
            ROW_NUMBER() OVER (
                ORDER BY r.ranking_points DESC, r.host_id
            ) AS position
        FROM (
            SELECT h.host_id, h.ranking_points, h.gifts_received
            FROM public.host_hourly_ranking h
            WHERE p_period = 'hourly'

            UNION ALL

            SELECT w.host_id, w.ranking_points, w.gifts_received
            FROM public.host_weekly_ranking w
            WHERE p_period = 'weekly'
        ) r
    )
    SELECT
        ranked.host_id,
        COALESCE(p.display_name, 'Live Creator')::text,
        COALESCE(p.username, '')::text,
        p.avatar_url::text,
        ranked.ranking_points,
        ranked.gifts_received,
        ranked.position
    FROM ranked
    LEFT JOIN public.profiles p ON p.id = ranked.host_id
    WHERE ranked.position <= 100
    ORDER BY ranked.position;
END;
$$;


--
-- Name: increment_post_shares(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.increment_post_shares(p_post_id uuid) RETURNS integer
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  update public.posts
  set shares_count = coalesce(shares_count, 0) + 1
  where id = p_post_id
  returning shares_count;
$$;


--
-- Name: increment_post_views(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.increment_post_views(p_post_id uuid) RETURNS integer
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  update public.posts
  set views_count = coalesce(views_count, 0) + 1
  where id = p_post_id
  returning views_count;
$$;


--
-- Name: ingest_verified_rewarded_ad(uuid, uuid, text, text, numeric, text, timestamp with time zone, text, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ingest_verified_rewarded_ad(p_session_id uuid, p_user_id uuid, p_transaction_id text, p_ad_unit text, p_reward_amount numeric, p_reward_item text, p_event_at timestamp with time zone, p_signature_key_id text, p_signature_verified_at timestamp with time zone) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_session public.rewarded_ad_sessions%ROWTYPE;
    v_existing public.rewarded_ad_provider_callbacks%ROWTYPE;
    v_callback_id uuid;
BEGIN
    PERFORM 1
    FROM public.rewarded_ad_settings
    WHERE id = 1
    FOR UPDATE;

    SELECT *
    INTO STRICT v_session
    FROM public.rewarded_ad_sessions
    WHERE id = p_session_id
    FOR UPDATE;

    IF v_session.user_id IS DISTINCT FROM p_user_id THEN
        RAISE EXCEPTION 'Reward user mismatch';
    END IF;

    IF v_session.provider <> 'admob' THEN
        RAISE EXCEPTION 'Provider mismatch';
    END IF;

    IF split_part(v_session.expected_ad_unit_id, '/', 2)
       IS DISTINCT FROM p_ad_unit THEN
        RAISE EXCEPTION 'Advertisement unit mismatch';
    END IF;

    SELECT *
    INTO v_existing
    FROM public.rewarded_ad_provider_callbacks
    WHERE provider = 'admob'
      AND provider_transaction_id = p_transaction_id;

    IF FOUND THEN
        IF v_existing.session_id IS DISTINCT FROM p_session_id THEN
            RAISE EXCEPTION 'Provider transaction mismatch';
        END IF;

        RETURN jsonb_build_object(
            'status', 'already_received',
            'callback_id', v_existing.id
        );
    END IF;

    INSERT INTO public.rewarded_ad_provider_callbacks (
        provider,
        provider_transaction_id,
        session_id,
        ad_unit_id,
        provider_event_at,
        signature_verified_at,
        provider_reward_amount,
        provider_reward_item,
        signature_key_id
    )
    VALUES (
        'admob',
        p_transaction_id,
        p_session_id,
        v_session.expected_ad_unit_id,
        p_event_at,
        p_signature_verified_at,
        p_reward_amount,
        p_reward_item,
        p_signature_key_id
    )
    RETURNING id INTO v_callback_id;

    RETURN jsonb_build_object(
        'status', 'accepted',
        'callback_id', v_callback_id
    );
END;
$$;


--
-- Name: live_social_end_cohost_on_pk_cancel(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.live_social_end_cohost_on_pk_cancel() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  -- A rejected/expired invitation is not a PK cut; nor is a normal PK result.
  IF OLD.status = 'active' AND NEW.status = 'cancelled' THEN
    UPDATE public.live_invites AS i
       SET cohost_ended_at = now()
      FROM public.live_rooms AS r
     WHERE r.id = NEW.room_id
       AND r.room_name = i.room_name
       AND i.inviter_id = NEW.host_id
       AND i.invitee_id = NEW.opponent_id
       AND i.invite_type = 'cohost'
       AND i.status = 'accepted'
       AND i.cohost_ended_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: livexa_admin_finance_reconciliation_v1(timestamp with time zone, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_admin_finance_reconciliation_v1(p_from timestamp with time zone, p_to timestamp with time zone) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.admin_roles a JOIN auth.users u ON u.id=a.user_id WHERE a.user_id=auth.uid() AND a.role='super_admin' AND a.is_active AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until<=now())) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN livexa_finance.reconciliation_v1(p_from,p_to);
END $$;


--
-- Name: livexa_creator_earnings_v1(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_creator_earnings_v1() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_active_user(auth.uid()) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN livexa_finance.balance_v1(auth.uid());
END; $$;


--
-- Name: livexa_eligibility_backend_v1(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_eligibility_backend_v1(p_user_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT livexa_kyc.evaluate_eligibility_v1(p_user_id);
$$;


--
-- Name: livexa_eligibility_status_v1(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_eligibility_status_v1() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_active_user(auth.uid()) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN livexa_kyc.evaluate_eligibility_v1(auth.uid());
END; $$;


--
-- Name: livexa_finance_admin_overview_v1(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_finance_admin_overview_v1(p_user_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_admin() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('policy',(SELECT to_jsonb(p) FROM livexa_finance.earnings_policy p WHERE id=1),'balances',(SELECT jsonb_object_agg(b.bucket,coalesce((SELECT sum(CASE WHEN l.to_bucket=b.bucket THEN l.amount_minor::numeric ELSE 0 END - CASE WHEN l.from_bucket=b.bucket THEN l.amount_minor::numeric ELSE 0 END) FROM livexa_finance.creator_earnings_ledger l WHERE p_user_id IS NULL OR l.creator_id=p_user_id),0)) FROM unnest(ARRAY['pending','available','reserved','withdrawn','reversed']) b(bucket)), 'user_exists',p_user_id IS NULL OR EXISTS(SELECT 1 FROM auth.users WHERE id=p_user_id AND deleted_at IS NULL),'declaration_status', (SELECT status FROM livexa_kyc.declarations WHERE user_id=p_user_id), 'payouts',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id DESC) FROM (SELECT id,user_id,withdrawal_id,provider,amount_minor,status,created_at FROM livexa_finance.payout_transactions WHERE p_user_id IS NULL OR user_id=p_user_id ORDER BY created_at DESC,id DESC LIMIT 50) r),'[]'::jsonb),'withdrawals',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id DESC) FROM (SELECT id,user_id,amount_minor,status,created_at FROM livexa_finance.withdrawal_requests WHERE p_user_id IS NULL OR user_id=p_user_id ORDER BY created_at DESC,id DESC LIMIT 50) r),'[]'::jsonb),'audit',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id DESC) FROM (SELECT a.id,a.request_id AS reference_id,a.action,a.created_at,'withdrawal' AS source FROM livexa_finance.withdrawal_audit a JOIN livexa_finance.withdrawal_requests w ON w.id=a.request_id WHERE p_user_id IS NULL OR w.user_id=p_user_id UNION ALL SELECT a.id,a.payout_id,a.action,a.created_at,'payout' FROM livexa_finance.payout_audit a JOIN livexa_finance.payout_transactions t ON t.id=a.payout_id WHERE p_user_id IS NULL OR t.user_id=p_user_id ORDER BY created_at DESC,id DESC LIMIT 50) r),'[]'::jsonb));
END $$;


--
-- Name: livexa_kyc_admin_audit_v1(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_admin_audit_v1(p_user_id uuid) RETURNS TABLE(id uuid, actor_id uuid, revision integer, action text, reason text, created_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_admin() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT a.id,a.actor_id,a.revision,a.action,a.reason,a.created_at
 FROM livexa_kyc.audit a WHERE a.user_id=p_user_id ORDER BY a.created_at DESC,a.id DESC LIMIT 100;
END; $$;


--
-- Name: livexa_kyc_admin_fixture_access_v1(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_admin_fixture_access_v1(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE f livexa_kyc.document_fixtures%ROWTYPE;
BEGIN
 IF NOT livexa_kyc.is_admin() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO f FROM livexa_kyc.document_fixtures WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR f.status='purged' THEN RAISE EXCEPTION 'Fixture unavailable'; END IF;
 INSERT INTO livexa_kyc.document_fixture_audit(fixture_id,actor_id,action) VALUES(f.id,auth.uid(),'accessed');
 RETURN jsonb_build_object('id',f.id,'kind',f.kind,'content','LIVEXA SYNTHETIC TEST FIXTURE - NOT AN IDENTITY DOCUMENT','identity_verified',false);
END $$;


--
-- Name: livexa_kyc_admin_fixture_audit_v1(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_admin_fixture_audit_v1(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_admin() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.created_at DESC) FROM (SELECT * FROM livexa_kyc.document_fixture_audit WHERE fixture_id=p_id ORDER BY created_at DESC LIMIT 100) a),'[]'::jsonb);
END $$;


--
-- Name: livexa_kyc_admin_fixture_review_v1(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_admin_fixture_review_v1(p_id uuid, p_decision text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE f livexa_kyc.document_fixtures%ROWTYPE; d livexa_kyc.declarations%ROWTYPE;
BEGIN
 IF NOT livexa_kyc.is_admin() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 IF p_decision IS NULL OR p_decision NOT IN ('reviewed','rejected','purged') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 SELECT * INTO f FROM livexa_kyc.document_fixtures WHERE id=p_id;
 IF NOT FOUND OR f.user_id=auth.uid() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM livexa_kyc.declarations WHERE user_id=f.user_id FOR UPDATE;
 SELECT * INTO f FROM livexa_kyc.document_fixtures WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR f.status='purged' OR (p_decision<>'purged' AND (f.status<>'pending' OR d.revision IS DISTINCT FROM f.revision OR d.status<>'pending')) THEN RAISE EXCEPTION 'Stale or invalid review'; END IF;
 UPDATE livexa_kyc.document_fixtures SET status=p_decision,updated_at=now() WHERE id=f.id;
 INSERT INTO livexa_kyc.document_fixture_audit(fixture_id,actor_id,action) VALUES(f.id,auth.uid(),p_decision);
END $$;


--
-- Name: livexa_kyc_admin_fixtures_v1(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_admin_fixtures_v1(p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_admin() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.created_at DESC) FROM (SELECT * FROM livexa_kyc.document_fixtures WHERE user_id=p_user_id ORDER BY created_at DESC LIMIT 100) f),'[]'::jsonb);
END $$;


--
-- Name: livexa_kyc_admin_queue_v1(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_admin_queue_v1(p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(user_id uuid, legal_name text, dob date, country text, status text, revision integer, updated_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_admin() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT d.user_id,d.legal_name,d.dob,d.country,d.status,d.revision,d.updated_at FROM livexa_kyc.declarations d ORDER BY d.updated_at DESC,d.user_id LIMIT least(greatest(coalesce(p_limit,50),1),100) OFFSET greatest(coalesce(p_offset,0),0);
END; $$;


--
-- Name: livexa_kyc_admin_review_v1(uuid, integer, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_admin_review_v1(p_user_id uuid, p_revision integer, p_decision text, p_reason text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE v_count integer;
BEGIN
 IF NOT livexa_kyc.is_admin() OR p_user_id=auth.uid() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 IF p_decision IS NULL OR p_decision NOT IN ('review_required','rejected','reviewed') OR p_reason IS NULL OR char_length(btrim(p_reason)) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Invalid review'; END IF;
 UPDATE livexa_kyc.declarations SET status=p_decision,updated_at=now() WHERE user_id=p_user_id AND revision=p_revision AND status='pending' AND (p_decision<>'reviewed' OR dob <= ((now() AT TIME ZONE 'UTC')::date-interval '18 years')::date);
 GET DIAGNOSTICS v_count=ROW_COUNT;
 IF v_count<>1 THEN RAISE EXCEPTION 'Review not eligible or stale'; END IF;
 INSERT INTO livexa_kyc.audit(user_id,actor_id,revision,action,reason) VALUES(p_user_id,auth.uid(),p_revision,p_decision,btrim(p_reason));
 RETURN jsonb_build_object('status',p_decision,'identity_verified',false,'payout_enabled',false);
END; $$;


--
-- Name: livexa_kyc_document_status_v1(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_document_status_v1() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_active_user(auth.uid()) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('uploads_enabled',false,'downloads_enabled',false,'identity_verified',false,'status','not_available');
END; $$;


--
-- Name: livexa_kyc_fixture_list_v1(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_fixture_list_v1() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_active_user(auth.uid()) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(f) - 'user_id' ORDER BY f.created_at DESC) FROM (SELECT * FROM livexa_kyc.document_fixtures WHERE user_id=auth.uid() ORDER BY created_at DESC LIMIT 100) f),'[]'::jsonb);
END $$;


--
-- Name: livexa_kyc_fixture_submit_v1(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_fixture_submit_v1(p_kind text, p_revision integer) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE d livexa_kyc.declarations%ROWTYPE; f livexa_kyc.document_fixtures%ROWTYPE; v_id uuid;
BEGIN
 IF NOT livexa_kyc.is_active_user(auth.uid()) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('national_id_front','national_id_back','passport') THEN RAISE EXCEPTION 'Invalid fixture category'; END IF;
 SELECT * INTO d FROM livexa_kyc.declarations WHERE user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND OR d.revision IS DISTINCT FROM p_revision OR d.status <> 'pending' THEN RAISE EXCEPTION 'Pending current declaration required'; END IF;
 SELECT * INTO f FROM livexa_kyc.document_fixtures WHERE user_id=d.user_id AND revision=d.revision AND kind=p_kind ORDER BY attempt DESC LIMIT 1;
 IF FOUND AND f.status IN ('pending','reviewed') THEN RETURN f.id; END IF;
 IF coalesce(f.attempt,0)>=10 THEN RAISE EXCEPTION 'Synthetic attempt limit reached'; END IF;
 INSERT INTO livexa_kyc.document_fixtures(user_id,revision,kind,attempt) VALUES(d.user_id,d.revision,p_kind,coalesce(f.attempt,0)+1) RETURNING id INTO v_id;
 INSERT INTO livexa_kyc.document_fixture_audit(fixture_id,actor_id,action) VALUES(v_id,auth.uid(),'submitted');
 RETURN v_id;
END $$;


--
-- Name: livexa_kyc_status_v1(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_status_v1() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE v_result jsonb;
BEGIN
 IF NOT livexa_kyc.is_active_user(auth.uid()) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('status',d.status,'revision',d.revision,'declared_adult',d.dob <= ((now() AT TIME ZONE 'UTC')::date-interval '18 years')::date) INTO v_result FROM livexa_kyc.declarations d WHERE d.user_id=auth.uid();
 RETURN coalesce(v_result,jsonb_build_object('status','not_submitted','declared_adult',false)) || jsonb_build_object('identity_verified',false,'payout_enabled',false);
END; $$;


--
-- Name: livexa_kyc_submit_v1(date, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_kyc_submit_v1(p_dob date, p_legal_name text, p_country text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE v_uid uuid:=auth.uid(); v_revision integer; v_today date:=(now() AT TIME ZONE 'UTC')::date;
BEGIN
 IF NOT livexa_kyc.is_active_user(v_uid) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 IF p_dob IS NULL OR p_dob>v_today OR p_dob < (v_today-interval '120 years')::date OR p_legal_name IS NULL OR char_length(btrim(p_legal_name)) NOT BETWEEN 2 AND 150 OR p_country IS NULL OR upper(btrim(p_country)) !~ '^[A-Z]{2}$' THEN RAISE EXCEPTION 'Invalid identity declaration'; END IF;
 INSERT INTO livexa_kyc.declarations AS d(user_id,dob,legal_name,country) VALUES(v_uid,p_dob,btrim(p_legal_name),upper(btrim(p_country)))
 ON CONFLICT(user_id) DO UPDATE SET dob=EXCLUDED.dob,legal_name=EXCLUDED.legal_name,country=EXCLUDED.country,status='pending',revision=d.revision+1,updated_at=now() WHERE d.status IN ('review_required','rejected') RETURNING revision INTO v_revision;
 IF NOT FOUND THEN RAISE EXCEPTION 'Existing declaration is locked'; END IF;
 INSERT INTO livexa_kyc.audit(user_id,actor_id,revision,action) VALUES(v_uid,v_uid,v_revision,'submitted');
 RETURN jsonb_build_object('status','pending','revision',v_revision,'declared_adult',p_dob <= (v_today-interval '18 years')::date,'identity_verified',false,'payout_enabled',false);
END; $_$;


--
-- Name: livexa_mark_story_viewed(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_mark_story_viewed(p_story_id uuid) RETURNS void
    LANGUAGE sql
    SET search_path TO ''
    AS $$
 INSERT INTO public.livexa_story_views(story_id,viewer_id)
 VALUES(p_story_id,auth.uid()) ON CONFLICT(story_id,viewer_id) DO NOTHING;
$$;


--
-- Name: livexa_payout_admin_status_v1(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_payout_admin_status_v1() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_admin() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('enabled',false,'providers',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.provider) FROM livexa_finance.payout_providers p),'[]'::jsonb),'reconciliation_required',(SELECT count(*) FROM livexa_finance.payout_transactions WHERE status='reconciliation_required'),'transactions',(SELECT count(*) FROM livexa_finance.payout_transactions));
END; $$;


--
-- Name: livexa_payout_status_v1(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_payout_status_v1() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_active_user(auth.uid()) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('enabled',false,'reason','payouts_disabled','providers',coalesce((SELECT jsonb_agg(jsonb_build_object('provider',provider,'enabled',enabled) ORDER BY provider) FROM livexa_finance.payout_providers),'[]'::jsonb),'transactions',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id DESC) FROM (SELECT id,withdrawal_id,provider,amount_minor,currency,status,created_at FROM livexa_finance.payout_transactions WHERE user_id=auth.uid() ORDER BY created_at DESC,id DESC LIMIT 50) r),'[]'::jsonb));
END; $$;


--
-- Name: livexa_publish_photo_post(text[], text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_publish_photo_post(p_paths text[], p_caption text DEFAULT ''::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE u uuid := auth.uid(); pid uuid; n integer; path text;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 n := cardinality(p_paths);
 IF n IS NULL OR n NOT BETWEEN 1 AND 35 OR array_ndims(p_paths) <> 1 THEN
 RAISE EXCEPTION 'Select 1 to 35 photos'; END IF;
 IF EXISTS (SELECT 1 FROM unnest(p_paths) x WHERE x IS NULL)
 OR (SELECT count(DISTINCT x) FROM unnest(p_paths) x) <> n THEN
 RAISE EXCEPTION 'Invalid or duplicate photo paths'; END IF;
 FOREACH path IN ARRAY p_paths LOOP
 IF split_part(path,'/',1) <> u::text OR NOT EXISTS (
 SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'livexa-photo-posts' AND o.name = path
 ) THEN RAISE EXCEPTION 'Photo unavailable'; END IF;
 END LOOP;
 INSERT INTO public.livexa_photo_posts(user_id,caption) VALUES(u,coalesce(p_caption,'')) RETURNING id INTO pid;
 INSERT INTO public.livexa_photo_post_items(post_id,position,object_path)
 SELECT pid,(ord-1)::integer,x FROM unnest(p_paths) WITH ORDINALITY t(x,ord);
 RETURN pid;
END $$;


--
-- Name: livexa_publish_story(text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_publish_story(p_path text, p_media_type text, p_caption text DEFAULT ''::text, p_audience text DEFAULT 'followers'::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE u uuid := auth.uid(); sid uuid;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_path IS NULL OR split_part(p_path,'/',1) <> u::text OR NOT EXISTS (
 SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'livexa-stories' AND o.name = p_path
 ) THEN RAISE EXCEPTION 'Story media unavailable'; END IF;
 IF NOT coalesce((p_media_type = 'video' AND lower(storage.extension(p_path)) = 'mp4')
 OR (p_media_type = 'photo' AND lower(storage.extension(p_path)) IN ('jpg','jpeg','png','webp')),false)
 THEN RAISE EXCEPTION 'Invalid story media type'; END IF;
 INSERT INTO public.livexa_stories(user_id,media_type,object_path,caption,audience)
 VALUES(u,p_media_type,p_path,coalesce(p_caption,''),p_audience) RETURNING id INTO sid;
 RETURN sid;
END $$;


--
-- Name: livexa_withdrawal_admin_queue_v1(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_withdrawal_admin_queue_v1(p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, user_id uuid, amount_minor bigint, currency text, status text, created_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_admin() THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT r.id,r.user_id,r.amount_minor,r.currency,r.status,r.created_at FROM livexa_finance.withdrawal_requests r ORDER BY r.created_at DESC,r.id DESC LIMIT least(greatest(coalesce(p_limit,50),1),100) OFFSET greatest(coalesce(p_offset,0),0);
END; $$;


--
-- Name: livexa_withdrawal_request_v1(bigint, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_withdrawal_request_v1(p_amount_minor bigint, p_idempotency_key uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_active_user(auth.uid()) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 IF p_amount_minor IS NULL OR p_amount_minor<=0 OR p_idempotency_key IS NULL THEN RAISE EXCEPTION 'Invalid withdrawal request' USING ERRCODE='22023'; END IF;
 RAISE EXCEPTION 'Withdrawals disabled' USING ERRCODE='42501';
END; $$;


--
-- Name: livexa_withdrawal_status_v1(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.livexa_withdrawal_status_v1() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT livexa_kyc.is_active_user(auth.uid()) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('enabled',false,'reason','withdrawals_disabled','currency','USD','unit','minor','earnings',livexa_finance.balance_v1(auth.uid()),'requests',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id DESC) FROM (SELECT id,amount_minor,currency,status,created_at,updated_at FROM livexa_finance.withdrawal_requests WHERE user_id=auth.uid() ORDER BY created_at DESC,id DESC LIMIT 50) r),'[]'::jsonb));
END; $$;


--
-- Name: lock_rewarded_ad_callback_ingestion(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lock_rewarded_ad_callback_ingestion() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    PERFORM 1
    FROM public.rewarded_ad_settings
    WHERE id = 1
    FOR UPDATE;

    RETURN NULL;
END;
$$;


--
-- Name: log_admin_gift_changes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.log_admin_gift_changes() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_admin_id uuid := auth.uid();
    v_action text;
    v_previous jsonb;
BEGIN
    IF v_admin_id IS NULL OR NOT EXISTS (
        SELECT 1
        FROM public.admin_roles
        WHERE user_id = v_admin_id
          AND role = 'super_admin'
          AND is_active = true
    ) THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        v_action := 'create_draft';
        v_previous := NULL;
    ELSE
        v_previous := to_jsonb(OLD);

        IF OLD.enabled = false
           AND OLD.asset_ready = false
           AND NEW.enabled = true
           AND NEW.asset_ready = true THEN
            v_action := 'publish';

        ELSIF OLD.enabled IS DISTINCT FROM NEW.enabled THEN
            v_action := CASE
                WHEN NEW.enabled THEN 'enable'
                ELSE 'disable'
            END;

        ELSIF OLD.asset_version IS DISTINCT FROM NEW.asset_version
           OR OLD.thumbnail_url IS DISTINCT FROM NEW.thumbnail_url
           OR OLD.animation_url IS DISTINCT FROM NEW.animation_url
           OR OLD.audio_url IS DISTINCT FROM NEW.audio_url
           OR OLD.animation_config_url IS DISTINCT FROM NEW.animation_config_url THEN
            v_action := 'replace_assets';

        ELSIF OLD.coin_price IS DISTINCT FROM NEW.coin_price THEN
            v_action := 'update_price';

        ELSE
            v_action := 'update_metadata';
        END IF;
    END IF;

    INSERT INTO public.admin_gift_audit_logs (
        admin_user_id,
        gift_id,
        action,
        previous_state,
        new_state
    )
    VALUES (
        v_admin_id,
        NEW.gift_id,
        v_action,
        v_previous,
        to_jsonb(NEW)
    );

    RETURN NEW;
END;
$$;


--
-- Name: pk_apply_verified_gift(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pk_apply_verified_gift() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status <> 'completed' OR NEW.room_id IS NULL THEN RETURN NEW; END IF;
  v_base := public.pk_gift_base_points(NEW.gift_id, NEW.quantity);
    IF v_base <= 0 THEN
      v_base := NEW.total_coin_cost;
    END IF;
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
END;
$$;


--
-- Name: pk_award_verified_double_tap(text, uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pk_award_verified_double_tap(p_room_name text, p_actor_id uuid, p_request_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_match public.pk_matches%ROWTYPE;
  v_room public.live_rooms%ROWTYPE;
  v_now timestamptz;
  v_inserted integer;
BEGIN
  IF p_room_name IS NULL
     OR p_actor_id IS NULL
     OR p_request_id IS NULL THEN
    RAISE EXCEPTION 'Missing Double Tap parameters';
  END IF;

  SELECT *
  INTO v_room
  FROM public.live_rooms
  WHERE room_name = p_room_name
    AND status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active LIVE room not found';
  END IF;

  SELECT *
  INTO STRICT v_match
  FROM public.pk_matches
  WHERE room_id = v_room.id
    AND status = 'active'
  FOR UPDATE;

  v_now := clock_timestamp();

  IF v_match.started_at IS NULL
     OR v_now < v_match.started_at
     OR v_now >= v_match.started_at + interval '4 minutes' THEN
    RAISE EXCEPTION 'PK match is not in scoring window';
  END IF;

  IF v_room.host_id <> v_match.host_id
     AND v_room.host_id <> v_match.opponent_id THEN
    RAISE EXCEPTION 'LIVE host is not a PK participant';
  END IF;

  INSERT INTO public.pk_double_tap_ledger (
    request_id,
    match_id,
    actor_id,
    recipient_id,
    points
  )
  VALUES (
    p_request_id,
    v_match.id,
    p_actor_id,
    v_room.host_id,
    3
  )
  ON CONFLICT (request_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted = 1 THEN
    UPDATE public.pk_matches
    SET
      host_score = host_score +
        CASE WHEN host_id = v_room.host_id THEN 3 ELSE 0 END,
      opponent_score = opponent_score +
        CASE WHEN opponent_id = v_room.host_id THEN 3 ELSE 0 END
    WHERE id = v_match.id;
  END IF;

  RETURN jsonb_build_object(
    'match_id', v_match.id,
    'recipient_id', v_room.host_id,
    'points_awarded', CASE WHEN v_inserted = 1 THEN 3 ELSE 0 END,
    'duplicate', v_inserted = 0
  );
END;
$$;


--
-- Name: pk_award_verified_double_tap_v2(text, text, uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pk_award_verified_double_tap_v2(p_stream_room_name text, p_origin_room_name text, p_actor_id uuid, p_request_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_origin public.live_rooms%ROWTYPE;
  v_match public.pk_matches%ROWTYPE;
  v_now timestamptz;
  v_inserted integer;
BEGIN
  IF p_stream_room_name IS NULL
     OR p_origin_room_name IS NULL
     OR p_actor_id IS NULL
     OR p_request_id IS NULL THEN
    RAISE EXCEPTION 'Missing Double Tap parameters';
  END IF;

  SELECT * INTO v_origin
  FROM public.live_rooms
  WHERE room_name = p_origin_room_name
    AND status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Origin LIVE room unavailable';
  END IF;

  SELECT pm.* INTO STRICT v_match
  FROM public.pk_matches pm
  JOIN public.live_rooms lr ON lr.id = pm.room_id
  WHERE lr.room_name = p_stream_room_name
    AND lr.status = 'active'
    AND pm.status = 'active'
    AND v_origin.host_id IN (pm.host_id, pm.opponent_id)
  FOR UPDATE OF pm;

  v_now := clock_timestamp();

  IF v_match.started_at IS NULL
     OR v_now < v_match.started_at
     OR v_now >= v_match.started_at + interval '4 minutes' THEN
    RAISE EXCEPTION 'PK scoring window closed';
  END IF;

  INSERT INTO public.pk_double_tap_ledger (
    request_id, match_id, actor_id, recipient_id, points
  )
  VALUES (
    p_request_id, v_match.id, p_actor_id, v_origin.host_id, 3
  )
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted = 1 THEN
    UPDATE public.pk_matches
    SET
      host_score = host_score +
        CASE WHEN host_id = v_origin.host_id THEN 3 ELSE 0 END,
      opponent_score = opponent_score +
        CASE WHEN opponent_id = v_origin.host_id THEN 3 ELSE 0 END
    WHERE id = v_match.id;
  END IF;

  RETURN jsonb_build_object(
    'match_id', v_match.id,
    'recipient_id', v_origin.host_id,
    'points_awarded', CASE WHEN v_inserted = 1 THEN 3 ELSE 0 END,
    'duplicate', v_inserted = 0
  );
END;
$$;


--
-- Name: pk_bind_opponent_live_room(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pk_bind_opponent_live_room(p_match_id uuid, p_room_name text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_match public.pk_matches%ROWTYPE;
  v_room public.live_rooms%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Login required'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_match
  FROM public.pk_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_match.opponent_id <> auth.uid()
     OR v_match.status NOT IN ('pending', 'active') THEN
    RAISE EXCEPTION 'Unauthorized PK room binding'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_room
  FROM public.live_rooms
  WHERE room_name = p_room_name
    AND host_id = auth.uid()
    AND status = 'active';

  IF NOT FOUND
     OR v_room.id = v_match.room_id THEN
    RAISE EXCEPTION 'Invalid original Solo LIVE room';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.live_rooms host_room
    JOIN public.live_invites invite
      ON invite.room_name = host_room.room_name
    WHERE host_room.id = v_match.room_id
      AND host_room.host_id = v_match.host_id
      AND host_room.status = 'active'
      AND invite.inviter_id = v_match.host_id
      AND invite.invitee_id = v_match.opponent_id
      AND invite.invite_type = 'cohost'
      AND invite.status = 'accepted'
      AND invite.cohost_ended_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Active Co-host session not verified';
  END IF;

  IF v_match.opponent_live_room_id IS NOT NULL
     AND v_match.opponent_live_room_id <> v_room.id THEN
    RAISE EXCEPTION 'Opponent LIVE room already bound';
  END IF;

  UPDATE public.pk_matches
  SET opponent_live_room_id = v_room.id
  WHERE id = p_match_id
    AND opponent_live_room_id IS NULL;

  RETURN true;
END;
$$;


--
-- Name: pk_cancel_active_match(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pk_cancel_active_match(p_match_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_match public.pk_matches%ROWTYPE;
  v_user_id uuid := (SELECT auth.uid());
  v_now timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_match_id IS NULL THEN
    RAISE EXCEPTION 'Match ID required';
  END IF;

  SELECT *
  INTO v_match
  FROM public.pk_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PK match not found';
  END IF;

  IF v_user_id NOT IN (v_match.host_id, v_match.opponent_id) THEN
    RAISE EXCEPTION 'Not authorized to cancel this PK';
  END IF;

  IF v_match.status <> 'active' THEN
    RAISE EXCEPTION 'PK match is not active';
  END IF;

  v_now := clock_timestamp();

  IF v_match.started_at IS NULL
     OR v_now >= v_match.started_at + INTERVAL '4 minutes' THEN
    RAISE EXCEPTION 'PK match must be settled, not cancelled';
  END IF;

  UPDATE public.pk_matches
  SET
    status = 'cancelled',
    ended_at = v_now
  WHERE id = p_match_id;

  RETURN jsonb_build_object(
    'match_id', p_match_id,
    'status', 'cancelled',
    'cancelled_by', v_user_id,
    'ended_at', v_now
  );
END;
$$;


--
-- Name: pk_disconnect_cohost(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pk_disconnect_cohost(p_invite_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_invite public.live_invites%ROWTYPE;
  v_user_id uuid := (SELECT auth.uid());
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF p_invite_id IS NULL THEN
    RAISE EXCEPTION 'Co-host invitation ID required';
  END IF;

  SELECT *
  INTO v_invite
  FROM public.live_invites
  WHERE id = p_invite_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Co-host session not found';
  END IF;

  IF v_user_id NOT IN (
    v_invite.inviter_id,
    v_invite.invitee_id
  ) THEN
    RAISE EXCEPTION 'Not authorized to disconnect Co-host'
      USING ERRCODE = '42501';
  END IF;

  IF v_invite.invite_type <> 'cohost'
     OR v_invite.status <> 'accepted' THEN
    RAISE EXCEPTION 'No accepted Co-host session';
  END IF;

  IF v_invite.cohost_ended_at IS NOT NULL THEN
    RETURN true;
  END IF;

  UPDATE public.live_invites
  SET cohost_ended_at = now()
  WHERE id = p_invite_id
    AND cohost_ended_at IS NULL;

  RETURN true;
END;
$$;


--
-- Name: pk_finish_match_if_due(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pk_finish_match_if_due(p_match_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE v_match public.pk_matches%ROWTYPE;
BEGIN
  SELECT * INTO v_match FROM public.pk_matches WHERE id=p_match_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Match not found'; END IF;
  IF auth.uid() IS NULL OR auth.uid() NOT IN (v_match.host_id,v_match.opponent_id) THEN
    RAISE EXCEPTION 'Not authorized to finish match' USING ERRCODE='42501';
  END IF;
  IF v_match.status = 'active' THEN
    IF v_match.started_at IS NULL THEN
      RAISE EXCEPTION 'Active match has no start time';
    END IF;
    IF clock_timestamp() < v_match.started_at + interval '4 minutes' THEN
      RAISE EXCEPTION 'Match has not finished yet';
    END IF;
    UPDATE public.pk_matches SET status='ended', ended_at=clock_timestamp()
      WHERE id=p_match_id AND status='active';
  ELSIF v_match.status <> 'ended' THEN
    RAISE EXCEPTION 'Match cannot be finished from current state';
  END IF;
  RETURN public.get_pk_gift_state(p_match_id);
END;
$$;


--
-- Name: pk_gift_base_points(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pk_gift_base_points(p_gift_id text, p_quantity integer) RETURNS bigint
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
 SELECT (
   CASE p_gift_id
     WHEN 'rose' THEN 1
     WHEN 'astronaut' THEN 1500
     WHEN 'white-snow-lion' THEN 34000
     WHEN 'legend-lion' THEN 30000
     WHEN 'legend-black-tiger' THEN 20000
     WHEN 'legend-cosmic-kingdom' THEN 15000
     WHEN 'legend-jungle-kingdom' THEN 18000
     WHEN 'legend-desert-falcon' THEN 10000
     WHEN 'legend-royal-car' THEN 7000
     WHEN 'legend-luxury-yacht' THEN 6000
     ELSE 0
   END
 )::bigint * p_quantity;
$$;


--
-- Name: process_verified_rewarded_ad(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.process_verified_rewarded_ad(p_callback_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_callback public.rewarded_ad_provider_callbacks%ROWTYPE;
    v_session public.rewarded_ad_sessions%ROWTYPE;
    v_balance bigint;
BEGIN
    PERFORM 1
    FROM public.rewarded_ad_settings
    WHERE id = 1
    FOR UPDATE;

    SELECT *
    INTO STRICT v_callback
    FROM public.rewarded_ad_provider_callbacks
    WHERE id = p_callback_id
    FOR UPDATE;

    IF v_callback.processing_status = 'processed' THEN
        RETURN jsonb_build_object(
            'status', 'already_processed'
        );
    END IF;

    IF v_callback.processing_status NOT IN (
        'pending', 'failed'
    ) THEN
        RAISE EXCEPTION 'Callback not eligible';
    END IF;

    SELECT *
    INTO STRICT v_session
    FROM public.rewarded_ad_sessions
    WHERE id = v_callback.session_id
    FOR UPDATE;

    IF v_session.status NOT IN (
        'pending', 'verified', 'expired'
    ) THEN
        RAISE EXCEPTION 'Session not eligible';
    END IF;

    IF clock_timestamp() >= v_session.recovery_until
       AND v_callback.accepted_at IS NULL
    THEN
        RAISE EXCEPTION 'Reward recovery window closed';
    END IF;

    IF v_callback.provider <> v_session.provider THEN
        RAISE EXCEPTION 'Provider mismatch';
    END IF;

    IF v_callback.ad_unit_id <>
       v_session.expected_ad_unit_id THEN
        RAISE EXCEPTION 'Advertisement unit mismatch';
    END IF;

    IF v_callback.provider_event_at < v_session.created_at
       OR v_callback.provider_event_at > v_session.expires_at
       OR v_callback.provider_event_at > now()
    THEN
        RAISE EXCEPTION 'Invalid advertisement event time';
    END IF;

    IF v_session.provider_transaction_id IS NOT NULL
       AND v_session.provider_transaction_id <>
           v_callback.provider_transaction_id
    THEN
        RAISE EXCEPTION 'Provider transaction mismatch';
    END IF;

    INSERT INTO public.rewarded_ad_transactions (
        session_id,
        user_id,
        provider,
        provider_transaction_id,
        reward_coins,
        placement
    )
    VALUES (
        v_session.id,
        v_session.user_id,
        v_session.provider,
        v_callback.provider_transaction_id,
        v_session.reward_coins,
        v_session.placement
    );

    INSERT INTO public.reward_coin_wallets AS w (
        user_id,
        balance_coins,
        lifetime_earned_coins
    )
    VALUES (
        v_session.user_id,
        v_session.reward_coins,
        v_session.reward_coins
    )
    ON CONFLICT (user_id)
    DO UPDATE SET
        balance_coins =
            w.balance_coins + EXCLUDED.balance_coins,
        lifetime_earned_coins =
            w.lifetime_earned_coins +
            EXCLUDED.lifetime_earned_coins,
        updated_at = now()
    RETURNING balance_coins INTO v_balance;

    UPDATE public.rewarded_ad_sessions
    SET status = 'rewarded',
        provider_transaction_id =
            v_callback.provider_transaction_id,
        verified_at = v_callback.signature_verified_at,
        rewarded_at = now()
    WHERE id = v_session.id;

    UPDATE public.rewarded_ad_provider_callbacks
    SET processing_status = 'processed',
        processing_attempts = processing_attempts + 1,
        processed_at = now(),
        last_error = NULL
    WHERE id = v_callback.id;

    RETURN jsonb_build_object(
        'status', 'rewarded',
        'session_id', v_session.id,
        'reward_coins', v_session.reward_coins,
        'balance_coins', v_balance
    );
END;
$$;


--
-- Name: protect_live_invite_fields(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.protect_live_invite_fields() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.room_name IS DISTINCT FROM OLD.room_name
     OR NEW.inviter_id IS DISTINCT FROM OLD.inviter_id
     OR NEW.invitee_id IS DISTINCT FROM OLD.invitee_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.invite_type IS DISTINCT FROM OLD.invite_type
  THEN
    RAISE EXCEPTION 'Invitation identity and room cannot be changed';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (
      (OLD.status = 'pending'
        AND NEW.status IN ('accepted', 'rejected'))
      OR
      (OLD.status = 'accepted'
        AND NEW.status = 'revoked'
        AND OLD.invite_type = 'multi_guest')
    ) THEN
      RAISE EXCEPTION 'Invalid invitation status transition';
    END IF;

    NEW.responded_at := now();
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: record_gifter_level_snapshot(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_gifter_level_snapshot() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_lifetime_after bigint;
BEGIN
    IF NEW.status <> 'completed'
       OR NEW.total_coin_cost <= 0
       OR NEW.room_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT gw.lifetime_spent_gift_coins
    INTO v_lifetime_after
    FROM public.gift_wallets gw
    WHERE gw.user_id = NEW.sender_id;

    IF v_lifetime_after IS NULL
       OR v_lifetime_after < NEW.total_coin_cost THEN
        RAISE EXCEPTION 'Invalid gifter lifetime snapshot';
    END IF;

    INSERT INTO public.gifter_level_transaction_snapshots (
        transaction_id,
        sender_id,
        room_name,
        coins_before,
        coins_after
    )
    VALUES (
        NEW.transaction_id,
        NEW.sender_id,
        NEW.room_id,
        v_lifetime_after - NEW.total_coin_cost,
        v_lifetime_after
    );

    RETURN NEW;
END;
$$;


--
-- Name: record_live_viewer_join(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_live_viewer_join(p_room_name text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_viewer_id uuid := auth.uid();
  v_room_id uuid;
BEGIN
  IF v_viewer_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT lr.id INTO v_room_id
  FROM public.live_rooms AS lr
  WHERE lr.room_name = p_room_name
    AND lr.status = 'active'
    AND lr.host_id <> v_viewer_id
  LIMIT 1;

  IF v_room_id IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO public.live_session_viewers (room_id, viewer_id)
  VALUES (v_room_id, v_viewer_id)
  ON CONFLICT (room_id, viewer_id) DO NOTHING;

  RETURN true;
END;
$$;


--
-- Name: record_multi_guest_gift_points(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_multi_guest_gift_points() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_room_id uuid;
BEGIN
  IF NEW.status <> 'completed' THEN
    RETURN NEW;
  END IF;

  SELECT lr.id INTO v_room_id
  FROM public.live_rooms lr
  JOIN public.live_audio_guest_seats s
    ON s.room_id = lr.id
   AND s.guest_user_id = NEW.recipient_id
  WHERE lr.room_name = NEW.room_id
    AND lr.mode = 'multiGuest'
    AND lr.status = 'active'
    AND lr.ended_at IS NULL
    AND s.created_at <= NEW.created_at
  LIMIT 1;

  IF v_room_id IS NOT NULL THEN
    INSERT INTO public.multi_guest_gift_points_ledger (
      transaction_id,
      room_id,
      guest_user_id,
      points
    )
    VALUES (
      NEW.transaction_id,
      v_room_id,
      NEW.recipient_id,
      NEW.total_coin_cost
    )
    ON CONFLICT (transaction_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: record_verified_gallery_gift(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_verified_gallery_gift() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_week_start date;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status <> 'completed' THEN
      DELETE FROM public.live_gallery_weekly_events
      WHERE transaction_id = NEW.transaction_id;
      RETURN NEW;
    END IF;
  END IF;

  IF NEW.status <> 'completed'
     OR NEW.sender_id IS NULL
     OR NEW.recipient_id IS NULL
     OR NEW.quantity <= 0
     OR NEW.created_at IS NULL
     OR NOT EXISTS (
       SELECT 1
       FROM public.live_gallery_gifts
       WHERE gift_id = NEW.gift_id
     )
  THEN
    RETURN NEW;
  END IF;

  v_week_start :=
    date_trunc('week', NEW.created_at AT TIME ZONE 'UTC')::date;

  INSERT INTO public.live_gallery_weekly_events (
    transaction_id,
    recipient_id,
    sender_id,
    gift_id,
    quantity,
    week_start
  )
  VALUES (
    NEW.transaction_id,
    NEW.recipient_id,
    NEW.sender_id,
    NEW.gift_id,
    NEW.quantity,
    v_week_start
  )
  ON CONFLICT (transaction_id) DO NOTHING;

  RETURN NEW;
END;
$$;


--
-- Name: register_solo_premium_entrance(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_solo_premium_entrance(p_room_name text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_viewer uuid := auth.uid();
    v_room uuid;
    v_level smallint;
    v_event uuid;
BEGIN
    IF v_viewer IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT lr.id INTO v_room
    FROM public.live_rooms lr
    JOIN public.live_session_viewers lsv
      ON lsv.room_id = lr.id
     AND lsv.viewer_id = v_viewer
    WHERE lr.room_name = p_room_name
      AND lr.status = 'active'
      AND lr.ended_at IS NULL
      AND lr.mode IN ('solo', 'multiGuest')
      AND lr.host_id <> v_viewer
    LIMIT 1;

    IF v_room IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT t.level INTO v_level
    FROM public.gifter_level_thresholds t
    WHERE t.min_lifetime_coins <= COALESCE((
        SELECT gw.lifetime_spent_gift_coins
        FROM public.gift_wallets gw
        WHERE gw.user_id = v_viewer
    ), 0)
    ORDER BY t.min_lifetime_coins DESC
    LIMIT 1;

    IF v_level IS NULL OR v_level < 25 THEN
        RETURN NULL;
    END IF;

    -- Serialize registration for this viewer and room.
    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            v_room::text || ':' || v_viewer::text, 0
        )
    );

    SELECT e.id INTO v_event
    FROM public.solo_live_entrance_events e
    WHERE e.room_id = v_room
      AND e.viewer_id = v_viewer
      AND e.created_at > now() - interval '30 seconds'
    ORDER BY e.created_at DESC
    LIMIT 1;

    IF v_event IS NOT NULL THEN
        RETURN v_event;
    END IF;

    INSERT INTO public.solo_live_entrance_events (
        room_id, viewer_id
    )
    VALUES (v_room, v_viewer)
    RETURNING id INTO v_event;

    RETURN v_event;
END;
$$;


--
-- Name: reject_pk_match(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reject_pk_match(p_match_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_updated integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;

  UPDATE public.pk_matches m
  SET status = 'cancelled'
  WHERE m.id = p_match_id AND m.status = 'pending'
    AND m.initiator_id IS NOT NULL
    AND m.initiator_id <> auth.uid()
    AND auth.uid() IN (m.host_id, m.opponent_id)
    AND m.invitation_expires_at > now();

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;


--
-- Name: request_connected_pk_match(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_connected_pk_match(p_room_name text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_room_id uuid;
  v_host_id uuid;
  v_guest_id uuid;
  v_recipient uuid;
  v_match record;
  v_id uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Login required';
  END IF;

  SELECT r.id, r.host_id INTO v_room_id, v_host_id
  FROM public.live_rooms r
  WHERE r.room_name = p_room_name AND r.status = 'active'
    AND r.ended_at IS NULL
  FOR UPDATE;

  IF v_room_id IS NULL THEN
    RAISE EXCEPTION 'Active Co-host room not found';
  END IF;

  SELECT i.invitee_id INTO v_guest_id
  FROM public.live_invites i
  WHERE i.room_name = p_room_name
    AND i.inviter_id = v_host_id
    AND i.invite_type = 'cohost'
    AND i.status = 'accepted' AND i.cohost_ended_at IS NULL
  ORDER BY i.responded_at DESC NULLS LAST
  LIMIT 1;

  IF v_guest_id IS NULL OR v_guest_id = v_host_id OR
     v_caller NOT IN (v_host_id, v_guest_id) THEN
    RAISE EXCEPTION 'Verified Co-host connection required';
  END IF;

  v_recipient := CASE WHEN v_caller = v_host_id THEN v_guest_id ELSE v_host_id END;

  -- Expire ONLY obsolete pending invites in this exact LIVE room.
  -- Never mutate active or completed PK matches.
  UPDATE public.pk_matches m
    SET status = 'cancelled'
  WHERE m.room_id = v_room_id AND m.status = 'pending'
    AND (
      (m.invitation_expires_at IS NOT NULL AND m.invitation_expires_at <= now())
      OR (m.invitation_expires_at IS NULL AND m.created_at < now() - interval '30 seconds')
    );

  SELECT m.id, m.status, m.initiator_id INTO v_match
  FROM public.pk_matches m
  WHERE m.room_id = v_room_id AND m.status IN ('pending', 'active')
  ORDER BY m.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    IF v_match.status = 'active' THEN
      RETURN jsonb_build_object('outcome', 'active', 'matchId', v_match.id,
        'roomId', v_room_id, 'hostId', v_host_id, 'recipientId', v_recipient);
    END IF;

    IF COALESCE(v_match.initiator_id, v_host_id) = v_caller THEN
      RETURN jsonb_build_object('outcome', 'outgoing_pending', 'matchId', v_match.id,
        'roomId', v_room_id, 'hostId', v_host_id, 'recipientId', v_recipient);
    END IF;

    RETURN jsonb_build_object('outcome', 'incoming_pending', 'matchId', v_match.id,
      'roomId', v_room_id, 'hostId', v_host_id, 'recipientId', v_recipient);
  END IF;

  INSERT INTO public.pk_matches
    (room_id, host_id, opponent_id, initiator_id, invitation_expires_at, status)
  VALUES
    (v_room_id, v_host_id, v_guest_id, v_caller, now() + interval '30 seconds', 'pending')
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('outcome', 'created', 'matchId', v_id,
    'roomId', v_room_id, 'hostId', v_host_id, 'recipientId', v_recipient);
END;
$$;


--
-- Name: request_pk_rematch(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_pk_rematch(p_previous_match_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_old public.pk_matches%ROWTYPE;
  v_room public.live_rooms%ROWTYPE;
  v_other public.pk_matches%ROWTYPE;
  v_new uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Login required'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_old
  FROM public.pk_matches
  WHERE id = p_previous_match_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Previous match not found';
  END IF;

  IF auth.uid() NOT IN (v_old.host_id, v_old.opponent_id) THEN
    RAISE EXCEPTION 'Only PK participants can request rematch'
      USING ERRCODE = '42501';
  END IF;

  IF v_old.status <> 'ended' OR v_old.ended_at IS NULL THEN
    RAISE EXCEPTION 'Match must have ended before rematch';
  END IF;

  SELECT * INTO v_room
  FROM public.live_rooms
  WHERE id = v_old.room_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_room.status <> 'active'
     OR v_room.host_id <> v_old.host_id THEN
    RAISE EXCEPTION 'LIVE room is no longer active';
  END IF;

  -- PK_REMATCH_EXPIRY_FIX_V1
  -- Clear only undeliverable or expired pending invitations.
  -- Never cancel an active PK match.
  UPDATE public.pk_matches
  SET status = 'cancelled'
  WHERE room_id = v_old.room_id
    AND status = 'pending'
    AND (
      invitation_expires_at IS NULL
      OR invitation_expires_at <= now()
    );

  SELECT * INTO v_other
  FROM public.pk_matches
  WHERE room_id = v_old.room_id
    AND status IN ('active', 'pending')
  ORDER BY created_at DESC
  LIMIT 1;

  IF FOUND THEN
    IF v_other.status = 'pending'
       AND v_other.host_id = v_old.host_id
       AND v_other.opponent_id = v_old.opponent_id
       AND v_other.initiator_id = auth.uid() THEN
      RETURN v_other.id;
    END IF;

    RAISE EXCEPTION 'Another PK match is already active or pending';
  END IF;

  INSERT INTO public.pk_matches (
    room_id,
    host_id,
    opponent_id,
    initiator_id,
    status,
    host_score,
    opponent_score,
    invitation_expires_at
  )
  VALUES (
    v_old.room_id,
    v_old.host_id,
    v_old.opponent_id,
    auth.uid(),
    'pending',
    0,
    0,
    now() + interval '30 seconds'
  )
  RETURNING id INTO v_new;

  RETURN v_new;
END;
$$;


--
-- Name: retry_rewarded_ad_callback(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.retry_rewarded_ad_callback(p_callback_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_callback public.rewarded_ad_provider_callbacks%ROWTYPE;
    v_result jsonb;
    v_error text;
BEGIN
    PERFORM 1
    FROM public.rewarded_ad_settings
    WHERE id = 1
    FOR UPDATE;

    SELECT *
    INTO STRICT v_callback
    FROM public.rewarded_ad_provider_callbacks
    WHERE id = p_callback_id
    FOR UPDATE;

    IF v_callback.processing_status = 'processed' THEN
        RETURN jsonb_build_object(
            'status', 'already_processed'
        );
    END IF;

    IF v_callback.processing_status NOT IN ('pending', 'failed') THEN
        RETURN jsonb_build_object(
            'status', 'not_eligible'
        );
    END IF;

    IF v_callback.processing_attempts >= 10 THEN
        RETURN jsonb_build_object(
            'status', 'retry_limit_reached'
        );
    END IF;

    IF v_callback.next_retry_at > now() THEN
        RETURN jsonb_build_object(
            'status', 'retry_not_due'
        );
    END IF;

    BEGIN
        v_result := public.process_verified_rewarded_ad(
            p_callback_id
        );

        UPDATE public.rewarded_ad_provider_callbacks
        SET next_retry_at = NULL,
            last_attempt_at = now()
        WHERE id = p_callback_id;

        RETURN v_result;

    EXCEPTION
        WHEN raise_exception THEN
            GET STACKED DIAGNOSTICS
                v_error = MESSAGE_TEXT;

            IF v_error NOT IN (
                'Provider mismatch',
                'Advertisement unit mismatch',
                'Invalid advertisement event time',
                'Provider transaction mismatch'
            ) THEN
                RAISE;
            END IF;

            UPDATE public.rewarded_ad_provider_callbacks
            SET processing_status = 'rejected',
                processing_attempts = processing_attempts + 1,
                last_attempt_at = now(),
                next_retry_at = NULL,
                last_error = v_error
            WHERE id = p_callback_id;

            RETURN jsonb_build_object(
                'status', 'rejected',
                'reason', v_error
            );

        WHEN serialization_failure
          OR deadlock_detected
          OR lock_not_available
        THEN
            GET STACKED DIAGNOSTICS
                v_error = MESSAGE_TEXT;

            UPDATE public.rewarded_ad_provider_callbacks
            SET processing_status = 'failed',
                processing_attempts = processing_attempts + 1,
                last_attempt_at = now(),
                next_retry_at = now() + interval '60 seconds',
                last_error = v_error
            WHERE id = p_callback_id;

            RETURN jsonb_build_object(
                'status', 'retry_scheduled'
            );
    END;
END;
$$;


--
-- Name: run_rewarded_ad_retry_batch(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.run_rewarded_ad_retry_batch(p_limit integer DEFAULT 20) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_item record;
    v_result jsonb;
    v_results jsonb := '[]'::jsonb;
    v_error text;
BEGIN
    IF NOT pg_try_advisory_xact_lock(
        hashtextextended('livexa_rewarded_ad_retry_worker', 0)
    ) THEN
        RETURN jsonb_build_object(
            'status', 'worker_busy',
            'total', 0,
            'results', '[]'::jsonb
        );
    END IF;

    FOR v_item IN
        SELECT callback_id
        FROM public.get_due_rewarded_ad_callbacks(
            LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50)
        )
    LOOP
        BEGIN
            v_result := public.retry_rewarded_ad_callback(
                v_item.callback_id
            );

        EXCEPTION WHEN OTHERS THEN
            GET STACKED DIAGNOSTICS
                v_error = MESSAGE_TEXT;

            UPDATE public.rewarded_ad_provider_callbacks
            SET processing_status = 'failed',
                processing_attempts = processing_attempts + 1,
                last_attempt_at = now(),
                next_retry_at = now() + interval '60 seconds',
                last_error = v_error
            WHERE id = v_item.callback_id
              AND processing_status IN ('pending', 'failed')
              AND processing_attempts < 10;

            v_result := jsonb_build_object(
                'status', 'processing_error'
            );
        END;

        v_results := v_results || jsonb_build_array(
            jsonb_build_object(
                'callback_id', v_item.callback_id,
                'result', v_result
            )
        );
    END LOOP;

    RETURN jsonb_build_object(
        'total', jsonb_array_length(v_results),
        'results', v_results
    );
END;
$$;


--
-- Name: send_gift(uuid, text, integer, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.send_gift(p_recipient_id uuid, p_gift_id text, p_quantity integer DEFAULT 1, p_idempotency_key uuid DEFAULT gen_random_uuid(), p_room_id text DEFAULT NULL::text) RETURNS TABLE(transaction_id uuid, charged_coin_price integer, charged_total_coins bigint, remaining_coin_balance bigint, lifetime_spent_gift_coins bigint, lifetime_gifts_sent bigint, transaction_created_at timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sender_id uuid;
  v_gift public.gift_catalog%rowtype;
  v_balance bigint;
  v_total bigint;
  v_tx public.gift_transactions%rowtype;
begin
  v_sender_id := auth.uid();

  if v_sender_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_recipient_id is null or p_recipient_id = v_sender_id then
    raise exception 'Invalid recipient' using errcode = '22023';
  end if;
  if p_gift_id is null or length(p_gift_id) = 0 then
    raise exception 'Invalid gift' using errcode = '22023';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then
    raise exception 'Quantity must be between 1 and 100' using errcode = '22023';
  end if;
  if p_idempotency_key is null then
    raise exception 'Idempotency key required' using errcode = '22023';
  end if;

  select gt.* into v_tx
  from public.gift_transactions gt
  where gt.sender_id = v_sender_id
    and gt.idempotency_key = p_idempotency_key;

  if found then
    return query
      select v_tx.transaction_id, v_tx.coin_price_per_gift,
             v_tx.total_coin_cost, gw.coin_balance,
             gw.lifetime_spent_gift_coins, gw.lifetime_gifts_sent,
             v_tx.created_at
      from public.gift_wallets gw
      where gw.user_id = v_sender_id;
    return;
  end if;

  select gc.* into v_gift
  from public.gift_catalog gc
  where gc.gift_id = p_gift_id
    and gc.enabled = true
    and gc.sendable = true
    and gc.asset_ready = true;

  if not found then
    raise exception 'Gift is unavailable' using errcode = '22023';
  end if;

  
  -- GALLERY_WEEKLY_RANKING_LOCK_V1
  -- Coordinate normal gift sends and future atomic Gallery takeovers.
  IF EXISTS (
    SELECT 1 FROM public.live_gallery_gifts
    WHERE gift_id = p_gift_id
  ) THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(
        'gallery:' || p_recipient_id::text || ':' ||
        p_gift_id || ':' ||
        pg_catalog.date_trunc(
          'week',
          pg_catalog.now() AT TIME ZONE 'UTC'
        )::date::text,
        0
      )
    );
  END IF;

  v_total := v_gift.coin_price::bigint * p_quantity;


  insert into public.gift_wallets (user_id)
  values (v_sender_id)
  on conflict (user_id) do nothing;

  select gw.coin_balance into v_balance
  from public.gift_wallets gw
  where gw.user_id = v_sender_id
  for update;

  if v_balance < v_total then
    raise exception 'Insufficient coin balance' using errcode = 'P0001';
  end if;

  update public.gift_wallets gw
  set coin_balance = gw.coin_balance - v_total,
      lifetime_spent_gift_coins = gw.lifetime_spent_gift_coins + v_total,
      lifetime_gifts_sent = gw.lifetime_gifts_sent + p_quantity,
      updated_at = now()
  where gw.user_id = v_sender_id;

  insert into public.gift_transactions (
    sender_id, recipient_id, gift_id, quantity,
    coin_price_per_gift, total_coin_cost, room_id, idempotency_key
  )
  values (
    v_sender_id, p_recipient_id, p_gift_id, p_quantity,
    v_gift.coin_price, v_total, p_room_id, p_idempotency_key
  )
  returning * into v_tx;

  return query
    select v_tx.transaction_id, v_tx.coin_price_per_gift,
           v_tx.total_coin_cost, gw.coin_balance,
           gw.lifetime_spent_gift_coins, gw.lifetime_gifts_sent,
           v_tx.created_at
    from public.gift_wallets gw
    where gw.user_id = v_sender_id;
end;
$$;


--
-- Name: send_live_gallery_takeover_gift(uuid, text, integer, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.send_live_gallery_takeover_gift(p_recipient_id uuid, p_gift_id text, p_quantity integer, p_idempotency_key uuid, p_room_id text) RETURNS TABLE(transaction_id uuid, charged_coin_price integer, charged_total_coins bigint, remaining_coin_balance bigint, lifetime_spent_gift_coins bigint, lifetime_gifts_sent bigint, transaction_created_at timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_sender uuid := auth.uid();
  v_week date;
  v_required bigint;
  v_existing public.gift_transactions%ROWTYPE;
BEGIN
  IF v_sender IS NULL
     OR p_recipient_id IS NULL
     OR p_recipient_id = v_sender
     OR p_gift_id IS NULL
     OR p_idempotency_key IS NULL
     OR p_quantity IS NULL
     OR p_quantity NOT BETWEEN 1 AND 100
  THEN
    RAISE EXCEPTION 'Invalid Gallery gift request';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.live_gallery_gifts g
    WHERE g.gift_id = p_gift_id
  ) THEN
    RAISE EXCEPTION 'Gift is not in Gallery';
  END IF;

  v_week := pg_catalog.date_trunc(
    'week',
    pg_catalog.now() AT TIME ZONE 'UTC'
  )::date;

  -- Same lock used by normal send_gift.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'gallery:' || p_recipient_id::text || ':' ||
      p_gift_id || ':' || v_week::text,
      0
    )
  );

  -- Safe retry of an already paid transaction.
  SELECT *
  INTO v_existing
  FROM public.gift_transactions t
  WHERE t.sender_id = v_sender
    AND t.idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.recipient_id <> p_recipient_id
       OR v_existing.gift_id <> p_gift_id
       OR v_existing.quantity <> p_quantity
       OR v_existing.room_id IS DISTINCT FROM p_room_id
       OR v_existing.status <> 'completed'
    THEN
      RAISE EXCEPTION 'Gift request ID conflict';
    END IF;

    RETURN QUERY
    SELECT *
    FROM public.send_gift(
      p_recipient_id,
      p_gift_id,
      p_quantity,
      p_idempotency_key,
      p_room_id
    );
    RETURN;
  END IF;

  -- Recalculate ranking while holding the lock.
  SELECT GREATEST(1::bigint, q.required_quantity)
  INTO v_required
  FROM public.get_live_gallery_takeover_quote(
    p_recipient_id,
    p_gift_id
  ) q;

  IF v_required IS NULL
     OR v_required > 100
     OR p_quantity::bigint <> v_required
  THEN
    RAISE EXCEPTION
      'Gallery ranking changed. Refresh the gift quantity.';
  END IF;

  -- Existing verified payment and scoring triggers.
  RETURN QUERY
  SELECT *
  FROM public.send_gift(
    p_recipient_id,
    p_gift_id,
    p_quantity,
    p_idempotency_key,
    p_room_id
  );
END;
$$;


--
-- Name: send_live_like(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.send_live_like(p_room_id uuid) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_user uuid := auth.uid();
  v_host uuid;
  v_count bigint;
  v_accepted boolean := false;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Login required';
  END IF;

  SELECT host_id INTO v_host
  FROM public.live_rooms
  WHERE id = p_room_id AND status = 'active';

  IF v_host IS NULL THEN
    RAISE EXCEPTION 'LIVE is not active';
  END IF;

  IF v_user = v_host THEN
    RAISE EXCEPTION 'Host cannot like own LIVE';
  END IF;

  INSERT INTO public.live_like_taps (room_id, user_id, last_tap_at)
  VALUES (p_room_id, v_user, now())
  ON CONFLICT (room_id, user_id)
  DO UPDATE SET last_tap_at = EXCLUDED.last_tap_at
  WHERE live_like_taps.last_tap_at < now() - interval '200 milliseconds'
  RETURNING true INTO v_accepted;

  IF v_accepted THEN
    INSERT INTO public.live_room_likes (room_id, like_count)
    VALUES (p_room_id, 1)
    ON CONFLICT (room_id)
    DO UPDATE SET
      like_count = live_room_likes.like_count + 1,
      updated_at = now();
  END IF;

  SELECT like_count INTO v_count
  FROM public.live_room_likes
  WHERE room_id = p_room_id;

  RETURN COALESCE(v_count, 0);
END;
$$;


--
-- Name: server_publish_remote_gift(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.server_publish_remote_gift(p_gift_id text, p_admin_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF p_admin_id IS NULL OR NOT EXISTS (
        SELECT 1
        FROM public.admin_roles r
        JOIN auth.users u ON u.id = r.user_id
        WHERE r.user_id = p_admin_id
          AND r.role = 'super_admin'
          AND r.is_active = true
          AND (
              u.banned_until IS NULL
              OR u.banned_until <= now()
          )
    ) THEN
        RAISE EXCEPTION 'Active Super Admin required'
        USING ERRCODE = '42501';
    END IF;

    PERFORM set_config(
        'request.jwt.claim.sub',
        p_admin_id::text,
        true
    );

    RETURN public.admin_publish_remote_gift(p_gift_id);
END;
$$;


--
-- Name: server_publish_validated_gift(text, uuid, integer, text, integer, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.server_publish_validated_gift(p_gift_id text, p_admin_id uuid, p_asset_version integer, p_animation_url text, p_duration_ms integer, p_updated_at timestamp with time zone) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    PERFORM 1
    FROM public.gift_catalog g
    WHERE g.gift_id = p_gift_id
      AND g.asset_source = 'remote'
      AND g.asset_version = p_asset_version
      AND g.animation_url = p_animation_url
      AND g.duration_ms = p_duration_ms
      AND g.updated_at = p_updated_at
      AND g.enabled = false
      AND g.sendable = false
      AND g.asset_ready = false
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Gift changed after validation. Validate again.';
    END IF;

    RETURN public.server_publish_remote_gift(
        p_gift_id,
        p_admin_id
    );
END;
$$;


--
-- Name: set_live_room_mode(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_live_room_mode(p_room_name text, p_mode text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_updated integer;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF p_mode NOT IN ('solo', 'multiGuest') THEN
        RAISE EXCEPTION 'Invalid LIVE mode';
    END IF;

    UPDATE public.live_rooms
    SET mode = p_mode
    WHERE room_name = p_room_name
      AND host_id = auth.uid()
      AND status = 'active'
      AND mode IN ('solo', 'multiGuest');

    GET DIAGNOSTICS v_updated = ROW_COUNT;

    RETURN v_updated = 1;
END;
$$;


--
-- Name: set_rewarded_ad_budget_date(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_rewarded_ad_budget_date() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
    SELECT (s.created_at AT TIME ZONE 'UTC')::date
    INTO STRICT NEW.budget_date
    FROM public.rewarded_ad_sessions s
    WHERE s.id = NEW.session_id;

    RETURN NEW;
END;
$$;


--
-- Name: set_rewarded_ad_recovery_window(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_rewarded_ad_recovery_window() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
    NEW.recovery_until :=
        NEW.expires_at + interval '24 hours';

    RETURN NEW;
END;
$$;


--
-- Name: start_connected_pk_match(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.start_connected_pk_match(p_room_id uuid, p_opponent_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_host_id uuid := auth.uid();
  v_room_name text;
  v_match_id uuid;
BEGIN
  IF v_host_id IS NULL THEN
    RAISE EXCEPTION 'Login required';
  END IF;

  IF p_opponent_id IS NULL OR p_opponent_id = v_host_id THEN
    RAISE EXCEPTION 'Invalid PK opponent';
  END IF;

  SELECT r.room_name INTO v_room_name
  FROM public.live_rooms AS r
  WHERE r.id = p_room_id
    AND r.host_id = v_host_id
    AND r.status = 'active'
  FOR UPDATE;

  IF v_room_name IS NULL THEN
    RAISE EXCEPTION 'Active LIVE room not found or host unauthorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.live_invites AS i
    WHERE i.room_name = v_room_name
      AND i.inviter_id = v_host_id
      AND i.invitee_id = p_opponent_id
      AND i.invite_type = 'cohost'
      AND i.status = 'accepted'
  ) THEN
    RAISE EXCEPTION 'Opponent has not accepted Co-host invitation';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.pk_matches AS m
    WHERE m.room_id = p_room_id
      AND m.status IN ('pending', 'active')
  ) THEN
    RAISE EXCEPTION 'A PK match is already pending or active';
  END IF;

  INSERT INTO public.pk_matches (
    room_id, host_id, opponent_id, status, started_at
  )
  VALUES (
    p_room_id, v_host_id, p_opponent_id, 'pending', NULL
  )
  RETURNING id INTO v_match_id;

  RETURN v_match_id;
END;
$$;


--
-- Name: start_live_room(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.start_live_room(p_room_name text, p_mode text DEFAULT 'solo'::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_host_id uuid;
  v_room_id uuid;
BEGIN
  v_host_id := auth.uid();

  IF v_host_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_room_name IS NULL
     OR length(trim(p_room_name)) < 3
     OR length(p_room_name) > 128 THEN
    RAISE EXCEPTION 'Invalid room name';
  END IF;

  IF p_mode IS NULL
     OR p_mode NOT IN ('solo', 'multiGuest', 'pk') THEN
    RAISE EXCEPTION 'Invalid LIVE mode';
  END IF;

  -- Prevent another host from claiming an existing room.
  INSERT INTO public.live_rooms (
    room_name, host_id, mode, status
  )
  VALUES (
    p_room_name, v_host_id, p_mode, 'active'
  )
  ON CONFLICT (room_name) DO NOTHING
  RETURNING id INTO v_room_id;

  IF v_room_id IS NULL THEN
    SELECT id INTO v_room_id
    FROM public.live_rooms
    WHERE room_name = p_room_name
      AND host_id = v_host_id
      AND status = 'active';

    IF v_room_id IS NULL THEN
      RAISE EXCEPTION 'Room name unavailable';
    END IF;
  END IF;

  RETURN v_room_id;
END;
$$;


--
-- Name: sync_post_comment_count(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_post_comment_count() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if tg_op = 'INSERT' then
    update public.posts
      set comments_count = coalesce(comments_count, 0) + 1
      where id = new.post_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.posts
      set comments_count = greatest(coalesce(comments_count, 0) - 1, 0)
      where id = old.post_id;
    return old;
  end if;

  return null;
end;
$$;


--
-- Name: sync_profile_follow_counts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_profile_follow_counts() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if tg_op = 'INSERT' then
    update public.profiles
      set following_count = coalesce(following_count, 0) + 1
      where id = new.follower_id;

    update public.profiles
      set followers_count = coalesce(followers_count, 0) + 1
      where id = new.following_id;

    return new;
  elsif tg_op = 'DELETE' then
    update public.profiles
      set following_count = greatest(coalesce(following_count, 0) - 1, 0)
      where id = old.follower_id;

    update public.profiles
      set followers_count = greatest(coalesce(followers_count, 0) - 1, 0)
      where id = old.following_id;

    return old;
  end if;

  return null;
end;
$$;


--
-- Name: user_presence_heartbeat(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.user_presence_heartbeat(p_session_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF auth.uid() IS NULL OR p_session_id IS NULL THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    INSERT INTO public.user_presence (
        user_id,
        session_id,
        last_seen
    )
    VALUES (
        auth.uid(),
        p_session_id,
        now()
    )
    ON CONFLICT (user_id, session_id)
    DO UPDATE SET last_seen = now();
END;
$$;


--
-- Name: user_presence_offline(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.user_presence_offline(p_session_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    IF auth.uid() IS NULL OR p_session_id IS NULL THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    DELETE FROM public.user_presence
    WHERE user_id = auth.uid()
      AND session_id = p_session_id;
END;
$$;


--
-- Name: verify_multiguest_gift_notification(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_multiguest_gift_notification(p_transaction_id uuid, p_room_name text) RETURNS TABLE(transaction_id uuid, gift_id text, quantity integer, sender_id uuid, username text, display_name text, avatar_url text, gifter_level smallint, recipient_id uuid, recipient_name text, recipient_type text)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT
    gt.transaction_id,
    gt.gift_id,
    gt.quantity,
    gt.sender_id,
    sender.username,
    sender.display_name,
    sender.avatar_url,
    level_info.level,
    gt.recipient_id,
    COALESCE(
      NULLIF(recipient.display_name, ''),
      NULLIF(recipient.username, ''),
      'User'
    ),
    CASE WHEN gt.recipient_id = lr.host_id
      THEN 'host'::text ELSE 'guest'::text END
  FROM public.gift_transactions gt
  JOIN public.live_rooms lr ON lr.room_name = gt.room_id
  JOIN public.profiles sender ON sender.id = gt.sender_id
  JOIN public.profiles recipient ON recipient.id = gt.recipient_id
  JOIN public.gift_wallets gw ON gw.user_id = gt.sender_id
  CROSS JOIN LATERAL (
    SELECT t.level
    FROM public.gifter_level_thresholds t
    WHERE t.min_lifetime_coins <= gw.lifetime_spent_gift_coins
    ORDER BY t.min_lifetime_coins DESC
    LIMIT 1
  ) level_info
  WHERE gt.transaction_id = p_transaction_id
    AND gt.room_id = p_room_name
    AND gt.status = 'completed'
    AND gt.total_coin_cost > 0
    AND lr.mode = 'multiGuest'
    AND lr.status = 'active'
    AND lr.ended_at IS NULL
    AND auth.uid() IS NOT NULL
    AND (
      gt.recipient_id = lr.host_id
      OR EXISTS (
        SELECT 1
        FROM public.live_audio_guest_seats s
        WHERE s.room_id = lr.id
          AND s.guest_user_id = gt.recipient_id
          AND s.created_at <= gt.created_at
      )
    )
  LIMIT 1;
$$;


--
-- Name: verify_multiguest_gift_recipient(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_multiguest_gift_recipient() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_room record;
  v_seat_id uuid;
BEGIN
  IF NEW.room_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT id, host_id, mode, status
  INTO v_room
  FROM public.live_rooms
  WHERE room_name = NEW.room_id;

  IF NOT FOUND OR v_room.mode <> 'multiGuest' THEN
    RETURN NEW;
  END IF;

  -- Existing gifts addressed to the room Host remain supported.
  IF NEW.recipient_id = v_room.host_id THEN
    RETURN NEW;
  END IF;

  IF v_room.status <> 'active' THEN
    RAISE EXCEPTION 'Multi-Guest LIVE is not active'
      USING ERRCODE = '22023';
  END IF;

  -- Lock the recipient seat through transaction completion.
  SELECT id INTO v_seat_id
  FROM public.live_audio_guest_seats
  WHERE room_id = v_room.id
    AND guest_user_id = NEW.recipient_id
  FOR KEY SHARE;

  IF v_seat_id IS NULL THEN
    RAISE EXCEPTION 'Gift recipient is not seated in this LIVE'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: verify_multiguest_live_gift(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_multiguest_live_gift(p_transaction_id uuid, p_room_name text) RETURNS TABLE(transaction_id uuid, gift_id text, quantity integer, room_name text, recipient_id uuid, recipient_type text)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT
    gt.transaction_id,
    gt.gift_id,
    gt.quantity,
    lr.room_name,
    gt.recipient_id,
    CASE
      WHEN gt.recipient_id = lr.host_id THEN 'host'::text
      ELSE 'guest'::text
    END
  FROM public.gift_transactions gt
  JOIN public.live_rooms lr
    ON lr.room_name = gt.room_id
  WHERE gt.transaction_id = p_transaction_id
    AND gt.room_id = p_room_name
    AND gt.status = 'completed'
    AND gt.total_coin_cost > 0
    AND lr.mode = 'multiGuest'
    AND lr.status = 'active'
    AND lr.ended_at IS NULL
    AND auth.uid() IS NOT NULL
    AND (
      gt.recipient_id = lr.host_id
      OR EXISTS (
        SELECT 1
        FROM public.live_audio_guest_seats s
        WHERE s.room_id = lr.id
          AND s.guest_user_id = gt.recipient_id
          AND s.created_at <= gt.created_at
      )
    )
  LIMIT 1;
$$;


--
-- Name: verify_pk_gift_notification(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_pk_gift_notification(p_transaction_id uuid, p_room_name text) RETURNS TABLE(transaction_id uuid, gift_id text, quantity integer, sender_id uuid, recipient_id uuid, username text, display_name text, avatar_url text, gifter_level smallint, previous_level smallint)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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
    ON m.room_id = lr.id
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
$$;


--
-- Name: verify_solo_gift_comment(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_solo_gift_comment(p_transaction_id uuid, p_room_name text) RETURNS TABLE(transaction_id uuid, gift_id text, quantity integer, sender_id uuid, username text, display_name text, avatar_url text, gifter_level smallint)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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
      AND lr.mode = 'solo'
      AND auth.uid() IS NOT NULL
    LIMIT 1;
$$;


--
-- Name: verify_solo_gifter_level_up(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_solo_gifter_level_up(p_transaction_id uuid, p_room_name text) RETURNS TABLE(transaction_id uuid, sender_id uuid, username text, display_name text, avatar_url text, previous_level smallint, new_level smallint)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT
        gt.transaction_id,
        gt.sender_id,
        p.username,
        p.display_name,
        p.avatar_url,
        old_level.level,
        new_level.level
    FROM public.gift_transactions gt
    JOIN public.gifter_level_transaction_snapshots snap
      ON snap.transaction_id = gt.transaction_id
     AND snap.sender_id = gt.sender_id
     AND snap.room_name = gt.room_id
    JOIN public.live_rooms lr
      ON lr.room_name = gt.room_id
     AND lr.host_id = gt.recipient_id
    JOIN public.profiles p
      ON p.id = gt.sender_id
    CROSS JOIN LATERAL (
        SELECT t.level
        FROM public.gifter_level_thresholds t
        WHERE t.min_lifetime_coins <= snap.coins_before
        ORDER BY t.min_lifetime_coins DESC
        LIMIT 1
    ) old_level
    CROSS JOIN LATERAL (
        SELECT t.level
        FROM public.gifter_level_thresholds t
        WHERE t.min_lifetime_coins <= snap.coins_after
        ORDER BY t.min_lifetime_coins DESC
        LIMIT 1
    ) new_level
    WHERE gt.transaction_id = p_transaction_id
      AND gt.room_id = p_room_name
      AND gt.status = 'completed'
      AND gt.total_coin_cost > 0
      AND snap.coins_after - snap.coins_before = gt.total_coin_cost
      AND new_level.level > old_level.level
      AND lr.status = 'active'
      AND lr.ended_at IS NULL
      AND lr.mode = 'solo'
      AND auth.uid() IS NOT NULL
    LIMIT 1;
$$;


--
-- Name: verify_solo_live_gift(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_solo_live_gift(p_transaction_id uuid, p_room_name text) RETURNS TABLE(transaction_id uuid, gift_id text, quantity integer, room_name text)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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
    AND lr.mode = 'solo'
    AND auth.uid() IS NOT NULL
  LIMIT 1;
$$;


--
-- Name: verify_solo_premium_entrance(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_solo_premium_entrance(p_event_id uuid, p_room_name text) RETURNS TABLE(event_id uuid, viewer_id uuid, username text, display_name text, avatar_url text, gifter_level smallint)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT
        e.id,
        e.viewer_id,
        p.username,
        p.display_name,
        p.avatar_url,
        lvl.level
    FROM public.solo_live_entrance_events e
    JOIN public.live_rooms lr
      ON lr.id = e.room_id
    JOIN public.live_session_viewers joined_viewer
      ON joined_viewer.room_id = lr.id
     AND joined_viewer.viewer_id = e.viewer_id
    JOIN public.profiles p
      ON p.id = e.viewer_id
    LEFT JOIN public.gift_wallets gw
      ON gw.user_id = e.viewer_id
    CROSS JOIN LATERAL (
        SELECT t.level
        FROM public.gifter_level_thresholds t
        WHERE t.min_lifetime_coins <=
              COALESCE(gw.lifetime_spent_gift_coins, 0)
        ORDER BY t.min_lifetime_coins DESC
        LIMIT 1
    ) lvl
    WHERE e.id = p_event_id
      AND lr.room_name = p_room_name
      AND lr.status = 'active'
      AND lr.ended_at IS NULL
      AND lr.mode IN ('solo', 'multiGuest')
      AND e.created_at >= now() - interval '2 minutes'
      AND lvl.level >= 25
      AND auth.uid() IS NOT NULL
      AND (
          lr.host_id = auth.uid()
          OR EXISTS (
              SELECT 1
              FROM public.live_session_viewers audience
              WHERE audience.room_id = lr.id
                AND audience.viewer_id = auth.uid()
          )
      )
    LIMIT 1;
$$;


--
-- Name: allow_any_operation(text[]); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.allow_any_operation(expected_operations text[]) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  WITH current_operation AS (
    SELECT storage.operation() AS raw_operation
  ),
  normalized AS (
    SELECT CASE
      WHEN raw_operation LIKE 'storage.%' THEN substr(raw_operation, 9)
      ELSE raw_operation
    END AS current_operation
    FROM current_operation
  )
  SELECT EXISTS (
    SELECT 1
    FROM normalized n
    CROSS JOIN LATERAL unnest(expected_operations) AS expected_operation
    WHERE expected_operation IS NOT NULL
      AND expected_operation <> ''
      AND n.current_operation = CASE
        WHEN expected_operation LIKE 'storage.%' THEN substr(expected_operation, 9)
        ELSE expected_operation
      END
  );
$$;


--
-- Name: allow_only_operation(text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.allow_only_operation(expected_operation text) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  WITH current_operation AS (
    SELECT storage.operation() AS raw_operation
  ),
  normalized AS (
    SELECT
      CASE
        WHEN raw_operation LIKE 'storage.%' THEN substr(raw_operation, 9)
        ELSE raw_operation
      END AS current_operation,
      CASE
        WHEN expected_operation LIKE 'storage.%' THEN substr(expected_operation, 9)
        ELSE expected_operation
      END AS requested_operation
    FROM current_operation
  )
  SELECT CASE
    WHEN requested_operation IS NULL OR requested_operation = '' THEN FALSE
    ELSE COALESCE(current_operation = requested_operation, FALSE)
  END
  FROM normalized;
$$;


--
-- Name: can_insert_object(text, text, uuid, jsonb); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.can_insert_object(bucketid text, name text, owner uuid, metadata jsonb) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
  INSERT INTO "storage"."objects" ("bucket_id", "name", "owner", "metadata") VALUES (bucketid, name, owner, metadata);
  -- hack to rollback the successful insert
  RAISE sqlstate 'PT200' using
  message = 'ROLLBACK',
  detail = 'rollback successful insert';
END
$$;


--
-- Name: delete_lifecycle_objects(uuid[]); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.delete_lifecycle_objects(object_ids uuid[]) RETURNS TABLE(id uuid, is_delete_marker boolean, metadata jsonb)
    LANGUAGE plpgsql
    AS $$
DECLARE
    object_id uuid;
    deleted_row storage.objects%ROWTYPE;
    deleted_ids uuid[];
    deleted_markers boolean[];
    deleted_metadata jsonb[];
    bulk_deleted boolean := false;
BEGIN
    -- Surface pre-existing deferred violations instead of treating them as blocked rows.
    SET CONSTRAINTS ALL IMMEDIATE;
    PERFORM set_config('storage.allow_delete_query', 'true', true);

    -- One subxact keeps the subxid cache from overflowing; rows return only once it commits.
    BEGIN
        WITH deleted AS (
            DELETE FROM storage.objects AS object_row
              WHERE object_row.id = ANY(object_ids) AND object_row.archived_at IS NOT NULL
              RETURNING object_row.id, object_row.is_delete_marker, object_row.metadata
        )
        SELECT array_agg(deleted.id), array_agg(deleted.is_delete_marker), array_agg(deleted.metadata)
          INTO deleted_ids, deleted_markers, deleted_metadata
          FROM deleted;
        bulk_deleted := true;
    EXCEPTION
        WHEN OTHERS THEN
            -- User triggers may use insufficient_privilege to block a row.
            IF SQLSTATE <> '42501' AND left(SQLSTATE, 2) IN ('08', '40', '42', '53', '55', '57', '58', 'XX') THEN
                RAISE;
            END IF;
    END;
    IF bulk_deleted THEN
        RETURN QUERY SELECT * FROM unnest(deleted_ids, deleted_markers, deleted_metadata);
        RETURN;
    END IF;

    FOREACH object_id IN ARRAY object_ids LOOP
        BEGIN
            DELETE FROM storage.objects AS object_row
              WHERE object_row.id = object_id AND object_row.archived_at IS NOT NULL
              RETURNING object_row.* INTO deleted_row;
            IF FOUND THEN
                id := deleted_row.id;
                is_delete_marker := deleted_row.is_delete_marker;
                metadata := deleted_row.metadata;
                RETURN NEXT;
            END IF;
        EXCEPTION
            WHEN OTHERS THEN
                IF SQLSTATE <> '42501' AND left(SQLSTATE, 2) IN ('08', '40', '42', '53', '55', '57', '58', 'XX') THEN
                    RAISE;
                END IF;
        END;
    END LOOP;
END;
$$;


--
-- Name: enforce_bucket_lifecycle_service_role(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.enforce_bucket_lifecycle_service_role() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
BEGIN
  IF current_user::text IS DISTINCT FROM TG_ARGV[0] THEN
    -- Keep this check AFTER caller RLS accepts the proposed row. The API
    -- recognizes this exact signal after rolling back its permission probe.
    RAISE EXCEPTION 'bucket control columns may only be changed by the configured storage service role'
      USING ERRCODE = 'PST01',
            SCHEMA = TG_TABLE_SCHEMA,
            TABLE = TG_TABLE_NAME,
            CONSTRAINT = TG_NAME;
  END IF;

  RETURN NULL;
END;
$$;


--
-- Name: enforce_bucket_name_length(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.enforce_bucket_name_length() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
    if length(new.name) > 100 then
        raise exception 'bucket name "%" is too long (% characters). Max is 100.', new.name, length(new.name);
    end if;
    return new;
end;
$$;


--
-- Name: enforce_versioning_status_transition(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.enforce_versioning_status_transition() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.versioning_status = OLD.versioning_status THEN
        RETURN NEW;
    END IF;

    IF NEW.versioning_status = 'DISABLED' OR
       (OLD.versioning_status = 'DISABLED' AND NEW.versioning_status = 'SUSPENDED') THEN
        RAISE EXCEPTION 'Cannot transition bucket versioning status from % to %',
            OLD.versioning_status, NEW.versioning_status;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: extension(text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.extension(name text) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    AS $$
DECLARE
    _parts text[];
    _filename text;
BEGIN
    -- Split on "/" to get path segments
    SELECT string_to_array(name, '/') INTO _parts;
    -- Get the last path segment (the actual filename)
    SELECT _parts[array_length(_parts, 1)] INTO _filename;
    -- Extract extension: reverse, split on '.', then reverse again
    RETURN reverse(split_part(reverse(_filename), '.', 1));
END
$$;


--
-- Name: filename(text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.filename(name text) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    AS $$
DECLARE
    _parts text[];
BEGIN
    SELECT string_to_array(name, '/') INTO _parts;
    RETURN _parts[array_length(_parts, 1)];
END
$$;


--
-- Name: foldername(text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.foldername(name text) RETURNS text[]
    LANGUAGE plpgsql IMMUTABLE
    AS $$
DECLARE
    _parts text[];
BEGIN
    -- Split on "/" to get path segments
    SELECT string_to_array(name, '/') INTO _parts;
    -- Return everything except the last segment
    RETURN _parts[1 : array_length(_parts,1) - 1];
END
$$;


--
-- Name: get_common_prefix(text, text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.get_common_prefix(p_key text, p_prefix text, p_delimiter text) RETURNS text
    LANGUAGE sql IMMUTABLE
    AS $$
SELECT CASE
    WHEN p_delimiter <> ''
         AND position(p_delimiter IN substring(p_key FROM length(p_prefix) + 1)) > 0
    THEN left(
        p_key,
        length(p_prefix)
            + position(p_delimiter IN substring(p_key FROM length(p_prefix) + 1))
            + length(p_delimiter) - 1
    )
    ELSE NULL
END;
$$;


--
-- Name: get_size_by_bucket(text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.get_size_by_bucket(noncurrent_versions text DEFAULT 'include'::text, delete_markers text DEFAULT 'include'::text) RETURNS TABLE(size bigint, bucket_id text)
    LANGUAGE plpgsql STABLE
    AS $$
BEGIN
    -- COALESCE first: NULL NOT IN (...) evaluates to NULL (not TRUE), so a
    -- bare NOT IN check silently leaves an explicit NULL argument unreset.
    noncurrent_versions := COALESCE(noncurrent_versions, 'include');
    delete_markers := COALESCE(delete_markers, 'include');
    IF noncurrent_versions NOT IN ('exclude', 'only', 'include') THEN
        noncurrent_versions := 'include';
    END IF;
    IF delete_markers NOT IN ('exclude', 'only', 'include') THEN
        delete_markers := 'include';
    END IF;

    return query
        select sum((metadata->>'size')::bigint)::bigint as size, obj.bucket_id
        from "storage".objects as obj
        where (noncurrent_versions != 'exclude' OR obj.archived_at IS NULL)
          and (noncurrent_versions != 'only' OR obj.archived_at IS NOT NULL)
          and (delete_markers != 'exclude' OR NOT obj.is_delete_marker)
          and (delete_markers != 'only' OR obj.is_delete_marker)
        group by obj.bucket_id;
END
$$;


--
-- Name: list_multipart_uploads_with_delimiter(text, text, text, integer, text, text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.list_multipart_uploads_with_delimiter(bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, next_key_token text DEFAULT ''::text, next_upload_token text DEFAULT ''::text, raw_prefix_param text DEFAULT NULL::text) RETURNS TABLE(key text, id text, created_at timestamp with time zone)
    LANGUAGE sql STABLE
    AS $_$
WITH candidates AS (
    SELECT
        upload.key AS object_key,
        CASE
            WHEN position($3 IN substring(upload.key FROM length(coalesce($7, $2)) + 1)) > 0
            THEN left(
                upload.key,
                length(coalesce($7, $2))
                    + position($3 IN substring(upload.key FROM length(coalesce($7, $2)) + 1))
                    + length($3) - 1
            )
            ELSE upload.key
        END AS result_key,
        upload.id,
        upload.created_at,
        position($3 IN substring(upload.key FROM length(coalesce($7, $2)) + 1)) > 0 AS is_common_prefix
    FROM storage.s3_multipart_uploads AS upload
    WHERE upload.bucket_id = $1
      AND upload.key COLLATE "C" LIKE $2 || '%'
), filtered AS (
    SELECT candidate.*
    FROM candidates AS candidate
    WHERE $5 = ''
       OR candidate.result_key COLLATE "C" > $5
       OR (
           candidate.result_key COLLATE "C" = $5
           AND NOT candidate.is_common_prefix
           AND $6 <> ''
           -- A completed or aborted marker repeats the remaining same-key uploads.
           AND COALESCE(
               (candidate.created_at, candidate.id COLLATE "C") > (
                   SELECT marker.created_at, marker.id COLLATE "C"
                   FROM storage.s3_multipart_uploads AS marker
                   WHERE marker.bucket_id = $1
                     AND marker.key COLLATE "C" = $5
                     AND marker.id = $6
               ),
               TRUE
           )
       )
), ranked AS (
    SELECT
        filtered.*,
        row_number() OVER (
            PARTITION BY filtered.result_key COLLATE "C"
            ORDER BY filtered.created_at, filtered.id COLLATE "C"
        ) AS prefix_rank
    FROM filtered
)
SELECT ranked.result_key, ranked.id, ranked.created_at
FROM ranked
WHERE NOT ranked.is_common_prefix OR ranked.prefix_rank = 1
ORDER BY ranked.result_key COLLATE "C", ranked.created_at, ranked.id COLLATE "C"
LIMIT $4;
$_$;


--
-- Name: list_objects_with_delimiter(text, text, text, integer, text, text, text, text, text, timestamp with time zone, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.list_objects_with_delimiter(_bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, start_after text DEFAULT ''::text, next_token text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text, noncurrent_versions text DEFAULT 'exclude'::text, delete_markers text DEFAULT 'exclude'::text, next_token_archived_at timestamp with time zone DEFAULT NULL::timestamp with time zone, next_token_version text DEFAULT ''::text) RETURNS TABLE(name text, id uuid, metadata jsonb, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, version text, archived_at timestamp with time zone, is_delete_marker boolean, is_versioned boolean)
    LANGUAGE plpgsql STABLE
    AS $_$
DECLARE
    v_peek_name TEXT;
    v_current RECORD;
    v_common_prefix TEXT;

    -- Configuration
    v_is_asc BOOLEAN;
    v_prefix TEXT;
    v_start TEXT;
    v_start_relative TEXT;
    v_upper_bound TEXT;
    v_file_batch_size INT;
    v_version_filter TEXT;

    -- true when noncurrent_versions can return >1 row per name; keeps them
    -- ordered most-recent-first and lets pagination resume mid-key
    v_multi_row BOOLEAN;
    v_name_order TEXT;
    v_exact_range_predicate TEXT;
    v_strict_range_predicate TEXT;
    v_inclusive_range_predicate TEXT;

    -- Seek state for the current name. archived_at is normalized to JavaScript's
    -- millisecond precision and version breaks ties within the same millisecond.
    -- Current rows use 'infinity'; NULL means no tiebreak has been established.
    v_next_seek TEXT;
    v_next_seek_at TIMESTAMPTZ;
    v_next_seek_version TEXT;
    v_next_seek_strict BOOLEAN := false;
    v_cursor_is_folder BOOLEAN;
    v_count INT := 0;
    v_previous_seek TEXT;
    v_previous_seek_at TIMESTAMPTZ;
    v_previous_seek_version TEXT;
    v_previous_count INT;

    -- Dynamic SQL for batch query only
    v_batch_query TEXT;
    v_batch_query_strict TEXT;
    v_delete_marker_peek_query TEXT;
    v_delete_marker_peek_query_strict TEXT;

BEGIN
    -- ========================================================================
    -- INITIALIZATION
    -- ========================================================================
    v_is_asc := lower(coalesce(sort_order, 'asc')) = 'asc';
    v_prefix := coalesce(prefix_param, '');
    v_start := CASE WHEN coalesce(next_token, '') <> '' THEN next_token ELSE coalesce(start_after, '') END;
    v_file_batch_size := LEAST(GREATEST(max_keys * 2, 100), 1000);
    v_next_seek_at := NULL;
    v_next_seek_version := '';

    -- COALESCE first: NULL NOT IN (...) evaluates to NULL (not TRUE), so a
    -- bare NOT IN check silently leaves an explicit NULL argument unreset.
    noncurrent_versions := COALESCE(noncurrent_versions, 'exclude');
    delete_markers := COALESCE(delete_markers, 'exclude');
    IF noncurrent_versions NOT IN ('exclude', 'only', 'include') THEN
        noncurrent_versions := 'exclude';
    END IF;
    IF delete_markers NOT IN ('exclude', 'only', 'include') THEN
        delete_markers := 'exclude';
    END IF;

    v_multi_row := noncurrent_versions IN ('only', 'include');
    v_name_order := CASE WHEN v_is_asc THEN 'ASC' ELSE 'DESC' END;

    v_version_filter := '';
    IF noncurrent_versions = 'exclude' THEN
        v_version_filter := v_version_filter || ' AND o.archived_at IS NULL';
    ELSIF noncurrent_versions = 'only' THEN
        v_version_filter := v_version_filter || ' AND o.archived_at IS NOT NULL';
    END IF;
    IF delete_markers = 'exclude' THEN
        v_version_filter := v_version_filter || ' AND NOT o.is_delete_marker';
    ELSIF delete_markers = 'only' THEN
        v_version_filter := v_version_filter || ' AND o.is_delete_marker';
    END IF;

    -- Calculate upper bound for prefix filtering (bytewise, using COLLATE "C")
    IF v_prefix = '' THEN
        v_upper_bound := NULL;
    ELSE
        v_upper_bound := left(v_prefix, -1) || chr(ascii(right(v_prefix, 1)) + 1);
    END IF;

    -- Keep caller-provided cursors inside the requested prefix range.
    IF v_start <> '' AND v_upper_bound IS NOT NULL THEN
        IF v_is_asc THEN
            IF v_start COLLATE "C" < v_prefix COLLATE "C" THEN
                v_start := '';
            ELSIF v_start COLLATE "C" >= v_upper_bound COLLATE "C" THEN
                RETURN;
            END IF;
        ELSE
            IF v_start COLLATE "C" < v_prefix COLLATE "C" THEN
                RETURN;
            ELSIF v_start COLLATE "C" >= v_upper_bound COLLATE "C" THEN
                v_start := '';
            END IF;
        END IF;
    END IF;

    v_start_relative := substring(v_start FROM length(v_prefix) + 1);

    -- Direction affects only the indexed name range and its ordering. Cursor
    -- state transitions and within-key version ordering stay shared.
    IF v_is_asc THEN
        v_exact_range_predicate := 'TRUE';
        v_strict_range_predicate := 'o.name COLLATE "C" > $2';
        v_inclusive_range_predicate := 'o.name COLLATE "C" >= $2';
        IF v_upper_bound IS NOT NULL THEN
            v_exact_range_predicate := 'o.name COLLATE "C" < $3';
            v_strict_range_predicate := v_strict_range_predicate || ' AND o.name COLLATE "C" < $3';
            v_inclusive_range_predicate := v_inclusive_range_predicate || ' AND o.name COLLATE "C" < $3';
        END IF;
    ELSE
        v_exact_range_predicate := 'TRUE';
        v_strict_range_predicate := 'o.name COLLATE "C" < $2';
        v_inclusive_range_predicate := 'o.name COLLATE "C" < $2';
        IF v_prefix <> '' THEN
            v_exact_range_predicate := 'o.name COLLATE "C" >= $3';
            v_strict_range_predicate := v_strict_range_predicate || ' AND o.name COLLATE "C" >= $3';
            v_inclusive_range_predicate := v_inclusive_range_predicate || ' AND o.name COLLATE "C" >= $3';
        END IF;
    END IF;

    -- Build batch query (dynamic SQL - called infrequently, amortized over many rows)
    -- The multi-row order matches the externally serialized cursor exactly:
    -- archived_at at millisecond precision, then version as the final tiebreak.
    --
    -- When v_multi_row, the seek is a keyset tuple comparison ("name > $2 OR
    -- (name = $2 AND tiebreak)") - Postgres won't split that OR into indexable
    -- form (confirmed even with fully literal values), so as one WHERE clause
    -- it forces a full bucket scan filtered row-by-row. Splitting it into two
    -- independently-indexable branches (exact name match with the tiebreak
    -- filter, vs. strictly-past names) combined with UNION ALL lets each
    -- branch keep name as a real index condition; the outer ORDER BY/LIMIT
    -- re-merges them into the same page the single query used to produce.
    IF v_multi_row THEN
        v_batch_query := format(
            $sql$
            SELECT *
            FROM (
                (
                    SELECT o.name, o.id, o.updated_at, o.created_at,
                           o.last_accessed_at, o.metadata, o.version,
                           o.archived_at, o.is_delete_marker, o.is_versioned
                    FROM storage.objects o
                    WHERE o.bucket_id = $1
                      AND o.name COLLATE "C" = $2
                      AND %s
                      AND NOT $7::boolean
                      AND (
                          $5::timestamptz IS NULL
                          OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < $5
                          OR (
                              COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = $5
                              AND COALESCE(o.version, '') > $6
                          )
                      )
                      %s
                    ORDER BY
                        COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC,
                        COALESCE(o.version, '') ASC
                    LIMIT $4
                )
                UNION ALL
                (
                    SELECT o.name, o.id, o.updated_at, o.created_at,
                           o.last_accessed_at, o.metadata, o.version,
                           o.archived_at, o.is_delete_marker, o.is_versioned
                    FROM storage.objects o
                    WHERE o.bucket_id = $1
                      AND %s
                      %s
                    ORDER BY
                        o.name COLLATE "C" %s,
                        COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC,
                        COALESCE(o.version, '') ASC
                    LIMIT $4
                )
            ) sub
            ORDER BY
                sub.name COLLATE "C" %s,
                COALESCE(date_trunc('milliseconds', sub.archived_at), 'infinity'::timestamptz) DESC,
                COALESCE(sub.version, '') ASC
            LIMIT $4
            $sql$,
            v_exact_range_predicate,
            v_version_filter,
            v_strict_range_predicate,
            v_version_filter,
            v_name_order,
            v_name_order
        );
    ELSE
        v_batch_query := format(
            $sql$
            SELECT o.name, o.id, o.updated_at, o.created_at,
                   o.last_accessed_at, o.metadata, o.version,
                   o.archived_at, o.is_delete_marker, o.is_versioned
            FROM storage.objects o
            WHERE o.bucket_id = $1
              AND %s
              %s
            ORDER BY o.name COLLATE "C" %s, o.archived_at DESC
            LIMIT $4
            $sql$,
            v_inclusive_range_predicate,
            v_version_filter,
            v_name_order
        );

        -- Strict counterpart of the query above: used once the single-row
        -- ASC batch advance (below) has left v_next_seek pointing at the
        -- last row already emitted, so an inclusive predicate would
        -- re-match it forever. Only single-row mode ever sets strict mode,
        -- so this variant is never needed when v_multi_row.
        v_batch_query_strict := format(
            $sql$
            SELECT o.name, o.id, o.updated_at, o.created_at,
                   o.last_accessed_at, o.metadata, o.version,
                   o.archived_at, o.is_delete_marker, o.is_versioned
            FROM storage.objects o
            WHERE o.bucket_id = $1
              AND %s
              %s
            ORDER BY o.name COLLATE "C" %s, o.archived_at DESC
            LIMIT $4
            $sql$,
            v_strict_range_predicate,
            v_version_filter,
            v_name_order
        );
    END IF;

    -- The static peek predicates cannot use the partial delete-marker index
    -- once PL/pgSQL switches to a generic plan because whether
    -- is_delete_marker is required remains parameter-dependent. Reuse the
    -- already-specialized batch query with a one-row limit for this sparse
    -- filter so the plan sees a literal `o.is_delete_marker` predicate.
    IF delete_markers = 'only' THEN
        v_delete_marker_peek_query :=
            'SELECT marker_page.name FROM (' || v_batch_query || ') marker_page LIMIT 1';
        IF NOT v_multi_row THEN
            v_delete_marker_peek_query_strict :=
                'SELECT marker_page.name FROM (' || v_batch_query_strict || ') marker_page LIMIT 1';
        END IF;
    END IF;

    -- ========================================================================
    -- SEEK INITIALIZATION: Determine starting position
    -- ========================================================================
    IF v_start = '' THEN
        IF v_is_asc THEN
            v_next_seek := v_prefix;
        ELSE
            -- DESC without cursor performs one specialized initial seek so
            -- partial current-version and delete-marker indexes remain available.
            EXECUTE format(
                'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1%s%s ORDER BY o.name COLLATE "C" DESC LIMIT 1',
                CASE WHEN v_upper_bound IS NOT NULL
                    THEN ' AND o.name COLLATE "C" >= $2 AND o.name COLLATE "C" < $3'
                    ELSE ''
                END,
                v_version_filter
            )
            INTO v_next_seek
            USING _bucket_id, v_prefix, v_upper_bound;

            IF v_next_seek IS NOT NULL THEN
                v_next_seek := v_next_seek || delimiter_param;
            ELSE
                RETURN;
            END IF;
        END IF;
    ELSE
        -- Folder continuation tokens retain their trailing delimiter. A
        -- delimiter-less startAfter is always a literal key boundary.
        v_cursor_is_folder := delimiter_param <> ''
            AND v_start_relative <> ''
            AND right(v_start_relative, length(delimiter_param)) = delimiter_param;

        IF v_cursor_is_folder THEN
            v_next_seek := CASE
                WHEN right(v_start, length(delimiter_param)) = delimiter_param
                    THEN v_start
                ELSE v_start || delimiter_param
            END;
            IF v_is_asc THEN
                v_next_seek := left(v_next_seek, -1)
                    || chr(ascii(right(v_next_seek, 1)) + 1);
            END IF;
            v_next_seek_strict := NOT v_is_asc;
        ELSE
            -- leaf object: when v_multi_row, stay on v_start with the
            -- caller-supplied tiebreak so a page boundary mid-key resumes
            -- that key's remaining rows instead of skipping them. Truncate
            -- to milliseconds like every other v_next_seek_at assignment -
            -- harmless today since object.ts's cursor always round-trips
            -- through JS Date first, but this shouldn't rely on that.
            IF v_multi_row THEN
                v_next_seek := v_start;
                v_next_seek_at := date_trunc('milliseconds', next_token_archived_at);
                v_next_seek_version := coalesce(next_token_version, '');
                v_next_seek_strict := coalesce(next_token, '') = '';
            ELSIF v_is_asc THEN
                v_next_seek := v_start;
                v_next_seek_strict := true;
            ELSE
                v_next_seek := v_start;
            END IF;
        END IF;
    END IF;

    -- ========================================================================
    -- MAIN LOOP: Hybrid peek-then-batch algorithm
    -- Uses STATIC SQL for peek (hot path) and DYNAMIC SQL for batch
    -- ========================================================================
    LOOP
        EXIT WHEN v_count >= max_keys;

        v_previous_seek := v_next_seek;
        v_previous_seek_at := v_next_seek_at;
        v_previous_seek_version := v_next_seek_version;
        v_previous_count := v_count;

        -- STEP 1: PEEK using STATIC SQL (plan cached, very fast)
        -- v_multi_row is branched here (rather than folded into the WHERE
        -- clause as a bound parameter) so each concrete query keeps an
        -- unconditional seek predicate - once PL/pgSQL switches to its
        -- cached generic plan (after 5 calls), a parameter-gated
        -- "(NOT v_multi_row AND name >= $x) OR (v_multi_row AND ...)"
        -- predicate stops the planner from using name as an index
        -- condition at all, degrading every subsequent peek to a full
        -- index scan filtered row-by-row instead of a bounded range scan.
        -- v_multi_row's seek predicate is a keyset tuple comparison
        -- ("name > x OR (name = x AND tiebreak)") - Postgres does not
        -- split this OR into indexable form even with fully literal
        -- values, so it falls back to a full scan filtered row-by-row.
        -- Splitting it into two independently-indexable branches (exact
        -- name match with the tiebreak filter, vs. strictly-past name)
        -- combined with UNION ALL lets each branch keep name as a real
        -- index condition; the outer ORDER BY/LIMIT picks whichever of
        -- the (at most 2) rows sorts first.
        IF delete_markers = 'only' THEN
            EXECUTE CASE WHEN v_next_seek_strict AND NOT v_multi_row
                THEN v_delete_marker_peek_query_strict
                ELSE v_delete_marker_peek_query
            END
                INTO v_peek_name
                USING _bucket_id, v_next_seek,
                    CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix) ELSE v_prefix END,
                    1, v_next_seek_at, v_next_seek_version, v_next_seek_strict;
        ELSIF v_multi_row THEN
            IF v_is_asc THEN
                IF v_upper_bound IS NOT NULL THEN
                    SELECT sub.name INTO v_peek_name FROM (
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" = v_next_seek
                           AND o.name COLLATE "C" < v_upper_bound
                           AND NOT v_next_seek_strict
                           AND (v_next_seek_at IS NULL
                                OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < v_next_seek_at
                                OR (COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = v_next_seek_at
                                    AND COALESCE(o.version, '') > v_next_seek_version))
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC, COALESCE(o.version, '') ASC LIMIT 1)
                        UNION ALL
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" > v_next_seek AND o.name COLLATE "C" < v_upper_bound
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY o.name COLLATE "C" ASC LIMIT 1)
                    ) sub ORDER BY sub.name COLLATE "C" ASC LIMIT 1;
                ELSE
                    SELECT sub.name INTO v_peek_name FROM (
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" = v_next_seek
                           AND NOT v_next_seek_strict
                           AND (v_next_seek_at IS NULL
                                OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < v_next_seek_at
                                OR (COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = v_next_seek_at
                                    AND COALESCE(o.version, '') > v_next_seek_version))
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC, COALESCE(o.version, '') ASC LIMIT 1)
                        UNION ALL
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" > v_next_seek
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY o.name COLLATE "C" ASC LIMIT 1)
                    ) sub ORDER BY sub.name COLLATE "C" ASC LIMIT 1;
                END IF;
            ELSE
                IF v_upper_bound IS NOT NULL THEN
                    SELECT sub.name INTO v_peek_name FROM (
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" = v_next_seek
                           AND o.name COLLATE "C" >= v_prefix
                           AND NOT v_next_seek_strict
                           AND (v_next_seek_at IS NULL
                                OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < v_next_seek_at
                                OR (COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = v_next_seek_at
                                    AND COALESCE(o.version, '') > v_next_seek_version))
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC, COALESCE(o.version, '') ASC LIMIT 1)
                        UNION ALL
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek AND o.name COLLATE "C" >= v_prefix
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY o.name COLLATE "C" DESC LIMIT 1)
                    ) sub ORDER BY sub.name COLLATE "C" DESC LIMIT 1;
                ELSE
                    SELECT sub.name INTO v_peek_name FROM (
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" = v_next_seek
                           AND NOT v_next_seek_strict
                           AND (v_next_seek_at IS NULL
                                OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < v_next_seek_at
                                OR (COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = v_next_seek_at
                                    AND COALESCE(o.version, '') > v_next_seek_version))
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC, COALESCE(o.version, '') ASC LIMIT 1)
                        UNION ALL
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY o.name COLLATE "C" DESC LIMIT 1)
                    ) sub ORDER BY sub.name COLLATE "C" DESC LIMIT 1;
                END IF;
            END IF;
        ELSE
            -- Single-row mode is always noncurrent_versions='exclude'. Keep
            -- this predicate literal so generic plans use the current index.
            IF v_is_asc THEN
                IF v_next_seek_strict AND v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" > v_next_seek
                      AND o.name COLLATE "C" < v_upper_bound
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" ASC LIMIT 1;
                ELSIF v_next_seek_strict THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" > v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" ASC LIMIT 1;
                ELSIF v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" >= v_next_seek
                      AND o.name COLLATE "C" < v_upper_bound
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" ASC LIMIT 1;
                ELSE
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" >= v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" ASC LIMIT 1;
                END IF;
            ELSE
                IF v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" < v_next_seek
                      AND o.name COLLATE "C" >= v_prefix
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" DESC LIMIT 1;
                ELSE
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" < v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" DESC LIMIT 1;
                END IF;
            END IF;
        END IF;

        EXIT WHEN v_peek_name IS NULL;

        -- STEP 2: Check if this is a FOLDER or FILE
        v_common_prefix := storage.get_common_prefix(v_peek_name, v_prefix, delimiter_param);

        IF v_common_prefix IS NOT NULL THEN
            -- FOLDER: Emit and skip to next folder (no heap access needed)
            name := v_common_prefix;
            id := NULL;
            updated_at := NULL;
            created_at := NULL;
            last_accessed_at := NULL;
            metadata := NULL;
            version := NULL;
            archived_at := NULL;
            is_delete_marker := NULL;
            is_versioned := NULL;
            RETURN NEXT;
            v_count := v_count + 1;

            -- Advance seek past the folder range
            IF v_is_asc THEN
                v_next_seek := left(v_common_prefix, -1)
                    || chr(ascii(right(v_common_prefix, 1)) + 1);
            ELSE
                v_next_seek := v_common_prefix;
            END IF;
            v_next_seek_at := NULL;
            v_next_seek_version := '';
            v_next_seek_strict := NOT v_is_asc;
        ELSE
            -- FILE: Batch fetch using DYNAMIC SQL (overhead amortized over many rows)
            -- For ASC: upper_bound is the exclusive upper limit (< condition)
            -- For DESC: prefix is the inclusive lower limit (>= condition)
            FOR v_current IN EXECUTE CASE WHEN v_next_seek_strict AND NOT v_multi_row THEN v_batch_query_strict ELSE v_batch_query END
                USING _bucket_id, v_next_seek,
                CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix) ELSE v_prefix END, v_file_batch_size, v_next_seek_at, v_next_seek_version,
                v_next_seek_strict
            LOOP
                v_common_prefix := storage.get_common_prefix(v_current.name, v_prefix, delimiter_param);

                IF v_common_prefix IS NOT NULL THEN
                    -- Hit a folder: exit batch, let peek handle it. Reset
                    -- strict mode too it may have been set by an earlier
                    -- row in this same batch (see the single-row ASC advance
                    -- below), and v_next_seek here is the folder-triggering
                    -- row's own name, which the next peek must find inclusively.
                    v_next_seek := CASE
                        WHEN v_is_asc THEN v_current.name
                        ELSE v_current.name || delimiter_param
                    END;
                    v_next_seek_at := NULL;
                    v_next_seek_version := '';
                    v_next_seek_strict := false;
                    EXIT;
                END IF;

                -- Emit file
                name := v_current.name;
                id := v_current.id;
                updated_at := v_current.updated_at;
                created_at := v_current.created_at;
                last_accessed_at := v_current.last_accessed_at;
                metadata := v_current.metadata;
                version := v_current.version;
                archived_at := v_current.archived_at;
                is_delete_marker := v_current.is_delete_marker;
                is_versioned := v_current.is_versioned;
                RETURN NEXT;
                v_count := v_count + 1;

                -- when v_multi_row, stay on this name and record its
                -- archived_at as the new tiebreak so remaining rows for the
                -- same key are picked up before moving to the next name
                IF v_multi_row THEN
                    v_next_seek := v_current.name;
                    v_next_seek_at := COALESCE(date_trunc('milliseconds', v_current.archived_at), 'infinity'::timestamptz);
                    v_next_seek_version := COALESCE(v_current.version, '');
                    v_next_seek_strict := false;
                ELSIF v_is_asc THEN
                    -- Appending the delimiter as a fake lexical successor
                    -- would skip a real key like `name || '!'` (or any
                    -- character sorting below the delimiter), which sorts
                    -- between `name` and `name || delimiter`. Track the real
                    -- name and mark the next comparison strict instead.
                    v_next_seek := v_current.name;
                    v_next_seek_strict := true;
                ELSE
                    v_next_seek := v_current.name;
                END IF;

                EXIT WHEN v_count >= max_keys;
            END LOOP;
        END IF;

        IF v_count = v_previous_count
           AND v_next_seek IS NOT DISTINCT FROM v_previous_seek
           AND v_next_seek_at IS NOT DISTINCT FROM v_previous_seek_at
           AND v_next_seek_version IS NOT DISTINCT FROM v_previous_seek_version THEN
            RAISE EXCEPTION 'storage.list_objects_with_delimiter made no progress at seek (%, %, %)',
                v_next_seek, v_next_seek_at, v_next_seek_version;
        END IF;
    END LOOP;
END;
$_$;


--
-- Name: operation(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.operation() RETURNS text
    LANGUAGE plpgsql STABLE
    AS $$
BEGIN
    RETURN current_setting('storage.operation', true);
END;
$$;


--
-- Name: protect_active_lifecycle_states(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.protect_active_lifecycle_states() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM storage.bucket_lifecycle_states
        WHERE bucket_id = OLD.id
          AND NOT (
              continuation IS NULL
              OR (continuation @> '{"continuationVersion": 1}' AND continuation #> '{batch,inFlight}' IS NULL)
          )
    ) THEN
        RAISE EXCEPTION 'update or delete on table "buckets" violates foreign key constraint "bucket_lifecycle_states_bucket_id_fkey" on table "bucket_lifecycle_states"'
            USING ERRCODE = 'foreign_key_violation',
                  DETAIL = format('Key (id)=(%s) is still referenced from table "bucket_lifecycle_states".', OLD.id),
                  SCHEMA = 'storage',
                  TABLE = 'bucket_lifecycle_states',
                  CONSTRAINT = 'bucket_lifecycle_states_bucket_id_fkey';
    END IF;
    RETURN OLD;
END;
$$;


--
-- Name: protect_bucket_control_columns(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.protect_bucket_control_columns() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
  configuration_changed boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.lifecycle_configuration IS NOT NULL
       OR NEW.lifecycle_configuration_generation IS NOT NULL THEN
      IF NOT pg_has_role(current_user, TG_ARGV[0], 'MEMBER') THEN
        RAISE EXCEPTION 'only members of the configured storage service role may insert lifecycle policy state'
          USING ERRCODE = '42501',
                HINT = format(
                  'Insert with both lifecycle columns NULL and configure lifecycle through the Storage API afterward, or insert as a member of %I.',
                  TG_ARGV[0]
                );
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  configuration_changed =
    OLD.lifecycle_configuration IS DISTINCT FROM NEW.lifecycle_configuration
    OR OLD.lifecycle_configuration_generation IS DISTINCT FROM NEW.lifecycle_configuration_generation;

  IF NOT configuration_changed THEN
    RETURN NEW;
  END IF;

  IF NEW.type IS DISTINCT FROM 'STANDARD' THEN
    RAISE EXCEPTION 'bucket versioning and lifecycle controls require a Standard bucket'
      USING ERRCODE = '0A000';
  END IF;

  IF NEW.lifecycle_configuration IS NULL
     AND NEW.lifecycle_configuration_generation IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.lifecycle_configuration IS NULL
     OR NEW.lifecycle_configuration_generation IS NULL
     OR OLD.lifecycle_configuration IS NOT DISTINCT FROM NEW.lifecycle_configuration
     OR OLD.lifecycle_configuration_generation IS NOT DISTINCT FROM NEW.lifecycle_configuration_generation THEN
    RAISE EXCEPTION 'a changed lifecycle policy requires a new non-null generation'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: protect_delete(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.protect_delete() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Check if storage.allow_delete_query is set to 'true'
    IF COALESCE(current_setting('storage.allow_delete_query', true), 'false') != 'true' THEN
        RAISE EXCEPTION 'Direct deletion from storage tables is not allowed. Use the Storage API instead.'
            USING HINT = 'This prevents accidental data loss from orphaned objects.',
                  ERRCODE = '42501';
    END IF;
    RETURN NULL;
END;
$$;


--
-- Name: reconcile_lifecycle_state(text, boolean); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.reconcile_lifecycle_state(target_bucket_id text, policy_changed boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
    bucket storage.buckets%ROWTYPE;
    active boolean;
    idle boolean;
    state_generation uuid;
BEGIN
    SELECT * INTO bucket FROM storage.buckets WHERE id = target_bucket_id FOR NO KEY UPDATE;
    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT continuation IS NULL OR (
               continuation @> '{"continuationVersion": 1}'
               AND continuation #> '{batch,inFlight}' IS NULL
           ), generation
    INTO idle, state_generation
    FROM storage.bucket_lifecycle_states
    WHERE bucket_id = target_bucket_id
    FOR UPDATE;

    IF bucket.lifecycle_configuration IS NULL THEN
        DELETE FROM storage.bucket_lifecycle_states
        WHERE bucket_id = target_bucket_id
          AND idle IS TRUE;

        UPDATE storage.bucket_lifecycle_states
        SET next_run_at = clock_timestamp(), updated_at = clock_timestamp()
        WHERE bucket_id = target_bucket_id
          AND idle IS NOT TRUE;
        RETURN;
    END IF;

    active := bucket.versioning_status <> 'DISABLED'
        AND bucket.lifecycle_configuration @> '{"rules":[{"status":"Enabled"}]}'::jsonb;

    -- The state row records the generation it was reconciled with so callers need not detect
    -- policy changes. Rows without a recorded generation keep their work.
    policy_changed := policy_changed OR (
        state_generation IS NOT NULL AND state_generation <> bucket.lifecycle_configuration_generation
    );

    INSERT INTO storage.bucket_lifecycle_states AS state (bucket_id, generation, next_run_at)
    VALUES (bucket.id, bucket.lifecycle_configuration_generation, CASE WHEN active THEN clock_timestamp() END)
    ON CONFLICT (bucket_id) DO UPDATE
    SET next_run_at = CASE
            WHEN policy_changed THEN
                CASE WHEN active OR idle IS NOT TRUE THEN clock_timestamp() END
            ELSE EXCLUDED.next_run_at
        END,
        generation = EXCLUDED.generation,
        claim_id = CASE WHEN policy_changed AND idle IS TRUE
                        THEN NULL ELSE state.claim_id END,
        claim_until = CASE WHEN policy_changed AND idle IS TRUE
                           THEN NULL ELSE state.claim_until END,
        continuation = CASE WHEN policy_changed AND idle IS TRUE
                            THEN NULL ELSE state.continuation END,
        failure_count = CASE WHEN policy_changed AND idle IS TRUE
                             THEN 0 ELSE state.failure_count END,
        last_error = CASE WHEN policy_changed AND idle IS TRUE
                          THEN NULL ELSE state.last_error END,
        updated_at = clock_timestamp()
    WHERE policy_changed OR (state.next_run_at IS NULL AND EXCLUDED.next_run_at IS NOT NULL);
END;
$$;


--
-- Name: search(text, text, integer, integer, integer, text, text, text, text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.search(prefix text, bucketname text, limits integer DEFAULT 100, levels integer DEFAULT 1, offsets integer DEFAULT 0, search text DEFAULT ''::text, sortcolumn text DEFAULT 'name'::text, sortorder text DEFAULT 'asc'::text, noncurrent_versions text DEFAULT 'exclude'::text, delete_markers text DEFAULT 'exclude'::text) RETURNS TABLE(name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb, version text, archived_at timestamp with time zone, is_delete_marker boolean, is_versioned boolean)
    LANGUAGE plpgsql STABLE
    AS $_$
DECLARE
    v_peek_name TEXT;
    v_current RECORD;
    v_common_prefix TEXT;
    v_delimiter CONSTANT TEXT := '/';

    -- Configuration
    v_limit INT;
    v_prefix TEXT;
    v_prefix_lower TEXT;
    v_prefix_len INT;
    v_prefix_start INT;
    v_combined_levels INT;
    v_is_asc BOOLEAN;
    v_order_by TEXT;
    v_sort_order TEXT;
    v_upper_bound TEXT;
    v_file_batch_size INT;
    v_version_filter TEXT;
    v_multi_row BOOLEAN;

    -- Dynamic SQL for batch query only
    v_batch_query TEXT;
    v_delete_marker_peek_query TEXT;
    v_delete_marker_peek_query_strict TEXT;

    -- Seek state
    v_next_seek TEXT;
    v_next_seek_at TIMESTAMPTZ;
    v_next_seek_version TEXT;
    v_next_seek_strict BOOLEAN := false;
    v_count INT := 0;
    v_skipped INT := 0;
    v_previous_seek TEXT;
    v_previous_seek_at TIMESTAMPTZ;
    v_previous_seek_version TEXT;
    v_previous_count INT;
    v_previous_skipped INT;
BEGIN
    -- ========================================================================
    -- INITIALIZATION
    -- ========================================================================
    v_limit := LEAST(coalesce(limits, 100), 1500);
    v_prefix := coalesce(prefix, '') || coalesce(search, '');
    v_prefix_lower := lower(v_prefix);
    v_prefix_len := length(coalesce(prefix, ''));
    v_prefix_start := coalesce(array_length(string_to_array(coalesce(prefix, ''), v_delimiter), 1), 1);
    v_combined_levels := coalesce(array_length(string_to_array(v_prefix, v_delimiter), 1), 1);
    v_is_asc := lower(coalesce(sortorder, 'asc')) = 'asc';
    v_file_batch_size := LEAST(GREATEST(v_limit * 2, 100), 1000);
    v_next_seek_at := NULL;
    v_next_seek_version := '';

    -- COALESCE first: NULL NOT IN (...) evaluates to NULL (not TRUE), so a
    -- bare NOT IN check silently leaves an explicit NULL argument unreset.
    noncurrent_versions := COALESCE(noncurrent_versions, 'exclude');
    delete_markers := COALESCE(delete_markers, 'exclude');
    IF noncurrent_versions NOT IN ('exclude', 'only', 'include') THEN
        noncurrent_versions := 'exclude';
    END IF;
    IF delete_markers NOT IN ('exclude', 'only', 'include') THEN
        delete_markers := 'exclude';
    END IF;

    v_multi_row := noncurrent_versions IN ('only', 'include');

    v_version_filter := '';
    IF noncurrent_versions = 'exclude' THEN
        v_version_filter := v_version_filter || ' AND o.archived_at IS NULL';
    ELSIF noncurrent_versions = 'only' THEN
        v_version_filter := v_version_filter || ' AND o.archived_at IS NOT NULL';
    END IF;
    IF delete_markers = 'exclude' THEN
        v_version_filter := v_version_filter || ' AND NOT o.is_delete_marker';
    ELSIF delete_markers = 'only' THEN
        v_version_filter := v_version_filter || ' AND o.is_delete_marker';
    END IF;

    -- Validate sort column
    CASE lower(coalesce(sortcolumn, 'name'))
        WHEN 'name' THEN v_order_by := 'name';
        WHEN 'updated_at' THEN v_order_by := 'updated_at';
        WHEN 'created_at' THEN v_order_by := 'created_at';
        WHEN 'last_accessed_at' THEN v_order_by := 'last_accessed_at';
        ELSE v_order_by := 'name';
    END CASE;

    v_sort_order := CASE WHEN v_is_asc THEN 'asc' ELSE 'desc' END;

    -- ========================================================================
    -- NON-NAME SORTING: Use path_tokens approach
    -- ========================================================================
    IF v_order_by != 'name' THEN
        RETURN QUERY EXECUTE format(
            $sql$
            WITH folders AS (
                SELECT array_to_string(path_tokens[$1:$2], '/') AS folder
                FROM storage.objects
                WHERE objects.name ILIKE $3 || '%%'
                  AND bucket_id = $4
                  AND array_length(objects.path_tokens, 1) <> $2
                  AND ($7 != 'exclude' OR objects.archived_at IS NULL)
                  AND ($7 != 'only' OR objects.archived_at IS NOT NULL)
                  AND ($8 != 'exclude' OR NOT objects.is_delete_marker)
                  AND ($8 != 'only' OR objects.is_delete_marker)
                GROUP BY folder
                ORDER BY folder %s
            )
            (SELECT folder AS "name",
                   NULL::uuid AS id,
                   NULL::timestamptz AS updated_at,
                   NULL::timestamptz AS created_at,
                   NULL::timestamptz AS last_accessed_at,
                   NULL::jsonb AS metadata,
                   NULL::text AS version,
                   NULL::timestamptz AS archived_at,
                   NULL::boolean AS is_delete_marker,
                   NULL::boolean AS is_versioned FROM folders)
            UNION ALL
            (SELECT array_to_string(path_tokens[$1:$2], '/') AS "name",
                   id, updated_at, created_at, last_accessed_at, metadata,
                   version, archived_at, is_delete_marker, is_versioned
             FROM storage.objects
             WHERE objects.name ILIKE $3 || '%%'
               AND bucket_id = $4
               AND array_length(objects.path_tokens, 1) = $2
               AND ($7 != 'exclude' OR objects.archived_at IS NULL)
               AND ($7 != 'only' OR objects.archived_at IS NOT NULL)
               AND ($8 != 'exclude' OR NOT objects.is_delete_marker)
               AND ($8 != 'only' OR objects.is_delete_marker)
             -- name, then version, as tiebreaks so two versions of the same
             -- key tying on the sort column still sort deterministically
             ORDER BY %I %s, name COLLATE "C" %s, COALESCE(version, '') %s)
            LIMIT $5 OFFSET $6
            $sql$, v_sort_order, v_order_by, v_sort_order, v_sort_order, v_sort_order
        ) USING v_prefix_start, v_combined_levels, v_prefix, bucketname, v_limit, offsets, noncurrent_versions, delete_markers;
        RETURN;
    END IF;

    -- ========================================================================
    -- NAME SORTING: Hybrid skip-scan with batch optimization
    -- ========================================================================

    -- Calculate upper bound for prefix filtering
    IF v_prefix_lower = '' THEN
        v_upper_bound := NULL;
    ELSIF right(v_prefix_lower, 1) = v_delimiter THEN
        v_upper_bound := left(v_prefix_lower, -1) || chr(ascii(v_delimiter) + 1);
    ELSE
        v_upper_bound := left(v_prefix_lower, -1) || chr(ascii(right(v_prefix_lower, 1)) + 1);
    END IF;

    -- Build a resume-safe batch query. The exact-name branch returns remaining
    -- versions after the current (archived_at, version) boundary; the strict
    -- name branch returns subsequent keys. UNION ALL keeps both predicates
    -- independently indexable.
    IF v_is_asc THEN
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT * FROM (' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" = $2 AND ($5::timestamptz IS NULL OR COALESCE(o.archived_at, ''infinity''::timestamptz) < $5 OR (COALESCE(o.archived_at, ''infinity''::timestamptz) = $5 AND COALESCE(o.version, '''') > $6))' ||
                v_version_filter || ' ORDER BY COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4) UNION ALL ' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" > $2 AND lower(o.name) COLLATE "C" < $3' || v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" ASC, COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4)' ||
                ') sub ORDER BY lower(sub.name) COLLATE "C" ASC, COALESCE(sub.archived_at, ''infinity''::timestamptz) DESC, COALESCE(sub.version, '''') ASC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT * FROM (' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" = $2 AND ($5::timestamptz IS NULL OR COALESCE(o.archived_at, ''infinity''::timestamptz) < $5 OR (COALESCE(o.archived_at, ''infinity''::timestamptz) = $5 AND COALESCE(o.version, '''') > $6))' ||
                v_version_filter || ' ORDER BY COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4) UNION ALL ' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" > $2' || v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" ASC, COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4)' ||
                ') sub ORDER BY lower(sub.name) COLLATE "C" ASC, COALESCE(sub.archived_at, ''infinity''::timestamptz) DESC, COALESCE(sub.version, '''') ASC LIMIT $4';
        END IF;
    ELSE
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT * FROM (' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" = $2 AND ($5::timestamptz IS NULL OR COALESCE(o.archived_at, ''infinity''::timestamptz) < $5 OR (COALESCE(o.archived_at, ''infinity''::timestamptz) = $5 AND COALESCE(o.version, '''') > $6))' ||
                v_version_filter || ' ORDER BY COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4) UNION ALL ' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" < $2 AND lower(o.name) COLLATE "C" >= $3' || v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" DESC, COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4)' ||
                ') sub ORDER BY lower(sub.name) COLLATE "C" DESC, COALESCE(sub.archived_at, ''infinity''::timestamptz) DESC, COALESCE(sub.version, '''') ASC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT * FROM (' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" = $2 AND ($5::timestamptz IS NULL OR COALESCE(o.archived_at, ''infinity''::timestamptz) < $5 OR (COALESCE(o.archived_at, ''infinity''::timestamptz) = $5 AND COALESCE(o.version, '''') > $6))' ||
                v_version_filter || ' ORDER BY COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4) UNION ALL ' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" < $2' || v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" DESC, COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4)' ||
                ') sub ORDER BY lower(sub.name) COLLATE "C" DESC, COALESCE(sub.archived_at, ''infinity''::timestamptz) DESC, COALESCE(sub.version, '''') ASC LIMIT $4';
        END IF;
    END IF;

    -- Keep the delete-marker predicate literal so the cached generic
    -- plan can use idx_objects_delete_markers during the main-loop peek.
    IF delete_markers = 'only' THEN
        IF v_multi_row THEN
            v_delete_marker_peek_query :=
                'SELECT marker_page.name FROM (' || v_batch_query || ') marker_page LIMIT 1';
        ELSIF v_is_asc THEN
            -- Two separate literal query strings, not one gated by a bound
            -- boolean: folding "$n AND op1 OR NOT $n AND op2" into a single
            -- query defeats the generic plan's ability to push either
            -- comparison into the index. Branching in PL/pgSQL control flow
            -- instead keeps each query's index condition intact.
            v_delete_marker_peek_query :=
                'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1 ' ||
                'AND lower(o.name) COLLATE "C" >= $2' ||
                CASE WHEN v_upper_bound IS NOT NULL
                    THEN ' AND lower(o.name) COLLATE "C" < $3'
                    ELSE ''
                END ||
                v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1';
            -- Strict variant: used once the single-row ASC batch advance
            -- (below) has left v_next_seek pointing at the last row already
            -- emitted, so a plain >= would re-match it forever.
            v_delete_marker_peek_query_strict :=
                'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1 ' ||
                'AND lower(o.name) COLLATE "C" > $2' ||
                CASE WHEN v_upper_bound IS NOT NULL
                    THEN ' AND lower(o.name) COLLATE "C" < $3'
                    ELSE ''
                END ||
                v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1';
        ELSE
            v_delete_marker_peek_query :=
                'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1 ' ||
                'AND lower(o.name) COLLATE "C" < $2' ||
                CASE WHEN v_upper_bound IS NOT NULL
                    THEN ' AND lower(o.name) COLLATE "C" >= $3'
                    ELSE ''
                END ||
                v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1';
        END IF;
    END IF;

    -- Initialize seek position
    IF v_is_asc THEN
        v_next_seek := v_prefix_lower;
    ELSE
        -- DESC performs one specialized initial seek so partial current-version
        -- and delete-marker indexes remain available.
        EXECUTE format(
            'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1%s%s ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1',
            CASE WHEN v_upper_bound IS NOT NULL
                THEN ' AND lower(o.name) COLLATE "C" >= $2 AND lower(o.name) COLLATE "C" < $3'
                ELSE ''
            END,
            v_version_filter
        )
        INTO v_peek_name
        USING bucketname, v_prefix_lower, v_upper_bound;

        IF v_peek_name IS NOT NULL THEN
            v_next_seek := lower(v_peek_name) || v_delimiter;
        ELSE
            RETURN;
        END IF;
    END IF;

    -- ========================================================================
    -- MAIN LOOP: Hybrid peek-then-batch algorithm
    -- Uses STATIC SQL for peek (hot path) and DYNAMIC SQL for batch and
    -- the delete-marker-only path
    -- ========================================================================
    LOOP
        EXIT WHEN v_count >= v_limit;

        v_previous_seek := v_next_seek;
        v_previous_seek_at := v_next_seek_at;
        v_previous_seek_version := v_next_seek_version;
        v_previous_count := v_count;
        v_previous_skipped := v_skipped;

        -- STEP 1: PEEK
        v_peek_name := NULL;
        IF delete_markers = 'only' THEN
            EXECUTE CASE WHEN v_next_seek_strict
                THEN v_delete_marker_peek_query_strict
                ELSE v_delete_marker_peek_query
            END
                INTO v_peek_name
                USING bucketname, v_next_seek,
                    CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix_lower) ELSE v_prefix_lower END,
                    1, v_next_seek_at, v_next_seek_version;
        ELSIF v_multi_row AND v_next_seek_at IS NOT NULL THEN
            SELECT o.name INTO v_peek_name
            FROM storage.objects o
            WHERE o.bucket_id = bucketname
              AND lower(o.name) COLLATE "C" = v_next_seek
              AND (COALESCE(o.archived_at, 'infinity'::timestamptz) < v_next_seek_at
                   OR (COALESCE(o.archived_at, 'infinity'::timestamptz) = v_next_seek_at
                       AND COALESCE(o.version, '') > v_next_seek_version))
              AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
              AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
              AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
              AND (delete_markers != 'only' OR o.is_delete_marker)
            ORDER BY COALESCE(o.archived_at, 'infinity'::timestamptz) DESC,
                     COALESCE(o.version, '') ASC
            LIMIT 1;

            -- The current key is exhausted. Clear its version boundary and
            -- make the following ASC name peek strict. Appending '/' is not a
            -- valid lexical successor because keys ending in characters such
            -- as '!' sort between the exhausted name and name || '/'.
            IF v_peek_name IS NULL THEN
                IF v_is_asc THEN
                    v_next_seek_strict := true;
                END IF;
                v_next_seek_at := NULL;
                v_next_seek_version := '';
            END IF;
        END IF;

        -- Single-row mode is always noncurrent_versions='exclude'. Keep the
        -- current-row predicate literal so generic plans use the current index.
        IF delete_markers != 'only' AND v_peek_name IS NULL AND NOT v_multi_row THEN
            IF v_is_asc THEN
                IF v_next_seek_strict AND v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" > v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                    ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
                ELSIF v_next_seek_strict THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" > v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                    ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
                ELSIF v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                    ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
                ELSE
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                    ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
                END IF;
            ELSIF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek AND lower(o.name) COLLATE "C" >= v_prefix_lower
                  AND o.archived_at IS NULL
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek
                  AND o.archived_at IS NULL
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            END IF;
        ELSIF delete_markers != 'only' AND v_peek_name IS NULL AND v_is_asc THEN
            IF v_next_seek_strict AND v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" > v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            ELSIF v_next_seek_strict THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" > v_next_seek
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            ELSIF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            END IF;
        ELSIF delete_markers != 'only' AND v_peek_name IS NULL THEN
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek AND lower(o.name) COLLATE "C" >= v_prefix_lower
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            END IF;
        END IF;

        EXIT WHEN v_peek_name IS NULL;

        -- If the peek landed on a different key than we were tracking, any
        -- version boundary belongs to the OLD key and must not leak into the
        -- new one - e.g. the deleteMarkers='only' peek doesn't know or care
        -- whether it's continuing the same key or jumping to a new one, so
        -- it never clears these itself.
        IF lower(v_peek_name) IS DISTINCT FROM v_next_seek THEN
            v_next_seek_at := NULL;
            v_next_seek_version := '';
        END IF;

        -- The peek is authoritative for the next key to process. This is
        -- especially important after exhausting a multi-version key: the
        -- version boundary has been cleared, so executing the batch against
        -- a stale v_next_seek would replay every version of that old key.
        v_next_seek := lower(v_peek_name);
        v_next_seek_strict := false;

        -- STEP 2: Check if this is a FOLDER or FILE
        v_common_prefix := storage.get_common_prefix(lower(v_peek_name), v_prefix_lower, v_delimiter);

        IF v_common_prefix IS NOT NULL THEN
            -- FOLDER: Handle offset, emit if needed, skip to next folder
            IF v_skipped < offsets THEN
                v_skipped := v_skipped + 1;
            ELSE
                name := substring(rtrim(storage.get_common_prefix(v_peek_name, v_prefix, v_delimiter), v_delimiter) from v_prefix_len + 1);
                id := NULL;
                updated_at := NULL;
                created_at := NULL;
                last_accessed_at := NULL;
                metadata := NULL;
                version := NULL;
                archived_at := NULL;
                is_delete_marker := NULL;
                is_versioned := NULL;
                RETURN NEXT;
                v_count := v_count + 1;
            END IF;

            -- Advance seek past the folder range
            IF v_is_asc THEN
                v_next_seek := lower(left(v_common_prefix, -1)) || chr(ascii(v_delimiter) + 1);
            ELSE
                v_next_seek := lower(v_common_prefix);
            END IF;
            v_next_seek_at := NULL;
            v_next_seek_version := '';
        ELSE
            -- FILE: Batch fetch using DYNAMIC SQL (overhead amortized over many rows)
            -- For ASC: upper_bound is the exclusive upper limit (< condition)
            -- For DESC: prefix_lower is the inclusive lower limit (>= condition)
            FOR v_current IN EXECUTE v_batch_query
                USING bucketname, v_next_seek,
                    CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix_lower) ELSE v_prefix_lower END, v_file_batch_size,
                    v_next_seek_at, v_next_seek_version
            LOOP
                v_common_prefix := storage.get_common_prefix(lower(v_current.name), v_prefix_lower, v_delimiter);

                IF v_common_prefix IS NOT NULL THEN
                    -- Hit a folder: exit batch, let peek handle it. Reset
                    -- strict mode too - it may have been set by an earlier
                    -- row in this same batch (see the single-row ASC advance
                    -- below), and v_next_seek here is the folder-triggering
                    -- row's own name, which the next peek must find inclusively.
                    v_next_seek := CASE
                        WHEN v_is_asc THEN lower(v_current.name)
                        ELSE lower(v_current.name) || v_delimiter
                    END;
                    v_next_seek_at := NULL;
                    v_next_seek_version := '';
                    v_next_seek_strict := false;
                    EXIT;
                END IF;

                -- Handle offset skipping
                IF v_skipped < offsets THEN
                    v_skipped := v_skipped + 1;
                ELSE
                    -- Emit file
                    name := substring(v_current.name from v_prefix_len + 1);
                    id := v_current.id;
                    updated_at := v_current.updated_at;
                    created_at := v_current.created_at;
                    last_accessed_at := v_current.last_accessed_at;
                    metadata := v_current.metadata;
                    version := v_current.version;
                    archived_at := v_current.archived_at;
                    is_delete_marker := v_current.is_delete_marker;
                    is_versioned := v_current.is_versioned;
                    RETURN NEXT;
                    v_count := v_count + 1;
                END IF;

                -- Multi-row mode must remain on this key until all of its
                -- versions have crossed the internal batch boundary.
                IF v_multi_row THEN
                    v_next_seek := lower(v_current.name);
                    v_next_seek_at := COALESCE(v_current.archived_at, 'infinity'::timestamptz);
                    v_next_seek_version := COALESCE(v_current.version, '');
                ELSIF v_is_asc THEN
                    -- Appending the delimiter as a fake lexical successor would
                    -- skip a real key like `name || '!'` (or any character
                    -- sorting below the delimiter), which sorts between `name`
                    -- and `name || delimiter`. Track the real name and mark the
                    -- next comparison strict instead - same fix as the
                    -- exhausted-key case above.
                    v_next_seek := lower(v_current.name);
                    v_next_seek_strict := true;
                ELSE
                    v_next_seek := lower(v_current.name);
                END IF;

                EXIT WHEN v_count >= v_limit;
            END LOOP;
        END IF;

        IF v_count = v_previous_count
           AND v_skipped = v_previous_skipped
           AND v_next_seek IS NOT DISTINCT FROM v_previous_seek
           AND v_next_seek_at IS NOT DISTINCT FROM v_previous_seek_at
           AND v_next_seek_version IS NOT DISTINCT FROM v_previous_seek_version THEN
            RAISE EXCEPTION 'storage.search made no progress at seek (%, %, %)',
                v_next_seek, v_next_seek_at, v_next_seek_version;
        END IF;
    END LOOP;
END;
$_$;


--
-- Name: search_by_timestamp(text, text, integer, integer, text, text, text, text, text, text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.search_by_timestamp(p_prefix text, p_bucket_id text, p_limit integer, p_level integer, p_start_after text, p_sort_order text, p_sort_column text, p_sort_column_after text, noncurrent_versions text DEFAULT 'exclude'::text, delete_markers text DEFAULT 'exclude'::text, p_start_after_version text DEFAULT ''::text) RETURNS TABLE(key text, name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb, version text, archived_at timestamp with time zone, is_delete_marker boolean, is_versioned boolean)
    LANGUAGE plpgsql STABLE
    AS $_$
DECLARE
    v_cursor_op text;
    v_query text;
    v_prefix text;
    v_prefix_pattern text;
    v_sort_order text;
    v_sort_column text;
    v_version_tiebreak text;
BEGIN
    v_prefix := coalesce(p_prefix, '');
    -- Keep the raw prefix for common-prefix calculations and escape only LIKE metacharacters.
    v_prefix_pattern := replace(v_prefix, chr(92), chr(92) || chr(92));
    v_prefix_pattern := replace(v_prefix_pattern, '%', chr(92) || '%');
    v_prefix_pattern := replace(v_prefix_pattern, '_', chr(92) || '_');

    -- COALESCE first: NULL NOT IN (...) evaluates to NULL (not TRUE), so a
    -- bare NOT IN check silently leaves an explicit NULL argument unreset.
    noncurrent_versions := COALESCE(noncurrent_versions, 'exclude');
    delete_markers := COALESCE(delete_markers, 'exclude');
    IF noncurrent_versions NOT IN ('exclude', 'only', 'include') THEN
        noncurrent_versions := 'exclude';
    END IF;
    IF delete_markers NOT IN ('exclude', 'only', 'include') THEN
        delete_markers := 'exclude';
    END IF;

    -- $9 is only populated in multi-row mode; it's always '' otherwise, so
    -- only use each row's real version as a tiebreak in multi-row mode.
    v_version_tiebreak := CASE WHEN noncurrent_versions IN ('only', 'include') THEN 'COALESCE(version, '''')' ELSE '''''' END;

    -- Defense-in-depth: this function is independently reachable and must
    -- not trust p_sort_order/p_sort_column to already be validated by a
    -- caller. Normalize to the same strict allow-list storage.search_v2
    -- uses before interpolating anything into dynamic SQL below.
    v_sort_order := lower(coalesce(p_sort_order, 'asc'));
    IF v_sort_order NOT IN ('asc', 'desc') THEN
        v_sort_order := 'asc';
    END IF;

    v_sort_column := lower(coalesce(p_sort_column, 'updated_at'));
    IF v_sort_column NOT IN ('updated_at', 'created_at') THEN
        v_sort_column := 'updated_at';
    END IF;

    IF v_sort_order = 'asc' THEN
        v_cursor_op := '>';
    ELSE
        v_cursor_op := '<';
    END IF;

    v_query := format($sql$
        WITH raw_objects AS (
            SELECT
                o.name AS obj_name,
                o.id AS obj_id,
                o.updated_at AS obj_updated_at,
                o.created_at AS obj_created_at,
                o.last_accessed_at AS obj_last_accessed_at,
                o.metadata AS obj_metadata,
                o.version AS obj_version,
                o.archived_at AS obj_archived_at,
                o.is_delete_marker AS obj_is_delete_marker,
                o.is_versioned AS obj_is_versioned,
                storage.get_common_prefix(o.name, $1, '/') AS common_prefix
            FROM storage.objects o
            WHERE o.bucket_id = $2
              AND o.name COLLATE "C" LIKE $10 || '%%'
              AND ($7 != 'exclude' OR o.archived_at IS NULL)
              AND ($7 != 'only' OR o.archived_at IS NOT NULL)
              AND ($8 != 'exclude' OR NOT o.is_delete_marker)
              AND ($8 != 'only' OR o.is_delete_marker)
        ),
        -- Aggregate common prefixes (folders)
        -- Both created_at and updated_at use MIN(obj_created_at) to match the old prefixes table behavior
        aggregated_prefixes AS (
            SELECT
                common_prefix AS name,
                NULL::uuid AS id,
                MIN(obj_created_at) AS updated_at,
                MIN(obj_created_at) AS created_at,
                NULL::timestamptz AS last_accessed_at,
                NULL::jsonb AS metadata,
                NULL::text AS version,
                NULL::timestamptz AS archived_at,
                NULL::boolean AS is_delete_marker,
                NULL::boolean AS is_versioned,
                TRUE AS is_prefix
            FROM raw_objects
            WHERE common_prefix IS NOT NULL
            GROUP BY common_prefix
        ),
        leaf_objects AS (
            SELECT
                obj_name AS name,
                obj_id AS id,
                obj_updated_at AS updated_at,
                obj_created_at AS created_at,
                obj_last_accessed_at AS last_accessed_at,
                obj_metadata AS metadata,
                obj_version AS version,
                obj_archived_at AS archived_at,
                obj_is_delete_marker AS is_delete_marker,
                obj_is_versioned AS is_versioned,
                FALSE AS is_prefix
            FROM raw_objects
            WHERE common_prefix IS NULL
        ),
        combined AS (
            SELECT * FROM aggregated_prefixes
            UNION ALL
            SELECT * FROM leaf_objects
        ),
        filtered AS (
            SELECT *
            FROM combined
            WHERE (
                $5 = ''
                OR ROW(
                    COALESCE(date_trunc('milliseconds', %I), 'epoch'::timestamptz),
                    name COLLATE "C",
                    %s
                ) %s ROW(
                    -- truncated the same way as the stored value above
                    date_trunc('milliseconds', COALESCE(NULLIF($6, '')::timestamptz, 'epoch'::timestamptz)),
                    $5,
                    $9
                )
            )
        )
        SELECT
            split_part(name, '/', $3) AS key,
            name,
            id,
            updated_at,
            created_at,
            last_accessed_at,
            metadata,
            version,
            archived_at,
            is_delete_marker,
            is_versioned
        FROM filtered
        ORDER BY
            COALESCE(date_trunc('milliseconds', %I), 'epoch'::timestamptz) %s,
            name COLLATE "C" %s,
            COALESCE(version, '') %s
        LIMIT $4
    $sql$,
        v_sort_column,
        v_version_tiebreak,
        v_cursor_op,
        v_sort_column,
        v_sort_order,
        v_sort_order,
        v_sort_order
    );

    -- version is the third tiebreak component for two versions of the same
    -- key tying on both timestamp and name (see filtered CTE / ORDER BY above)
    RETURN QUERY EXECUTE v_query
    USING v_prefix, p_bucket_id, p_level, p_limit, p_start_after, p_sort_column_after, noncurrent_versions, delete_markers, coalesce(p_start_after_version, ''), v_prefix_pattern;
END;
$_$;


--
-- Name: search_v2(text, text, integer, integer, text, text, text, text, text, text, timestamp with time zone, text, boolean); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.search_v2(prefix text, bucket_name text, limits integer DEFAULT 100, levels integer DEFAULT 1, start_after text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text, sort_column text DEFAULT 'name'::text, sort_column_after text DEFAULT ''::text, noncurrent_versions text DEFAULT 'exclude'::text, delete_markers text DEFAULT 'exclude'::text, start_after_archived_at timestamp with time zone DEFAULT NULL::timestamp with time zone, start_after_version text DEFAULT ''::text, start_after_is_continuation boolean DEFAULT false) RETURNS TABLE(key text, name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb, version text, archived_at timestamp with time zone, is_delete_marker boolean, is_versioned boolean)
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE
    v_sort_col text;
    v_sort_ord text;
    v_limit int;
BEGIN
    -- Cap limit to maximum of 1500 records
    v_limit := LEAST(coalesce(limits, 100), 1500);

    -- Validate and normalize sort_order
    v_sort_ord := lower(coalesce(sort_order, 'asc'));
    IF v_sort_ord NOT IN ('asc', 'desc') THEN
        v_sort_ord := 'asc';
    END IF;

    -- Validate and normalize sort_column
    v_sort_col := lower(coalesce(sort_column, 'name'));
    IF v_sort_col NOT IN ('name', 'updated_at', 'created_at') THEN
        v_sort_col := 'name';
    END IF;

    -- Route to appropriate implementation
    IF v_sort_col = 'name' THEN
        -- Use list_objects_with_delimiter for name sorting (most efficient: O(k * log n))
        RETURN QUERY
        SELECT
            split_part(l.name, '/', levels) AS key,
            l.name AS name,
            l.id,
            l.updated_at,
            l.created_at,
            l.last_accessed_at,
            l.metadata,
            l.version,
            l.archived_at,
            l.is_delete_marker,
            l.is_versioned
        FROM storage.list_objects_with_delimiter(
            bucket_name,
            coalesce(prefix, ''),
            '/',
            v_limit,
            CASE WHEN start_after_is_continuation THEN '' ELSE start_after END,
            CASE WHEN start_after_is_continuation THEN start_after ELSE '' END,
            v_sort_ord,
            noncurrent_versions,
            delete_markers,
            start_after_archived_at,
            start_after_version
        ) l;
    ELSE
        -- Use aggregation approach for timestamp sorting
        -- Not efficient for large datasets but supports correct pagination
        RETURN QUERY SELECT * FROM storage.search_by_timestamp(
            prefix, bucket_name, v_limit, levels, start_after,
            v_sort_ord, v_sort_col, sort_column_after,
            noncurrent_versions, delete_markers, start_after_version
        );
    END IF;
END;
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW; 
END;
$$;


--
-- Name: wake_lifecycle_state(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.wake_lifecycle_state() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.lifecycle_configuration IS NULL THEN
        RETURN NEW;
    END IF;

    PERFORM storage.reconcile_lifecycle_state(NEW.id, false);
    RETURN NEW;
END;
$$;


--
-- Name: admin_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    admin_user_id uuid NOT NULL,
    target_user_id uuid,
    action text NOT NULL,
    reason text NOT NULL,
    previous_state jsonb,
    new_state jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_gift_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_gift_audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    admin_user_id uuid NOT NULL,
    gift_id text NOT NULL,
    action text NOT NULL,
    previous_state jsonb,
    new_state jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_gift_audit_logs_action_check CHECK ((action = ANY (ARRAY['create_draft'::text, 'publish'::text, 'enable'::text, 'disable'::text, 'update_price'::text, 'replace_assets'::text, 'update_metadata'::text])))
);


--
-- Name: admin_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_roles (
    user_id uuid NOT NULL,
    role text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_roles_role_check CHECK ((role = ANY (ARRAY['super_admin'::text, 'moderator'::text, 'finance_manager'::text])))
);


--
-- Name: avatar_url_backup_20261115; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.avatar_url_backup_20261115 (
    id uuid,
    username text,
    avatar_url text
);


--
-- Name: coin_recharges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coin_recharges (
    recharge_id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    provider text NOT NULL,
    provider_transaction_id text,
    coin_amount bigint NOT NULL,
    amount_paid numeric(12,2),
    currency text,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    verified_at timestamp with time zone,
    credited_at timestamp with time zone,
    CONSTRAINT coin_recharges_coin_amount_check CHECK ((coin_amount > 0)),
    CONSTRAINT coin_recharges_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'verified'::text, 'credited'::text, 'failed'::text, 'refunded'::text])))
);


--
-- Name: conversation_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversation_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    user_id uuid NOT NULL,
    joined_at timestamp with time zone DEFAULT now()
);


--
-- Name: conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: dev_gift_test_access; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dev_gift_test_access (
    user_id uuid NOT NULL,
    gift_id text NOT NULL,
    expires_at timestamp with time zone NOT NULL
);


--
-- Name: gift_livekit_publications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gift_livekit_publications (
    transaction_id uuid NOT NULL,
    room_name text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    lease_until timestamp with time zone,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    claim_token uuid,
    CONSTRAINT gift_livekit_publications_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'publishing'::text, 'published'::text])))
);


--
-- Name: gift_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gift_transactions (
    transaction_id uuid DEFAULT gen_random_uuid() NOT NULL,
    sender_id uuid NOT NULL,
    recipient_id uuid NOT NULL,
    gift_id text NOT NULL,
    quantity integer NOT NULL,
    coin_price_per_gift integer NOT NULL,
    total_coin_cost bigint NOT NULL,
    room_id text,
    idempotency_key uuid NOT NULL,
    status text DEFAULT 'completed'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT gift_transactions_check CHECK ((sender_id <> recipient_id)),
    CONSTRAINT gift_transactions_check1 CHECK ((total_coin_cost = ((coin_price_per_gift)::bigint * quantity))),
    CONSTRAINT gift_transactions_coin_price_per_gift_check CHECK (((coin_price_per_gift >= 1) AND (coin_price_per_gift <= 99999))),
    CONSTRAINT gift_transactions_quantity_check CHECK (((quantity >= 1) AND (quantity <= 100))),
    CONSTRAINT gift_transactions_status_check CHECK ((status = ANY (ARRAY['completed'::text, 'refunded'::text, 'reversed'::text]))),
    CONSTRAINT gift_transactions_total_coin_cost_check CHECK ((total_coin_cost > 0))
);


--
-- Name: gift_wallets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gift_wallets (
    user_id uuid NOT NULL,
    coin_balance bigint DEFAULT 0 NOT NULL,
    lifetime_spent_gift_coins bigint DEFAULT 0 NOT NULL,
    lifetime_gifts_sent bigint DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT gift_wallets_coin_balance_check CHECK ((coin_balance >= 0)),
    CONSTRAINT gift_wallets_lifetime_gifts_sent_check CHECK ((lifetime_gifts_sent >= 0)),
    CONSTRAINT gift_wallets_lifetime_spent_gift_coins_check CHECK ((lifetime_spent_gift_coins >= 0))
);


--
-- Name: gifter_level_thresholds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gifter_level_thresholds (
    level smallint NOT NULL,
    min_lifetime_coins bigint NOT NULL,
    CONSTRAINT gifter_level_thresholds_level_check CHECK (((level >= 1) AND (level <= 50))),
    CONSTRAINT gifter_level_thresholds_min_lifetime_coins_check CHECK ((min_lifetime_coins >= 0))
);


--
-- Name: gifter_level_transaction_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gifter_level_transaction_snapshots (
    transaction_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    room_name text,
    coins_before bigint NOT NULL,
    coins_after bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT gifter_level_transaction_snapshots_check CHECK ((coins_after >= coins_before)),
    CONSTRAINT gifter_level_transaction_snapshots_coins_before_check CHECK ((coins_before >= 0))
);


--
-- Name: host_hourly_ranking; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.host_hourly_ranking AS
 SELECT recipient_id AS host_id,
    (sum(total_coin_cost))::bigint AS ranking_points,
    count(*) AS gifts_received,
    (date_trunc('hour'::text, (now() AT TIME ZONE 'UTC'::text)) AT TIME ZONE 'UTC'::text) AS period_start
   FROM public.gift_transactions gt
  WHERE ((status = 'completed'::text) AND (created_at >= date_trunc('hour'::text, now())))
  GROUP BY recipient_id;


--
-- Name: host_weekly_ranking; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.host_weekly_ranking AS
 SELECT recipient_id AS host_id,
    (sum(total_coin_cost))::bigint AS ranking_points,
    count(*) AS gifts_received,
    (date_trunc('week'::text, (now() AT TIME ZONE 'UTC'::text)) AT TIME ZONE 'UTC'::text) AS period_start
   FROM public.gift_transactions gt
  WHERE ((status = 'completed'::text) AND (created_at >= date_trunc('week'::text, now())))
  GROUP BY recipient_id;


--
-- Name: live_audio_guest_seats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_audio_guest_seats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    room_id uuid NOT NULL,
    seat_number integer NOT NULL,
    guest_user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT live_audio_guest_seats_seat_number_check CHECK (((seat_number >= 1) AND (seat_number <= 6)))
);


--
-- Name: live_gallery_gifts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_gallery_gifts (
    slot_number integer NOT NULL,
    gift_id text NOT NULL,
    target_quantity integer NOT NULL,
    CONSTRAINT live_gallery_gifts_slot_number_check CHECK (((slot_number >= 1) AND (slot_number <= 12)))
);


--
-- Name: live_gallery_weekly_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_gallery_weekly_events (
    transaction_id uuid NOT NULL,
    recipient_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    gift_id text NOT NULL,
    quantity integer NOT NULL,
    week_start date NOT NULL,
    acknowledged_at timestamp with time zone DEFAULT now() NOT NULL,
    visual_ready_at timestamp with time zone,
    CONSTRAINT gallery_week_monday_check CHECK ((EXTRACT(isodow FROM week_start) = (1)::numeric)),
    CONSTRAINT live_gallery_weekly_events_quantity_check CHECK ((quantity > 0))
);


--
-- Name: live_invites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    room_name text NOT NULL,
    inviter_id uuid NOT NULL,
    invitee_id uuid NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    responded_at timestamp with time zone,
    invite_type text DEFAULT 'cohost'::text NOT NULL,
    seat_number integer,
    cohost_ended_at timestamp with time zone,
    CONSTRAINT live_invites_invite_type_check CHECK ((invite_type = ANY (ARRAY['cohost'::text, 'multi_guest'::text]))),
    CONSTRAINT live_invites_seat_number_check CHECK (((seat_number IS NULL) OR ((seat_number >= 1) AND (seat_number <= 6))))
);


--
-- Name: live_like_taps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_like_taps (
    room_id uuid NOT NULL,
    user_id uuid NOT NULL,
    last_tap_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: live_room_likes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_room_likes (
    room_id uuid NOT NULL,
    like_count bigint DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT live_room_likes_like_count_check CHECK ((like_count >= 0))
);


--
-- Name: live_rooms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_rooms (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    room_name text NOT NULL,
    host_id uuid NOT NULL,
    mode text DEFAULT 'solo'::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    ended_at timestamp with time zone,
    CONSTRAINT live_rooms_mode_check CHECK ((mode = ANY (ARRAY['solo'::text, 'multiGuest'::text, 'pk'::text]))),
    CONSTRAINT live_rooms_status_check CHECK ((status = ANY (ARRAY['active'::text, 'ended'::text])))
);


--
-- Name: live_session_viewers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_session_viewers (
    room_id uuid NOT NULL,
    viewer_id uuid NOT NULL,
    first_joined_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: livexa_music_tracks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.livexa_music_tracks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    artist text NOT NULL,
    category text DEFAULT 'General'::text NOT NULL,
    object_path text NOT NULL,
    duration_ms integer NOT NULL,
    license_type text NOT NULL,
    license_reference text NOT NULL,
    is_approved boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT livexa_music_tracks_artist_check CHECK (((length(TRIM(BOTH FROM artist)) >= 1) AND (length(TRIM(BOTH FROM artist)) <= 150))),
    CONSTRAINT livexa_music_tracks_duration_ms_check CHECK ((duration_ms > 0)),
    CONSTRAINT livexa_music_tracks_title_check CHECK (((length(TRIM(BOTH FROM title)) >= 1) AND (length(TRIM(BOTH FROM title)) <= 150)))
);


--
-- Name: livexa_photo_post_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.livexa_photo_post_items (
    post_id uuid NOT NULL,
    "position" integer NOT NULL,
    object_path text NOT NULL,
    CONSTRAINT livexa_photo_post_items_position_check CHECK ((("position" >= 0) AND ("position" <= 34)))
);


--
-- Name: livexa_photo_posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.livexa_photo_posts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    caption text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT livexa_photo_posts_caption_check CHECK ((char_length(caption) <= 220))
);


--
-- Name: livexa_stories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.livexa_stories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    media_type text NOT NULL,
    object_path text NOT NULL,
    caption text DEFAULT ''::text NOT NULL,
    audience text DEFAULT 'followers'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '24:00:00'::interval) NOT NULL,
    CONSTRAINT livexa_stories_audience_check CHECK ((audience = ANY (ARRAY['public'::text, 'followers'::text, 'only_me'::text]))),
    CONSTRAINT livexa_stories_caption_check CHECK ((char_length(caption) <= 220)),
    CONSTRAINT livexa_stories_check CHECK ((expires_at = (created_at + '24:00:00'::interval))),
    CONSTRAINT livexa_stories_check1 CHECK ((split_part(object_path, '/'::text, 1) = (user_id)::text)),
    CONSTRAINT livexa_stories_media_type_check CHECK ((media_type = ANY (ARRAY['photo'::text, 'video'::text])))
);


--
-- Name: livexa_story_reactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.livexa_story_reactions (
    story_id uuid NOT NULL,
    viewer_id uuid NOT NULL,
    reaction text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT livexa_story_reactions_reaction_check CHECK ((reaction = ANY (ARRAY['like'::text, 'love'::text, 'laugh'::text, 'wow'::text, 'sad'::text])))
);


--
-- Name: livexa_story_views; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.livexa_story_views (
    story_id uuid NOT NULL,
    viewer_id uuid NOT NULL,
    viewed_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    message_type text DEFAULT 'text'::text NOT NULL,
    body text,
    media_url text,
    created_at timestamp with time zone DEFAULT now(),
    read_at timestamp with time zone
);


--
-- Name: multi_guest_gift_points_ledger; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.multi_guest_gift_points_ledger (
    transaction_id uuid NOT NULL,
    room_id uuid NOT NULL,
    guest_user_id uuid NOT NULL,
    points bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT multi_guest_gift_points_ledger_points_check CHECK ((points > 0))
);


--
-- Name: pk_boost_state; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pk_boost_state (
    match_id uuid NOT NULL,
    recipient_id uuid NOT NULL,
    tier integer DEFAULT 1 NOT NULL,
    charge_points bigint DEFAULT 0 NOT NULL,
    boost_until timestamp with time zone,
    updated_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT pk_boost_state_charge_points_check CHECK ((charge_points >= 0)),
    CONSTRAINT pk_boost_state_tier_check CHECK ((tier = ANY (ARRAY[1, 2, 3])))
);


--
-- Name: pk_double_tap_ledger; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pk_double_tap_ledger (
    request_id uuid NOT NULL,
    match_id uuid NOT NULL,
    actor_id uuid NOT NULL,
    recipient_id uuid NOT NULL,
    points integer DEFAULT 3 NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT pk_double_tap_ledger_points_check CHECK ((points = 3))
);


--
-- Name: pk_gift_score_ledger; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pk_gift_score_ledger (
    transaction_id uuid NOT NULL,
    match_id uuid NOT NULL,
    recipient_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    base_points bigint NOT NULL,
    awarded_points bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    voided_at timestamp with time zone,
    CONSTRAINT pk_gift_score_ledger_awarded_points_check CHECK ((awarded_points >= 0)),
    CONSTRAINT pk_gift_score_ledger_base_points_check CHECK ((base_points >= 0))
);


--
-- Name: pk_matches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pk_matches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    room_id uuid NOT NULL,
    host_id uuid NOT NULL,
    opponent_id uuid NOT NULL,
    host_score bigint DEFAULT 0 NOT NULL,
    opponent_score bigint DEFAULT 0 NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    started_at timestamp with time zone,
    ended_at timestamp with time zone,
    initiator_id uuid,
    invitation_expires_at timestamp with time zone,
    opponent_live_room_id uuid,
    CONSTRAINT pk_different_users CHECK ((host_id <> opponent_id)),
    CONSTRAINT pk_matches_host_score_check CHECK ((host_score >= 0)),
    CONSTRAINT pk_matches_opponent_score_check CHECK ((opponent_score >= 0)),
    CONSTRAINT pk_matches_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'ended'::text, 'cancelled'::text])))
);


--
-- Name: COLUMN pk_matches.opponent_live_room_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.pk_matches.opponent_live_room_id IS 'Verified original Solo LIVE room of the PK opponent. Set only after authenticated room ownership validation.';


--
-- Name: post_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.post_comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_id uuid NOT NULL,
    user_id uuid NOT NULL,
    comment_text text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT post_comments_comment_text_check CHECK (((char_length(TRIM(BOTH FROM comment_text)) >= 1) AND (char_length(TRIM(BOTH FROM comment_text)) <= 500)))
);


--
-- Name: post_likes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.post_likes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.posts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    video_url text NOT NULL,
    thumbnail_url text,
    caption text,
    likes_count integer DEFAULT 0,
    comments_count integer DEFAULT 0,
    shares_count integer DEFAULT 0,
    views_count integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: profile_follows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profile_follows (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    follower_id uuid NOT NULL,
    following_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT profile_follows_check CHECK ((follower_id <> following_id))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    username text NOT NULL,
    display_name text,
    avatar_url text,
    bio text,
    followers_count integer DEFAULT 0,
    following_count integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    cover_url text
);


--
-- Name: reward_coin_wallets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reward_coin_wallets (
    user_id uuid NOT NULL,
    balance_coins bigint DEFAULT 0 NOT NULL,
    lifetime_earned_coins bigint DEFAULT 0 NOT NULL,
    lifetime_spent_coins bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reward_coin_wallets_balance_coins_check CHECK ((balance_coins >= 0)),
    CONSTRAINT reward_coin_wallets_check CHECK ((balance_coins = (lifetime_earned_coins - lifetime_spent_coins))),
    CONSTRAINT reward_coin_wallets_lifetime_earned_coins_check CHECK ((lifetime_earned_coins >= 0)),
    CONSTRAINT reward_coin_wallets_lifetime_spent_coins_check CHECK ((lifetime_spent_coins >= 0))
);


--
-- Name: rewarded_ad_provider_callbacks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rewarded_ad_provider_callbacks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider text NOT NULL,
    provider_transaction_id text NOT NULL,
    session_id uuid NOT NULL,
    ad_unit_id text NOT NULL,
    provider_event_at timestamp with time zone NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL,
    signature_verified_at timestamp with time zone NOT NULL,
    processing_status text DEFAULT 'pending'::text NOT NULL,
    processing_attempts integer DEFAULT 0 NOT NULL,
    processed_at timestamp with time zone,
    last_error text,
    provider_reward_amount numeric NOT NULL,
    provider_reward_item text NOT NULL,
    signature_key_id text NOT NULL,
    next_retry_at timestamp with time zone,
    last_attempt_at timestamp with time zone,
    accepted_at timestamp with time zone,
    CONSTRAINT rewarded_ad_callback_unit_check CHECK ((length(TRIM(BOTH FROM ad_unit_id)) > 0)),
    CONSTRAINT rewarded_ad_provider_callbacks_processing_attempts_check CHECK ((processing_attempts >= 0)),
    CONSTRAINT rewarded_ad_provider_callbacks_processing_status_check CHECK ((processing_status = ANY (ARRAY['pending'::text, 'processed'::text, 'rejected'::text, 'failed'::text]))),
    CONSTRAINT rewarded_ad_provider_callbacks_provider_check CHECK ((provider = 'admob'::text)),
    CONSTRAINT rewarded_ad_provider_callbacks_provider_reward_amount_check CHECK ((provider_reward_amount > (0)::numeric)),
    CONSTRAINT rewarded_ad_provider_callbacks_provider_reward_item_check CHECK ((length(TRIM(BOTH FROM provider_reward_item)) > 0)),
    CONSTRAINT rewarded_ad_provider_callbacks_provider_transaction_id_check CHECK ((length(TRIM(BOTH FROM provider_transaction_id)) > 0)),
    CONSTRAINT rewarded_ad_provider_callbacks_signature_key_id_check CHECK ((length(TRIM(BOTH FROM signature_key_id)) > 0))
);


--
-- Name: rewarded_ad_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rewarded_ad_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    placement text NOT NULL,
    provider text DEFAULT 'admob'::text NOT NULL,
    reward_coins integer NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    provider_transaction_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    verified_at timestamp with time zone,
    rewarded_at timestamp with time zone,
    expected_ad_unit_id text NOT NULL,
    platform text NOT NULL,
    recovery_until timestamp with time zone NOT NULL,
    CONSTRAINT rewarded_ad_expected_unit_check CHECK (((expected_ad_unit_id IS NULL) OR (length(TRIM(BOTH FROM expected_ad_unit_id)) > 0))),
    CONSTRAINT rewarded_ad_recovery_window_check CHECK ((recovery_until >= expires_at)),
    CONSTRAINT rewarded_ad_session_platform_check CHECK ((platform = ANY (ARRAY['android'::text, 'ios'::text]))),
    CONSTRAINT rewarded_ad_sessions_check CHECK ((expires_at > created_at)),
    CONSTRAINT rewarded_ad_sessions_placement_check CHECK ((placement = ANY (ARRAY['home'::text, 'solo_live'::text, 'multi_guest'::text, 'pk_battle'::text]))),
    CONSTRAINT rewarded_ad_sessions_reward_coins_check CHECK ((reward_coins > 0)),
    CONSTRAINT rewarded_ad_sessions_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'verified'::text, 'rewarded'::text, 'expired'::text, 'rejected'::text])))
);


--
-- Name: rewarded_ad_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rewarded_ad_transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    user_id uuid NOT NULL,
    provider text NOT NULL,
    provider_transaction_id text NOT NULL,
    reward_coins integer NOT NULL,
    placement text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    budget_date date NOT NULL,
    CONSTRAINT rewarded_ad_transactions_placement_check CHECK ((placement = ANY (ARRAY['home'::text, 'solo_live'::text, 'multi_guest'::text, 'pk_battle'::text]))),
    CONSTRAINT rewarded_ad_transactions_provider_transaction_id_check CHECK ((length(TRIM(BOTH FROM provider_transaction_id)) > 0)),
    CONSTRAINT rewarded_ad_transactions_reward_coins_check CHECK ((reward_coins > 0))
);


--
-- Name: solo_live_entrance_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.solo_live_entrance_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    room_id uuid NOT NULL,
    viewer_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_presence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_presence (
    user_id uuid NOT NULL,
    session_id uuid NOT NULL,
    last_seen timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: bucket_lifecycle_states; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.bucket_lifecycle_states (
    bucket_id text NOT NULL,
    generation uuid,
    next_run_at timestamp with time zone,
    claim_id uuid,
    claim_until timestamp with time zone,
    continuation jsonb,
    last_started_at timestamp with time zone,
    last_completed_at timestamp with time zone,
    last_success_at timestamp with time zone,
    last_result jsonb,
    failure_count integer DEFAULT 0 NOT NULL,
    last_error jsonb,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT bucket_lifecycle_continuation_object_check CHECK (((continuation IS NULL) OR (jsonb_typeof(continuation) = 'object'::text))),
    CONSTRAINT bucket_lifecycle_failure_count_check CHECK ((failure_count >= 0)),
    CONSTRAINT bucket_lifecycle_last_result_object_check CHECK (((last_result IS NULL) OR (jsonb_typeof(last_result) = 'object'::text))),
    CONSTRAINT bucket_lifecycle_recovery_due_check CHECK (((next_run_at IS NOT NULL) OR (NOT jsonb_path_exists(COALESCE(continuation, '{}'::jsonb), '$."batch"."inFlight"'::jsonpath))))
);


--
-- Name: buckets; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.buckets (
    id text NOT NULL,
    name text NOT NULL,
    owner uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    public boolean DEFAULT false,
    avif_autodetection boolean DEFAULT false,
    file_size_limit bigint,
    allowed_mime_types text[],
    owner_id text,
    type storage.buckettype DEFAULT 'STANDARD'::storage.buckettype NOT NULL,
    versioning_status text DEFAULT 'DISABLED'::text NOT NULL,
    lifecycle_configuration jsonb,
    lifecycle_configuration_generation uuid,
    CONSTRAINT buckets_lifecycle_configuration_pair_check CHECK (((lifecycle_configuration IS NULL) = (lifecycle_configuration_generation IS NULL))),
    CONSTRAINT buckets_lifecycle_configuration_shape_check CHECK (((lifecycle_configuration IS NULL) OR ((jsonb_typeof(lifecycle_configuration) = 'object'::text) AND (lifecycle_configuration ? 'rules'::text) AND
CASE
    WHEN (jsonb_typeof((lifecycle_configuration -> 'rules'::text)) = 'array'::text) THEN ((jsonb_array_length((lifecycle_configuration -> 'rules'::text)) >= 1) AND (jsonb_array_length((lifecycle_configuration -> 'rules'::text)) <= 1000))
    ELSE false
END))),
    CONSTRAINT buckets_lifecycle_configuration_standard_only_check CHECK (((type = 'STANDARD'::storage.buckettype) OR ((lifecycle_configuration IS NULL) AND (lifecycle_configuration_generation IS NULL)))),
    CONSTRAINT buckets_versioning_standard_only_check CHECK (((type = 'STANDARD'::storage.buckettype) OR (versioning_status = 'DISABLED'::text))),
    CONSTRAINT buckets_versioning_status_check CHECK ((versioning_status = ANY (ARRAY['DISABLED'::text, 'ENABLED'::text, 'SUSPENDED'::text])))
);


--
-- Name: COLUMN buckets.owner; Type: COMMENT; Schema: storage; Owner: -
--

COMMENT ON COLUMN storage.buckets.owner IS 'Field is deprecated, use owner_id instead';


--
-- Name: buckets_analytics; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.buckets_analytics (
    name text NOT NULL,
    type storage.buckettype DEFAULT 'ANALYTICS'::storage.buckettype NOT NULL,
    format text DEFAULT 'ICEBERG'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: buckets_vectors; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.buckets_vectors (
    id text NOT NULL,
    type storage.buckettype DEFAULT 'VECTOR'::storage.buckettype NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: iceberg_namespaces; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.iceberg_namespaces (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    bucket_name text NOT NULL,
    name text NOT NULL COLLATE pg_catalog."C",
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    catalog_id uuid NOT NULL
);


--
-- Name: iceberg_tables; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.iceberg_tables (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    namespace_id uuid NOT NULL,
    bucket_name text NOT NULL,
    name text NOT NULL COLLATE pg_catalog."C",
    location text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    remote_table_id text,
    shard_key text,
    shard_id text,
    catalog_id uuid NOT NULL
);


--
-- Name: lifecycle_abandoned_artifacts; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.lifecycle_abandoned_artifacts (
    bucket_id text NOT NULL,
    key text NOT NULL,
    name text NOT NULL,
    version text,
    attempted_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: migrations; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.migrations (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    hash character varying(40) NOT NULL,
    executed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: objects; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.objects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    bucket_id text,
    name text,
    owner uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    last_accessed_at timestamp with time zone DEFAULT now(),
    metadata jsonb,
    path_tokens text[] GENERATED ALWAYS AS (string_to_array(name, '/'::text)) STORED,
    version text,
    owner_id text,
    user_metadata jsonb,
    archived_at timestamp with time zone,
    is_delete_marker boolean DEFAULT false NOT NULL,
    is_versioned boolean DEFAULT false NOT NULL
);


--
-- Name: COLUMN objects.owner; Type: COMMENT; Schema: storage; Owner: -
--

COMMENT ON COLUMN storage.objects.owner IS 'Field is deprecated, use owner_id instead';


--
-- Name: s3_multipart_uploads; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.s3_multipart_uploads (
    id text NOT NULL,
    in_progress_size bigint DEFAULT 0 NOT NULL,
    upload_signature text NOT NULL,
    bucket_id text NOT NULL,
    key text NOT NULL COLLATE pg_catalog."C",
    version text NOT NULL,
    owner_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    user_metadata jsonb,
    metadata jsonb
);


--
-- Name: s3_multipart_uploads_parts; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.s3_multipart_uploads_parts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    upload_id text NOT NULL,
    size bigint DEFAULT 0 NOT NULL,
    part_number integer NOT NULL,
    bucket_id text NOT NULL,
    key text NOT NULL COLLATE pg_catalog."C",
    etag text NOT NULL,
    owner_id text,
    version text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: vector_indexes; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.vector_indexes (
    id text DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL COLLATE pg_catalog."C",
    bucket_id text NOT NULL,
    data_type text NOT NULL,
    dimension integer NOT NULL,
    distance_metric text NOT NULL,
    metadata_configuration jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_audit_logs admin_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_audit_logs
    ADD CONSTRAINT admin_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: admin_gift_audit_logs admin_gift_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_gift_audit_logs
    ADD CONSTRAINT admin_gift_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: admin_roles admin_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_roles
    ADD CONSTRAINT admin_roles_pkey PRIMARY KEY (user_id);


--
-- Name: coin_recharges coin_recharges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coin_recharges
    ADD CONSTRAINT coin_recharges_pkey PRIMARY KEY (recharge_id);


--
-- Name: coin_recharges coin_recharges_provider_provider_transaction_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coin_recharges
    ADD CONSTRAINT coin_recharges_provider_provider_transaction_id_key UNIQUE (provider, provider_transaction_id);


--
-- Name: conversation_members conversation_members_conversation_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_members
    ADD CONSTRAINT conversation_members_conversation_id_user_id_key UNIQUE (conversation_id, user_id);


--
-- Name: conversation_members conversation_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_members
    ADD CONSTRAINT conversation_members_pkey PRIMARY KEY (id);


--
-- Name: conversations conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);


--
-- Name: dev_gift_test_access dev_gift_test_access_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dev_gift_test_access
    ADD CONSTRAINT dev_gift_test_access_pkey PRIMARY KEY (user_id, gift_id);


--
-- Name: gift_catalog gift_catalog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_catalog
    ADD CONSTRAINT gift_catalog_pkey PRIMARY KEY (gift_id);


--
-- Name: gift_livekit_publications gift_livekit_publications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_livekit_publications
    ADD CONSTRAINT gift_livekit_publications_pkey PRIMARY KEY (transaction_id);


--
-- Name: gift_transactions gift_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_transactions
    ADD CONSTRAINT gift_transactions_pkey PRIMARY KEY (transaction_id);


--
-- Name: gift_transactions gift_transactions_sender_id_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_transactions
    ADD CONSTRAINT gift_transactions_sender_id_idempotency_key_key UNIQUE (sender_id, idempotency_key);


--
-- Name: gift_wallets gift_wallets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_wallets
    ADD CONSTRAINT gift_wallets_pkey PRIMARY KEY (user_id);


--
-- Name: gifter_level_thresholds gifter_level_thresholds_min_lifetime_coins_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gifter_level_thresholds
    ADD CONSTRAINT gifter_level_thresholds_min_lifetime_coins_key UNIQUE (min_lifetime_coins);


--
-- Name: gifter_level_thresholds gifter_level_thresholds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gifter_level_thresholds
    ADD CONSTRAINT gifter_level_thresholds_pkey PRIMARY KEY (level);


--
-- Name: gifter_level_transaction_snapshots gifter_level_transaction_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gifter_level_transaction_snapshots
    ADD CONSTRAINT gifter_level_transaction_snapshots_pkey PRIMARY KEY (transaction_id);


--
-- Name: live_audio_guest_seats live_audio_guest_seats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_audio_guest_seats
    ADD CONSTRAINT live_audio_guest_seats_pkey PRIMARY KEY (id);


--
-- Name: live_audio_guest_seats live_audio_guest_seats_room_id_guest_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_audio_guest_seats
    ADD CONSTRAINT live_audio_guest_seats_room_id_guest_user_id_key UNIQUE (room_id, guest_user_id);


--
-- Name: live_audio_guest_seats live_audio_guest_seats_room_id_seat_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_audio_guest_seats
    ADD CONSTRAINT live_audio_guest_seats_room_id_seat_number_key UNIQUE (room_id, seat_number);


--
-- Name: live_gallery_gifts live_gallery_gifts_gift_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_gallery_gifts
    ADD CONSTRAINT live_gallery_gifts_gift_id_key UNIQUE (gift_id);


--
-- Name: live_gallery_gifts live_gallery_gifts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_gallery_gifts
    ADD CONSTRAINT live_gallery_gifts_pkey PRIMARY KEY (slot_number);


--
-- Name: live_gallery_weekly_events live_gallery_weekly_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_gallery_weekly_events
    ADD CONSTRAINT live_gallery_weekly_events_pkey PRIMARY KEY (transaction_id);


--
-- Name: live_invites live_invites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_invites
    ADD CONSTRAINT live_invites_pkey PRIMARY KEY (id);


--
-- Name: live_like_taps live_like_taps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_like_taps
    ADD CONSTRAINT live_like_taps_pkey PRIMARY KEY (room_id, user_id);


--
-- Name: live_room_likes live_room_likes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_room_likes
    ADD CONSTRAINT live_room_likes_pkey PRIMARY KEY (room_id);


--
-- Name: live_rooms live_rooms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_rooms
    ADD CONSTRAINT live_rooms_pkey PRIMARY KEY (id);


--
-- Name: live_rooms live_rooms_room_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_rooms
    ADD CONSTRAINT live_rooms_room_name_key UNIQUE (room_name);


--
-- Name: live_session_viewers live_session_viewers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_session_viewers
    ADD CONSTRAINT live_session_viewers_pkey PRIMARY KEY (room_id, viewer_id);


--
-- Name: livexa_music_tracks livexa_music_tracks_object_path_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_music_tracks
    ADD CONSTRAINT livexa_music_tracks_object_path_key UNIQUE (object_path);


--
-- Name: livexa_music_tracks livexa_music_tracks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_music_tracks
    ADD CONSTRAINT livexa_music_tracks_pkey PRIMARY KEY (id);


--
-- Name: livexa_photo_post_items livexa_photo_post_items_object_path_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_photo_post_items
    ADD CONSTRAINT livexa_photo_post_items_object_path_key UNIQUE (object_path);


--
-- Name: livexa_photo_post_items livexa_photo_post_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_photo_post_items
    ADD CONSTRAINT livexa_photo_post_items_pkey PRIMARY KEY (post_id, "position");


--
-- Name: livexa_photo_posts livexa_photo_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_photo_posts
    ADD CONSTRAINT livexa_photo_posts_pkey PRIMARY KEY (id);


--
-- Name: livexa_stories livexa_stories_object_path_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_stories
    ADD CONSTRAINT livexa_stories_object_path_key UNIQUE (object_path);


--
-- Name: livexa_stories livexa_stories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_stories
    ADD CONSTRAINT livexa_stories_pkey PRIMARY KEY (id);


--
-- Name: livexa_story_reactions livexa_story_reactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_story_reactions
    ADD CONSTRAINT livexa_story_reactions_pkey PRIMARY KEY (story_id, viewer_id);


--
-- Name: livexa_story_views livexa_story_views_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_story_views
    ADD CONSTRAINT livexa_story_views_pkey PRIMARY KEY (story_id, viewer_id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: multi_guest_gift_points_ledger multi_guest_gift_points_ledger_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.multi_guest_gift_points_ledger
    ADD CONSTRAINT multi_guest_gift_points_ledger_pkey PRIMARY KEY (transaction_id);


--
-- Name: pk_boost_state pk_boost_state_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_boost_state
    ADD CONSTRAINT pk_boost_state_pkey PRIMARY KEY (match_id, recipient_id);


--
-- Name: pk_double_tap_ledger pk_double_tap_ledger_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_double_tap_ledger
    ADD CONSTRAINT pk_double_tap_ledger_pkey PRIMARY KEY (request_id);


--
-- Name: pk_gift_score_ledger pk_gift_score_ledger_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_gift_score_ledger
    ADD CONSTRAINT pk_gift_score_ledger_pkey PRIMARY KEY (transaction_id);


--
-- Name: pk_matches pk_matches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_matches
    ADD CONSTRAINT pk_matches_pkey PRIMARY KEY (id);


--
-- Name: post_comments post_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT post_comments_pkey PRIMARY KEY (id);


--
-- Name: post_likes post_likes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_likes
    ADD CONSTRAINT post_likes_pkey PRIMARY KEY (id);


--
-- Name: post_likes post_likes_post_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_likes
    ADD CONSTRAINT post_likes_post_id_user_id_key UNIQUE (post_id, user_id);


--
-- Name: posts posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts
    ADD CONSTRAINT posts_pkey PRIMARY KEY (id);


--
-- Name: profile_follows profile_follows_follower_id_following_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_follows
    ADD CONSTRAINT profile_follows_follower_id_following_id_key UNIQUE (follower_id, following_id);


--
-- Name: profile_follows profile_follows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_follows
    ADD CONSTRAINT profile_follows_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_username_key UNIQUE (username);


--
-- Name: reward_coin_wallets reward_coin_wallets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reward_coin_wallets
    ADD CONSTRAINT reward_coin_wallets_pkey PRIMARY KEY (user_id);


--
-- Name: rewarded_ad_audit_logs rewarded_ad_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_audit_logs
    ADD CONSTRAINT rewarded_ad_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: rewarded_ad_provider_callbacks rewarded_ad_provider_callback_provider_provider_transaction_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_provider_callbacks
    ADD CONSTRAINT rewarded_ad_provider_callback_provider_provider_transaction_key UNIQUE (provider, provider_transaction_id);


--
-- Name: rewarded_ad_provider_callbacks rewarded_ad_provider_callbacks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_provider_callbacks
    ADD CONSTRAINT rewarded_ad_provider_callbacks_pkey PRIMARY KEY (id);


--
-- Name: rewarded_ad_provider_settings rewarded_ad_provider_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_provider_settings
    ADD CONSTRAINT rewarded_ad_provider_settings_pkey PRIMARY KEY (provider);


--
-- Name: rewarded_ad_sessions rewarded_ad_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_sessions
    ADD CONSTRAINT rewarded_ad_sessions_pkey PRIMARY KEY (id);


--
-- Name: rewarded_ad_sessions rewarded_ad_sessions_provider_provider_transaction_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_sessions
    ADD CONSTRAINT rewarded_ad_sessions_provider_provider_transaction_id_key UNIQUE (provider, provider_transaction_id);


--
-- Name: rewarded_ad_settings rewarded_ad_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_settings
    ADD CONSTRAINT rewarded_ad_settings_pkey PRIMARY KEY (id);


--
-- Name: rewarded_ad_transactions rewarded_ad_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_transactions
    ADD CONSTRAINT rewarded_ad_transactions_pkey PRIMARY KEY (id);


--
-- Name: rewarded_ad_transactions rewarded_ad_transactions_provider_provider_transaction_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_transactions
    ADD CONSTRAINT rewarded_ad_transactions_provider_provider_transaction_id_key UNIQUE (provider, provider_transaction_id);


--
-- Name: rewarded_ad_transactions rewarded_ad_transactions_session_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_transactions
    ADD CONSTRAINT rewarded_ad_transactions_session_id_key UNIQUE (session_id);


--
-- Name: solo_live_entrance_events solo_live_entrance_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solo_live_entrance_events
    ADD CONSTRAINT solo_live_entrance_events_pkey PRIMARY KEY (id);


--
-- Name: user_presence user_presence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_presence
    ADD CONSTRAINT user_presence_pkey PRIMARY KEY (user_id, session_id);


--
-- Name: bucket_lifecycle_states bucket_lifecycle_states_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.bucket_lifecycle_states
    ADD CONSTRAINT bucket_lifecycle_states_pkey PRIMARY KEY (bucket_id);


--
-- Name: buckets_analytics buckets_analytics_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.buckets_analytics
    ADD CONSTRAINT buckets_analytics_pkey PRIMARY KEY (id);


--
-- Name: buckets buckets_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.buckets
    ADD CONSTRAINT buckets_pkey PRIMARY KEY (id);


--
-- Name: buckets_vectors buckets_vectors_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.buckets_vectors
    ADD CONSTRAINT buckets_vectors_pkey PRIMARY KEY (id);


--
-- Name: iceberg_namespaces iceberg_namespaces_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.iceberg_namespaces
    ADD CONSTRAINT iceberg_namespaces_pkey PRIMARY KEY (id);


--
-- Name: iceberg_tables iceberg_tables_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.iceberg_tables
    ADD CONSTRAINT iceberg_tables_pkey PRIMARY KEY (id);


--
-- Name: lifecycle_abandoned_artifacts lifecycle_abandoned_artifacts_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.lifecycle_abandoned_artifacts
    ADD CONSTRAINT lifecycle_abandoned_artifacts_pkey PRIMARY KEY (bucket_id, key);


--
-- Name: migrations migrations_name_key; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.migrations
    ADD CONSTRAINT migrations_name_key UNIQUE (name);


--
-- Name: migrations migrations_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.migrations
    ADD CONSTRAINT migrations_pkey PRIMARY KEY (id);


--
-- Name: objects objects_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.objects
    ADD CONSTRAINT objects_pkey PRIMARY KEY (id);


--
-- Name: s3_multipart_uploads_parts s3_multipart_uploads_parts_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads_parts
    ADD CONSTRAINT s3_multipart_uploads_parts_pkey PRIMARY KEY (id);


--
-- Name: s3_multipart_uploads s3_multipart_uploads_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads
    ADD CONSTRAINT s3_multipart_uploads_pkey PRIMARY KEY (id);


--
-- Name: vector_indexes vector_indexes_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.vector_indexes
    ADD CONSTRAINT vector_indexes_pkey PRIMARY KEY (id);


--
-- Name: admin_audit_target_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_audit_target_idx ON public.admin_audit_logs USING btree (target_user_id, created_at DESC);


--
-- Name: admin_gift_audit_logs_gift_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_gift_audit_logs_gift_idx ON public.admin_gift_audit_logs USING btree (gift_id, created_at DESC);


--
-- Name: conversation_members_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX conversation_members_user_id_idx ON public.conversation_members USING btree (user_id);


--
-- Name: conversations_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX conversations_updated_at_idx ON public.conversations USING btree (updated_at DESC);


--
-- Name: gift_transactions_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX gift_transactions_created_idx ON public.gift_transactions USING btree (created_at DESC);


--
-- Name: gift_transactions_recipient_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX gift_transactions_recipient_created_idx ON public.gift_transactions USING btree (recipient_id, created_at DESC);


--
-- Name: gift_transactions_sender_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX gift_transactions_sender_created_idx ON public.gift_transactions USING btree (sender_id, created_at DESC);


--
-- Name: idx_pk_matches_host; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pk_matches_host ON public.pk_matches USING btree (host_id);


--
-- Name: idx_pk_matches_opponent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pk_matches_opponent ON public.pk_matches USING btree (opponent_id);


--
-- Name: idx_pk_matches_room; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pk_matches_room ON public.pk_matches USING btree (room_id);


--
-- Name: idx_pk_one_open_match_per_room; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_pk_one_open_match_per_room ON public.pk_matches USING btree (room_id) WHERE (status = ANY (ARRAY['pending'::text, 'active'::text]));


--
-- Name: live_gallery_weekly_host_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX live_gallery_weekly_host_idx ON public.live_gallery_weekly_events USING btree (recipient_id, week_start, gift_id);


--
-- Name: live_gallery_weekly_title_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX live_gallery_weekly_title_idx ON public.live_gallery_weekly_events USING btree (recipient_id, week_start, gift_id, sender_id);


--
-- Name: live_invites_invitee_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX live_invites_invitee_status_idx ON public.live_invites USING btree (invitee_id, status);


--
-- Name: live_invites_room_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX live_invites_room_idx ON public.live_invites USING btree (room_name);


--
-- Name: live_rooms_host_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX live_rooms_host_status_idx ON public.live_rooms USING btree (host_id, status);


--
-- Name: livexa_music_approved_title_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX livexa_music_approved_title_idx ON public.livexa_music_tracks USING btree (title) WHERE (is_approved = true);


--
-- Name: livexa_photo_posts_feed_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX livexa_photo_posts_feed_idx ON public.livexa_photo_posts USING btree (created_at DESC, id DESC);


--
-- Name: livexa_photo_posts_owner_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX livexa_photo_posts_owner_idx ON public.livexa_photo_posts USING btree (user_id, created_at DESC);


--
-- Name: livexa_stories_expiry_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX livexa_stories_expiry_idx ON public.livexa_stories USING btree (expires_at);


--
-- Name: livexa_stories_owner_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX livexa_stories_owner_idx ON public.livexa_stories USING btree (user_id, expires_at);


--
-- Name: messages_conversation_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX messages_conversation_id_created_at_idx ON public.messages USING btree (conversation_id, created_at);


--
-- Name: multi_guest_points_room_guest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX multi_guest_points_room_guest_idx ON public.multi_guest_gift_points_ledger USING btree (room_id, guest_user_id);


--
-- Name: pk_double_tap_match_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pk_double_tap_match_idx ON public.pk_double_tap_ledger USING btree (match_id);


--
-- Name: pk_double_tap_one_viewer_per_match_v1; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX pk_double_tap_one_viewer_per_match_v1 ON public.pk_double_tap_ledger USING btree (match_id, actor_id);


--
-- Name: pk_gift_score_ledger_match_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pk_gift_score_ledger_match_idx ON public.pk_gift_score_ledger USING btree (match_id, recipient_id, sender_id);


--
-- Name: post_comments_post_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX post_comments_post_idx ON public.post_comments USING btree (post_id, created_at);


--
-- Name: profile_follows_follower_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX profile_follows_follower_idx ON public.profile_follows USING btree (follower_id);


--
-- Name: profile_follows_following_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX profile_follows_following_idx ON public.profile_follows USING btree (following_id);


--
-- Name: rewarded_ad_audit_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_audit_created_idx ON public.rewarded_ad_audit_logs USING btree (created_at DESC);


--
-- Name: rewarded_ad_callback_retry_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_callback_retry_idx ON public.rewarded_ad_provider_callbacks USING btree (next_retry_at, received_at) WHERE (processing_status = 'failed'::text);


--
-- Name: rewarded_ad_callbacks_processing_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_callbacks_processing_idx ON public.rewarded_ad_provider_callbacks USING btree (processing_status, received_at);


--
-- Name: rewarded_ad_callbacks_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_callbacks_session_idx ON public.rewarded_ad_provider_callbacks USING btree (session_id);


--
-- Name: rewarded_ad_one_accepted_claim_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rewarded_ad_one_accepted_claim_idx ON public.rewarded_ad_provider_callbacks USING btree (session_id) WHERE (accepted_at IS NOT NULL);


--
-- Name: rewarded_ad_one_active_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rewarded_ad_one_active_session_idx ON public.rewarded_ad_sessions USING btree (user_id) WHERE (status = ANY (ARRAY['pending'::text, 'verified'::text]));


--
-- Name: rewarded_ad_one_processed_callback_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rewarded_ad_one_processed_callback_idx ON public.rewarded_ad_provider_callbacks USING btree (session_id) WHERE (processing_status = 'processed'::text);


--
-- Name: rewarded_ad_sessions_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_sessions_status_idx ON public.rewarded_ad_sessions USING btree (status, expires_at);


--
-- Name: rewarded_ad_sessions_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_sessions_user_idx ON public.rewarded_ad_sessions USING btree (user_id, created_at DESC);


--
-- Name: rewarded_ad_transactions_budget_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_transactions_budget_date_idx ON public.rewarded_ad_transactions USING btree (budget_date);


--
-- Name: rewarded_ad_transactions_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_transactions_created_idx ON public.rewarded_ad_transactions USING btree (created_at DESC);


--
-- Name: rewarded_ad_transactions_user_budget_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_transactions_user_budget_idx ON public.rewarded_ad_transactions USING btree (user_id, budget_date);


--
-- Name: rewarded_ad_transactions_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rewarded_ad_transactions_user_idx ON public.rewarded_ad_transactions USING btree (user_id, created_at DESC);


--
-- Name: solo_entrance_room_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solo_entrance_room_time_idx ON public.solo_live_entrance_events USING btree (room_id, created_at DESC);


--
-- Name: user_presence_last_seen_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_presence_last_seen_idx ON public.user_presence USING btree (last_seen);


--
-- Name: bname; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX bname ON storage.buckets USING btree (name);


--
-- Name: bucket_lifecycle_states_due_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX bucket_lifecycle_states_due_idx ON storage.bucket_lifecycle_states USING btree (next_run_at, bucket_id) WHERE (next_run_at IS NOT NULL);


--
-- Name: buckets_analytics_unique_name_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX buckets_analytics_unique_name_idx ON storage.buckets_analytics USING btree (name) WHERE (deleted_at IS NULL);


--
-- Name: idx_iceberg_namespaces_bucket_id; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX idx_iceberg_namespaces_bucket_id ON storage.iceberg_namespaces USING btree (catalog_id, name);


--
-- Name: idx_iceberg_tables_location; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX idx_iceberg_tables_location ON storage.iceberg_tables USING btree (location);


--
-- Name: idx_iceberg_tables_namespace_id; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX idx_iceberg_tables_namespace_id ON storage.iceberg_tables USING btree (catalog_id, namespace_id, name);


--
-- Name: idx_multipart_uploads_list; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX idx_multipart_uploads_list ON storage.s3_multipart_uploads USING btree (bucket_id, key, created_at);


--
-- Name: idx_objects_bucket_id_name; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX idx_objects_bucket_id_name ON storage.objects USING btree (bucket_id, name COLLATE "C");


--
-- Name: idx_objects_bucket_id_name_lower; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX idx_objects_bucket_id_name_lower ON storage.objects USING btree (bucket_id, lower(name) COLLATE "C");


--
-- Name: idx_objects_current_version; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX idx_objects_current_version ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE (archived_at IS NULL);


--
-- Name: idx_objects_delete_markers; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX idx_objects_delete_markers ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE is_delete_marker;


--
-- Name: idx_objects_null_version; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX idx_objects_null_version ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE (NOT is_versioned);


--
-- Name: lifecycle_abandoned_artifacts_attempted_at_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX lifecycle_abandoned_artifacts_attempted_at_idx ON storage.lifecycle_abandoned_artifacts USING btree (attempted_at);


--
-- Name: name_prefix_search; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX name_prefix_search ON storage.objects USING btree (name text_pattern_ops);


--
-- Name: objects_archived_due_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX objects_archived_due_idx ON storage.objects USING btree (bucket_id, archived_at, name COLLATE "C") INCLUDE (id, version, is_delete_marker) WHERE (archived_at IS NOT NULL);


--
-- Name: objects_archived_order_uq; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX objects_archived_order_uq ON storage.objects USING btree (bucket_id, name COLLATE "C", archived_at) WHERE (archived_at IS NOT NULL);


--
-- Name: objects_bucket_id_name_version_key; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX objects_bucket_id_name_version_key ON storage.objects USING btree (bucket_id, name COLLATE "C", version) NULLS NOT DISTINCT;


--
-- Name: vector_indexes_name_bucket_id_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX vector_indexes_name_bucket_id_idx ON storage.vector_indexes USING btree (name, bucket_id);


--
-- Name: gift_catalog admin_gift_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER admin_gift_audit_trigger AFTER INSERT OR UPDATE ON public.gift_catalog FOR EACH ROW EXECUTE FUNCTION public.log_admin_gift_changes();


--
-- Name: gift_transactions gallery_verified_gift_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER gallery_verified_gift_insert AFTER INSERT ON public.gift_transactions FOR EACH ROW EXECUTE FUNCTION public.record_verified_gallery_gift();


--
-- Name: gift_transactions gallery_verified_gift_status; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER gallery_verified_gift_status AFTER UPDATE OF status ON public.gift_transactions FOR EACH ROW WHEN ((old.status IS DISTINCT FROM new.status)) EXECUTE FUNCTION public.record_verified_gallery_gift();


--
-- Name: gift_transactions gifter_level_snapshot_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER gifter_level_snapshot_insert AFTER INSERT ON public.gift_transactions FOR EACH ROW EXECUTE FUNCTION public.record_gifter_level_snapshot();


--
-- Name: pk_matches live_social_pk_cancel_releases_cohost_v1; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER live_social_pk_cancel_releases_cohost_v1 AFTER UPDATE OF status ON public.pk_matches FOR EACH ROW WHEN (((old.status = 'active'::text) AND (new.status = 'cancelled'::text))) EXECUTE FUNCTION public.live_social_end_cohost_on_pk_cancel();


--
-- Name: gift_transactions multi_guest_points_record_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER multi_guest_points_record_insert AFTER INSERT ON public.gift_transactions FOR EACH ROW EXECUTE FUNCTION public.record_multi_guest_gift_points();


--
-- Name: gift_transactions multiguest_gift_recipient_guard_v1; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER multiguest_gift_recipient_guard_v1 BEFORE INSERT ON public.gift_transactions FOR EACH ROW EXECUTE FUNCTION public.verify_multiguest_gift_recipient();


--
-- Name: gift_transactions pk_verified_gift_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER pk_verified_gift_insert AFTER INSERT ON public.gift_transactions FOR EACH ROW EXECUTE FUNCTION public.pk_apply_verified_gift();


--
-- Name: gift_transactions pk_verified_gift_void; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER pk_verified_gift_void AFTER UPDATE OF status ON public.gift_transactions FOR EACH ROW WHEN ((old.status IS DISTINCT FROM new.status)) EXECUTE FUNCTION public.pk_apply_verified_gift();


--
-- Name: post_comments post_comment_count_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER post_comment_count_trigger AFTER INSERT OR DELETE ON public.post_comments FOR EACH ROW EXECUTE FUNCTION public.sync_post_comment_count();


--
-- Name: profile_follows profile_follow_counts_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER profile_follow_counts_trigger AFTER INSERT OR DELETE ON public.profile_follows FOR EACH ROW EXECUTE FUNCTION public.sync_profile_follow_counts();


--
-- Name: live_invites protect_live_invite_fields; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER protect_live_invite_fields BEFORE UPDATE ON public.live_invites FOR EACH ROW EXECUTE FUNCTION public.protect_live_invite_fields();


--
-- Name: rewarded_ad_provider_callbacks rewarded_ad_accept_callback_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER rewarded_ad_accept_callback_trigger AFTER INSERT ON public.rewarded_ad_provider_callbacks FOR EACH ROW EXECUTE FUNCTION public.accept_rewarded_ad_callback_on_insert();


--
-- Name: rewarded_ad_transactions rewarded_ad_budget_date_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER rewarded_ad_budget_date_trigger BEFORE INSERT OR UPDATE ON public.rewarded_ad_transactions FOR EACH ROW EXECUTE FUNCTION public.set_rewarded_ad_budget_date();


--
-- Name: rewarded_ad_provider_callbacks rewarded_ad_callback_ingestion_lock; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER rewarded_ad_callback_ingestion_lock BEFORE INSERT ON public.rewarded_ad_provider_callbacks FOR EACH STATEMENT EXECUTE FUNCTION public.lock_rewarded_ad_callback_ingestion();


--
-- Name: rewarded_ad_sessions rewarded_ad_recovery_window_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER rewarded_ad_recovery_window_trigger BEFORE INSERT ON public.rewarded_ad_sessions FOR EACH ROW EXECUTE FUNCTION public.set_rewarded_ad_recovery_window();


--
-- Name: buckets enforce_bucket_name_length_trigger; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER enforce_bucket_name_length_trigger BEFORE INSERT OR UPDATE OF name ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.enforce_bucket_name_length();


--
-- Name: buckets enforce_versioning_status_transition; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER enforce_versioning_status_transition BEFORE UPDATE OF versioning_status ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.enforce_versioning_status_transition();


--
-- Name: buckets protect_active_lifecycle_states; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_active_lifecycle_states BEFORE DELETE ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.protect_active_lifecycle_states();


--
-- Name: buckets protect_bucket_control_insert; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_bucket_control_insert BEFORE INSERT ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.protect_bucket_control_columns('service_role');


--
-- Name: buckets protect_bucket_control_update; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_bucket_control_update BEFORE UPDATE OF lifecycle_configuration, lifecycle_configuration_generation ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.protect_bucket_control_columns();


--
-- Name: buckets protect_bucket_control_update_role; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_bucket_control_update_role AFTER UPDATE OF lifecycle_configuration, lifecycle_configuration_generation ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.enforce_bucket_lifecycle_service_role('service_role');


--
-- Name: buckets protect_buckets_delete; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_buckets_delete BEFORE DELETE ON storage.buckets FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete();


--
-- Name: objects protect_objects_delete; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_objects_delete BEFORE DELETE ON storage.objects FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete();


--
-- Name: objects update_objects_updated_at; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER update_objects_updated_at BEFORE UPDATE ON storage.objects FOR EACH ROW EXECUTE FUNCTION storage.update_updated_at_column();


--
-- Name: buckets wake_lifecycle_on_policy_write; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER wake_lifecycle_on_policy_write AFTER INSERT OR UPDATE OF lifecycle_configuration_generation ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.wake_lifecycle_state();


--
-- Name: buckets wake_lifecycle_on_versioning_enable; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER wake_lifecycle_on_versioning_enable AFTER UPDATE OF versioning_status ON storage.buckets FOR EACH ROW WHEN ((new.lifecycle_configuration IS NOT NULL)) EXECUTE FUNCTION storage.wake_lifecycle_state();


--
-- Name: admin_roles admin_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_roles
    ADD CONSTRAINT admin_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: coin_recharges coin_recharges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coin_recharges
    ADD CONSTRAINT coin_recharges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: conversation_members conversation_members_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_members
    ADD CONSTRAINT conversation_members_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;


--
-- Name: conversation_members conversation_members_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_members
    ADD CONSTRAINT conversation_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: dev_gift_test_access dev_gift_test_access_gift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dev_gift_test_access
    ADD CONSTRAINT dev_gift_test_access_gift_id_fkey FOREIGN KEY (gift_id) REFERENCES public.gift_catalog(gift_id) ON DELETE CASCADE;


--
-- Name: dev_gift_test_access dev_gift_test_access_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dev_gift_test_access
    ADD CONSTRAINT dev_gift_test_access_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: gift_livekit_publications gift_livekit_publications_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_livekit_publications
    ADD CONSTRAINT gift_livekit_publications_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.gift_transactions(transaction_id);


--
-- Name: gift_transactions gift_transactions_gift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_transactions
    ADD CONSTRAINT gift_transactions_gift_id_fkey FOREIGN KEY (gift_id) REFERENCES public.gift_catalog(gift_id) ON DELETE RESTRICT;


--
-- Name: gift_transactions gift_transactions_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_transactions
    ADD CONSTRAINT gift_transactions_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES auth.users(id) ON DELETE RESTRICT;


--
-- Name: gift_transactions gift_transactions_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_transactions
    ADD CONSTRAINT gift_transactions_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE RESTRICT;


--
-- Name: gift_wallets gift_wallets_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gift_wallets
    ADD CONSTRAINT gift_wallets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: gifter_level_transaction_snapshots gifter_level_transaction_snapshots_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gifter_level_transaction_snapshots
    ADD CONSTRAINT gifter_level_transaction_snapshots_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.gift_transactions(transaction_id);


--
-- Name: live_audio_guest_seats live_audio_guest_seats_guest_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_audio_guest_seats
    ADD CONSTRAINT live_audio_guest_seats_guest_user_id_fkey FOREIGN KEY (guest_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: live_audio_guest_seats live_audio_guest_seats_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_audio_guest_seats
    ADD CONSTRAINT live_audio_guest_seats_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.live_rooms(id) ON DELETE CASCADE;


--
-- Name: live_gallery_gifts live_gallery_gifts_gift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_gallery_gifts
    ADD CONSTRAINT live_gallery_gifts_gift_id_fkey FOREIGN KEY (gift_id) REFERENCES public.gift_catalog(gift_id);


--
-- Name: live_gallery_weekly_events live_gallery_weekly_events_gift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_gallery_weekly_events
    ADD CONSTRAINT live_gallery_weekly_events_gift_id_fkey FOREIGN KEY (gift_id) REFERENCES public.live_gallery_gifts(gift_id);


--
-- Name: live_gallery_weekly_events live_gallery_weekly_events_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_gallery_weekly_events
    ADD CONSTRAINT live_gallery_weekly_events_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.gift_transactions(transaction_id);


--
-- Name: live_like_taps live_like_taps_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_like_taps
    ADD CONSTRAINT live_like_taps_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.live_rooms(id) ON DELETE CASCADE;


--
-- Name: live_like_taps live_like_taps_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_like_taps
    ADD CONSTRAINT live_like_taps_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: live_room_likes live_room_likes_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_room_likes
    ADD CONSTRAINT live_room_likes_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.live_rooms(id) ON DELETE CASCADE;


--
-- Name: live_rooms live_rooms_host_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_rooms
    ADD CONSTRAINT live_rooms_host_id_fkey FOREIGN KEY (host_id) REFERENCES auth.users(id);


--
-- Name: live_session_viewers live_session_viewers_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_session_viewers
    ADD CONSTRAINT live_session_viewers_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.live_rooms(id) ON DELETE CASCADE;


--
-- Name: live_session_viewers live_session_viewers_viewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_session_viewers
    ADD CONSTRAINT live_session_viewers_viewer_id_fkey FOREIGN KEY (viewer_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: livexa_photo_post_items livexa_photo_post_items_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_photo_post_items
    ADD CONSTRAINT livexa_photo_post_items_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.livexa_photo_posts(id) ON DELETE CASCADE;


--
-- Name: livexa_photo_posts livexa_photo_posts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_photo_posts
    ADD CONSTRAINT livexa_photo_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: livexa_stories livexa_stories_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_stories
    ADD CONSTRAINT livexa_stories_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: livexa_story_reactions livexa_story_reactions_story_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_story_reactions
    ADD CONSTRAINT livexa_story_reactions_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.livexa_stories(id) ON DELETE CASCADE;


--
-- Name: livexa_story_reactions livexa_story_reactions_viewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_story_reactions
    ADD CONSTRAINT livexa_story_reactions_viewer_id_fkey FOREIGN KEY (viewer_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: livexa_story_views livexa_story_views_story_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_story_views
    ADD CONSTRAINT livexa_story_views_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.livexa_stories(id) ON DELETE CASCADE;


--
-- Name: livexa_story_views livexa_story_views_viewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.livexa_story_views
    ADD CONSTRAINT livexa_story_views_viewer_id_fkey FOREIGN KEY (viewer_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: messages messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;


--
-- Name: messages messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: multi_guest_gift_points_ledger multi_guest_gift_points_ledger_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.multi_guest_gift_points_ledger
    ADD CONSTRAINT multi_guest_gift_points_ledger_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.live_rooms(id);


--
-- Name: multi_guest_gift_points_ledger multi_guest_gift_points_ledger_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.multi_guest_gift_points_ledger
    ADD CONSTRAINT multi_guest_gift_points_ledger_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.gift_transactions(transaction_id) ON DELETE CASCADE;


--
-- Name: pk_boost_state pk_boost_state_match_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_boost_state
    ADD CONSTRAINT pk_boost_state_match_id_fkey FOREIGN KEY (match_id) REFERENCES public.pk_matches(id) ON DELETE CASCADE;


--
-- Name: pk_boost_state pk_boost_state_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_boost_state
    ADD CONSTRAINT pk_boost_state_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES auth.users(id);


--
-- Name: pk_double_tap_ledger pk_double_tap_ledger_match_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_double_tap_ledger
    ADD CONSTRAINT pk_double_tap_ledger_match_id_fkey FOREIGN KEY (match_id) REFERENCES public.pk_matches(id);


--
-- Name: pk_gift_score_ledger pk_gift_score_ledger_match_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_gift_score_ledger
    ADD CONSTRAINT pk_gift_score_ledger_match_id_fkey FOREIGN KEY (match_id) REFERENCES public.pk_matches(id) ON DELETE CASCADE;


--
-- Name: pk_gift_score_ledger pk_gift_score_ledger_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_gift_score_ledger
    ADD CONSTRAINT pk_gift_score_ledger_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES auth.users(id);


--
-- Name: pk_gift_score_ledger pk_gift_score_ledger_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_gift_score_ledger
    ADD CONSTRAINT pk_gift_score_ledger_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id);


--
-- Name: pk_gift_score_ledger pk_gift_score_ledger_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_gift_score_ledger
    ADD CONSTRAINT pk_gift_score_ledger_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.gift_transactions(transaction_id) ON DELETE RESTRICT;


--
-- Name: pk_matches pk_matches_host_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_matches
    ADD CONSTRAINT pk_matches_host_id_fkey FOREIGN KEY (host_id) REFERENCES auth.users(id);


--
-- Name: pk_matches pk_matches_opponent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_matches
    ADD CONSTRAINT pk_matches_opponent_id_fkey FOREIGN KEY (opponent_id) REFERENCES auth.users(id);


--
-- Name: pk_matches pk_matches_opponent_live_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_matches
    ADD CONSTRAINT pk_matches_opponent_live_room_id_fkey FOREIGN KEY (opponent_live_room_id) REFERENCES public.live_rooms(id);


--
-- Name: pk_matches pk_matches_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pk_matches
    ADD CONSTRAINT pk_matches_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.live_rooms(id) ON DELETE CASCADE;


--
-- Name: post_comments post_comments_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT post_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id) ON DELETE CASCADE;


--
-- Name: post_comments post_comments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT post_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: post_likes post_likes_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_likes
    ADD CONSTRAINT post_likes_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id) ON DELETE CASCADE;


--
-- Name: post_likes post_likes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_likes
    ADD CONSTRAINT post_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: posts posts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts
    ADD CONSTRAINT posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: profile_follows profile_follows_follower_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_follows
    ADD CONSTRAINT profile_follows_follower_id_fkey FOREIGN KEY (follower_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: profile_follows profile_follows_following_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_follows
    ADD CONSTRAINT profile_follows_following_id_fkey FOREIGN KEY (following_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: reward_coin_wallets reward_coin_wallets_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reward_coin_wallets
    ADD CONSTRAINT reward_coin_wallets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: rewarded_ad_provider_callbacks rewarded_ad_provider_callbacks_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_provider_callbacks
    ADD CONSTRAINT rewarded_ad_provider_callbacks_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.rewarded_ad_sessions(id);


--
-- Name: rewarded_ad_sessions rewarded_ad_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_sessions
    ADD CONSTRAINT rewarded_ad_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: rewarded_ad_transactions rewarded_ad_transactions_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_transactions
    ADD CONSTRAINT rewarded_ad_transactions_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.rewarded_ad_sessions(id);


--
-- Name: rewarded_ad_transactions rewarded_ad_transactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rewarded_ad_transactions
    ADD CONSTRAINT rewarded_ad_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: solo_live_entrance_events solo_live_entrance_events_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solo_live_entrance_events
    ADD CONSTRAINT solo_live_entrance_events_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.live_rooms(id) ON DELETE CASCADE;


--
-- Name: solo_live_entrance_events solo_live_entrance_events_viewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solo_live_entrance_events
    ADD CONSTRAINT solo_live_entrance_events_viewer_id_fkey FOREIGN KEY (viewer_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_presence user_presence_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_presence
    ADD CONSTRAINT user_presence_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: bucket_lifecycle_states bucket_lifecycle_states_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.bucket_lifecycle_states
    ADD CONSTRAINT bucket_lifecycle_states_bucket_id_fkey FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id) ON DELETE CASCADE;


--
-- Name: iceberg_namespaces iceberg_namespaces_catalog_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.iceberg_namespaces
    ADD CONSTRAINT iceberg_namespaces_catalog_id_fkey FOREIGN KEY (catalog_id) REFERENCES storage.buckets_analytics(id) ON DELETE CASCADE;


--
-- Name: iceberg_tables iceberg_tables_catalog_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.iceberg_tables
    ADD CONSTRAINT iceberg_tables_catalog_id_fkey FOREIGN KEY (catalog_id) REFERENCES storage.buckets_analytics(id) ON DELETE CASCADE;


--
-- Name: iceberg_tables iceberg_tables_namespace_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.iceberg_tables
    ADD CONSTRAINT iceberg_tables_namespace_id_fkey FOREIGN KEY (namespace_id) REFERENCES storage.iceberg_namespaces(id) ON DELETE CASCADE;


--
-- Name: objects objects_bucketId_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.objects
    ADD CONSTRAINT "objects_bucketId_fkey" FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id);


--
-- Name: s3_multipart_uploads s3_multipart_uploads_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads
    ADD CONSTRAINT s3_multipart_uploads_bucket_id_fkey FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id);


--
-- Name: s3_multipart_uploads_parts s3_multipart_uploads_parts_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads_parts
    ADD CONSTRAINT s3_multipart_uploads_parts_bucket_id_fkey FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id);


--
-- Name: s3_multipart_uploads_parts s3_multipart_uploads_parts_upload_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads_parts
    ADD CONSTRAINT s3_multipart_uploads_parts_upload_id_fkey FOREIGN KEY (upload_id) REFERENCES storage.s3_multipart_uploads(id) ON DELETE CASCADE;


--
-- Name: vector_indexes vector_indexes_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.vector_indexes
    ADD CONSTRAINT vector_indexes_bucket_id_fkey FOREIGN KEY (bucket_id) REFERENCES storage.buckets_vectors(id);


--
-- Name: gift_catalog Anyone can read enabled gift catalog; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can read enabled gift catalog" ON public.gift_catalog FOR SELECT TO authenticated USING ((enabled = true));


--
-- Name: live_rooms Authenticated users can view active live rooms; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view active live rooms" ON public.live_rooms FOR SELECT TO authenticated USING ((status = 'active'::text));


--
-- Name: live_invites Invitee can respond to live invites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Invitee can respond to live invites" ON public.live_invites FOR UPDATE TO authenticated USING (((invitee_id = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text))) WITH CHECK (((invitee_id = ( SELECT auth.uid() AS uid)) AND (status = ANY (ARRAY['accepted'::text, 'rejected'::text]))));


--
-- Name: pk_matches PK host can create match; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "PK host can create match" ON public.pk_matches FOR INSERT TO authenticated WITH CHECK (((auth.uid() = host_id) AND (status = 'pending'::text) AND (host_score = 0) AND (opponent_score = 0) AND (started_at IS NULL) AND (ended_at IS NULL) AND (EXISTS ( SELECT 1
   FROM public.live_rooms room
  WHERE ((room.id = pk_matches.room_id) AND (room.host_id = auth.uid()) AND (room.status = 'active'::text))))));


--
-- Name: pk_matches PK participants can view their matches; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "PK participants can view their matches" ON public.pk_matches FOR SELECT TO authenticated USING (((auth.uid() = host_id) OR (auth.uid() = opponent_id)));


--
-- Name: live_invites Participants can view live invites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Participants can view live invites" ON public.live_invites FOR SELECT TO authenticated USING (((inviter_id = ( SELECT auth.uid() AS uid)) OR (invitee_id = ( SELECT auth.uid() AS uid))));


--
-- Name: admin_roles Read own admin role; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Read own admin role" ON public.admin_roles FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: gift_transactions Users can read gift transactions involving them; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can read gift transactions involving them" ON public.gift_transactions FOR SELECT TO authenticated USING (((sender_id = ( SELECT auth.uid() AS uid)) OR (recipient_id = ( SELECT auth.uid() AS uid))));


--
-- Name: coin_recharges Users can read own coin recharges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can read own coin recharges" ON public.coin_recharges FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));


--
-- Name: gift_wallets Users can read their own wallet; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can read their own wallet" ON public.gift_wallets FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));


--
-- Name: live_invites Users can send their own live invites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can send their own live invites" ON public.live_invites FOR INSERT TO authenticated WITH CHECK (((inviter_id = ( SELECT auth.uid() AS uid)) AND (invitee_id <> ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND ((invite_type = 'cohost'::text) OR ((invite_type = 'multi_guest'::text) AND (EXISTS ( SELECT 1
   FROM public.live_rooms r
  WHERE ((r.room_name = live_invites.room_name) AND (r.host_id = ( SELECT auth.uid() AS uid)) AND (r.status = 'active'::text))))))));


--
-- Name: admin_audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_gift_audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_gift_audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: coin_recharges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.coin_recharges ENABLE ROW LEVEL SECURITY;

--
-- Name: dev_gift_test_access; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.dev_gift_test_access ENABLE ROW LEVEL SECURITY;

--
-- Name: gift_catalog; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gift_catalog ENABLE ROW LEVEL SECURITY;

--
-- Name: gift_livekit_publications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gift_livekit_publications ENABLE ROW LEVEL SECURITY;

--
-- Name: gift_transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gift_transactions ENABLE ROW LEVEL SECURITY;

--
-- Name: gift_wallets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gift_wallets ENABLE ROW LEVEL SECURITY;

--
-- Name: gifter_level_thresholds; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gifter_level_thresholds ENABLE ROW LEVEL SECURITY;

--
-- Name: gifter_level_transaction_snapshots; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gifter_level_transaction_snapshots ENABLE ROW LEVEL SECURITY;

--
-- Name: live_audio_guest_seats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.live_audio_guest_seats ENABLE ROW LEVEL SECURITY;

--
-- Name: live_gallery_gifts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.live_gallery_gifts ENABLE ROW LEVEL SECURITY;

--
-- Name: live_gallery_gifts live_gallery_gifts_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY live_gallery_gifts_read ON public.live_gallery_gifts FOR SELECT TO authenticated USING (true);


--
-- Name: live_gallery_weekly_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.live_gallery_weekly_events ENABLE ROW LEVEL SECURITY;

--
-- Name: live_invites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.live_invites ENABLE ROW LEVEL SECURITY;

--
-- Name: live_like_taps; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.live_like_taps ENABLE ROW LEVEL SECURITY;

--
-- Name: live_room_likes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.live_room_likes ENABLE ROW LEVEL SECURITY;

--
-- Name: live_rooms; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.live_rooms ENABLE ROW LEVEL SECURITY;

--
-- Name: live_session_viewers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.live_session_viewers ENABLE ROW LEVEL SECURITY;

--
-- Name: livexa_music_tracks livexa_music_approved_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_music_approved_read ON public.livexa_music_tracks FOR SELECT TO authenticated USING ((is_approved = true));


--
-- Name: livexa_music_tracks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.livexa_music_tracks ENABLE ROW LEVEL SECURITY;

--
-- Name: livexa_photo_posts livexa_photo_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_photo_delete ON public.livexa_photo_posts FOR DELETE TO authenticated USING ((user_id = auth.uid()));


--
-- Name: livexa_photo_post_items livexa_photo_items_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_photo_items_read ON public.livexa_photo_post_items FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.livexa_photo_posts p
  WHERE (p.id = livexa_photo_post_items.post_id))));


--
-- Name: livexa_photo_post_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.livexa_photo_post_items ENABLE ROW LEVEL SECURITY;

--
-- Name: livexa_photo_posts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.livexa_photo_posts ENABLE ROW LEVEL SECURITY;

--
-- Name: livexa_photo_posts livexa_photo_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_photo_read ON public.livexa_photo_posts FOR SELECT TO authenticated USING (true);


--
-- Name: posts livexa_posts_owner_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_posts_owner_insert ON public.posts FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));


--
-- Name: livexa_stories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.livexa_stories ENABLE ROW LEVEL SECURITY;

--
-- Name: livexa_stories livexa_story_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_story_delete ON public.livexa_stories FOR DELETE TO authenticated USING ((user_id = auth.uid()));


--
-- Name: livexa_story_reactions livexa_story_reaction_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_story_reaction_delete ON public.livexa_story_reactions FOR DELETE TO authenticated USING ((viewer_id = auth.uid()));


--
-- Name: livexa_story_reactions livexa_story_reaction_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_story_reaction_insert ON public.livexa_story_reactions FOR INSERT TO authenticated WITH CHECK (((viewer_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM public.livexa_stories s
  WHERE ((s.id = livexa_story_reactions.story_id) AND (s.user_id <> auth.uid()) AND (s.expires_at > now()))))));


--
-- Name: livexa_story_reactions livexa_story_reaction_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_story_reaction_update ON public.livexa_story_reactions FOR UPDATE TO authenticated USING ((viewer_id = auth.uid())) WITH CHECK (((viewer_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM public.livexa_stories s
  WHERE ((s.id = livexa_story_reactions.story_id) AND (s.user_id <> auth.uid()) AND (s.expires_at > now()))))));


--
-- Name: livexa_story_reactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.livexa_story_reactions ENABLE ROW LEVEL SECURITY;

--
-- Name: livexa_story_reactions livexa_story_reactions_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_story_reactions_read ON public.livexa_story_reactions FOR SELECT TO authenticated USING (((viewer_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM public.livexa_stories s
  WHERE ((s.id = livexa_story_reactions.story_id) AND (s.user_id = auth.uid()))))));


--
-- Name: livexa_stories livexa_story_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_story_read ON public.livexa_stories FOR SELECT TO authenticated USING (((expires_at > now()) AND ((user_id = auth.uid()) OR (audience = 'public'::text) OR ((audience = 'followers'::text) AND (EXISTS ( SELECT 1
   FROM public.profile_follows f
  WHERE ((f.follower_id = auth.uid()) AND (f.following_id = livexa_stories.user_id))))))));


--
-- Name: livexa_story_views livexa_story_view_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_story_view_insert ON public.livexa_story_views FOR INSERT TO authenticated WITH CHECK (((viewer_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM public.livexa_stories s
  WHERE ((s.id = livexa_story_views.story_id) AND (s.user_id <> auth.uid()) AND (s.expires_at > now()))))));


--
-- Name: livexa_story_views; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.livexa_story_views ENABLE ROW LEVEL SECURITY;

--
-- Name: livexa_story_views livexa_story_views_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY livexa_story_views_read ON public.livexa_story_views FOR SELECT TO authenticated USING (((viewer_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM public.livexa_stories s
  WHERE ((s.id = livexa_story_views.story_id) AND (s.user_id = auth.uid()))))));


--
-- Name: multi_guest_gift_points_ledger; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.multi_guest_gift_points_ledger ENABLE ROW LEVEL SECURITY;

--
-- Name: pk_boost_state; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pk_boost_state ENABLE ROW LEVEL SECURITY;

--
-- Name: pk_double_tap_ledger; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pk_double_tap_ledger ENABLE ROW LEVEL SECURITY;

--
-- Name: pk_gift_score_ledger; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pk_gift_score_ledger ENABLE ROW LEVEL SECURITY;

--
-- Name: pk_matches; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pk_matches ENABLE ROW LEVEL SECURITY;

--
-- Name: profile_follows; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profile_follows ENABLE ROW LEVEL SECURITY;

--
-- Name: profile_follows profile_follows_delete_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profile_follows_delete_own ON public.profile_follows FOR DELETE TO authenticated USING ((auth.uid() = follower_id));


--
-- Name: profile_follows profile_follows_insert_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profile_follows_insert_own ON public.profile_follows FOR INSERT TO authenticated WITH CHECK (((auth.uid() = follower_id) AND (follower_id <> following_id)));


--
-- Name: profile_follows profile_follows_select_authenticated; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profile_follows_select_authenticated ON public.profile_follows FOR SELECT TO authenticated USING (true);


--
-- Name: reward_coin_wallets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reward_coin_wallets ENABLE ROW LEVEL SECURITY;

--
-- Name: rewarded_ad_audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rewarded_ad_audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: rewarded_ad_provider_callbacks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rewarded_ad_provider_callbacks ENABLE ROW LEVEL SECURITY;

--
-- Name: rewarded_ad_provider_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rewarded_ad_provider_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: rewarded_ad_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rewarded_ad_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: rewarded_ad_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rewarded_ad_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: rewarded_ad_transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rewarded_ad_transactions ENABLE ROW LEVEL SECURITY;

--
-- Name: solo_live_entrance_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.solo_live_entrance_events ENABLE ROW LEVEL SECURITY;

--
-- Name: user_presence; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;

--
-- Name: bucket_lifecycle_states; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.bucket_lifecycle_states ENABLE ROW LEVEL SECURITY;

--
-- Name: buckets; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;

--
-- Name: buckets_analytics; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.buckets_analytics ENABLE ROW LEVEL SECURITY;

--
-- Name: buckets_vectors; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.buckets_vectors ENABLE ROW LEVEL SECURITY;

--
-- Name: objects gift_assets_dev_test_read; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY gift_assets_dev_test_read ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'gift-assets'::text) AND public.can_read_dev_test_gift_asset(name)));


--
-- Name: objects gift_assets_published_read; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY gift_assets_published_read ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'gift-assets'::text) AND (EXISTS ( SELECT 1
   FROM public.gift_catalog g
  WHERE ((g.asset_source = 'remote'::text) AND (g.enabled = true) AND (g.sendable = true) AND (g.asset_ready = true) AND ((((objects.name = g.thumbnail_url) OR (objects.name = g.animation_url)) OR (objects.name = g.audio_url)) OR (objects.name = g.animation_config_url)))))));


--
-- Name: objects gift_assets_super_admin_insert; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY gift_assets_super_admin_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'gift-assets'::text) AND (EXISTS ( SELECT 1
   FROM public.admin_roles
  WHERE ((admin_roles.user_id = auth.uid()) AND (admin_roles.role = 'super_admin'::text) AND (admin_roles.is_active = true))))));


--
-- Name: objects gift_assets_super_admin_select; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY gift_assets_super_admin_select ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'gift-assets'::text) AND (EXISTS ( SELECT 1
   FROM public.admin_roles
  WHERE ((admin_roles.user_id = auth.uid()) AND (admin_roles.role = 'super_admin'::text) AND (admin_roles.is_active = true))))));


--
-- Name: iceberg_namespaces; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.iceberg_namespaces ENABLE ROW LEVEL SECURITY;

--
-- Name: iceberg_tables; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.iceberg_tables ENABLE ROW LEVEL SECURITY;

--
-- Name: lifecycle_abandoned_artifacts; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.lifecycle_abandoned_artifacts ENABLE ROW LEVEL SECURITY;

--
-- Name: objects live_social_avatar_insert; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY live_social_avatar_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'Live Social'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND ((storage.foldername(name))[2] = 'avatars'::text)));


--
-- Name: objects live_social_cover_insert; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY live_social_cover_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'Live Social'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND ((storage.foldername(name))[2] = 'covers'::text)));


--
-- Name: objects livexa_identity_lockdown_v1; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY livexa_identity_lockdown_v1 ON storage.objects AS RESTRICTIVE TO authenticated, anon USING ((bucket_id IS DISTINCT FROM 'livexa-identity-private'::text)) WITH CHECK ((bucket_id IS DISTINCT FROM 'livexa-identity-private'::text));


--
-- Name: objects livexa_music_audio_read; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY livexa_music_audio_read ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'livexa-music'::text) AND (EXISTS ( SELECT 1
   FROM public.livexa_music_tracks track
  WHERE ((track.object_path = objects.name) AND (track.is_approved = true))))));


--
-- Name: objects livexa_photo_media_read; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY livexa_photo_media_read ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'livexa-photo-posts'::text) AND (EXISTS ( SELECT 1
   FROM public.livexa_photo_post_items i
  WHERE (i.object_path = objects.name)))));


--
-- Name: objects livexa_photo_upload; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY livexa_photo_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'livexa-photo-posts'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND (array_length(storage.foldername(name), 1) = 2) AND (lower(storage.extension(name)) = ANY (ARRAY['jpg'::text, 'jpeg'::text, 'png'::text, 'webp'::text]))));


--
-- Name: objects livexa_post_thumbnail_insert; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY livexa_post_thumbnail_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'Live Social'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND ((storage.foldername(name))[2] = 'thumbnails'::text) AND (array_length(storage.foldername(name), 1) = 2) AND (storage.extension(name) = ANY (ARRAY['jpg'::text, 'jpeg'::text]))));


--
-- Name: objects livexa_post_video_insert; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY livexa_post_video_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'Live Social'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND (array_length(storage.foldername(name), 1) = 1) AND (storage.extension(name) = 'mp4'::text)));


--
-- Name: objects livexa_story_media_read; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY livexa_story_media_read ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'livexa-stories'::text) AND (EXISTS ( SELECT 1
   FROM public.livexa_stories s
  WHERE ((s.object_path = objects.name) AND (s.expires_at > now()))))));


--
-- Name: objects livexa_story_upload; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY livexa_story_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'livexa-stories'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND (array_length(storage.foldername(name), 1) = 2) AND (lower(storage.extension(name)) = ANY (ARRAY['jpg'::text, 'jpeg'::text, 'png'::text, 'webp'::text, 'mp4'::text]))));


--
-- Name: migrations; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.migrations ENABLE ROW LEVEL SECURITY;

--
-- Name: objects; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

--
-- Name: s3_multipart_uploads; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.s3_multipart_uploads ENABLE ROW LEVEL SECURITY;

--
-- Name: s3_multipart_uploads_parts; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.s3_multipart_uploads_parts ENABLE ROW LEVEL SECURITY;

--
-- Name: vector_indexes; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.vector_indexes ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict uVCzzcHexezBayV10ZgzNjwbMXJlEb9ff0dcuOXkox5s3tFj2Gl1Kj2Tb23E40Q

