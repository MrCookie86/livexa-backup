import LivexaCreatorFinanceScreen from './components/LivexaCreatorFinanceScreen';
import {
  LivexaActivityStatusSheet,
  useLivexaInboxPresence,
  activityStatusLabel,
} from './components/LivexaActivityStatus';
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import { useAudioPlayer, useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from "expo-audio";
import {
  Alert,
  AppState,
  Modal,
  StatusBar,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "./supabaseClient";
import { resolveVideoPosts } from "./components/LivexaVideoPrivacyEngine";
import StoryInboxRow from "./components/StoryInboxRow";
import StoryComposer from "./components/StoryComposer";
import {VideoView,useVideoPlayer} from "expo-video";

export type InboxTab = "All" | "Chats" | "Gifts" | "Likes" | "System";

export type InboxItem = {
  id: string;
  kind: "chat" | "notification";
  category: Exclude<InboxTab, "All">;
  name: string;
  preview: string;
  time: string;
  unread: number;
  online?: boolean;
  verified?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  avatarUrl?: string;
  userId?: string;
  conversationId?: string;
};

type StoryReplyPreview = {
  storyId: string;
  url: string | null;
  kind?: "photo" | "video";
  validUntil: number;
};

export type ChatMessage = {
  storyReply?: StoryReplyPreview;
  id: string;
  sender: "me" | "other";
  type: "text" | "image" | "voice" | "gift";
  text?: string;
  mediaUrl?: string | null;
  time: string;
  seen?: boolean;
};

type ActivityPostTarget = {
  postId: string;
  recipientId: string;
  eventId: string;
  openComments: boolean;
};

export type InboxScreenProps = {
  onOpenActivityPost?: (target: ActivityPostTarget) => void;
  pushActivityTarget?: {
    notificationId: string;
    recipientId: string;
    eventId: string;
  } | null;
  onPushActivityConsumed?: (eventId: string) => void;
  onOpenProfile?: (userId: string) => void;
  onOpenLive?: (userId: string) => void;
  onOpenIntegratedLive?: (
    target: import('./components/LivexaGlobalSearchEngine').LivexaSearchLiveTarget
  ) => void;
  onOpenChat?: (item: InboxItem) => void;
  onCreateStory?: () => void;
  onCreateGroup?: () => void;
};

const COLORS = {
  bg: "#030508",
  panel: "#0B1017",
  panel2: "#101722",
  border: "rgba(255,255,255,0.10)",
  text: "#FFFFFF",
  muted: "#8F99A8",
  green: "#20E070",
  greenSoft: "rgba(32,224,112,0.16)",
  greenBorder: "rgba(32,224,112,0.45)",
  pink: "#FF2D8D",
  blue: "#36A9FF",
  red: "#FF4267",
};

const timeAgo = (value?: string | null) => {
  if (!value) return "";
  const diff = Math.max(0, Date.now() - new Date(value).getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
};

const formatTime = (value?: string | null) => {
  if (!value) return "";
  return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

const getInitial = (name: string) =>
  (name?.trim()?.charAt(0) || "?").toUpperCase();

// S09.1D: serialized, database-authoritative message refresh.
// Realtime events are invalidations, not additional local message rows.
function useMessageRealtime(
  load: (current: () => boolean, userId: string) => Promise<void>,
  reset: (userId: string | null) => void,
  knownIds: React.MutableRefObject<Set<string>>,
  conversationId?: string,
  inbox = false,
) {
  const requestRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!inbox && !conversationId) { reset(null); return; }
    let disposed = false;
    let uid: string | null | undefined;
    let generation = 0;
    let busy = false;
    let realtimeReady = false;
    let pending = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let connectTimer: ReturnType<typeof setTimeout> | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const foreground = () => AppState.currentState !== "background" && AppState.currentState !== "inactive";
    const remove = () => {
      realtimeReady = false;
      const old = channel;
      channel = null;
      if (old) void supabase.removeChannel(old).catch(e => console.warn("INBOX_MESSAGE_REALTIME_CLEANUP", e));
    };
    const drain = async () => {
      timer = null;
      if (disposed || !uid || busy || !pending || !foreground()) return;
      busy = true;
      pending = false;
      const userId = uid;
      const epoch = generation;
      const current = () => !disposed && generation === epoch && uid === userId;
      try {
        await load(current, userId);
      } catch (e) {
        if (current()) console.warn("INBOX_MESSAGE_REALTIME_REFRESH", e);
      } finally {
        busy = false;
        if (pending && !disposed && uid && foreground()) schedule();
      }
    };
    const schedule = () => {
      if (disposed || !uid) return;
      pending = true;
      if (!busy && timer === null && foreground()) timer = setTimeout(() => void drain(), 80);
    };
    requestRef.current = schedule;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (disposed) return;
      const nextUid = session?.user.id ?? null;
      if (uid === nextUid) return;
      uid = nextUid;
      realtimeReady = false;
      generation++;
      pending = false;
      knownIds.current.clear();
      reset(nextUid);
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (connectTimer !== null) clearTimeout(connectTimer);
      // Never call Supabase network/auth APIs inside its auth callback.
      connectTimer = setTimeout(() => {
        connectTimer = null;
        if (disposed || uid !== nextUid) return;
        remove();
        if (!nextUid) return;
        const scope = inbox ? "inbox" : conversationId;
        const next = supabase.channel(`livexa-messages:${nextUid}:${scope}:${Date.now()}:${Math.random().toString(36).slice(2,8)}`);
        channel = next;
        const valid = () => !disposed && channel === next && uid === nextUid;
        const changed = () => { if (valid()) schedule(); };
        const filter = inbox ? {} : { filter: `conversation_id=eq.${conversationId}` };
        next.on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", ...filter }, changed)
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", ...filter }, changed)
          // DELETE events cannot be filtered by conversation_id under Postgres Changes.
          // Only invalidate for a message ID already loaded by this screen.
          .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, payload => {
            if (valid() && typeof payload.old.id === "string" && knownIds.current.has(payload.old.id)) schedule();
          });
        if (inbox) {
          next.on("postgres_changes", { event: "INSERT", schema: "public", table: "conversation_members", filter: `user_id=eq.${nextUid}` }, changed);
        }
        next.subscribe(status => {
          if (!valid()) return;
          if (status === "SUBSCRIBED") {
            realtimeReady = true;
            console.log("INBOX_MESSAGE_REALTIME_READY:", scope);
            schedule(); // Catch changes between initial fetch and subscription readiness.
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            realtimeReady = false;
            schedule();
            console.warn("INBOX_MESSAGE_REALTIME_STATUS:", scope, status);
          }
        });
        schedule();
      }, 0);
    });
    const fallback = setInterval(() => {
      if (!realtimeReady && foreground()) schedule();
    }, 45000);
    const appState = AppState.addEventListener("change", state => {
      if (state === "active") schedule();
    });
    return () => {
      disposed = true;
      generation++;
      pending = false;
      requestRef.current = () => {};
      if (timer !== null) clearTimeout(timer);
      if (connectTimer !== null) clearTimeout(connectTimer);
      clearInterval(fallback);
      subscription.unsubscribe();
      appState.remove();
      remove();
    };
  }, [load, reset, knownIds, conversationId, inbox]);
  return useCallback(() => requestRef.current(), []);
}

