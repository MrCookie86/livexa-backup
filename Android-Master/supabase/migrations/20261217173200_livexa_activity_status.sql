BEGIN;

-- Preserve existing privacy choices.

ALTER TABLE public.livexa_privacy_settings
ADD COLUMN activity_visibility text;

UPDATE public.livexa_privacy_settings
SET activity_visibility =
    CASE
        WHEN activity_status IS TRUE THEN 'friends'
        ELSE 'no_one'
    END;

ALTER TABLE public.livexa_privacy_settings
ALTER COLUMN activity_visibility SET NOT NULL;

ALTER TABLE public.livexa_privacy_settings
ADD CONSTRAINT livexa_activity_visibility_check
CHECK (activity_visibility IN ('public', 'friends', 'no_one'));

CREATE FUNCTION public.livexa_sync_activity_visibility()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.activity_visibility IS NULL THEN
            NEW.activity_visibility :=
                CASE WHEN NEW.activity_status IS TRUE
                    THEN 'friends' ELSE 'no_one' END;
        END IF;
    ELSE
        IF NEW.activity_visibility IS NOT DISTINCT FROM OLD.activity_visibility
           AND NEW.activity_status IS DISTINCT FROM OLD.activity_status
        THEN
            NEW.activity_visibility :=
                CASE WHEN NEW.activity_status IS TRUE
                    THEN 'friends' ELSE 'no_one' END;
        END IF;
    END IF;

    NEW.activity_status :=
        NEW.activity_visibility <> 'no_one';

    RETURN NEW;
END;
$$;

CREATE TRIGGER livexa_sync_activity_visibility
BEFORE INSERT OR UPDATE
ON public.livexa_privacy_settings
FOR EACH ROW
EXECUTE FUNCTION public.livexa_sync_activity_visibility();

-- Unified presence visibility rules.

