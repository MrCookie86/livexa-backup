BEGIN;

LOCK TABLE public.posts, public.post_likes
IN SHARE ROW EXCLUSIVE MODE;

-- Prevent clients from manually creating or changing like counts.

CREATE OR REPLACE FUNCTION public.livexa_guard_video_like_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.likes_count := 0;

    ELSIF NEW.likes_count IS DISTINCT FROM OLD.likes_count
       AND current_user NOT IN ('postgres', 'supabase_admin')
    THEN
        RAISE EXCEPTION 'Like counts are managed by the server'
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS livexa_guard_video_like_count
ON public.posts;

CREATE TRIGGER livexa_guard_video_like_count
BEFORE INSERT OR UPDATE OF likes_count
ON public.posts
FOR EACH ROW
EXECUTE FUNCTION public.livexa_guard_video_like_count();

-- Automatically maintain the real count.

CREATE OR REPLACE FUNCTION public.livexa_sync_video_like_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN

        UPDATE public.posts
        SET likes_count = COALESCE(likes_count, 0) + 1
        WHERE id = NEW.post_id;

    ELSIF TG_OP = 'DELETE' THEN

        UPDATE public.posts
        SET likes_count = GREATEST(
            COALESCE(likes_count, 0) - 1,
            0
        )
        WHERE id = OLD.post_id;

    ELSIF TG_OP = 'UPDATE' THEN

        IF NEW.post_id IS DISTINCT FROM OLD.post_id THEN

            PERFORM p.id
            FROM public.posts p
            WHERE p.id IN (OLD.post_id, NEW.post_id)
            ORDER BY p.id
            FOR NO KEY UPDATE;

            UPDATE public.posts
            SET likes_count = GREATEST(
                COALESCE(likes_count, 0) - 1,
                0
            )
            WHERE id = OLD.post_id;

            UPDATE public.posts
            SET likes_count = COALESCE(likes_count, 0) + 1
            WHERE id = NEW.post_id;

        END IF;

    END IF;

    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION
public.livexa_sync_video_like_count()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.livexa_guard_video_like_count()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS livexa_sync_video_like_count
ON public.post_likes;

CREATE TRIGGER livexa_sync_video_like_count
AFTER INSERT OR DELETE OR UPDATE OF post_id
ON public.post_likes
FOR EACH ROW
EXECUTE FUNCTION public.livexa_sync_video_like_count();

-- Restore accurate counts from already saved likes.

UPDATE public.posts p
SET likes_count = (
    SELECT COUNT(*)::integer
    FROM public.post_likes l
    WHERE l.post_id = p.id
);

-- Verify every video before committing.

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.posts p
        WHERE p.likes_count IS DISTINCT FROM (
            SELECT COUNT(*)::integer
            FROM public.post_likes l
            WHERE l.post_id = p.id
        )
    ) THEN
        RAISE EXCEPTION 'Like count verification failed';
    END IF;
END;
$$;

\echo ==== VERIFIED REAL VIDEO LIKES ====

SELECT
    p.id,
    p.likes_count AS stored_likes,
    COUNT(l.id) AS actual_likes
FROM public.posts p
LEFT JOIN public.post_likes l
    ON l.post_id = p.id
GROUP BY p.id, p.likes_count
ORDER BY actual_likes DESC;

\echo ==== TOTAL VERIFIED LIKES ====

SELECT
    (SELECT SUM(likes_count) FROM public.posts)
        AS stored_total,
    (SELECT COUNT(*) FROM public.post_likes)
        AS actual_total;

COMMIT;