export default function InboxScreen({
  onOpenActivityPost,
  onOpenProfile,
  onOpenLive,
  onOpenIntegratedLive,
  onOpenChat,
  onCreateStory,
  onCreateGroup,
  pushActivityTarget,
  onPushActivityConsumed,
}: InboxScreenProps) {
  const [storyOpen,setStoryOpen]=useState(false);
  const [storyRefresh,setStoryRefresh]=useState(0);
  const [activityOpen,setActivityOpen]=useState(false);

  // LIVEXA_EARNINGS_NOTIFICATION_NAV_V1
  const [earningsOpen,setEarningsOpen]=useState(false);

  useEffect(()=>{
    if(!activityOpen)setEarningsOpen(false);
  },[activityOpen]);

  // LIVEXA_PUSH_ACTIVITY_TARGET_V1
  const [focusedActivityId,setFocusedActivityId] =
    useState<string | null>(null);
  const [activity,setActivity]=useState<{id:string;actor_id:string|null;event_type:string;entity_id:string|null;preview:string|null;created_at:string;read_at:string|null;name:string;avatarUrl?:string;postThumbnail?:string;postAvailable?:boolean}[]>([]);
  const [activityCount,setActivityCount]=useState<number|null>(null);
  const [followersCount,setFollowersCount]=useState<number|null>(null);
  const [activityLoading,setActivityLoading]=useState(false);
  const [activityError,setActivityError]=useState("");
  const [followersOpen,setFollowersOpen]=useState(false);
  const [followers,setFollowers]=useState<{id:string;name:string;avatarUrl?:string;time:string}[]>([]);
  const [followersLoading,setFollowersLoading]=useState(false);
  const [followersError,setFollowersError]=useState("");
  const notificationsAlive=useRef(false);
  const notificationRealtimeHealthy=useRef(false);
  const notificationUser=useRef<string|null>(null);
  const activityRequest=useRef(0);
  const followersRequest=useRef(0);
  const followersVisible=useRef(false);
  const readInFlight=useRef(new Set<string>());

  // S08.5B: refresh from the authoritative database; never increment badges from payloads.
  const loadActivity=useCallback(async(quiet=false)=>{
    if(!notificationsAlive.current||!notificationUser.current)return;
    const uid=notificationUser.current;
    const request=++activityRequest.current;
    const current=()=>notificationsAlive.current&&notificationUser.current===uid&&activityRequest.current===request;
    if(!quiet)setActivityLoading(true);
    setActivityError("");
    try {
      const [feed,unread,followUnread]=await Promise.all([
        supabase.from("livexa_notifications").select("id,actor_id,event_type,entity_id,preview,created_at,read_at").eq("recipient_id",uid).neq("event_type","follow").order("created_at",{ascending:false}).limit(100),
        supabase.from("livexa_notifications").select("id",{count:"exact",head:true}).eq("recipient_id",uid).neq("event_type","follow").is("read_at",null),
        supabase.from("livexa_notifications").select("id",{count:"exact",head:true}).eq("recipient_id",uid).eq("event_type","follow").is("read_at",null)
      ]);
      if(!current())return;
      if(feed.error)throw feed.error;if(unread.error)throw unread.error;if(followUnread.error)throw followUnread.error;
      const rows=feed.data??[];const ids=[...new Set(rows.map(r=>r.actor_id).filter((id):id is string=>typeof id==="string" && !!id))];
      const profiles=ids.length?await supabase.from("profiles").select("id,display_name,username,avatar_url").in("id",ids):{data:[],error:null};
      if(!current())return;
      if(profiles.error)throw profiles.error;
      const map=new Map((profiles.data??[]).map(p=>[p.id,p]));
      const postIds = [...new Set(
        rows.filter(r =>
          r.event_type === "post_like" ||
          r.event_type === "post_comment"
        ).map(r => r.entity_id).filter(
          (id): id is string => typeof id === "string" && !!id
        )
      )];

      const postMap = new Map<string, {
        thumbnail: string | null;
      }>();

      if (postIds.length) {
        try {
          const { data: posts, error: postError } = await supabase
            .from("posts")
            .select("id,thumbnail_url,thumbnail_object_path")
            .eq("user_id", uid)
            .in("id", postIds);

          if (!postError && posts && current()) {
            const resolved = await resolveVideoPosts(
              posts.map(p => ({...p, video_url: null}))
            );

            for (const post of resolved) {
              postMap.set(post.id, {
                thumbnail: post.thumbnail_url
              });
            }
          }
        } catch (error) {
          console.warn("ACTIVITY_POST_PREVIEW", error);
        }
      }

      if (!current()) return;

      setActivity(rows.map(r => {
        const p = r.actor_id ? map.get(r.actor_id) : undefined;
        const post = r.entity_id
          ? postMap.get(r.entity_id)
          : undefined;

        return {
          ...r,
          name: r.event_type === "live_earnings" ? "LIVEXA · LIVE Earnings" : (p?.display_name?.trim() || p?.username || "User"),
          avatarUrl: p?.avatar_url ?? undefined,
          postThumbnail: post?.thumbnail ?? undefined,
          postAvailable: !!post
        };
      }));
      setActivityCount(unread.count??0);
      setFollowersCount(followUnread.count??0);
    }catch(e:any){if(current()){setActivityError(e?.message||"Unable to load activity");}}finally{if(current())setActivityLoading(false);}
  },[]);

  // LIVEXA_ACTIVITY_POST_NAVIGATION_V1
  const activityPostLock = useRef(false);

  const openActivityPost = async (
    item: typeof activity[number]
  ) => {
    if (item.event_type === "live_earnings") {
      if (!notificationsAlive.current ||
          !notificationUser.current) return;

      if (!item.read_at) void readActivity(item.id);

      setEarningsOpen(true);
      return;
    }

    const isPost =
      item.event_type === "post_like" ||
      item.event_type === "post_comment";

    if (!isPost) {
      if (!item.read_at) void readActivity(item.id);
      return;
    }

    const uid = notificationUser.current;

    if (!uid || !item.entity_id || !onOpenActivityPost ||
        activityPostLock.current) return;

    activityPostLock.current = true;

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError || auth.user?.id !== uid) return;

      const { data: post, error } = await supabase
        .from("posts")
        .select("id,video_url,thumbnail_url,video_object_path,thumbnail_object_path")
        .eq("id", item.entity_id)
        .eq("user_id", uid)
        .maybeSingle();

      if (error || !post) throw new Error("Unavailable");

      const [resolved] = await resolveVideoPosts([post]);

      if (!notificationsAlive.current ||
          notificationUser.current !== uid ||
          AppState.currentState !== "active") return;

      if (!resolved?.video_url) throw new Error("Unavailable");

      if (!item.read_at) void readActivity(item.id);

      setActivityOpen(false);

      onOpenActivityPost({
        postId: post.id,
        recipientId: uid,
        eventId: item.id,
        openComments: item.event_type === "post_comment"
      });

    } catch {
      if (notificationsAlive.current &&
          notificationUser.current === uid) {
        Alert.alert("Video unavailable",
          "This video may have been deleted or is no longer accessible.");
      }
    } finally {
      activityPostLock.current = false;
    }
  };

  useEffect(() => {
    if (!activityOpen) return;

    const timer = setInterval(() => {
      if (AppState.currentState === "active" && !notificationRealtimeHealthy.current) {
        void loadActivity(true);
      }
    }, 240000);

    return () => clearInterval(timer);
  }, [activityOpen, loadActivity]);

  const readActivity=async(id:string)=>{
    const uid=notificationUser.current;
    if(!uid||readInFlight.current.has(id))return;
    readInFlight.current.add(id);
    try{
      const {error}=await supabase.rpc("livexa_mark_notification_read",{p_notification_id:id});
      if(error)throw error;
      if(notificationsAlive.current&&notificationUser.current===uid)await loadActivity(true);
    }catch(e:any){if(notificationsAlive.current&&notificationUser.current===uid)Alert.alert("Activity",e?.message||"Unable to mark notification read");}
    finally{readInFlight.current.delete(id);}
  };

  useEffect(() => {

    if (!pushActivityTarget) return;

    let cancelled = false;

    const target = pushActivityTarget;

    const openVerifiedActivity = async () => {

      try {

        const { data: auth, error: authError } =
          await supabase.auth.getUser();

        if (
          cancelled ||
          authError ||
          auth.user?.id !== target.recipientId
        ) return;

        const { data: row, error } = await supabase
          .from("livexa_notifications")
          .select("id,actor_id,event_type,entity_id,preview,created_at,read_at")
          .eq("id", target.notificationId)
          .eq("recipient_id", target.recipientId)
          .eq("event_type", "story_reaction")
          .maybeSingle();

        if (cancelled || error || !row) return;

        const { data: profile, error: profileError } =
          await supabase.from("profiles")
            .select("id,display_name,username,avatar_url")
            .eq("id", row.actor_id)
            .maybeSingle();

        if (cancelled || profileError || !profile) return;

        const { data: latest } =
          await supabase.auth.getUser();

        if (
          cancelled ||
          latest.user?.id !== target.recipientId
        ) return;

        setActivity(previous => [
          {
            ...row,
            name:
              profile.display_name?.trim() ||
              profile.username ||
              "User",
            avatarUrl: profile.avatar_url ?? undefined,
          },
          ...previous.filter(item => item.id !== row.id),
        ]);

        setFocusedActivityId(row.id);
        setActivityOpen(true);

      } catch {

        // Invalid or unavailable targets never open.

      } finally {

        if (!cancelled) {
          onPushActivityConsumed?.(target.eventId);
        }

      }
    };

    void openVerifiedActivity();

    return () => {
      cancelled = true;
    };

  }, [pushActivityTarget, onPushActivityConsumed]);

  const loadFollowers=useCallback(async(quiet=false)=>{
    if(!notificationsAlive.current||!notificationUser.current||!followersVisible.current)return;
    const uid=notificationUser.current;
    const request=++followersRequest.current;
    const current=()=>notificationsAlive.current&&notificationUser.current===uid&&followersRequest.current===request&&followersVisible.current;
    if(!quiet)setFollowersLoading(true);
    setFollowersError("");
    try {
      const {data:rows,error}=await supabase.from("profile_follows").select("follower_id, created_at").eq("following_id",uid).order("created_at",{ascending:false}).limit(100);
      if(!current())return;
      if(error)throw error;
      const ids=[...new Set((rows??[]).map(r=>r.follower_id))];
      if(!ids.length){setFollowers([]);return;}
      const {data:profiles,error:profileError}=await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id",ids);
      if(!current())return;
      if(profileError)throw profileError;
      const map=new Map((profiles??[]).map(p=>[p.id,p]));
      const visible=ids.flatMap(id=>{const p=map.get(id);return p?[{id,name:p.display_name?.trim()||p.username||"User",avatarUrl:p.avatar_url??undefined,time:timeAgo((rows??[]).find(r=>r.follower_id===id)?.created_at)}]:[];});
      setFollowers(visible);
      // Opening New followers acknowledges only notifications for loaded follower profiles.
      if(!visible.length)return;
      const {data:unread,error:unreadError}=await supabase.from("livexa_notifications").select("id").eq("recipient_id",uid).eq("event_type","follow").in("actor_id",visible.map(f=>f.id)).is("read_at",null).order("created_at",{ascending:false}).limit(100);
      if(!current())return;
      if(unreadError)throw unreadError;
      const pending=unread??[];
      for(let i=0;i<pending.length;i+=8){
        if(!current())break;
        const results=await Promise.all(pending.slice(i,i+8).map(n=>supabase.rpc("livexa_mark_notification_read",{p_notification_id:n.id})));
        const failed=results.find(r=>r.error);if(failed?.error)throw failed.error;
      }
      if(pending.length&&notificationsAlive.current&&notificationUser.current===uid)void loadActivity(true);
    }catch(e:any){if(current())setFollowersError(e?.message||"Unable to load followers");}finally{if(current())setFollowersLoading(false);}
  },[loadActivity]);

  const openFollowers=()=>{followersVisible.current=true;setFollowersOpen(true);void loadFollowers();};
  const closeFollowers=()=>{followersVisible.current=false;followersRequest.current++;setFollowersOpen(false);setFollowersLoading(false);};

  useEffect(()=>{
    notificationsAlive.current=true;
    let disposed=false;
    let channel:ReturnType<typeof supabase.channel>|null=null;
    let timer:ReturnType<typeof setTimeout>|null=null;
    let connectTimer:ReturnType<typeof setTimeout>|null=null;
    let refreshFollowers=false;
    let refreshing=false;
    let pending=false;
    let observedUid:string|null|undefined;
    const cancelRefresh=()=>{if(timer!==null)clearTimeout(timer);timer=null;refreshFollowers=false;};
    const schedule=(includeFollowers=false)=>{
      if(disposed||!notificationUser.current)return;
      refreshFollowers=refreshFollowers||includeFollowers;
      if(AppState.currentState!=="active")return;
      if(refreshing){pending=true;return;}
      // Coalesce bursts without indefinitely postponing updates.
      if(timer!==null)return;
      timer=setTimeout(()=>{
        timer=null;
        const refresh=refreshFollowers;refreshFollowers=false;
        if(disposed||AppState.currentState!=="active")return;
        refreshing=true;
        void Promise.all([loadActivity(true), refresh&&followersVisible.current ? loadFollowers(true) : Promise.resolve()]).finally(()=>{
          refreshing=false;
          if(pending&&!disposed){pending=false;schedule();}
        });
      },180);
    };
    const removeCurrent=()=>{notificationRealtimeHealthy.current=false;const old=channel;channel=null;if(old)void supabase.removeChannel(old).catch(e=>console.warn("INBOX_NOTIFICATION_CLEANUP",e));};
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
      if(disposed)return;
      const uid=session?.user.id??null;
      if(observedUid===uid)return;
      const first=observedUid===undefined;observedUid=uid;notificationUser.current=uid;
      cancelRefresh();if(connectTimer!==null)clearTimeout(connectTimer);
      activityRequest.current++;followersRequest.current++;readInFlight.current.clear();
      setActivity([]);setActivityCount(null);setFollowersCount(null);setFollowers([]);
      setActivityError("");setFollowersError("");setActivityLoading(false);setFollowersLoading(false);
      if(!first){followersVisible.current=false;setFollowersOpen(false);setActivityOpen(false);setFocusedActivityId(null);}
      // Defer Supabase calls outside the auth callback to avoid auth-lock deadlocks.
      connectTimer=setTimeout(()=>{
        connectTimer=null;
        if(disposed||notificationUser.current!==uid)return;
        removeCurrent();
        if(!uid)return;
        void loadActivity();if(followersVisible.current)void loadFollowers();
        const filter=`recipient_id=eq.${uid}`;
        const next=supabase.channel(`livexa-inbox-notifications:${uid}:${Date.now()}:${Math.random().toString(36).slice(2,8)}`);
        channel=next;
        const valid=()=>!disposed&&channel===next&&notificationUser.current===uid;
        next.on("postgres_changes",{event:"INSERT",schema:"public",table:"livexa_notifications",filter},payload=>{
          if(valid())schedule(payload.new.event_type==="follow");
        }).on("postgres_changes",{event:"UPDATE",schema:"public",table:"livexa_notifications",filter},()=>{
          if(valid())schedule();
        }).subscribe(status=>{
          if(!valid())return;
          notificationRealtimeHealthy.current=status==="SUBSCRIBED";
          if(status==="SUBSCRIBED")schedule(true);
          else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"||status==="CLOSED"){console.warn("INBOX_NOTIFICATION_REALTIME",status);schedule(true);}
        });
      },0);
    });
    const appState=AppState.addEventListener("change",state=>{if(state==="active")schedule(true);});
    return()=>{
      disposed=true;notificationsAlive.current=false;notificationUser.current=null;
      activityRequest.current++;followersRequest.current++;readInFlight.current.clear();
      cancelRefresh();if(connectTimer!==null)clearTimeout(connectTimer);
      subscription.unsubscribe();appState.remove();removeCurrent();
    };
  },[loadActivity,loadFollowers]);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState("");

  const inboxMessageIds = useRef(new Set<string>());
  const resetInbox = useCallback((userId: string | null) => {
    setItems([]);
    setErrorText("");
    setLoading(!!userId);
  }, []);

  const fetchInbox = useCallback(async (current: () => boolean, expectedUserId: string) => {
    if (!current()) return;
    setErrorText("");

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;

      const userId = authData.user?.id;
      if (!current() || userId !== expectedUserId) return;

      const { data: memberships, error: memberError } = await supabase
        .from("conversation_members")
        .select("conversation_id")
        .eq("user_id", userId);

      if (memberError) throw memberError;

      const conversationIds = [...new Set((memberships ?? []).map((m) => m.conversation_id))];
      if (!current()) return;
      if (!conversationIds.length) {
        inboxMessageIds.current.clear();
        setItems([]);
        console.log("INBOX_REAL_OK:", { count: 0 });
        return;
      }

      const [{ data: conversations, error: conversationsError }, { data: members, error: membersError }, { data: messages, error: messagesError }] =
        await Promise.all([
          supabase.from("conversations").select("id, created_at, updated_at").in("id", conversationIds),
          supabase.from("conversation_members").select("conversation_id, user_id").in("conversation_id", conversationIds),
          supabase
            .from("messages")
            .select("id, conversation_id, sender_id, message_type, body, media_url, created_at, read_at")
            .in("conversation_id", conversationIds)
            .order("created_at", { ascending: false }),
        ]);

      if (conversationsError) throw conversationsError;
      if (membersError) throw membersError;
      if (messagesError) throw messagesError;

      const otherUserIds = [
        ...new Set(
          (members ?? [])
            .filter((m) => m.user_id !== userId)
            .map((m) => m.user_id)
        ),
      ];

      const { data: profiles, error: profilesError } = otherUserIds.length
        ? await supabase
            .from("profiles")
            .select("id, username, display_name, avatar_url")
            .in("id", otherUserIds)
        : { data: [], error: null };

      if (profilesError) throw profilesError;

      const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
      const latestByConversation = new Map<string, any>();

      for (const message of messages ?? []) {
        if (!latestByConversation.has(message.conversation_id)) {
          latestByConversation.set(message.conversation_id, message);
        }
      }

      const unreadByConversation = new Map<string, number>();
      for (const message of messages ?? []) {
        if (message.sender_id !== userId && !message.read_at) {
          unreadByConversation.set(
            message.conversation_id,
            (unreadByConversation.get(message.conversation_id) ?? 0) + 1
          );
        }
      }

      const conversationMap = new Map((conversations ?? []).map((c) => [c.id, c]));

      const nextItems: InboxItem[] = conversationIds.filter((conversationId) => latestByConversation.has(conversationId))
        .map((conversationId) => {
          const member = (members ?? []).find(
            (m) => m.conversation_id === conversationId && m.user_id !== userId
          );
          if (!member) return null;

          const profile = profileMap.get(member.user_id);
          if (!profile) return null;

          const latest = latestByConversation.get(conversationId);
          const displayName =
            profile.display_name?.trim() ||
            profile.username?.trim() ||
            "User";

          const preview =
            latest?.body?.trim() ||
            (latest?.message_type === "image"
              ? "Sent a photo"
              : latest?.message_type === "voice"
                ? "Sent a voice message"
                : latest?.message_type === "gift"
                  ? "Sent a gift"
                  : "");

          const updatedAt =
            latest?.created_at ||
            conversationMap.get(conversationId)?.updated_at ||
            conversationMap.get(conversationId)?.created_at;

          return {
            id: conversationId,
            kind: "chat",
            category: "Chats",
            name: displayName,
            preview: preview || "No messages yet",
            time: timeAgo(updatedAt),
            unread: unreadByConversation.get(conversationId) ?? 0,
            avatarUrl: profile.avatar_url ?? undefined,
            userId: member.user_id,
            conversationId,
          } satisfies InboxItem;
        })
        .filter(Boolean) as InboxItem[];

      nextItems.sort((a, b) => {
        const aUnread = a.unread > 0 ? 1 : 0;
        const bUnread = b.unread > 0 ? 1 : 0;
        return bUnread - aUnread ||
          String(latestByConversation.get(b.id)?.created_at ?? "").localeCompare(
            String(latestByConversation.get(a.id)?.created_at ?? "")
          );
      });

      if (!current()) return;
      inboxMessageIds.current = new Set((messages ?? []).map(m => m.id));
      setItems(nextItems);
      console.log("INBOX_REAL_OK:", { count: nextItems.length });
    } catch (error: any) {
      if (!current()) return;
      console.error("INBOX_REAL_ERROR:", error?.message ?? error);
      setErrorText(error?.message ?? "Unable to load inbox");
    } finally {
      if (current()) setLoading(false);
    }
  }, []);

  const loadInbox = useMessageRealtime(fetchInbox, resetInbox, inboxMessageIds, undefined, true);

  const activityPresence = useLivexaInboxPresence(items);
  const [activityStatusOpen, setActivityStatusOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return items.filter((item) => {
      const queryMatch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.preview.toLowerCase().includes(q);

      return queryMatch;
    });
  }, [items, query]);

  return (
    <SafeAreaView style={styles.safe}>
      {storyOpen && <StoryComposer onClose={()=>setStoryOpen(false)} onPublished={()=>setStoryRefresh(v=>v+1)}/>}
      <View style={styles.screen}>
        <View style={[inboxV2.header,{paddingTop:Platform.OS==="android"?(StatusBar.currentHeight??24)+8:8}]}>
          <Pressable accessibilityLabel="Find people" style={inboxV2.action} onPress={()=>onCreateGroup?.()} disabled={!onCreateGroup}>
            <Ionicons name="add-circle-outline" size={27} color="#fff"/>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Activity status"
            onPress={() => setActivityStatusOpen(true)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Text style={inboxV2.title}>Inbox</Text>

            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 7,
              paddingVertical: 4,
              borderRadius: 8,
              backgroundColor: '#1B2429',
            }}>
              <View style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor:
                  activityPresence.mode === 'public' ||
                  activityPresence.mode === 'friends'
                    ? '#19F45B'
                    : '#7B858F',
              }} />
              <Ionicons
                name="chevron-down"
                size={12}
                color="#DCE2E8"
              />
            </View>
          </Pressable>

          <LivexaActivityStatusSheet
            visible={activityStatusOpen}
            onClose={() => setActivityStatusOpen(false)}
            onSaved={() => activityPresence.refresh()}
          />
          <Pressable accessibilityLabel={searchOpen?"Close search":"Search messages"} style={inboxV2.action} onPress={()=>{setSearchOpen(v=>!v);setQuery("");}}>
            <Ionicons name={searchOpen?"close-outline":"search-outline"} size={25} color="#fff"/>
          </Pressable>
        </View>

        {searchOpen && (
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color={COLORS.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search messages"
              placeholderTextColor={COLORS.muted}
              style={styles.searchInput}
              autoFocus
            />
          </View>
        )}

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          refreshing={loading}
          onRefresh={()=>{void loadInbox();void loadActivity();setStoryRefresh(v=>v+1);}}
          ListHeaderComponent={
            <View>
              <StoryInboxRow onCreate={()=>setStoryOpen(true)} refreshKey={storyRefresh} onOpenProfile={onOpenProfile} onOpenIntegratedLive={onOpenIntegratedLive}/>
              <Pressable accessibilityRole="button" style={inboxV2.followRow} onPress={openFollowers}>
                <View style={inboxV2.followIcon}><Ionicons name="people" size={25} color="#fff"/></View>
                <View style={{flex:1}}><Text style={inboxV2.name}>New followers</Text><Text style={inboxV2.detail}>See your latest followers</Text></View>
                {followersCount!==null&&followersCount>0&&<View style={inboxV2.unread}><Text style={inboxV2.unreadText}>{followersCount>99?"99+":followersCount}</Text></View>}
                <Ionicons name="chevron-forward" size={18} color="#85858b"/>
              </Pressable>
              <Pressable accessibilityRole="button" style={inboxV2.followRow} onPress={()=>{setFocusedActivityId(null);setActivityOpen(true);void loadActivity();}}>
                <View style={[inboxV2.followIcon,{backgroundColor:"#f04483"}]}><Ionicons name="notifications" size={25} color="#fff"/></View>
                <View style={{flex:1}}><Text style={inboxV2.name}>Activity</Text><Text style={inboxV2.detail}>Likes, comments and story reactions</Text></View>
                {activityCount!==null&&activityCount>0&&<View style={inboxV2.unread}><Text style={inboxV2.unreadText}>{activityCount>99?"99+":activityCount}</Text></View>}
                <Ionicons name="chevron-forward" size={18} color="#85858b"/>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={inboxV2.row}
              onPress={() => item.kind === "chat" && onOpenChat?.(item)}
            >
              <Pressable
                style={inboxV2.avatar}
                onPress={() => item.userId && onOpenProfile?.(item.userId)}
              >
                {item.avatarUrl ? (
                  <Image source={{ uri: item.avatarUrl }} style={inboxV2.avatarImage} />
                ) : (
                  <Text style={styles.avatarInitial}>{getInitial(item.name)}</Text>
                )}
                {activityPresence.statuses[item.userId ?? '']?.online === true && (
                  <View style={styles.onlineDot} />
                )}
              </Pressable>

              <View style={styles.rowBody}>
                <View style={styles.rowTop}>
                  <View style={inboxV2.nameLine}>
                    <Text numberOfLines={1} style={inboxV2.name}>{item.name}</Text>

                    {!!activityStatusLabel(
                      activityPresence.statuses[item.userId ?? '']
                    ) && (
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 10,
                          fontWeight: '600',
                          color:
                            activityPresence.statuses[item.userId ?? '']?.online
                              ? '#19F45B'
                              : '#85909A',
                          marginLeft: 6,
                          flexShrink: 1,
                        }}
                      >
                        {activityStatusLabel(
                          activityPresence.statuses[item.userId ?? '']
                        )}
                      </Text>
                    )}
                  </View>
                </View>

                <View style={styles.previewLine}>
                  <Text
                    numberOfLines={1}
                    style={[inboxV2.detail,{flex:1}, item.unread > 0 && styles.previewUnread]}
                  >
                    {item.preview}{item.time ? `  \u00B7  ${item.time}` : ""}
                  </Text>
                  {item.unread > 0 && (
                    <View style={inboxV2.unread}>
                      <Text style={inboxV2.unreadText}>{item.unread > 99 ? "99+" : item.unread}</Text>
                    </View>
                  )}
                </View>
              </View>

            </Pressable>
          )}
          ListEmptyComponent={
            loading ? (
              <View style={styles.emptyBox}>
                <ActivityIndicator color={COLORS.green} />
                <Text style={styles.empty}>Loading messages...</Text>
              </View>
            ) : errorText ? (
              <View style={styles.emptyBox}>
                <Ionicons name="alert-circle-outline" size={28} color={COLORS.red} />
                <Text style={styles.empty}>{errorText}</Text>
              </View>
            ) : (
              <View style={styles.emptyBox}>
                <Ionicons name="chatbubbles-outline" size={34} color={COLORS.muted} />
                <Text style={styles.empty}>No conversations yet</Text>
              </View>
            )
          }
          contentContainerStyle={styles.listContent}
        />
      </View>
      <Modal visible={activityOpen} animationType="slide" onRequestClose={()=>setActivityOpen(false)}>
        <SafeAreaView style={styles.safe}>
          <View style={[inboxV2.header,{paddingTop:Platform.OS==="android"?(StatusBar.currentHeight??24)+8:8}]}>
            <Pressable accessibilityLabel="Back" onPress={()=>setActivityOpen(false)} style={inboxV2.action}><Ionicons name="chevron-back" size={26} color="#fff"/></Pressable>
            <Text style={inboxV2.title}>Activity</Text><View style={inboxV2.action}/>
          </View>
          {!!activityError&&<Text style={[styles.empty,{padding:12}]}>{activityError}</Text>}
          <FlatList data={focusedActivityId
              ? [
                  ...activity.filter(item=>item.id===focusedActivityId),
                  ...activity.filter(item=>item.id!==focusedActivityId),
                ]
              : activity}
            keyExtractor={item=>item.id} refreshing={activityLoading} onRefresh={()=>void loadActivity()} contentContainerStyle={styles.listContent}
            ListEmptyComponent={<View style={styles.emptyBox}>{activityLoading?<ActivityIndicator color={COLORS.green}/>:<Text style={styles.empty}>{activityError?"Pull down to retry":"No activity yet"}</Text>}</View>}
            renderItem={({item})=><Pressable accessibilityRole="button" accessibilityLabel={item.read_at?"Read notification":"Mark notification read"} style={[
              inboxV2.row,
              {paddingVertical:10},
              item.id===focusedActivityId
                ? {backgroundColor:"rgba(32,224,112,0.10)"}
                : null
            ]} onPress={()=>void openActivityPost(item)}>
              {item.event_type === "live_earnings" ? (
                <View style={[inboxV2.avatar,{backgroundColor:"#123D2A"}]}>
                  <Ionicons name="wallet-outline" size={23} color="#20E070"/>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Open profile of "+item.name}
                  disabled={!onOpenProfile || !item.actor_id}
                  style={inboxV2.avatar}
                  onPress={e=>{
                    e.stopPropagation();
                    if (!item.actor_id) return;
                    setActivityOpen(false);
                    onOpenProfile?.(item.actor_id);
                  }}
                >
                  {item.avatarUrl
                    ? <Image source={{uri:item.avatarUrl}} style={inboxV2.avatarImage}/>
                    : <Text style={styles.avatarInitial}>{getInitial(item.name)}</Text>}
                </Pressable>
              )}

              <View style={{flex:1,minWidth:0}}>
                <Text
                  style={inboxV2.name}
                  numberOfLines={1}
                  onPress={item.actor_id ? e=>{
                    e.stopPropagation();
                    if (!item.actor_id) return;
                    setActivityOpen(false);
                    onOpenProfile?.(item.actor_id);
                  } : undefined}
                >
                  {item.name}
                </Text>

                {item.event_type === "live_earnings" ? (
                  <Text style={inboxV2.detail}>{item.preview || "LIVE reward credited."}</Text>
                ) : (
                  <Text style={inboxV2.detail}>
                    {item.event_type==="post_like"?"Liked your post":item.event_type==="post_comment"?"Commented on your post":item.event_type==="story_reaction"?"Reacted to your story":item.event_type==="mention"?"Mentioned you":item.event_type==="tag"?"Tagged you in a post":"Activity"}
                    {item.preview?`: ${item.preview}`:""}
                  </Text>
                )}

                <Text style={inboxV2.detail}>{timeAgo(item.created_at)}</Text>
              </View>
              {(item.event_type === "post_like" ||
                  item.event_type === "post_comment") && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open original video"
                  onPress={e=>{
                    e.stopPropagation();
                    void openActivityPost(item);
                  }}
                  style={{
                    width:48,
                    height:64,
                    borderRadius:6,
                    overflow:"hidden",
                    backgroundColor:"#141B22",
                    alignItems:"center",
                    justifyContent:"center",
                    marginLeft:8
                  }}
                >
                  {item.postThumbnail ? (
                    <Image
                      source={{uri:item.postThumbnail}}
                      style={{width:48,height:64}}
                      resizeMode="cover"
                    />
                  ) : (
                    <Ionicons
                      name={item.postAvailable
                        ? "play-circle-outline"
                        : "videocam-off-outline"}
                      size={22}
                      color="#929BA9"
                    />
                  )}
                </Pressable>
              )}
              {!item.read_at&&<View style={{width:8,height:8,borderRadius:4,backgroundColor:"#ff4267",marginLeft:10}}/>}
            </Pressable>}/>
          <LivexaCreatorFinanceScreen
            visible={activityOpen && earningsOpen}
            onClose={()=>setEarningsOpen(false)}
          />
        </SafeAreaView>
      </Modal>
      <Modal visible={followersOpen} animationType="slide" onRequestClose={closeFollowers}>
        <SafeAreaView style={styles.safe}>
          <View style={[inboxV2.header,{paddingTop:Platform.OS==="android"?(StatusBar.currentHeight??24):0}]}>
            <Pressable accessibilityLabel="Back" onPress={closeFollowers} style={inboxV2.action}><Ionicons name="chevron-back" size={26} color="#fff"/></Pressable>
            <Text style={inboxV2.title}>New followers</Text><View style={inboxV2.action}/>
          </View>
          {!!followersError&&followers.length>0&&<Text style={[styles.empty,{padding:12}]}>{followersError}</Text>}
          <FlatList data={followers} keyExtractor={item=>item.id} refreshing={followersLoading} onRefresh={()=>void loadFollowers()} contentContainerStyle={styles.listContent}
            ListEmptyComponent={<View style={styles.emptyBox}>{followersLoading?<ActivityIndicator color={COLORS.green}/>:<Text style={styles.empty}>{followersError||"No followers yet"}</Text>}</View>}
            renderItem={({item})=><Pressable disabled={!onOpenProfile} style={inboxV2.row} onPress={()=>{closeFollowers();onOpenProfile?.(item.id);}}>
              <View style={inboxV2.avatar}>{item.avatarUrl?<Image source={{uri:item.avatarUrl}} style={inboxV2.avatarImage}/>:<Text style={styles.avatarInitial}>{getInitial(item.name)}</Text>}</View>
              <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={inboxV2.name}>{item.name}</Text><Text style={inboxV2.detail}>Follows you</Text></View><Text style={inboxV2.time}>{item.time}</Text>
            </Pressable>}/>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

