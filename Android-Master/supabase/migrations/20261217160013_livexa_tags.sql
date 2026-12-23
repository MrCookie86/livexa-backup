BEGIN;

ALTER TABLE public.livexa_privacy_settings
DROP CONSTRAINT livexa_privacy_settings_tags_check;

ALTER TABLE public.livexa_privacy_settings
ADD CONSTRAINT livexa_privacy_settings_tags_check
CHECK (tags IN ('everyone','people_you_follow','friends','no_one'));

ALTER TABLE public.livexa_notifications
DROP CONSTRAINT livexa_notifications_event_type_check;

ALTER TABLE public.livexa_notifications
ADD CONSTRAINT livexa_notifications_event_type_check
CHECK (
    event_type IN (
        'follow','post_like','post_comment',
        'story_reaction','mention','tag'
    )
);

-- Keep existing push events and Mentions exclusion intact.

DO $block$
DECLARE
    v_definition text;
    v_new text;
BEGIN
    SELECT pg_get_triggerdef(t.oid)
    INTO v_definition
    FROM pg_trigger t
    WHERE t.tgrelid = 'public.livexa_notifications'::regclass
      AND t.tgname = 'livexa_social_push_trigger'
      AND NOT t.tgisinternal;

    IF v_definition IS NULL OR v_definition NOT LIKE '% WHEN (%' THEN
        RAISE EXCEPTION 'Reviewed notification trigger not found';
    END IF;

    v_new := regexp_replace(
        v_definition,
        ' WHEN \((.*)\) EXECUTE FUNCTION ',
        ' WHEN ((\1) AND (new.event_type <> ''tag''::text)) EXECUTE FUNCTION '
    );

    IF v_new = v_definition THEN
        RAISE EXCEPTION 'Unable to preserve notification push trigger';
    END IF;

    EXECUTE replace(v_new, 'CREATE TRIGGER ', 'CREATE OR REPLACE TRIGGER ');
END;
$block$;

CREATE TABLE public.livexa_post_tags (
    source_kind text NOT NULL CHECK (source_kind IN ('video','photo')),
    source_id uuid NOT NULL,
    video_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
    photo_id uuid REFERENCES public.livexa_photo_posts(id) ON DELETE CASCADE,
    actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (source_kind, source_id, target_id),

    CHECK (actor_id <> target_id),

    CHECK (
        (
            source_kind = 'video'
            AND video_id IS NOT NULL
            AND video_id = source_id
            AND photo_id IS NULL
        )
        OR (
            source_kind = 'photo'
            AND photo_id IS NOT NULL
            AND photo_id = source_id
            AND video_id IS NULL
        )
    )
);

CREATE INDEX livexa_post_tags_target_idx
ON public.livexa_post_tags(target_id, created_at DESC);

ALTER TABLE public.livexa_post_tags ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.livexa_post_tags
FROM PUBLIC, anon, authenticated;

-- Independent Tags permission, reusing existing account security.

