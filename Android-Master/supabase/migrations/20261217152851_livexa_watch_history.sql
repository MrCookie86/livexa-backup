BEGIN;

CREATE TABLE public.livexa_watch_history (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    last_watched_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, post_id)
);

CREATE INDEX livexa_watch_history_recent_idx
ON public.livexa_watch_history (
    user_id, last_watched_at DESC, post_id
);

ALTER TABLE public.livexa_watch_history
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.livexa_watch_history
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.livexa_watch_history
TO authenticated;

CREATE POLICY livexa_watch_history_owner_read
ON public.livexa_watch_history
FOR SELECT
TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND public.livexa_current_session_is_active()
);

CREATE FUNCTION public.livexa_record_watch_history(
    p_expected_user_id uuid,
    p_post_id uuid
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
        RAISE EXCEPTION 'Access denied'
            USING ERRCODE = '42501';
    END IF;

    IF public.livexa_can_view_video_post(p_post_id) IS NOT TRUE
    THEN
        RETURN;
    END IF;

    INSERT INTO public.livexa_watch_history (
        user_id, post_id, last_watched_at
    )
    VALUES (
        p_expected_user_id, p_post_id, clock_timestamp()
    )
    ON CONFLICT (user_id, post_id)
    DO UPDATE SET last_watched_at = clock_timestamp();
END;
$function$;

CREATE FUNCTION public.livexa_clear_watch_history(
    p_expected_user_id uuid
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
        RAISE EXCEPTION 'Access denied'
            USING ERRCODE = '42501';
    END IF;

    DELETE FROM public.livexa_watch_history
    WHERE user_id = p_expected_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION
public.livexa_record_watch_history(uuid, uuid)
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.livexa_clear_watch_history(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_record_watch_history(uuid, uuid)
TO authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_clear_watch_history(uuid)
TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;