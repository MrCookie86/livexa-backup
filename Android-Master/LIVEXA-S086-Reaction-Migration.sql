BEGIN;
ALTER TABLE public.livexa_story_reactions DROP CONSTRAINT IF EXISTS livexa_story_reactions_reaction_check;
ALTER TABLE public.livexa_story_reactions ADD CONSTRAINT livexa_story_reactions_reaction_check
CHECK (reaction IN ('like','love','laugh','wow','sad','fire'));

CREATE OR REPLACE FUNCTION public.livexa_get_my_story_reaction(p_story_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE result text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.livexa_can_view_story(p_story_id)
 THEN RAISE EXCEPTION 'Story unavailable'; END IF;
 SELECT reaction INTO result FROM public.livexa_story_reactions
 WHERE story_id=p_story_id AND viewer_id=auth.uid();
 RETURN result;
END; $$;

CREATE OR REPLACE FUNCTION public.livexa_set_my_story_reaction(p_story_id uuid,p_reaction text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE uid uuid := auth.uid(); owner_id uuid; old_reaction text; key_text text;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_reaction IS NOT NULL AND p_reaction NOT IN ('like','love','laugh','wow','sad','fire')
 THEN RAISE EXCEPTION 'Invalid reaction'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_story_id::text || ':' || uid::text,0));
 IF NOT public.livexa_can_view_story(p_story_id) THEN RAISE EXCEPTION 'Story unavailable'; END IF;
 SELECT user_id INTO owner_id FROM public.livexa_stories WHERE id=p_story_id AND expires_at>now();
 IF owner_id IS NULL OR owner_id=uid THEN RAISE EXCEPTION 'Story unavailable for reaction'; END IF;
 SELECT reaction INTO old_reaction FROM public.livexa_story_reactions WHERE story_id=p_story_id AND viewer_id=uid;
 IF old_reaction IS NOT DISTINCT FROM p_reaction THEN RETURN p_reaction; END IF;
 key_text := 'reaction:' || p_story_id::text || ':' || uid::text;
 DELETE FROM public.livexa_story_reactions WHERE story_id=p_story_id AND viewer_id=uid;
 DELETE FROM public.livexa_notifications WHERE recipient_id=owner_id AND actor_id=uid AND event_type='story_reaction' AND entity_id=p_story_id AND event_key=key_text;
 IF p_reaction IS NOT NULL THEN
  INSERT INTO public.livexa_story_reactions(story_id,viewer_id,reaction) VALUES(p_story_id,uid,p_reaction);
 END IF;
 RETURN p_reaction;
END; $$;
REVOKE ALL ON FUNCTION public.livexa_get_my_story_reaction(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.livexa_set_my_story_reaction(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.livexa_get_my_story_reaction(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.livexa_set_my_story_reaction(uuid,text) TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.livexa_story_reactions FROM anon,authenticated;
COMMIT;
