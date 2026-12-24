-- LIVEXA cloud cinematic gift asset access
-- Requires existing session and account policy functions.

BEGIN;

DROP POLICY IF EXISTS livexa_bulk_gift_assets_read
ON storage.objects;

CREATE POLICY livexa_bulk_gift_assets_read
ON storage.objects
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
    bucket_id = 'gift-assets'
    AND name LIKE 'bulk-v1/%'
    AND (SELECT public.livexa_current_session_is_active())
    AND (SELECT public.livexa_current_user_policy_allowed())
);

COMMIT;