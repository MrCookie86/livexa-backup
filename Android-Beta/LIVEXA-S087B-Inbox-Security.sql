BEGIN;
-- Fail rather than silently combining unknown existing policies.
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename IN ('messages','conversations','conversation_members')) THEN
  RAISE EXCEPTION 'Unexpected existing Inbox policies; migration stopped';
 END IF;
END $$;
CREATE FUNCTION public.livexa_inbox_active_user(p_id uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=p_id AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until <= now()) AND NOT coalesce(u.is_anonymous,false));
$$;
REVOKE ALL ON FUNCTION public.livexa_inbox_active_user(uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.livexa_is_chat_member(p_conversation_id uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT public.livexa_inbox_active_user(auth.uid()) AND EXISTS (SELECT 1 FROM public.conversation_members m WHERE m.conversation_id=p_conversation_id AND m.user_id=auth.uid());
$$;
REVOKE ALL ON FUNCTION public.livexa_is_chat_member(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.livexa_is_chat_member(uuid) TO authenticated;
CREATE FUNCTION public.livexa_get_or_create_direct_chat(p_target_user_id uuid) RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_me uuid := auth.uid(); v_id uuid;
BEGIN
 IF v_me IS NULL OR p_target_user_id IS NULL OR v_me=p_target_user_id OR NOT public.livexa_inbox_active_user(v_me) OR NOT public.livexa_inbox_active_user(p_target_user_id) THEN
  RAISE EXCEPTION 'Chat unavailable' USING ERRCODE='42501';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=v_me) OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=p_target_user_id) THEN
  RAISE EXCEPTION 'Chat unavailable' USING ERRCODE='42501';
 END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(v_me,p_target_user_id)::text || ':' || greatest(v_me,p_target_user_id)::text,0));
 SELECT c.id INTO v_id FROM public.conversations c
 WHERE EXISTS (SELECT 1 FROM public.conversation_members m WHERE m.conversation_id=c.id AND m.user_id=v_me)
 AND EXISTS (SELECT 1 FROM public.conversation_members m WHERE m.conversation_id=c.id AND m.user_id=p_target_user_id)
 AND (SELECT count(*) FROM public.conversation_members m WHERE m.conversation_id=c.id)=2
 ORDER BY c.created_at NULLS LAST,c.id LIMIT 1;
 IF v_id IS NULL THEN
  INSERT INTO public.conversations DEFAULT VALUES RETURNING id INTO v_id;
  INSERT INTO public.conversation_members(conversation_id,user_id) VALUES(v_id,v_me),(v_id,p_target_user_id);
 END IF;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.livexa_get_or_create_direct_chat(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.livexa_get_or_create_direct_chat(uuid) TO authenticated;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.conversations,public.conversation_members,public.messages FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.conversations,public.conversation_members,public.messages TO authenticated;
GRANT UPDATE(updated_at) ON public.conversations TO authenticated;
GRANT INSERT(conversation_id,sender_id,message_type,body,media_url), UPDATE(read_at), DELETE ON public.messages TO authenticated;
CREATE POLICY livexa_chat_conversations_read ON public.conversations FOR SELECT TO authenticated USING (public.livexa_is_chat_member(id));
CREATE POLICY livexa_chat_conversations_touch ON public.conversations FOR UPDATE TO authenticated USING (public.livexa_is_chat_member(id)) WITH CHECK (public.livexa_is_chat_member(id));
CREATE POLICY livexa_chat_members_read ON public.conversation_members FOR SELECT TO authenticated USING (public.livexa_is_chat_member(conversation_id));
CREATE POLICY livexa_chat_messages_read ON public.messages FOR SELECT TO authenticated USING (public.livexa_is_chat_member(conversation_id));
CREATE POLICY livexa_chat_messages_send ON public.messages FOR INSERT TO authenticated WITH CHECK (
 sender_id=auth.uid() AND public.livexa_is_chat_member(conversation_id) AND read_at IS NULL
 AND ((message_type='text' AND length(btrim(coalesce(body,'')))>0 AND media_url IS NULL)
 OR (message_type IN ('image','voice') AND media_url IS NOT NULL AND split_part(media_url,'/',1)=conversation_id::text AND split_part(media_url,'/',2)=auth.uid()::text AND split_part(media_url,'/',3) <> '' AND split_part(media_url,'/',4)=''))
);
CREATE POLICY livexa_chat_messages_receipt ON public.messages FOR UPDATE TO authenticated USING (public.livexa_is_chat_member(conversation_id) AND sender_id<>auth.uid() AND read_at IS NULL) WITH CHECK (public.livexa_is_chat_member(conversation_id) AND sender_id<>auth.uid() AND read_at IS NOT NULL);
CREATE POLICY livexa_chat_messages_delete_own ON public.messages FOR DELETE TO authenticated USING (public.livexa_is_chat_member(conversation_id) AND sender_id=auth.uid());
NOTIFY pgrst, 'reload schema';
COMMIT;