// LIVEXA_STORY_REPLY_CARD_V1

function StoryReplyVideo({url}:{url:string}) {
  const player=useVideoPlayer(url,p=>{
    p.muted=true;
    p.loop=false;
    p.pause();
  });

  return <VideoView
    player={player}
    style={StyleSheet.absoluteFill}
    contentFit="cover"
    nativeControls={false}
  />;
}

function StoryReplyCard({item}:{item:ChatMessage}) {
  const preview=item.storyReply;
  const [expired,setExpired]=useState(false);
  const [failed,setFailed]=useState(false);

  useEffect(()=>{
    setFailed(false);
    setExpired(false);

    if(!preview?.url)return;

    const remaining=preview.validUntil-Date.now();

    if(remaining<=0){
      setExpired(true);
      return;
    }

    const timer=setTimeout(
      ()=>setExpired(true),
      remaining
    );

    const subscription=AppState.addEventListener(
      "change",state=>{
        if(state==="active"&&
           Date.now()>=preview.validUntil){
          setExpired(true);
        }
      }
    );

    return ()=>{
      clearTimeout(timer);
      subscription.remove();
    };
  },[preview?.url,preview?.validUntil]);

  const available=!!preview?.url&&
    !expired&&!failed&&
    preview.validUntil>Date.now();

  return (
    <View style={storyReplyStyles.card}>
      <View style={storyReplyStyles.content}>
        <View style={storyReplyStyles.thumbnail}>
          {available&&preview?.url?(
            preview.kind==="video"?(
              <>
                <StoryReplyVideo
                  key={preview.url}
                  url={preview.url}
                />
                <View style={storyReplyStyles.videoBadge}>
                  <Ionicons
                    name="videocam-outline"
                    size={15}
                    color="#fff"
                  />
                </View>
              </>
            ):(
              <Image
                source={{uri:preview.url}}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                onError={()=>setFailed(true)}
              />
            )
          ):(
            <View style={storyReplyStyles.unavailable}>
              <Ionicons
                name="time-outline"
                size={25}
                color={COLORS.muted}
              />
              <Text style={storyReplyStyles.unavailableText}>
                Story unavailable
              </Text>
            </View>
          )}
        </View>

        <View style={storyReplyStyles.detail}>
          <View style={storyReplyStyles.reference}>
            <Text style={storyReplyStyles.label}>
              {item.sender==="me"
                ?"You replied to their story"
                :"Replied to your story"}
            </Text>
          </View>

          <View style={storyReplyStyles.replyBubble}>
            <Text style={storyReplyStyles.body}>
              {item.text}
            </Text>
          </View>
        </View>
      </View>

      <View style={storyReplyStyles.meta}>
        <Text style={storyReplyStyles.time}>
          {item.time}
        </Text>
        {item.sender==="me"&&item.seen&&(
          <Ionicons
            name="checkmark-done"
            size={15}
            color={COLORS.green}
          />
        )}
      </View>
    </View>
  );
}

