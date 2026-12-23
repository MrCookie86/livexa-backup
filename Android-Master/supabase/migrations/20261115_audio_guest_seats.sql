CREATE TABLE IF NOT EXISTS public.live_audio_guest_seats (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id uuid NOT NULL REFERENCES public.live_rooms(id) ON DELETE CASCADE,
    seat_number integer NOT NULL CHECK (seat_number BETWEEN 1 AND 6),
    guest_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (room_id, seat_number),
    UNIQUE (room_id, guest_user_id)
);

ALTER TABLE public.live_audio_guest_seats ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.live_audio_guest_seats FROM anon, authenticated;
