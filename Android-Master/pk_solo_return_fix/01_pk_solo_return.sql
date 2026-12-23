-- LIVE_SOCIAL_PK_SOLO_RETURN_V1
-- Transactional migration. Only changes Co-Host lifecycle on ACTIVE -> CANCELLED PK.
BEGIN;

ALTER TABLE public.live_invites
  ADD COLUMN IF NOT EXISTS cohost_ended_at timestamptz;

-- Previous bilateral PK functions still accept 'accepted' invitations.
-- Restrict them to currently connected sessions while preserving existing logic.
DO $guard$
DECLARE
  v_signature text;
  v_definition text;
  v_old text := 'i.status = ''accepted''';
BEGIN
  FOREACH v_signature IN ARRAY ARRAY[
    'public.request_connected_pk_match(text)',
    'public.accept_pk_match(uuid)'
  ] LOOP
    SELECT pg_get_functiondef(to_regprocedure(v_signature)) INTO v_definition;
    IF v_definition IS NULL OR
       (length(v_definition) - length(replace(v_definition, v_old, ''))) / length(v_old) <> 1 THEN
      RAISE EXCEPTION 'PK function signature or accepted-invite guard changed: %', v_signature;
    END IF;
    EXECUTE replace(v_definition, v_old,
      v_old || ' AND i.cohost_ended_at IS NULL');
  END LOOP;
END;
$guard$;

CREATE OR REPLACE FUNCTION public.live_social_end_cohost_on_pk_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  -- A rejected/expired invitation is not a PK cut; nor is a normal PK result.
  IF OLD.status = 'active' AND NEW.status = 'cancelled' THEN
    UPDATE public.live_invites AS i
       SET cohost_ended_at = now()
      FROM public.live_rooms AS r
     WHERE r.id = NEW.room_id
       AND r.room_name = i.room_name
       AND i.inviter_id = NEW.host_id
       AND i.invitee_id = NEW.opponent_id
       AND i.invite_type = 'cohost'
       AND i.status = 'accepted'
       AND i.cohost_ended_at IS NULL;
  END IF;
  RETURN NEW;
END;
$function$;

-- Never silently overwrite an unrelated existing trigger.
DO $trigger$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgname = 'live_social_pk_cancel_releases_cohost_v1'
       AND tgrelid = 'public.pk_matches'::regclass
       AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'PK Solo Return trigger already exists; stop for review';
  END IF;
END;
$trigger$;

CREATE TRIGGER live_social_pk_cancel_releases_cohost_v1
AFTER UPDATE OF status ON public.pk_matches
FOR EACH ROW
WHEN (OLD.status = 'active' AND NEW.status = 'cancelled')
EXECUTE FUNCTION public.live_social_end_cohost_on_pk_cancel();

-- No direct client writes to the trigger function.
REVOKE ALL ON FUNCTION public.live_social_end_cohost_on_pk_cancel() FROM PUBLIC, anon, authenticated;
COMMIT;
