BEGIN;

CREATE TABLE public.livexa_search_history (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    normalized_query text NOT NULL,
    query text NOT NULL,
    last_searched_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, normalized_query),
    CHECK (
        char_length(query) BETWEEN 1 AND 80
        AND query = btrim(query)
        AND normalized_query = lower(query)
    )
);

CREATE INDEX livexa_search_history_recent_idx
ON public.livexa_search_history(user_id, last_searched_at DESC);

ALTER TABLE public.livexa_search_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.livexa_search_history
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.livexa_search_history TO authenticated;

CREATE POLICY livexa_search_history_owner_read
ON public.livexa_search_history
FOR SELECT TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND public.livexa_current_session_is_active()
);

CREATE FUNCTION public.livexa_global_search(
    p_expected_user_id uuid,
    p_query text,
    p_kind text,
    p_offset integer,
    p_limit integer,
    p_connected_host_ids uuid[]
)
RETURNS TABLE (
    result_id uuid,
    owner_id uuid,
    username text,
    display_name text,
    avatar_url text,
    caption text,
    room_name text,
    mode text
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_query text := lower(btrim(p_query));
    v_match text;
    v_offset integer := greatest(0, least(coalesce(p_offset, 0), 1000));
    v_limit integer := greatest(1, least(coalesce(p_limit, 26), 26));
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
       OR public.livexa_inbox_active_user(p_expected_user_id) IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    IF v_query IS NULL OR char_length(v_query) NOT BETWEEN 1 AND 80
    THEN
        RETURN;
    END IF;

    IF p_kind = 'users' THEN
        v_match := ltrim(v_query, '@');
        IF v_match = '' THEN RETURN; END IF;

        RETURN QUERY
        SELECT
            p.id, p.id, p.username, p.display_name, p.avatar_url,
            NULL::text, NULL::text, NULL::text
        FROM public.profiles p
        WHERE coalesce(p.username, '') <> ''
          AND left(lower(p.username), 5) <> 'anon_'
          AND public.livexa_inbox_active_user(p.id)
          AND NOT public.livexa_is_account_blocked(p.id)
          AND (
              strpos(lower(coalesce(p.username, '')), v_match) > 0
              OR strpos(lower(coalesce(p.display_name, '')), v_match) > 0
          )
        ORDER BY
            CASE
                WHEN lower(p.username) = v_match THEN 0
                WHEN strpos(lower(p.username), v_match) = 1 THEN 1
                ELSE 2
            END,
            p.username, p.id
        OFFSET v_offset LIMIT v_limit;

    ELSIF p_kind IN ('videos', 'hashtags') THEN
        v_match := CASE
            WHEN p_kind = 'hashtags' THEN ltrim(v_query, '#')
            ELSE v_query
        END;

        IF v_match = '' THEN RETURN; END IF;

        RETURN QUERY
        SELECT
            v.id, v.user_id, p.username, p.display_name,
            p.avatar_url, v.caption, NULL::text, NULL::text
        FROM public.posts v
        JOIN public.profiles p ON p.id = v.user_id
        WHERE v.video_object_path IS NOT NULL
          AND public.livexa_can_view_account_content(v.user_id)
          AND public.livexa_can_view_video_post(v.id)
          AND (
              (
                  p_kind = 'videos'
                  AND strpos(lower(coalesce(v.caption, '')), v_match) > 0
              )
              OR (
                  p_kind = 'hashtags'
                  AND EXISTS (
                      SELECT 1
                      FROM regexp_matches(
                          coalesce(v.caption, ''),
                          '#([[:alnum:]_]+)',
                          'g'
                      ) AS h(parts)
                      WHERE strpos(lower(h.parts[1]), v_match) = 1
                  )
              )
          )
        ORDER BY v.created_at DESC, v.id
        OFFSET v_offset LIMIT v_limit;

    ELSIF p_kind = 'live' THEN
        v_match := ltrim(v_query, '@');
        IF v_match = '' THEN RETURN; END IF;

        RETURN QUERY
        SELECT
            r.id, r.host_id, p.username, p.display_name,
            p.avatar_url, NULL::text, r.room_name, r.mode
        FROM public.live_rooms r
        JOIN public.profiles p ON p.id = r.host_id
        WHERE r.status = 'active'
          AND r.ended_at IS NULL
          AND r.mode IN ('solo', 'multiGuest', 'pk')
          AND r.host_id = ANY(
              coalesce(p_connected_host_ids, ARRAY[]::uuid[])
          )
          AND public.livexa_can_view_account_content(r.host_id)
          AND (
              strpos(lower(coalesce(p.username, '')), v_match) > 0
              OR strpos(lower(coalesce(p.display_name, '')), v_match) > 0
          )
        ORDER BY r.created_at DESC, r.id
        OFFSET v_offset LIMIT v_limit;

    ELSE
        RAISE EXCEPTION 'Invalid search category';
    END IF;
END;
$function$;

CREATE FUNCTION public.livexa_validate_search_live(
    p_expected_user_id uuid,
    p_room_id uuid,
    p_host_id uuid,
    p_room_name text
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT coalesce(
        auth.uid() = p_expected_user_id
        AND public.livexa_current_session_is_active()
        AND public.livexa_can_view_account_content(p_host_id)
        AND EXISTS (
            SELECT 1
            FROM public.live_rooms r
            WHERE r.id = p_room_id
              AND r.host_id = p_host_id
              AND r.room_name = p_room_name
              AND r.status = 'active'
              AND r.ended_at IS NULL
              AND r.mode IN ('solo', 'multiGuest', 'pk')
        ),
        false
    );
$function$;

CREATE FUNCTION public.livexa_record_search_history(
    p_expected_user_id uuid,
    p_query text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_query text := btrim(p_query);
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    IF v_query IS NULL OR char_length(v_query) NOT BETWEEN 1 AND 80
    THEN
        RAISE EXCEPTION 'Invalid search query';
    END IF;

    INSERT INTO public.livexa_search_history(
        user_id, normalized_query, query, last_searched_at
    )
    VALUES (
        p_expected_user_id, lower(v_query), v_query, clock_timestamp()
    )
    ON CONFLICT (user_id, normalized_query)
    DO UPDATE SET
        query = EXCLUDED.query,
        last_searched_at = clock_timestamp();

    DELETE FROM public.livexa_search_history h
    WHERE h.user_id = p_expected_user_id
      AND h.normalized_query IN (
          SELECT old.normalized_query
          FROM public.livexa_search_history old
          WHERE old.user_id = p_expected_user_id
          ORDER BY old.last_searched_at DESC, old.normalized_query
          OFFSET 100
      );
END;
$function$;

CREATE FUNCTION public.livexa_clear_search_history(
    p_expected_user_id uuid,
    p_query text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    DELETE FROM public.livexa_search_history h
    WHERE h.user_id = p_expected_user_id
      AND (
          p_query IS NULL
          OR h.normalized_query = lower(btrim(p_query))
      );
END;
$function$;

REVOKE ALL ON FUNCTION
public.livexa_global_search(uuid,text,text,integer,integer,uuid[])
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.livexa_validate_search_live(uuid,uuid,uuid,text)
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.livexa_record_search_history(uuid,text)
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.livexa_clear_search_history(uuid,text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_global_search(uuid,text,text,integer,integer,uuid[])
TO authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_validate_search_live(uuid,uuid,uuid,text)
TO authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_record_search_history(uuid,text)
TO authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_clear_search_history(uuid,text)
TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;