const storyReplyStyles=StyleSheet.create({
  card:{
    width:248,
    maxWidth:"84%",
    flexShrink:0,
    flexGrow:0,
    backgroundColor:"#171D25",
    borderWidth:1,
    borderColor:"rgba(255,255,255,0.12)",
    borderRadius:18,
    padding:9,
    gap:5
  },
  content:{
    width:"100%",
    flexDirection:"row",
    alignItems:"flex-start",
    gap:9
  },
  thumbnail:{
    width:54,
    height:80,
    flexShrink:0,
    borderRadius:9,
    backgroundColor:"#0B1017",
    overflow:"hidden"
  },
  detail:{
    flexBasis:0,
    flexGrow:1,
    flexShrink:1,
    minWidth:0,
    gap:6
  },
  reference:{
    borderLeftWidth:3,
    borderLeftColor:"#20E070",
    paddingLeft:7,
    paddingVertical:3
  },
  label:{
    color:"#E0E6EE",
    fontSize:12,
    lineHeight:16,
    fontWeight:"600"
  },
  replyBubble:{
    backgroundColor:"rgba(255,255,255,0.07)",
    borderRadius:10,
    paddingHorizontal:8,
    paddingVertical:6
  },
  body:{
    color:"#FFFFFF",
    fontSize:15,
    lineHeight:21
  },
  meta:{
    flexDirection:"row",
    justifyContent:"flex-end",
    alignItems:"center",
    gap:5
  },
  time:{
    color:"#8F99A8",
    fontSize:10
  },
  unavailable:{
    flex:1,
    justifyContent:"center",
    alignItems:"center",
    padding:5,
    gap:5
  },
  unavailableText:{
    color:"#8F99A8",
    fontSize:10,
    textAlign:"center"
  },
  videoBadge:{
    position:"absolute",
    bottom:6,
    right:6,
    backgroundColor:"#0009",
    padding:5,
    borderRadius:12
  }
});

