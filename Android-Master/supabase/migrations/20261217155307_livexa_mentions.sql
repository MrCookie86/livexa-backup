BEGIN;

ALTER TABLE public.livexa_privacy_settings
DROP CONSTRAINT livexa_privacy_settings_mentions_check;

ALTER TABLE public.livexa_privacy_settings
ADD CONSTRAINT livexa_privacy_settings_mentions_check
CHECK (
    mentions IN (
        'everyone', 'people_you_follow', 'friends', 'no_one'
    )
);

ALTER TABLE public.livexa_notifications
DROP CONSTRAINT livexa_notifications_event_type_check;

ALTER TABLE public.livexa_notifications
ADD CONSTRAINT livexa_notifications_event_type_check
CHECK (
    event_type IN (
        'follow', 'post_like', 'post_comment',
        'story_reaction', 'mention'
    )
);

-- Preserve existing push events; mentions are in-app only.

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

    IF v_definition IS NULL THEN
        RAISE EXCEPTION 'Existing notification push trigger missing';
    END IF;

    IF v_definition LIKE '% WHEN (%' THEN
        v_new := regexp_replace(
            v_definition,
            ' WHEN \((.*)\) EXECUTE FUNCTION ',
            ' WHEN ((\1) AND (new.event_type <> ''mention''::text)) EXECUTE FUNCTION '
        );
    ELSE
        v_new := replace(
            v_definition,
            ' EXECUTE FUNCTION ',
            ' WHEN (new.event_type <> ''mention''::text) EXECUTE FUNCTION '
        );
    END IF;

    IF v_new = v_definition THEN
        RAISE EXCEPTION 'Unable to preserve existing push trigger';
    END IF;

    EXECUTE replace(v_new, 'CREATE TRIGGER ', 'CREATE OR REPLACE TRIGGER ');
END;
$block$;

CREATE TABLE public.livexa_mentions (
    source_kind text NOT NULL CHECK (
        source_kind IN ('video','comment','photo','story')
    ),
    source_id uuid NOT NULL,
    actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    mention_username text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (source_kind, source_id, target_id),
    CHECK (actor_id <> target_id)
);

CREATE INDEX livexa_mentions_target_idx
ON public.livexa_mentions(target_id, created_at DESC);

ALTER TABLE public.livexa_mentions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.livexa_mentions
FROM PUBLIC, anon, authenticated;

-- Private internal authorization helpers.

