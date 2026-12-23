BEGIN;

CREATE TABLE IF NOT EXISTS public.livexa_feed_keyword_preferences (
    user_id uuid PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,

    keywords text[] NOT NULL DEFAULT ARRAY[]::text[],

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT livexa_feed_keyword_limit
        CHECK (cardinality(keywords) <= 30)
);

ALTER TABLE public.livexa_feed_keyword_preferences
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.livexa_feed_keyword_preferences
    FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS livexa_feed_keyword_owner
    ON public.livexa_feed_keyword_preferences;

CREATE POLICY livexa_feed_keyword_owner
    ON public.livexa_feed_keyword_preferences
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.livexa_get_feed_keywords(
    p_expected_user_id uuid
)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_result text[];
BEGIN
    IF v_uid IS NULL
       OR v_uid IS DISTINCT FROM p_expected_user_id
       OR COALESCE(auth.jwt()->>'is_anonymous', 'false') = 'true'
    THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT keywords INTO v_result
    FROM public.livexa_feed_keyword_preferences
    WHERE user_id = v_uid;

    RETURN COALESCE(v_result, ARRAY[]::text[]);
END;
$function$;

CREATE OR REPLACE FUNCTION public.livexa_set_feed_keywords(
    p_expected_user_id uuid,
    p_keywords text[]
)
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_keyword text;
    v_normalized text[] := ARRAY[]::text[];
BEGIN
    IF v_uid IS NULL
       OR v_uid IS DISTINCT FROM p_expected_user_id
       OR COALESCE(auth.jwt()->>'is_anonymous', 'false') = 'true'
    THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF p_keywords IS NULL OR cardinality(p_keywords) > 30 THEN
        RAISE EXCEPTION 'Invalid keyword count';
    END IF;

    FOREACH v_keyword IN ARRAY p_keywords
    LOOP
        IF v_keyword IS NULL THEN
            RAISE EXCEPTION 'Invalid keyword';
        END IF;

        v_keyword := lower(btrim(v_keyword));

        IF char_length(v_keyword) NOT BETWEEN 1 AND 60 THEN
            RAISE EXCEPTION 'Invalid keyword length';
        END IF;

        IF NOT (v_keyword = ANY(v_normalized)) THEN
            v_normalized := array_append(v_normalized, v_keyword);
        END IF;
    END LOOP;

    INSERT INTO public.livexa_feed_keyword_preferences (
        user_id,
        keywords,
        updated_at
    )
    VALUES (
        v_uid,
        v_normalized,
        now()
    )
    ON CONFLICT (user_id)
    DO UPDATE SET
        keywords = EXCLUDED.keywords,
        updated_at = EXCLUDED.updated_at;

    RETURN v_normalized;
END;
$function$;

REVOKE ALL ON FUNCTION public.livexa_get_feed_keywords(uuid)
    FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.livexa_set_feed_keywords(uuid, text[])
    FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.livexa_get_feed_keywords(uuid)
    TO authenticated;

GRANT EXECUTE ON FUNCTION public.livexa_set_feed_keywords(uuid, text[])
    TO authenticated;

DO $verify$
BEGIN
    IF has_function_privilege(
        'anon',
        'public.livexa_get_feed_keywords(uuid)',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'public.livexa_set_feed_keywords(uuid,text[])',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Anonymous permission verification failed';
    END IF;

    IF NOT has_function_privilege(
        'authenticated',
        'public.livexa_get_feed_keywords(uuid)',
        'EXECUTE'
    ) OR NOT has_function_privilege(
        'authenticated',
        'public.livexa_set_feed_keywords(uuid,text[])',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Authenticated RPC permission verification failed';
    END IF;
END;
$verify$;

NOTIFY pgrst, 'reload schema';

COMMIT;