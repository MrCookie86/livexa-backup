ALTER TABLE public.live_invites
ADD COLUMN IF NOT EXISTS seat_number integer;

ALTER TABLE public.live_invites
DROP CONSTRAINT IF EXISTS live_invites_seat_number_check;

ALTER TABLE public.live_invites
ADD CONSTRAINT live_invites_seat_number_check
CHECK (seat_number IS NULL OR seat_number BETWEEN 1 AND 6);
