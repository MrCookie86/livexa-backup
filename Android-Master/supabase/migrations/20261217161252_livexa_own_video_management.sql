BEGIN;

ALTER TABLE public.posts
ADD COLUMN visibility text NOT NULL DEFAULT 'account'
CHECK (visibility IN ('account','only_me'));

-- Account privacy is still required for all video access.

ALTER POLICY livexa_video_posts_read
ON public.posts
USING (
    public.livexa_can_view_account_content(user_id)
    AND (
        visibility = 'account'
        OR user_id = auth.uid()
    )
);

CREATE OR REPLACE FUNCTION public.livexa_can_view_video_post(
    p_post_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.posts p
        WHERE p.id = p_post_id
          AND public.livexa_can_view_account_content(p.user_id)
          AND (
              p.visibility = 'account'
              OR p.user_id = auth.uid()
          )
    );
$function$;

CREATE OR REPLACE FUNCTION public.livexa_can_read_video_object(
    p_object_path text
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT
        auth.uid() IS NOT NULL
        AND public.livexa_current_session_is_active()
        AND EXISTS (
            SELECT 1
            FROM public.posts p
            WHERE (
                p.video_object_path = p_object_path
                OR p.thumbnail_object_path = p_object_path
            )
            AND split_part(p_object_path,'/',1) = p.user_id::text
            AND public.livexa_can_view_account_content(p.user_id)
            AND (
                p.visibility = 'account'
                OR p.user_id = auth.uid()
            )
        );
$function$;

CREATE POLICY livexa_individual_video_comment_guard
ON public.post_comments
AS RESTRICTIVE
FOR INSERT TO authenticated
WITH CHECK (
    public.livexa_can_view_video_post(post_id)
);

-- Exclude individual private videos from Global Search.

DO $block$
DECLARE
    v_old text;
    v_new text;
BEGIN
    SELECT pg_get_functiondef(
        'public.livexa_global_search(uuid,text,text,integer,integer,uuid[])'::regprocedure
    ) INTO v_old;

    v_new := replace(
        v_old,
        'WHERE v.video_object_path IS NOT NULL',
        'WHERE v.video_object_path IS NOT NULL AND v.visibility = ''account'''
    );

    IF v_old = v_new THEN
        RAISE EXCEPTION 'Reviewed Global Search privacy anchor missing';
    END IF;

    EXECUTE v_new;
END;
$block$;

-- Durable media cleanup receipts. No direct client writes.

CREATE TABLE public.livexa_deleted_video_media (
    user_id uuid NOT NULL,
    object_path text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id,object_path),
    CHECK (split_part(object_path,'/',1) = user_id::text)
);

ALTER TABLE public.livexa_deleted_video_media
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.livexa_deleted_video_media
FROM PUBLIC,anon,authenticated;

-- Prevent queued media from being reattached.
-- Prevent shared files from bypassing individual-post privacy.

CREATE FUNCTION public.livexa_guard_individual_video_media()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_path text;
BEGIN
    FOR v_path IN
        SELECT DISTINCT u.path
        FROM unnest(
            ARRAY[NEW.video_object_path,NEW.thumbnail_object_path]
        ) AS u(path)
        WHERE u.path IS NOT NULL
        ORDER BY u.path
    LOOP
        PERFORM pg_advisory_xact_lock(
            hashtextextended(v_path,0)
        );

        IF EXISTS (
            SELECT 1
            FROM public.livexa_deleted_video_media q
            WHERE q.object_path = v_path
        ) THEN
            RAISE EXCEPTION 'This media is pending deletion';
        END IF;

        IF EXISTS (
            SELECT 1 FROM public.posts p
            WHERE p.id IS DISTINCT FROM NEW.id
              AND (
                  p.video_object_path = v_path
                  OR p.thumbnail_object_path = v_path
              )
              AND (
                  NEW.visibility = 'only_me'
                  OR p.visibility = 'only_me'
              )
        ) THEN
            RAISE EXCEPTION 'Shared media cannot be changed to private independently';
        END IF;
    END LOOP;

    RETURN NEW;
END;
$function$;

CREATE TRIGGER livexa_individual_video_media_guard
BEFORE INSERT OR UPDATE OF visibility,video_object_path,thumbnail_object_path
ON public.posts
FOR EACH ROW
EXECUTE FUNCTION public.livexa_guard_individual_video_media();

-- Enqueue only genuine deleted-post media with no remaining references.