import {
  Keyboard as InboxChatKeyboard,
  useWindowDimensions as useInboxChatDimensions,
} from 'react-native';

import {
  useState as useChatInsetState,
  useEffect as useChatInsetEffect,
  type ReactNode as ChatComposerChildren,
} from 'react';

// LIVEXA_CHAT_KEYBOARD_INSET_V1
function InboxChatComposerArea({
  children,
}: {
  children: ChatComposerChildren;
}) {
  const { width } = useInboxChatDimensions();

  const [keyboardVisible, setKeyboardVisible] =
    useChatInsetState(InboxChatKeyboard.isVisible());

  useChatInsetEffect(() => {
    const show = InboxChatKeyboard.addListener(
      'keyboardDidShow',
      () => setKeyboardVisible(true)
    );

    const hide = InboxChatKeyboard.addListener(
      'keyboardDidHide',
      () => setKeyboardVisible(false)
    );

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const bottomSpacing = keyboardVisible
    ? 8
    : Math.max(52, Math.min(72, width * 0.095));

  return (
    <View
      style={[
        styles.composer,
        Platform.OS === "android" && {
          marginBottom: bottomSpacing,
        },
      ]}
    >
      {children}
    </View>
  );
}

export function InboxChatScreen({
  contact,
  onBack,
  onOpenProfile,
}: {
  contact: InboxItem;
  onBack?: () => void;
  onOpenProfile?: (userId: string) => void;
}) {
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const player = useAudioPlayer(null);
  const [myAvatarUrl, setMyAvatarUrl] = useState<string | null>(null);
  const [myDisplayName, setMyDisplayName] = useState("Me");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: authData } = await supabase.auth.getUser();
        const userId = authData.user?.id;
        if (!userId) return;
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("avatar_url, display_name, username")
          .eq("id", userId)
          .maybeSingle();
        if (error) throw error;
        if (active) {
          setMyAvatarUrl(profile?.avatar_url ?? null);
          setMyDisplayName(profile?.display_name?.trim() || profile?.username?.trim() || "Me");
        }
      } catch (error: any) {
        console.error("INBOX_MY_PROFILE_ERROR:", error?.message ?? error);
      }
    })();
    return () => { active = false; };
  }, []);

  const chatMessageIds = useRef(new Set<string>());
  const signedCache = useRef(new Map<string, { url: string; validUntil: number }>());
  const chatListRef = useRef<FlatList<ChatMessage>>(null);
  const nearBottom = useRef(true);
  const resetChat = useCallback((userId: string | null) => {
    signedCache.current.clear();
    nearBottom.current = true;
    setMessages([]);
    setLoading(!!userId);
  }, []);

  const fetchMessages = useCallback(async (current: () => boolean, expectedUserId: string) => {
    if (!contact.conversationId || !current()) return;

    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData.user?.id;
      if (!current() || userId !== expectedUserId) return;

      const { data, error } = await supabase
        .from("messages")
        .select("id, sender_id, message_type, body, media_url, created_at, read_at")
        .eq("conversation_id", contact.conversationId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(1000);

      if (error) throw error;
      if (!current()) return;
      const rows = (data ?? []).slice().reverse();

      const storyReplies=new Map<string,StoryReplyPreview>();
      const storyRefs:{message_id:string;story_id:string}[]=[];

      // Load only references belonging to loaded chat messages.
      const textIds=rows
        .filter(m=>m.message_type==="text")
        .map(m=>m.id);

      for(let i=0;i<textIds.length;i+=100){
        if(!current())return;

        const result=await supabase
          .from("livexa_story_reply_refs")
          .select("message_id,story_id")
          .in("message_id",textIds.slice(i,i+100));

        if(result.error)throw result.error;
        storyRefs.push(...(result.data??[]));
      }

      const storyIds=[
        ...new Set(storyRefs.map(r=>r.story_id))
      ];

      const storyMedia=new Map<
        string,StoryReplyPreview
      >();

      for(let i=0;i<storyIds.length;i+=100){
        if(!current())return;

        const result=await supabase
          .from("livexa_stories")
          .select("id,media_type,object_path,expires_at")
          .in("id",storyIds.slice(i,i+100))
          .gt("expires_at",new Date().toISOString());

        if(result.error)continue;

        for(const story of result.data??[]){
          if(!current())return;

          const started=Date.now();

          const ttl=Math.min(
            60,
            Math.floor(
              (Date.parse(story.expires_at)-started)/1000
            )
          );

          if(ttl<1)continue;

          const signed=await supabase.storage
            .from("livexa-stories")
            .createSignedUrl(story.object_path,ttl);

          if(!current())return;

          if(!signed.error&&signed.data?.signedUrl){
            storyMedia.set(story.id,{
              storyId:story.id,
              kind:story.media_type==="video"
                ?"video":"photo",
              url:signed.data.signedUrl,
              validUntil:Math.min(
                started+ttl*1000,
                Date.parse(story.expires_at)
              )
            });
          }
        }
      }

      for(const ref of storyRefs){
        storyReplies.set(
          ref.message_id,
          storyMedia.get(ref.story_id)??{
            storyId:ref.story_id,
            url:null,
            validUntil:0
          }
        );
      }
      const paths = new Set(rows.map(m => m.media_url).filter(Boolean));
      for (const path of signedCache.current.keys()) {
        if (!paths.has(path)) signedCache.current.delete(path);
      }

      const nextMessages: ChatMessage[] = await Promise.all(rows.map(async (message) => {
        let mediaUrl = message.media_url;
        if ((message.message_type === "image" || message.message_type === "voice") && mediaUrl) {
          const path = mediaUrl;
          const cached = signedCache.current.get(path);
          if (cached && cached.validUntil > Date.now()) {
            mediaUrl = cached.url;
          } else {
            const { data: signed, error: signedError } = await supabase.storage
              .from("chat-media").createSignedUrl(path, 3600);
            mediaUrl = !signedError && signed?.signedUrl ? signed.signedUrl : null;
            if (mediaUrl && current()) signedCache.current.set(path, { url: mediaUrl, validUntil: Date.now() + 55 * 60 * 1000 });
          }
        }
        return {
          id: message.id,
          sender: message.sender_id === userId ? "me" as const : "other" as const,
          type:
            message.message_type === "image" ||
            message.message_type === "voice" ||
            message.message_type === "gift"
              ? message.message_type
              : "text",
          storyReply:storyReplies.get(message.id),
          text: message.body ?? undefined,
          mediaUrl,
          time: formatTime(message.created_at),
          seen: message.sender_id === userId ? !!message.read_at : false,
        };
      }));

      if (!current()) return;
      chatMessageIds.current = new Set(rows.map(m => m.id));
      setMessages(nextMessages);

      const unreadIds = rows
        .filter((m) => m.sender_id !== userId && !m.read_at)
        .map((m) => m.id);

      if (unreadIds.length && current() && AppState.currentState === "active") {
        for (let i = 0; i < unreadIds.length; i += 100) {
          if (!current() || AppState.currentState !== "active") break;
          const { error: readError } = await supabase
            .from("messages")
            .update({ read_at: new Date().toISOString() })
            .eq("conversation_id", contact.conversationId)
            .neq("sender_id", userId)
            .is("read_at", null)
            .in("id", unreadIds.slice(i, i + 100));
          if (readError) throw readError;
        }
      }
    } catch (error: any) {
      if (current()) console.error("INBOX_CHAT_LOAD_ERROR:", error?.message ?? error);
    } finally {
      if (current()) setLoading(false);
    }
  }, [contact.conversationId]);

  const loadMessages = useMessageRealtime(fetchMessages, resetChat, chatMessageIds, contact.conversationId);

  const sendImageMessage = async () => {
    if (!contact.conversationId || sending) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.[0]) return;

      setSending(true);
      const asset = result.assets[0];
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData.user?.id;
      if (!userId) throw new Error("Please sign in again.");

      const response = await fetch(asset.uri);
      if (!response.ok) throw new Error("Could not read selected image.");
      const arrayBuffer = await response.arrayBuffer();
      const ext = (asset.fileName?.split(".").pop() || asset.uri.split("?")[0].split(".").pop() || "jpg").toLowerCase();
      const safeExt = /^[a-z0-9]{2,5}$/.test(ext) ? ext : "jpg";
      const contentTypeByExt: Record<string, string> = {
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
      };
      const imageContentType = contentTypeByExt[safeExt];
      if (!imageContentType) throw new Error("Unsupported image format. Please select JPG, PNG, or WebP.");
     const objectPath = `${contact.conversationId}/${userId}/${Date.now()}.${safeExt}`;

      const { error: uploadError } = await supabase.storage
        .from("chat-media")
        .upload(objectPath, arrayBuffer, {
          contentType: imageContentType,
          upsert: false,
        });
      if (uploadError) throw uploadError;

      const { error } = await supabase.from("messages").insert({
        conversation_id: contact.conversationId,
        sender_id: userId,
        message_type: "image",
        body: "",
        media_url: objectPath,
      }).select("id, sender_id, message_type, body, media_url, created_at, read_at").single();

      if (error) {
        await supabase.storage.from("chat-media").remove([objectPath]);
        throw error;
      }

      nearBottom.current = true;
      loadMessages();

      await supabase.from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", contact.conversationId);
    } catch (error: any) {
      console.error("INBOX_IMAGE_SEND_ERROR:", error?.message ?? error);
      Alert.alert("Image not sent", error?.message ?? "Please try again.");
    } finally {
      setSending(false);
    }
  };
  const toggleVoiceRecording = async () => {
    if (!contact.conversationId || sending) return;

    try {
      if (!recording) {
        const permission = await requestRecordingPermissionsAsync();
        if (!permission.granted) {
          Alert.alert("Microphone permission", "Allow microphone access to record a voice message.");
          return;
        }

        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
        setRecording(true);
        return;
      }

      await recorder.stop();
      setRecording(false);
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });

      const uri = recorder.uri;
      if (!uri) throw new Error("Recording file was not created.");

      setSending(true);
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData.user?.id;
      if (!userId) throw new Error("Please sign in again.");

      const response = await fetch(uri);
      if (!response.ok) throw new Error("Could not read voice recording.");
      const arrayBuffer = await response.arrayBuffer();
      const objectPath = `${contact.conversationId}/${userId}/${Date.now()}.m4a`;

      const { error: uploadError } = await supabase.storage
        .from("chat-media")
        .upload(objectPath, arrayBuffer, {
          contentType: "audio/mp4",
          upsert: false,
        });
      if (uploadError) throw uploadError;

      const { error } = await supabase.from("messages").insert({
        conversation_id: contact.conversationId,
        sender_id: userId,
        message_type: "voice",
        body: "",
        media_url: objectPath,
      }).select("id, sender_id, message_type, body, media_url, created_at, read_at").single();

      if (error) {
        await supabase.storage.from("chat-media").remove([objectPath]);
        throw error;
      }

      nearBottom.current = true;
      loadMessages();

      await supabase.from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", contact.conversationId);
    } catch (error: any) {
      setRecording(false);
      try { await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }); } catch {}
      console.error("INBOX_VOICE_ERROR:", error?.message ?? error);
      Alert.alert("Voice message", error?.message ?? "Could not record or send voice message.");
    } finally {
      setSending(false);
    }
  };
  const sendMessage = async () => {
    const body = text.trim();
    if (!body || !contact.conversationId || sending) return;

    setSending(true);

    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData.user?.id;
      if (!userId) return;

      const { error } = await supabase
        .from("messages")
        .insert({
          conversation_id: contact.conversationId,
          sender_id: userId,
          message_type: "text",
          body,
        })
        .select("id, sender_id, message_type, body, media_url, created_at, read_at")
        .single();

      if (error) throw error;

      nearBottom.current = true;
      loadMessages();

      await supabase
        .from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", contact.conversationId);

      setText("");
      console.log("INBOX_MESSAGE_SEND_OK:", { conversationId: contact.conversationId });
    } catch (error: any) {
      console.error("INBOX_MESSAGE_SEND_ERROR:", error?.message ?? error);
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.chatHeader}>
          <Pressable onPress={onBack} style={styles.iconButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </Pressable>

          <Pressable
            onPress={() => contact.userId && onOpenProfile?.(contact.userId)}
            style={styles.chatIdentity}
          >
            <View style={styles.chatAvatar}>
              {contact.avatarUrl ? (
                <Image source={{ uri: contact.avatarUrl }} style={styles.chatAvatarImage} />
              ) : (
                <Text style={styles.avatarInitial}>{getInitial(contact.name)}</Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.chatName}>{contact.name}</Text>
              <Text style={styles.activeText}>Conversation</Text>
            </View>
          </Pressable>

          <Pressable
            style={styles.iconButton}
            onPress={() =>
              Alert.alert(
                "Delete Messages",
                "Delete your sent messages from this conversation for both participants?",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                      try {
                        if (!contact.conversationId) {
                          throw new Error("Conversation not found.");
                        }

                        const { data: authData, error: authError } = await supabase.auth.getUser();
                        if (authError || !authData.user) throw new Error("Please sign in again.");
                        const { error } = await supabase
                          .from("messages")
                          .delete()
                          .eq("conversation_id", contact.conversationId)
                          .eq("sender_id", authData.user.id);

                        if (error) throw error;

                        loadMessages();
                        Alert.alert("Messages deleted", "Your sent messages were deleted.");
                      } catch (error: any) {
                        console.error("INBOX_MESSAGES_DELETE_ERROR:", error?.message ?? error);
                        Alert.alert("Delete failed", error?.message ?? "Messages could not be deleted.");
                      }
                    },
                  },
                ]
              )
            }
          >
            <Ionicons name="ellipsis-horizontal" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <FlatList
          ref={chatListRef}
          data={messages}
          onScroll={({ nativeEvent }) => {
            const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
            nearBottom.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 100;
          }}
          scrollEventThrottle={32}
          onContentSizeChange={() => {
            if (nearBottom.current) chatListRef.current?.scrollToEnd({ animated: true });
          }}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.chatList}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            loading ? (
              <View style={styles.emptyBox}>
                <ActivityIndicator color={COLORS.green} />
              </View>
            ) : (
              <View style={styles.emptyBox}>
                <Text style={styles.empty}>Start the conversation</Text>
              </View>
            )
          }
          renderItem={({ item }) => (
            <View style={[styles.messageWrap, item.sender === "me" && styles.messageWrapMe]}>
              {item.sender === "me" ? (
                <View style={styles.miniAvatar}>
                  {myAvatarUrl ? (
                    <Image source={{ uri: myAvatarUrl }} style={styles.miniAvatarImage} />
                  ) : (
                    <Text style={styles.miniAvatarText}>{getInitial(myDisplayName)}</Text>
                  )}
                </View>
              ) : (
                <Pressable
                  style={styles.miniAvatar}
                  onPress={() => {
                    console.log('MESSAGE AVATAR TAP:', contact.userId);
                    if (contact.userId) {
                      onOpenProfile?.(contact.userId);
                    } else {
                      console.warn('MESSAGE AVATAR: contact.userId is missing');
                    }
                  }}
                >
                  {contact.avatarUrl ? (
                    <Image source={{ uri: contact.avatarUrl }} style={styles.miniAvatarImage} />
                  ) : (
                    <Text style={styles.miniAvatarText}>{getInitial(contact.name)}</Text>
                  )}
                </Pressable>
              )}

              {item.storyReply ? (
                <StoryReplyCard item={item}/>
              ) : item.type === "image" && item.mediaUrl ? (
                <Image source={{ uri: item.mediaUrl }} style={styles.mediaMessage} />
              ) : (
                <View style={[styles.bubble, item.sender === "me" && styles.bubbleMe]}>
                  {item.type === "voice" ? (
                    <Pressable
                      style={styles.voiceMessage}
                      onPress={() => {
                        if (item.mediaUrl) {
                          player.replace(item.mediaUrl);
                          player.play();
                        }
                      }}
                      disabled={!item.mediaUrl}
                    >
                      <Ionicons name="play" size={17} color={COLORS.green} />
                      <Text style={styles.voiceText}>Play voice message</Text>
                    </Pressable>
                  ) : item.type === "gift" ? (
                    <Text style={styles.bubbleText}>ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ãƒâ€¦Ã‚Â½Ãƒâ€šÃ‚Â {item.text || "Sent a gift"}</Text>
                  ) : (
                    <Text style={styles.bubbleText}>{item.text}</Text>
                  )}

                  <View style={styles.bubbleMeta}>
                    <Text style={styles.messageTime}>{item.time}</Text>
                    {item.sender === "me" && item.seen && (
                      <Ionicons name="checkmark-done" size={15} color={COLORS.green} />
                    )}
                  </View>
                </View>
              )}
            </View>
          )}
        />

        <InboxChatComposerArea>
          <Pressable style={styles.composerIcon}>
            <Ionicons name="happy-outline" size={23} color={COLORS.text} />
          </Pressable>

          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Type a message..."
            placeholderTextColor={COLORS.muted}
            style={styles.composerInput}
            onSubmitEditing={sendMessage}
            returnKeyType="send"
          />

          <Pressable style={styles.composerIcon} onPress={sendImageMessage} disabled={sending}>
            <Ionicons name="image-outline" size={22} color={COLORS.text} />
          </Pressable>

          <Pressable
            style={styles.sendButton}
            onPress={text.trim() ? sendMessage : toggleVoiceRecording}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color={COLORS.bg} />
            ) : (
              <Ionicons
                name={text.trim() ? "send" : recording ? "stop-circle" : "mic"}
                size={21}
                color={COLORS.bg}
              />
            )}
          </Pressable>
        </InboxChatComposerArea>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
  },
  title: { color: COLORS.text, fontSize: 30, fontWeight: "900", letterSpacing: -0.6 },
  headerActions: { flexDirection: "row", gap: 8 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.045)",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchBox: {
    marginHorizontal: 16,
    marginBottom: 10,
    height: 46,
    borderRadius: 23,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 15 },
  tabs: { flexDirection: "row", gap: 7, paddingHorizontal: 15, paddingBottom: 10 },
  tab: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: 5,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabActive: {
    backgroundColor: COLORS.greenSoft,
    borderColor: COLORS.greenBorder,
    shadowColor: COLORS.green,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  tabText: { color: COLORS.muted, fontSize: 11, fontWeight: "800" },
  tabTextActive: { color: COLORS.green },
  storyShortcut: {
    marginHorizontal: 15,
    marginBottom: 16,
    padding: 12,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  storyCreateRing: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.green,
    backgroundColor: COLORS.greenSoft,
  },
  storyTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  storySubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 3 },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "900",
    paddingHorizontal: 17,
    paddingBottom: 6,
  },
  listContent: { paddingBottom: 30 },
  row: {
    minHeight: 76,
    marginHorizontal: 12,
    paddingHorizontal: 6,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.055)",
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.panel2,
    borderWidth: 1.5,
    borderColor: "rgba(32,224,112,0.55)",
    marginRight: 12,
    overflow: "visible",
  },
  avatarImage: { width: 52, height: 52, borderRadius: 26 },
  avatarInitial: { color: COLORS.text, fontSize: 20, fontWeight: "900" },
  onlineDot: {
    position: "absolute",
    right: -1,
    bottom: 2,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: COLORS.green,
    borderWidth: 2,
    borderColor: COLORS.bg,
  },
  rowBody: { flex: 1, minWidth: 0 },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 5 },
  rowName: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  time: { color: COLORS.muted, fontSize: 11 },
  previewLine: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 5 },
  preview: { flex: 1, color: COLORS.muted, fontSize: 13 },
  previewUnread: { color: "#DCE3EC", fontWeight: "600" },
  unread: {
    minWidth: 21,
    height: 21,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.green,
  },
  unreadText: { color: COLORS.bg, fontSize: 11, fontWeight: "900" },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 55,
    paddingHorizontal: 30,
    gap: 10,
  },
  empty: { color: COLORS.muted, textAlign: "center", fontSize: 13 },
  chatHeader: {
    minHeight: 62 + (
      Platform.OS === "android"
        ? (StatusBar.currentHeight ?? 24)
        : 0
    ),
    paddingTop: Platform.OS === "android"
      ? (StatusBar.currentHeight ?? 24) + 8
      : 8,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    gap: 7,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  chatIdentity: { flex: 1, flexDirection: "row", alignItems: "center", gap: 9 },
  chatAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.panel2,
    borderWidth: 2,
    borderColor: COLORS.green,
    overflow: "hidden",
  },
  chatAvatarImage: { width: 42, height: 42, borderRadius: 21 },
  chatName: { color: COLORS.text, fontSize: 15, fontWeight: "900" },
  activeText: { color: COLORS.green, fontSize: 11, marginTop: 2 },
  chatList: { paddingHorizontal: 12, paddingBottom: 12, flexGrow: 1 },
  messageWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginVertical: 6,
    maxWidth: "94%",
  },
  messageWrapMe: { alignSelf: "flex-end", flexDirection: "row-reverse" },
  miniAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.panel2,
    marginRight: 6,
    overflow: "hidden",
  },
  miniAvatarImage: { width: 28, height: 28, borderRadius: 14 },
  miniAvatarText: { color: COLORS.text, fontSize: 11, fontWeight: "900" },
  bubble: {
    maxWidth: "100%",
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: COLORS.panel2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bubbleMe: {
    backgroundColor: "rgba(32,224,112,0.12)",
    borderColor: COLORS.greenBorder,
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  bubbleText: { color: COLORS.text, fontSize: 14, lineHeight: 19 },
  bubbleMeta: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 5,
    marginTop: 3,
  },
  messageTime: { color: COLORS.muted, fontSize: 9 },
  seen: { color: COLORS.green, fontSize: 10, fontWeight: "900" },
  mediaMessage: { width: 245, height: 250, borderRadius: 18 },
  voiceMessage: { flexDirection: "row", alignItems: "center", gap: 9 },
  voiceText: { color: COLORS.text, fontSize: 13 },
  composer: {
    minHeight: 62,
    marginHorizontal: 10,
    marginBottom: 26,
    padding: 7,
    borderRadius: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  composerIcon: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  composerInput: { flex: 1, color: COLORS.text, fontSize: 14, paddingHorizontal: 5 },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.green,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.green,
    shadowOpacity: 0.55,
    shadowRadius: 12,
    elevation: 6,
  },
});