CREATE OR REPLACE FUNCTION public.livexa_can_view_activity_status(
    p_owner_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE(
        auth.uid() IS NOT NULL
        AND public.livexa_current_session_is_active()
        AND public.livexa_inbox_active_user(p_owner_id)
        AND (
            auth.uid() = p_owner_id
            OR (
                NOT public.livexa_is_account_blocked(p_owner_id)
                AND (
                    EXISTS (
                        SELECT 1
                        FROM public.livexa_privacy_settings s
                        WHERE s.user_id = p_owner_id
                        AND s.activity_visibility = 'public'
                    )
                    OR (
                        EXISTS (
                            SELECT 1
                            FROM public.livexa_privacy_settings s
                            WHERE s.user_id = p_owner_id
                            AND s.activity_visibility = 'friends'
                        )
                        AND EXISTS (
                            SELECT 1
                            FROM public.livexa_privacy_settings s
                            WHERE s.user_id = auth.uid()
                            AND s.activity_visibility IN ('public', 'friends')
                        )
                        AND EXISTS (
                            SELECT 1
                            FROM public.profile_follows f
                            WHERE f.follower_id = auth.uid()
                            AND f.following_id = p_owner_id
                        )
                        AND EXISTS (
                            SELECT 1
                            FROM public.profile_follows f
                            WHERE f.follower_id = p_owner_id
                            AND f.following_id = auth.uid()
                        )
                    )
                )
            )
        ),
        false
    );
$$;

-- Retain one last-active timestamp per account.
-- Existing online sessions and offline cleanup remain separate.

CREATE TABLE public.livexa_presence_last_active (
    user_id uuid PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,
    last_seen timestamptz NOT NULL
);

ALTER TABLE public.livexa_presence_last_active
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.livexa_presence_last_active
FROM PUBLIC, anon, authenticated;

INSERT INTO public.livexa_presence_last_active(
    user_id, last_seen
)
SELECT user_id, max(last_seen)
FROM public.user_presence
GROUP BY user_id;

CREATE FUNCTION public.livexa_record_last_active()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.livexa_presence_last_active AS existing (
        user_id, last_seen
    )
    VALUES (
        NEW.user_id, NEW.last_seen
    )
    ON CONFLICT (user_id)
    DO UPDATE SET last_seen = GREATEST(
        existing.last_seen,
        EXCLUDED.last_seen
    );

    RETURN NEW;
END;
$$;

CREATE TRIGGER livexa_record_last_active
AFTER INSERT OR UPDATE OF last_seen
ON public.user_presence
FOR EACH ROW
EXECUTE FUNCTION public.livexa_record_last_active();

-- Preserve existing heartbeat API and add session validation.

CREATE OR REPLACE FUNCTION public.user_presence_heartbeat(
    p_session_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL
       OR p_session_id IS NULL
       OR public.livexa_current_session_is_active() IS NOT TRUE
       OR public.livexa_inbox_active_user(auth.uid()) IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    INSERT INTO public.user_presence(
        user_id, session_id, last_seen
    )
    VALUES (
        auth.uid(), p_session_id, now()
    )
    ON CONFLICT (user_id, session_id)
    DO UPDATE SET last_seen = now();
END;
$$;

-- Secure preference update for both Inbox and Privacy.

CREATE FUNCTION public.livexa_set_activity_visibility(
    p_expected_user_id uuid,
    p_visibility text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
       OR public.livexa_inbox_active_user(auth.uid()) IS NOT TRUE
       OR p_visibility IS NULL
       OR p_visibility NOT IN ('public', 'friends', 'no_one')
    THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    INSERT INTO public.livexa_privacy_settings(
        user_id,
        activity_visibility,
        activity_status
    )
    VALUES (
        auth.uid(),
        p_visibility,
        p_visibility <> 'no_one'
    )
    ON CONFLICT (user_id)
    DO UPDATE SET
        activity_visibility = EXCLUDED.activity_visibility,
        activity_status = EXCLUDED.activity_status,
        updated_at = now();

    RETURN p_visibility;
END;
$$;

-- Return only authorized, coarse activity information.

CREATE FUNCTION public.livexa_get_inbox_activity(
    p_expected_user_id uuid,
    p_target_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_visibility text;
    v_statuses jsonb;
BEGIN
    IF auth.uid() IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
       OR public.livexa_inbox_active_user(auth.uid()) IS NOT TRUE
       OR COALESCE(cardinality(p_target_ids), 0) > 100
    THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    SELECT s.activity_visibility
    INTO v_visibility
    FROM public.livexa_privacy_settings s
    WHERE s.user_id = auth.uid();

    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'user_id', target.id,
                'online', COALESCE(current_presence.online, false),
                'last_active_minutes',
                    GREATEST(
                        0,
                        floor(
                            extract(epoch FROM (
                                now() -
                                GREATEST(
                                    history.last_seen,
                                    current_presence.last_seen
                                )
                            )) / 60
                        )
                    )::integer
            )
        ),
        '[]'::jsonb
    )
    INTO v_statuses
    FROM (
        SELECT DISTINCT id
        FROM unnest(p_target_ids) AS target_id(id)
        WHERE id IS NOT NULL
    ) target
    LEFT JOIN public.livexa_presence_last_active history
        ON history.user_id = target.id
    LEFT JOIN LATERAL (
        SELECT
            max(p.last_seen) AS last_seen,
            bool_or(
                p.last_seen >= now() - interval '75 seconds'
            ) AS online
        FROM public.user_presence p
        WHERE p.user_id = target.id
    ) current_presence ON true
    WHERE public.livexa_can_view_activity_status(target.id)
    AND GREATEST(
        history.last_seen,
        current_presence.last_seen
    ) >= now() - interval '2 days';

    RETURN jsonb_build_object(
        'visibility', COALESCE(v_visibility, 'no_one'),
        'statuses', v_statuses
    );
END;
$$;

-- Require secure RPC access instead of exposing raw session IDs.

REVOKE ALL ON public.user_presence
FROM PUBLIC, anon, authenticated;

REVOKE SELECT (user_id, session_id, last_seen)
ON public.user_presence
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.livexa_record_last_active()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.livexa_set_activity_visibility(uuid, text)
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.livexa_get_inbox_activity(uuid, uuid[])
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.user_presence_heartbeat(uuid)
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.user_presence_offline(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_set_activity_visibility(uuid, text)
TO authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_get_inbox_activity(uuid, uuid[])
TO authenticated;

GRANT EXECUTE ON FUNCTION
public.user_presence_heartbeat(uuid)
TO authenticated;

GRANT EXECUTE ON FUNCTION
public.user_presence_offline(uuid)
TO authenticated;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.livexa_privacy_settings
        WHERE activity_visibility = 'public'
    ) THEN
        RAISE EXCEPTION 'Unexpected automatic Public activation';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.livexa_privacy_settings
        WHERE activity_status IS DISTINCT FROM (
            activity_visibility <> 'no_one'
        )
    ) THEN
        RAISE EXCEPTION 'Activity preference migration mismatch';
    END IF;
END;
$$;

SELECT
    activity_visibility,
    COUNT(*) AS accounts
FROM public.livexa_privacy_settings
GROUP BY activity_visibility
ORDER BY activity_visibility;

NOTIFY pgrst, 'reload schema';

COMMIT;