CREATE FUNCTION public.livexa_queue_deleted_video_media()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_path text;
BEGIN
    FOR v_path IN
        SELECT DISTINCT u.path
        FROM unnest(
            ARRAY[OLD.video_object_path,OLD.thumbnail_object_path]
        ) AS u(path)
        WHERE u.path IS NOT NULL
        ORDER BY u.path
    LOOP
        PERFORM pg_advisory_xact_lock(
            hashtextextended(v_path,0)
        );

        IF split_part(v_path,'/',1) = OLD.user_id::text
           AND NOT EXISTS (
               SELECT 1 FROM public.posts p
               WHERE p.video_object_path = v_path
                  OR p.thumbnail_object_path = v_path
           )
        THEN
            INSERT INTO public.livexa_deleted_video_media(
                user_id,object_path
            )
            VALUES (OLD.user_id,v_path)
            ON CONFLICT DO NOTHING;
        END IF;
    END LOOP;

    RETURN OLD;
END;
$function$;

CREATE TRIGGER livexa_deleted_video_cleanup_queue
AFTER DELETE ON public.posts
FOR EACH ROW
EXECUTE FUNCTION public.livexa_queue_deleted_video_media();

CREATE FUNCTION public.livexa_can_cleanup_video_object(
    p_object_path text
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT coalesce(
        auth.uid() IS NOT NULL
        AND public.livexa_current_session_is_active()
        AND split_part(p_object_path,'/',1) = auth.uid()::text
        AND EXISTS (
            SELECT 1
            FROM public.livexa_deleted_video_media q
            WHERE q.user_id = auth.uid()
              AND q.object_path = p_object_path
        )
        AND NOT EXISTS (
            SELECT 1 FROM public.posts p
            WHERE p.video_object_path = p_object_path
               OR p.thumbnail_object_path = p_object_path
        ),
        false
    );
$function$;

-- Storage API requires both read and delete access for cleanup.
-- Only verified orphan media belonging to the current owner qualifies.

ALTER POLICY livexa_video_storage_delete_guard
ON storage.objects
USING (
    bucket_id <> 'livexa-video-posts'
    OR public.livexa_can_cleanup_video_object(name)
);

ALTER POLICY livexa_video_storage_read_guard
ON storage.objects
USING (
    bucket_id <> 'livexa-video-posts'
    OR public.livexa_can_read_video_object(name)
    OR public.livexa_can_cleanup_video_object(name)
);

CREATE POLICY livexa_video_cleanup_read
ON storage.objects
FOR SELECT TO authenticated
USING (
    bucket_id = 'livexa-video-posts'
    AND public.livexa_can_cleanup_video_object(name)
);

CREATE POLICY livexa_video_cleanup_delete
ON storage.objects
FOR DELETE TO authenticated
USING (
    bucket_id = 'livexa-video-posts'
    AND public.livexa_can_cleanup_video_object(name)
);

-- Own-video management RPCs.

CREATE FUNCTION public.livexa_set_own_video_visibility(
    p_expected_user_id uuid,
    p_post_id uuid,
    p_visibility text
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    IF p_visibility IS NULL
       OR p_visibility NOT IN ('account','only_me')
    THEN
        RAISE EXCEPTION 'Invalid visibility';
    END IF;

    UPDATE public.posts
    SET visibility = p_visibility
    WHERE id = p_post_id
      AND user_id = p_expected_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Video unavailable or not owned by you';
    END IF;
END;
$function$;

CREATE FUNCTION public.livexa_delete_own_video(
    p_expected_user_id uuid,
    p_post_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    DELETE FROM public.posts
    WHERE id = p_post_id
      AND user_id = p_expected_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Video unavailable or not owned by you';
    END IF;
END;
$function$;

CREATE FUNCTION public.livexa_pending_video_cleanup(
    p_expected_user_id uuid
)
RETURNS TABLE (object_path text)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT q.object_path
    FROM public.livexa_deleted_video_media q
    WHERE q.user_id = p_expected_user_id
      AND public.livexa_can_cleanup_video_object(q.object_path)
    ORDER BY q.created_at
    LIMIT 100;
END;
$function$;

CREATE FUNCTION public.livexa_finish_video_cleanup(
    p_expected_user_id uuid,
    p_paths text[]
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

    DELETE FROM public.livexa_deleted_video_media q
    WHERE q.user_id = p_expected_user_id
      AND q.object_path = ANY(p_paths)
      AND NOT EXISTS (
          SELECT 1 FROM storage.objects o
          WHERE o.bucket_id = 'livexa-video-posts'
            AND o.name = q.object_path
      );
END;
$function$;

REVOKE ALL ON FUNCTION
    public.livexa_guard_individual_video_media(),
    public.livexa_queue_deleted_video_media(),
    public.livexa_can_cleanup_video_object(text),
    public.livexa_set_own_video_visibility(uuid,uuid,text),
    public.livexa_delete_own_video(uuid,uuid),
    public.livexa_pending_video_cleanup(uuid),
    public.livexa_finish_video_cleanup(uuid,text[])
FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION
    public.livexa_can_cleanup_video_object(text),
    public.livexa_set_own_video_visibility(uuid,uuid,text),
    public.livexa_delete_own_video(uuid,uuid),
    public.livexa_pending_video_cleanup(uuid),
    public.livexa_finish_video_cleanup(uuid,text[])
TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;