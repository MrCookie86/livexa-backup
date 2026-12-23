BEGIN;

CREATE TABLE public.livexa_post_favorites (
    user_id uuid NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,
    post_id uuid NOT NULL
        REFERENCES public.posts(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, post_id)
);

CREATE INDEX livexa_post_favorites_post_idx
ON public.livexa_post_favorites(post_id);

ALTER TABLE public.livexa_post_favorites
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.livexa_post_favorites
FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.livexa_get_video_favorite_state(
    p_expected_user_id uuid,
    p_post_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
       OR public.livexa_can_view_video_post(p_post_id) IS NOT TRUE
    THEN
        RAISE EXCEPTION 'Video access denied'
        USING ERRCODE = '42501';
    END IF;

    RETURN jsonb_build_object(
        'favorite',
        EXISTS (
            SELECT 1
            FROM public.livexa_post_favorites
            WHERE user_id = auth.uid()
            AND post_id = p_post_id
        ),
        'favorite_count',
        (
            SELECT count(*)
            FROM public.livexa_post_favorites
            WHERE post_id = p_post_id
        )
    );
END;
$$;

CREATE FUNCTION public.livexa_set_video_favorite(
    p_expected_user_id uuid,
    p_post_id uuid,
    p_enabled boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL
       OR auth.uid() IS DISTINCT FROM p_expected_user_id
       OR public.livexa_current_session_is_active() IS NOT TRUE
       OR public.livexa_can_view_video_post(p_post_id) IS NOT TRUE
       OR p_enabled IS NULL
    THEN
        RAISE EXCEPTION 'Video access denied'
        USING ERRCODE = '42501';
    END IF;

    IF p_enabled THEN
        INSERT INTO public.livexa_post_favorites(
            user_id, post_id
        )
        VALUES (
            auth.uid(), p_post_id
        )
        ON CONFLICT (user_id, post_id) DO NOTHING;
    ELSE
        DELETE FROM public.livexa_post_favorites
        WHERE user_id = auth.uid()
        AND post_id = p_post_id;
    END IF;

    RETURN public.livexa_get_video_favorite_state(
        p_expected_user_id, p_post_id
    );
END;
$$;

REVOKE ALL ON FUNCTION
public.livexa_get_video_favorite_state(uuid, uuid)
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.livexa_set_video_favorite(uuid, uuid, boolean)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_get_video_favorite_state(uuid, uuid)
TO authenticated;

GRANT EXECUTE ON FUNCTION
public.livexa_set_video_favorite(uuid, uuid, boolean)
TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;