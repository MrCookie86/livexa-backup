-- Multi-Guest invitations may only be created by the host
-- of the matching active LIVE room.
-- Preserve existing Co-host invitation behavior.

DROP POLICY IF EXISTS "Users can send their own live invites"
ON public.live_invites;

CREATE POLICY "Users can send their own live invites"
ON public.live_invites
FOR INSERT
TO authenticated
WITH CHECK (
  inviter_id = (SELECT auth.uid())
  AND invitee_id <> (SELECT auth.uid())
  AND status = 'pending'
  AND (
    invite_type = 'cohost'
    OR (
      invite_type = 'multi_guest'
      AND EXISTS (
        SELECT 1
        FROM public.live_rooms r
        WHERE r.room_name = live_invites.room_name
          AND r.host_id = (SELECT auth.uid())
          AND r.status = 'active'
      )
    )
  )
);