const inboxV2 = StyleSheet.create({
  header:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingHorizontal:14,minHeight:58,paddingBottom:8},
  action:{width:44,height:44,alignItems:"center",justifyContent:"center"},
  title:{fontSize:20,fontWeight:"700",color:"#fff"},
  followRow:{flexDirection:"row",alignItems:"center",gap:12,paddingHorizontal:16,minHeight:68},
  followIcon:{width:52,height:52,borderRadius:26,backgroundColor:"#2888f5",alignItems:"center",justifyContent:"center"},
  section:{marginTop:10,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:"#24262b",paddingHorizontal:16,paddingTop:16,paddingBottom:6},
  sectionText:{color:"#fff",fontSize:18,fontWeight:"700"},
  row:{flexDirection:"row",alignItems:"center",paddingHorizontal:16,minHeight:70,gap:0},
  avatar:{width:54,height:54,borderRadius:27,backgroundColor:"#20242a",alignItems:"center",justifyContent:"center",marginRight:12},
  avatarImage:{width:54,height:54,borderRadius:27},
  nameLine:{flex:1,minWidth:0},
  name:{color:"#fff",fontSize:16,fontWeight:"600"},
  detail:{color:"#a0a0a7",fontSize:13,marginTop:3},
  time:{color:"#888891",fontSize:12,marginLeft:8},
  unread:{minWidth:20,height:20,borderRadius:10,paddingHorizontal:5,backgroundColor:"#ff4267",alignItems:"center",justifyContent:"center"},
  unreadText:{color:"#fff",fontSize:11,fontWeight:"700"},
});