CREATE FUNCTION public.livexa_tag_allowed(
    p_actor uuid,
    p_target uuid
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT coalesce(
        p_actor <> p_target
        AND public.livexa_mention_pair_clear(p_actor, p_target)
        AND CASE coalesce(
            (
                SELECT s.tags
                FROM public.livexa_privacy_settings s
                WHERE s.user_id = p_target
            ),
            'everyone'
        )
        WHEN 'everyone' THEN true
        WHEN 'people_you_follow' THEN EXISTS (
            SELECT 1 FROM public.profile_follows f
            WHERE f.follower_id = p_target
              AND f.following_id = p_actor
        )
        WHEN 'friends' THEN (
            EXISTS (
                SELECT 1 FROM public.profile_follows f
                WHERE f.follower_id = p_target
                  AND f.following_id = p_actor
            )
            AND EXISTS (
                SELECT 1 FROM public.profile_follows f
                WHERE f.follower_id = p_actor
                  AND f.following_id = p_target
            )
        )
        ELSE false
        END,
        false
    );
$function$;

CREATE FUNCTION public.livexa_search_tag_targets(
    p_expected_user_id uuid,
    p_query text
)
RETURNS TABLE (
    target_id uuid,
    username text,
    display_name text,
    avatar_url text
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_query text := lower(ltrim(btrim(coalesce(p_query,'')), '@'));
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    IF char_length(v_query) > 80 THEN RETURN; END IF;

    RETURN QUERY
    SELECT p.id, p.username, p.display_name, p.avatar_url
    FROM public.profiles p
    WHERE p.id <> p_expected_user_id
      AND coalesce(p.username, '') <> ''
      AND left(lower(p.username), 5) <> 'anon_'
      AND public.livexa_tag_allowed(p_expected_user_id, p.id)
      AND public.livexa_mention_recipient_access(
          p.id, p_expected_user_id, 'video', NULL
      )
      AND (
          v_query = ''
          OR strpos(lower(coalesce(p.username,'')),v_query) > 0
          OR strpos(lower(coalesce(p.display_name,'')),v_query) > 0
      )
    ORDER BY
        CASE
            WHEN lower(p.username) = v_query THEN 0
            WHEN strpos(lower(p.username),v_query) = 1 THEN 1
            ELSE 2
        END,
        p.username, p.id
    LIMIT 30;
END;
$function$;

-- Attach only permitted tags to the authenticated user's own post.

CREATE FUNCTION public.livexa_attach_post_tags(
    p_expected_user_id uuid,
    p_kind text,
    p_source_id uuid,
    p_target_ids uuid[]
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_owner uuid;
    v_target uuid;
    v_count integer;
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    IF coalesce(cardinality(p_target_ids),0) > 10 THEN
        RAISE EXCEPTION 'Maximum 10 tags per post';
    END IF;

    IF p_kind = 'video' THEN
        SELECT p.user_id INTO v_owner
        FROM public.posts p WHERE p.id = p_source_id;
    ELSIF p_kind = 'photo' THEN
        SELECT p.user_id INTO v_owner
        FROM public.livexa_photo_posts p WHERE p.id = p_source_id;
    ELSE
        RAISE EXCEPTION 'Invalid post category';
    END IF;

    IF v_owner IS DISTINCT FROM p_expected_user_id THEN
        RAISE EXCEPTION 'Post ownership verification failed'
            USING ERRCODE = '42501';
    END IF;

    PERFORM pg_advisory_xact_lock(
        hashtextextended(p_kind || ':' || p_source_id::text, 0)
    );

    FOR v_target IN
        SELECT DISTINCT x
        FROM unnest(coalesce(p_target_ids,ARRAY[]::uuid[])) AS u(x)
    LOOP
        IF (
            SELECT count(*) FROM public.livexa_post_tags t
            WHERE t.source_kind = p_kind
              AND t.source_id = p_source_id
        ) >= 10 THEN
            EXIT;
        END IF;

        IF v_target IS NULL
           OR public.livexa_tag_allowed(v_owner,v_target) IS NOT TRUE
           OR public.livexa_mention_recipient_access(
               v_target,v_owner,p_kind,NULL
           ) IS NOT TRUE
        THEN
            CONTINUE;
        END IF;

        INSERT INTO public.livexa_post_tags(
            source_kind,source_id,video_id,photo_id,actor_id,target_id
        )
        VALUES (
            p_kind,p_source_id,
            CASE WHEN p_kind = 'video' THEN p_source_id END,
            CASE WHEN p_kind = 'photo' THEN p_source_id END,
            v_owner,v_target
        )
        ON CONFLICT DO NOTHING;

        INSERT INTO public.livexa_notifications(
            recipient_id,actor_id,event_type,entity_id,event_key,preview
        )
        VALUES (
            v_target,v_owner,'tag',p_source_id,
            'tag:' || p_kind || ':' || p_source_id::text,
            NULL
        )
        ON CONFLICT (recipient_id,event_key) DO NOTHING;
    END LOOP;

    SELECT count(*)::integer INTO v_count
    FROM public.livexa_post_tags t
    WHERE t.source_kind = p_kind
      AND t.source_id = p_source_id
      AND t.target_id = ANY(coalesce(p_target_ids,ARRAY[]::uuid[]));

    RETURN v_count;
END;
$function$;

-- Publish tagged videos using existing table RLS and media triggers.

CREATE FUNCTION public.livexa_publish_tagged_video(
    p_expected_user_id uuid,
    p_video_url text,
    p_thumbnail_url text,
    p_video_object_path text,
    p_thumbnail_object_path text,
    p_caption text,
    p_target_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_id uuid;
    v_count integer;
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.posts(
        user_id,video_url,thumbnail_url,
        video_object_path,thumbnail_object_path,caption
    )
    VALUES (
        p_expected_user_id,p_video_url,p_thumbnail_url,
        p_video_object_path,p_thumbnail_object_path,p_caption
    )
    RETURNING id INTO v_id;

    v_count := public.livexa_attach_post_tags(
        p_expected_user_id,'video',v_id,p_target_ids
    );

    RETURN jsonb_build_object(
        'post_id',v_id,
        'tagged_count',v_count
    );
END;
$function$;

-- Verify the existing photo publication function is available.

DO $block$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'livexa_publish_photo_post'
          AND p.proargnames @> ARRAY['p_paths','p_caption']::text[]
          AND has_function_privilege('authenticated',p.oid,'EXECUTE')
    ) THEN
        RAISE EXCEPTION 'Existing photo publication RPC unavailable';
    END IF;
END;
$block$;

CREATE FUNCTION public.livexa_publish_tagged_photo(
    p_expected_user_id uuid,
    p_paths text[],
    p_caption text,
    p_target_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_id uuid;
    v_count integer;
BEGIN
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    v_id := public.livexa_publish_photo_post(
        p_paths => p_paths,
        p_caption => p_caption
    )::uuid;

    v_count := public.livexa_attach_post_tags(
        p_expected_user_id,'photo',v_id,p_target_ids
    );

    RETURN jsonb_build_object(
        'post_id',v_id,
        'tagged_count',v_count
    );
END;
$function$;

-- Allow viewers to see verified tags only on accessible posts.

CREATE FUNCTION public.livexa_get_post_tags(
    p_kind text,
    p_source_id uuid
)
RETURNS TABLE (
    target_id uuid,
    username text,
    display_name text,
    avatar_url text
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    IF p_kind NOT IN ('video','photo')
       OR public.livexa_mention_source_visible(p_kind,p_source_id) IS NOT TRUE
    THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT t.target_id,p.username,p.display_name,p.avatar_url
    FROM public.livexa_post_tags t
    JOIN public.profiles p ON p.id = t.target_id
    WHERE t.source_kind = p_kind
      AND t.source_id = p_source_id
      AND public.livexa_mention_pair_clear(auth.uid(),t.target_id)
      AND public.livexa_tag_allowed(t.actor_id,t.target_id)
      AND public.livexa_mention_recipient_access(
          t.target_id,t.actor_id,p_kind,NULL
      )
    ORDER BY t.created_at,t.target_id;
END;
$function$;

-- Remove tag notifications when associated tags are removed.

CREATE FUNCTION public.livexa_cleanup_tag_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    DELETE FROM public.livexa_notifications
    WHERE event_type = 'tag'
      AND recipient_id = OLD.target_id
      AND event_key =
          'tag:' || OLD.source_kind || ':' || OLD.source_id::text;

    RETURN OLD;
END;
$function$;

CREATE TRIGGER livexa_tag_notification_cleanup
AFTER DELETE ON public.livexa_post_tags
FOR EACH ROW EXECUTE FUNCTION public.livexa_cleanup_tag_notification();

CREATE FUNCTION public.livexa_can_read_tag_notification(
    p_event_key text
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.livexa_post_tags t
        WHERE t.target_id = auth.uid()
          AND p_event_key =
              'tag:' || t.source_kind || ':' || t.source_id::text
          AND public.livexa_mention_source_visible(
              t.source_kind,t.source_id
          )
          AND public.livexa_tag_allowed(t.actor_id,t.target_id)
    );
$function$;

CREATE POLICY livexa_tag_notification_privacy_guard
ON public.livexa_notifications
AS RESTRICTIVE
FOR SELECT TO authenticated
USING (
    event_type <> 'tag'
    OR public.livexa_can_read_tag_notification(event_key)
);

REVOKE ALL ON FUNCTION
    public.livexa_tag_allowed(uuid,uuid),
    public.livexa_search_tag_targets(uuid,text),
    public.livexa_attach_post_tags(uuid,text,uuid,uuid[]),
    public.livexa_publish_tagged_video(uuid,text,text,text,text,text,uuid[]),
    public.livexa_publish_tagged_photo(uuid,text[],text,uuid[]),
    public.livexa_get_post_tags(text,uuid),
    public.livexa_cleanup_tag_notification(),
    public.livexa_can_read_tag_notification(text)
FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION
    public.livexa_search_tag_targets(uuid,text),
    public.livexa_attach_post_tags(uuid,text,uuid,uuid[]),
    public.livexa_publish_tagged_video(uuid,text,text,text,text,text,uuid[]),
    public.livexa_publish_tagged_photo(uuid,text[],text,uuid[]),
    public.livexa_get_post_tags(text,uuid),
    public.livexa_can_read_tag_notification(text)
TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;