CREATE FUNCTION public.livexa_mention_pair_clear(
    p_first uuid,
    p_second uuid
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT coalesce(
        public.livexa_inbox_active_user(p_first)
        AND public.livexa_inbox_active_user(p_second)
        AND NOT EXISTS (
            SELECT 1
            FROM public.livexa_blocked_accounts b
            WHERE (b.blocker_id = p_first AND b.blocked_id = p_second)
               OR (b.blocker_id = p_second AND b.blocked_id = p_first)
        ),
        false
    );
$function$;

CREATE FUNCTION public.livexa_mention_allowed(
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
                SELECT p.mentions
                FROM public.livexa_privacy_settings p
                WHERE p.user_id = p_target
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

-- Check whether the mentioned user may access the published content.

CREATE FUNCTION public.livexa_mention_recipient_access(
    p_viewer uuid,
    p_owner uuid,
    p_kind text,
    p_audience text
)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_private boolean;
    v_story text;
    v_following boolean;
    v_mutual boolean;
BEGIN
    IF public.livexa_mention_pair_clear(p_viewer, p_owner) IS NOT TRUE
    THEN
        RETURN false;
    END IF;

    IF p_viewer = p_owner THEN RETURN true; END IF;

    SELECT p.private_account, p.story_visibility
    INTO v_private, v_story
    FROM public.livexa_privacy_settings p
    WHERE p.user_id = p_owner;

    SELECT EXISTS (
        SELECT 1 FROM public.profile_follows f
        WHERE f.follower_id = p_viewer
          AND f.following_id = p_owner
    ) INTO v_following;

    IF coalesce(v_private, false) AND NOT v_following THEN
        RETURN false;
    END IF;

    IF p_kind <> 'story' THEN RETURN true; END IF;

    IF coalesce(p_audience, '') <> 'public'
       AND NOT (p_audience = 'followers' AND v_following)
    THEN
        RETURN false;
    END IF;

    IF coalesce(v_story, 'everyone') = 'everyone' THEN
        RETURN true;
    END IF;

    IF v_story <> 'friends' OR NOT v_following THEN
        RETURN false;
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.profile_follows f
        WHERE f.follower_id = p_owner
          AND f.following_id = p_viewer
    ) INTO v_mutual;

    RETURN v_mutual;
END;
$function$;

CREATE FUNCTION public.livexa_mention_source_visible(
    p_kind text,
    p_source_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    IF auth.uid() IS NULL
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN RETURN false; END IF;

    CASE p_kind
    WHEN 'video' THEN
        RETURN public.livexa_can_view_video_post(p_source_id);
    WHEN 'comment' THEN
        RETURN EXISTS (
            SELECT 1 FROM public.post_comments c
            WHERE c.id = p_source_id
              AND public.livexa_can_view_video_post(c.post_id)
              AND NOT public.livexa_is_account_blocked(c.user_id)
        );
    WHEN 'photo' THEN
        RETURN EXISTS (
            SELECT 1 FROM public.livexa_photo_posts p
            WHERE p.id = p_source_id
              AND public.livexa_can_view_account_content(p.user_id)
        );
    WHEN 'story' THEN
        RETURN public.livexa_can_view_story(p_source_id);
    ELSE
        RETURN false;
    END CASE;
END;
$function$;

-- Only return eligible accounts as mention suggestions.

CREATE FUNCTION public.livexa_search_mention_targets(
    p_expected_user_id uuid,
    p_prefix text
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
    IF p_expected_user_id IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    IF p_prefix IS NULL OR char_length(p_prefix) > 40 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT p.id, p.username, p.display_name, p.avatar_url
    FROM public.profiles p
    WHERE p.id <> p_expected_user_id
      AND p.username ~ '^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$'
      AND left(lower(p.username), 5) <> 'anon_'
      AND strpos(lower(p.username), lower(p_prefix)) = 1
      AND public.livexa_mention_allowed(p_expected_user_id, p.id)
    ORDER BY
        CASE WHEN lower(p.username) = lower(p_prefix) THEN 0 ELSE 1 END,
        p.username, p.id
    LIMIT 5;
END;
$function$;

CREATE FUNCTION public.livexa_get_content_mentions(
    p_kind text,
    p_source_id uuid
)
RETURNS TABLE (
    target_id uuid,
    mention_username text
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    IF public.livexa_mention_source_visible(p_kind, p_source_id) IS NOT TRUE
    THEN RETURN; END IF;

    RETURN QUERY
    SELECT m.target_id, m.mention_username
    FROM public.livexa_mentions m
    WHERE m.source_kind = p_kind
      AND m.source_id = p_source_id
      AND public.livexa_mention_pair_clear(auth.uid(), m.target_id)
      AND public.livexa_mention_allowed(m.actor_id, m.target_id);
END;
$function$;

-- Convert real published @username mentions into verified account links.

CREATE FUNCTION public.livexa_capture_mentions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_kind text;
    v_id uuid;
    v_actor uuid;
    v_owner uuid;
    v_body text;
    v_audience text;
    v_target uuid;
    v_username text;
    v_token text;
    v_key text;
BEGIN
    v_kind := CASE TG_TABLE_NAME
        WHEN 'posts' THEN 'video'
        WHEN 'post_comments' THEN 'comment'
        WHEN 'livexa_photo_posts' THEN 'photo'
        WHEN 'livexa_stories' THEN 'story'
    END;

    IF TG_OP = 'DELETE' THEN
        v_id := OLD.id;
        v_key := 'mention:' || v_kind || ':' || v_id::text;

        DELETE FROM public.livexa_mentions
        WHERE source_kind = v_kind AND source_id = v_id;

        DELETE FROM public.livexa_notifications
        WHERE event_type = 'mention' AND event_key = v_key;

        RETURN OLD;
    END IF;

    v_id := NEW.id;
    v_actor := NEW.user_id;
    v_owner := v_actor;
    v_key := 'mention:' || v_kind || ':' || v_id::text;

    IF v_kind = 'comment' THEN
        v_body := NEW.comment_text;

        SELECT p.user_id INTO v_owner
        FROM public.posts p
        WHERE p.id = NEW.post_id;
    ELSE
        v_body := NEW.caption;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF v_kind = 'comment' THEN
            IF NEW.comment_text IS NOT DISTINCT FROM OLD.comment_text THEN
                RETURN NEW;
            END IF;
        ELSE
            IF NEW.caption IS NOT DISTINCT FROM OLD.caption THEN
                RETURN NEW;
            END IF;
        END IF;
    END IF;

    IF v_kind = 'story' THEN
        v_audience := NEW.audience;
    END IF;

    DELETE FROM public.livexa_mentions
    WHERE source_kind = v_kind AND source_id = v_id;

    IF auth.uid() = v_actor
       AND public.livexa_current_session_is_active()
       AND strpos(coalesce(v_body, ''), '@') > 0
    THEN
        FOR v_token IN
            SELECT DISTINCT lower(m.parts[2])
            FROM regexp_matches(
                v_body,
                '(^|[^[:alnum:]_.@])@([A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*)',
                'g'
            ) AS m(parts)
            LIMIT 10
        LOOP
            SELECT p.id, p.username
            INTO v_target, v_username
            FROM public.profiles p
            WHERE lower(p.username) = v_token
              AND (
                  SELECT count(*)
                  FROM public.profiles x
                  WHERE lower(x.username) = v_token
              ) = 1;

            IF v_target IS NULL
               OR public.livexa_mention_allowed(v_actor, v_target) IS NOT TRUE
               OR public.livexa_mention_recipient_access(
                   v_target, v_owner, v_kind, v_audience
               ) IS NOT TRUE
            THEN
                CONTINUE;
            END IF;

            INSERT INTO public.livexa_mentions(
                source_kind, source_id, actor_id,
                target_id, mention_username
            )
            VALUES (
                v_kind, v_id, v_actor, v_target, v_username
            )
            ON CONFLICT DO NOTHING;

            INSERT INTO public.livexa_notifications(
                recipient_id, actor_id, event_type,
                entity_id, event_key, preview
            )
            VALUES (
                v_target, v_actor, 'mention',
                v_id, v_key, NULL
            )
            ON CONFLICT (recipient_id, event_key) DO NOTHING;
        END LOOP;
    END IF;

    DELETE FROM public.livexa_notifications n
    WHERE n.event_type = 'mention'
      AND n.event_key = v_key
      AND NOT EXISTS (
          SELECT 1 FROM public.livexa_mentions m
          WHERE m.source_kind = v_kind
            AND m.source_id = v_id
            AND m.target_id = n.recipient_id
      );

    RETURN NEW;
END;
$function$;

CREATE TRIGGER livexa_video_mentions
AFTER INSERT OR UPDATE OF caption OR DELETE
ON public.posts
FOR EACH ROW EXECUTE FUNCTION public.livexa_capture_mentions();

CREATE TRIGGER livexa_comment_mentions
AFTER INSERT OR UPDATE OF comment_text OR DELETE
ON public.post_comments
FOR EACH ROW EXECUTE FUNCTION public.livexa_capture_mentions();

CREATE TRIGGER livexa_photo_mentions
AFTER INSERT OR UPDATE OF caption OR DELETE
ON public.livexa_photo_posts
FOR EACH ROW EXECUTE FUNCTION public.livexa_capture_mentions();

CREATE TRIGGER livexa_story_mentions
AFTER INSERT OR UPDATE OF caption OR DELETE
ON public.livexa_stories
FOR EACH ROW EXECUTE FUNCTION public.livexa_capture_mentions();

-- Hide mention notifications when content is no longer accessible.

CREATE FUNCTION public.livexa_can_read_mention_notification(
    p_event_key text
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.livexa_mentions m
        WHERE m.target_id = auth.uid()
          AND p_event_key =
              'mention:' || m.source_kind || ':' || m.source_id::text
          AND public.livexa_mention_source_visible(
              m.source_kind, m.source_id
          )
          AND public.livexa_mention_pair_clear(m.actor_id, m.target_id)
    );
$function$;

DO $block$
BEGIN
    IF NOT (
        SELECT relrowsecurity
        FROM pg_class
        WHERE oid = 'public.livexa_notifications'::regclass
    ) THEN
        RAISE EXCEPTION 'Existing notifications RLS is not enabled';
    END IF;
END;
$block$;

CREATE POLICY livexa_mention_notification_privacy_guard
ON public.livexa_notifications
AS RESTRICTIVE
FOR SELECT TO authenticated
USING (
    event_type <> 'mention'
    OR public.livexa_can_read_mention_notification(event_key)
);

REVOKE ALL ON FUNCTION
    public.livexa_mention_pair_clear(uuid,uuid),
    public.livexa_mention_allowed(uuid,uuid),
    public.livexa_mention_recipient_access(uuid,uuid,text,text),
    public.livexa_mention_source_visible(text,uuid),
    public.livexa_capture_mentions(),
    public.livexa_search_mention_targets(uuid,text),
    public.livexa_get_content_mentions(text,uuid),
    public.livexa_can_read_mention_notification(text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.livexa_search_mention_targets(uuid,text),
    public.livexa_get_content_mentions(text,uuid),
    public.livexa_can_read_mention_notification(text)
TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;