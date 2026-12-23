-- LIVE_SOCIAL_BILATERAL_PK_V1
-- Apply only after backing up the three existing PK RPC definitions.
-- Does not alter scoring, gifts, wallets, or completed LIVE records.
BEGIN;

ALTER TABLE public.pk_matches
  ADD COLUMN IF NOT EXISTS initiator_id uuid;
ALTER TABLE public.pk_matches
  ADD COLUMN IF NOT EXISTS invitation_expires_at timestamptz;

-- Keep existing recent Host-A invitations readable by the new recipient query;
-- older pending invitations become expired without touching completed matches.
UPDATE public.pk_matches
SET initiator_id = host_id,
    invitation_expires_at = created_at + interval '30 seconds'
WHERE status = 'pending' AND initiator_id IS NULL;

CREATE OR REPLACE FUNCTION public.request_connected_pk_match(p_room_name text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_caller uuid := auth.uid();
  v_room_id uuid;
  v_host_id uuid;
  v_guest_id uuid;
  v_recipient uuid;
  v_match record;
  v_id uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Login required';
  END IF;

  SELECT r.id, r.host_id INTO v_room_id, v_host_id
  FROM public.live_rooms r
  WHERE r.room_name = p_room_name AND r.status = 'active'
    AND r.ended_at IS NULL
  FOR UPDATE;

  IF v_room_id IS NULL THEN
    RAISE EXCEPTION 'Active Co-host room not found';
  END IF;

  SELECT i.invitee_id INTO v_guest_id
  FROM public.live_invites i
  WHERE i.room_name = p_room_name
    AND i.inviter_id = v_host_id
    AND i.invite_type = 'cohost'
    AND i.status = 'accepted'
  ORDER BY i.responded_at DESC NULLS LAST
  LIMIT 1;

  IF v_guest_id IS NULL OR v_guest_id = v_host_id OR
     v_caller NOT IN (v_host_id, v_guest_id) THEN
    RAISE EXCEPTION 'Verified Co-host connection required';
  END IF;

  v_recipient := CASE WHEN v_caller = v_host_id THEN v_guest_id ELSE v_host_id END;

  -- Expire ONLY obsolete pending invites in this exact LIVE room.
  -- Never mutate active or completed PK matches.
  UPDATE public.pk_matches m
    SET status = 'cancelled'
  WHERE m.room_id = v_room_id AND m.status = 'pending'
    AND (
      (m.invitation_expires_at IS NOT NULL AND m.invitation_expires_at <= now())
      OR (m.invitation_expires_at IS NULL AND m.created_at < now() - interval '30 seconds')
    );

  SELECT m.id, m.status, m.initiator_id INTO v_match
  FROM public.pk_matches m
  WHERE m.room_id = v_room_id AND m.status IN ('pending', 'active')
  ORDER BY m.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    IF v_match.status = 'active' THEN
      RETURN jsonb_build_object('outcome', 'active', 'matchId', v_match.id,
        'roomId', v_room_id, 'hostId', v_host_id, 'recipientId', v_recipient);
    END IF;

    IF COALESCE(v_match.initiator_id, v_host_id) = v_caller THEN
      RETURN jsonb_build_object('outcome', 'outgoing_pending', 'matchId', v_match.id,
        'roomId', v_room_id, 'hostId', v_host_id, 'recipientId', v_recipient);
    END IF;

    RETURN jsonb_build_object('outcome', 'incoming_pending', 'matchId', v_match.id,
      'roomId', v_room_id, 'hostId', v_host_id, 'recipientId', v_recipient);
  END IF;

  INSERT INTO public.pk_matches
    (room_id, host_id, opponent_id, initiator_id, invitation_expires_at, status)
  VALUES
    (v_room_id, v_host_id, v_guest_id, v_caller, now() + interval '30 seconds', 'pending')
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('outcome', 'created', 'matchId', v_id,
    'roomId', v_room_id, 'hostId', v_host_id, 'recipientId', v_recipient);
END;
$function$;

CREATE OR REPLACE FUNCTION public.accept_pk_match(p_match_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_updated integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;

  UPDATE public.pk_matches m
  SET status = 'active', started_at = now()
  WHERE m.id = p_match_id AND m.status = 'pending'
    AND m.initiator_id IS NOT NULL
    AND m.initiator_id <> auth.uid()
    AND auth.uid() IN (m.host_id, m.opponent_id)
    AND m.invitation_expires_at > now()
    AND EXISTS (
      SELECT 1 FROM public.live_rooms r
      WHERE r.id = m.room_id AND r.status = 'active' AND r.ended_at IS NULL
    )
    AND EXISTS (
      SELECT 1 FROM public.live_invites i
      JOIN public.live_rooms r ON r.id = m.room_id
      WHERE i.room_name = r.room_name
        AND i.inviter_id = m.host_id
        AND i.invitee_id = m.opponent_id
        AND i.invite_type = 'cohost' AND i.status = 'accepted'
    );

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reject_pk_match(p_match_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_updated integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;

  UPDATE public.pk_matches m
  SET status = 'cancelled'
  WHERE m.id = p_match_id AND m.status = 'pending'
    AND m.initiator_id IS NOT NULL
    AND m.initiator_id <> auth.uid()
    AND auth.uid() IN (m.host_id, m.opponent_id)
    AND m.invitation_expires_at > now();

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.request_connected_pk_match(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.accept_pk_match(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_pk_match(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_connected_pk_match(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_pk_match(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_pk_match(uuid) TO authenticated;

COMMIT;
