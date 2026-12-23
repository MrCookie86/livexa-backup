BEGIN;

CREATE TABLE IF NOT EXISTS public.livexa_profile_stats_signal (
    profile_id uuid PRIMARY KEY
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    revision bigint NOT NULL DEFAULT 1
);

ALTER TABLE public.livexa_profile_stats_signal
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.livexa_profile_stats_signal
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.livexa_profile_stats_signal
TO authenticated;

DROP POLICY IF EXISTS livexa_profile_stats_signal_read
ON public.livexa_profile_stats_signal;

CREATE POLICY livexa_profile_stats_signal_read
ON public.livexa_profile_stats_signal
FOR SELECT TO authenticated
USING (
    public.livexa_current_session_is_active()
    AND public.livexa_can_view_account_content(profile_id)
);

CREATE OR REPLACE FUNCTION public.livexa_get_realtime_profile_stats(
    p_profile_id uuid
)
RETURNS TABLE (
    followers bigint,
    following bigint,
    likes bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
    SELECT
        COALESCE(pr.followers_count, 0)::bigint,
        COALESCE(pr.following_count, 0)::bigint,
        COALESCE((
            SELECT SUM(p.likes_count)
            FROM public.posts p
            WHERE p.user_id = pr.id
        ), 0)::bigint
    FROM public.profiles pr
    WHERE pr.id = p_profile_id
      AND auth.uid() IS NOT NULL
      AND public.livexa_current_session_is_active()
      AND (
          pr.id = auth.uid()
          OR NOT public.livexa_is_account_blocked(pr.id)
      );
$function$;

REVOKE ALL ON FUNCTION
public.livexa_get_realtime_profile_stats(uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
public.livexa_get_realtime_profile_stats(uuid)
TO authenticated;

CREATE OR REPLACE FUNCTION public.livexa_emit_profile_stats()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    owner_id uuid;
    owner_ids uuid[] := ARRAY[]::uuid[];
BEGIN

    IF TG_TABLE_NAME = 'profiles' THEN

        IF NEW.followers_count IS NOT DISTINCT FROM OLD.followers_count
        AND NEW.following_count IS NOT DISTINCT FROM OLD.following_count
        THEN
            RETURN NULL;
        END IF;

        owner_ids := ARRAY[NEW.id];

    ELSIF TG_TABLE_NAME = 'posts' THEN

        IF TG_OP = 'INSERT' THEN
            IF NEW.visibility = 'account' THEN
                owner_ids := ARRAY[NEW.user_id];
            END IF;

        ELSIF TG_OP = 'DELETE' THEN
            IF OLD.visibility = 'account' THEN
                owner_ids := ARRAY[OLD.user_id];
            END IF;

        ELSIF TG_OP = 'UPDATE' THEN

            IF NEW.likes_count IS NOT DISTINCT FROM OLD.likes_count
            AND NEW.visibility IS NOT DISTINCT FROM OLD.visibility
            AND NEW.user_id IS NOT DISTINCT FROM OLD.user_id
            THEN
                RETURN NULL;
            END IF;

            IF OLD.visibility = 'account' THEN
                owner_ids := array_append(owner_ids, OLD.user_id);
            END IF;

            IF NEW.visibility = 'account' THEN
                owner_ids := array_append(owner_ids, NEW.user_id);
            END IF;

        END IF;

    END IF;

    FOR owner_id IN
        SELECT DISTINCT u.id
        FROM unnest(owner_ids) AS u(id)
        JOIN public.profiles p ON p.id = u.id
        ORDER BY u.id
    LOOP

        INSERT INTO public.livexa_profile_stats_signal AS s (
            profile_id, revision
        )
        VALUES (owner_id, 1)
        ON CONFLICT (profile_id)
        DO UPDATE SET revision = s.revision + 1;

    END LOOP;

    RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.livexa_emit_profile_stats()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS livexa_profile_follow_stat_signal
ON public.profiles;

CREATE TRIGGER livexa_profile_follow_stat_signal
AFTER UPDATE OF followers_count, following_count
ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.livexa_emit_profile_stats();

DROP TRIGGER IF EXISTS livexa_profile_video_stat_signal
ON public.posts;

CREATE TRIGGER livexa_profile_video_stat_signal
AFTER INSERT OR DELETE OR UPDATE OF likes_count, visibility, user_id
ON public.posts
FOR EACH ROW
EXECUTE FUNCTION public.livexa_emit_profile_stats();

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'livexa_profile_stats_signal'
    ) THEN
        ALTER PUBLICATION supabase_realtime
        ADD TABLE public.livexa_profile_stats_signal;
    END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;