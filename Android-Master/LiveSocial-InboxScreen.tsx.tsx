import React, { useCallback, useEffect, useMemo, useState } from "react";

import {

  Alert,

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



export type ChatMessage = {

  id: string;

  sender: "me" | "other";

  type: "text" | "image" | "voice" | "gift";

  text?: string;

  mediaUrl?: string | null;

  time: string;

  seen?: boolean;

};



export type InboxScreenProps = {

  onOpenProfile?: (userId: string) => void;

  onOpenLive?: (userId: string) => void;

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



export default function InboxScreen({

  onOpenProfile,

  onOpenLive,

  onOpenChat,

  onCreateStory,

  onCreateGroup,

}: InboxScreenProps) {

  const [tab, setTab] = useState<InboxTab>("All");

  const [query, setQuery] = useState("");

  const [searchOpen, setSearchOpen] = useState(false);

  const [items, setItems] = useState<InboxItem[]>([]);

  const [loading, setLoading] = useState(true);

  const [errorText, setErrorText] = useState("");



  const loadInbox = useCallback(async () => {

    setLoading(true);

    setErrorText("");



    try {

      const { data: authData, error: authError } = await supabase.auth.getUser();

      if (authError) throw authError;



      const userId = authData.user?.id;

      if (!userId) {

        setItems([]);

        return;

      }



      const { data: memberships, error: memberError } = await supabase

        .from("conversation_members")

        .select("conversation_id")

        .eq("user_id", userId);



      if (memberError) throw memberError;



      const conversationIds = [...new Set((memberships ?? []).map((m) => m.conversation_id))];

      if (!conversationIds.length) {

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

        return bUnread - aUnread;

      });



      setItems(nextItems);

      console.log("INBOX_REAL_OK:", { count: nextItems.length });

    } catch (error: any) {

      console.error("INBOX_REAL_ERROR:", error?.message ?? error);

      setErrorText(error?.message ?? "Unable to load inbox");

      setItems([]);

    } finally {

      setLoading(false);

    }

  }, []);



  useEffect(() => {

    loadInbox();

  }, [loadInbox]);



  const filtered = useMemo(() => {

    const q = query.trim().toLowerCase();



    return items.filter((item) => {

      const tabMatch =

        tab === "All" ||

        (tab === "Chats" && item.kind === "chat") ||

        item.category === tab;



      const queryMatch =

        !q ||

        item.name.toLowerCase().includes(q) ||

        item.preview.toLowerCase().includes(q);



      return tabMatch && queryMatch;

    });

  }, [items, query, tab]);



  return (

    <SafeAreaView style={styles.safe}>

      <View style={styles.screen}>

        <View style={styles.header}>

          <Text style={styles.title}>Inbox</Text>

          <View style={styles.headerActions}>

            <Pressable

              onPress={() => setSearchOpen((v) => !v)}

              style={styles.iconButton}

            >

              <Ionicons name="search-outline" size={22} color={COLORS.text} />

            </Pressable>

            <Pressable onPress={() => { console.log("[INBOX_PLUS_TAP] pressed"); onCreateGroup?.(); }} style={styles.iconButton}>

              <Ionicons name="add-outline" size={23} color={COLORS.text} />

            </Pressable>

          </View>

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

          onRefresh={loadInbox}

          ListHeaderComponent={

            <View>

              <View style={styles.tabs}>

                {(["All", "Chats", "Gifts", "Likes", "System"] as InboxTab[]).map((name) => (

                  <Pressable

                    key={name}

                    onPress={() => setTab(name)}

                    style={[styles.tab, tab === name && styles.tabActive]}

                  >

                    <Text style={[styles.tabText, tab === name && styles.tabTextActive]}>

                      {name}

                    </Text>

                  </Pressable>

                ))}

              </View>



              <Pressable style={styles.storyShortcut} onPress={onCreateStory}>

                <View style={styles.storyCreateRing}>

                  <Ionicons name="add" size={27} color={COLORS.green} />

                </View>

                <View>

                  <Text style={styles.storyTitle}>Start a conversation</Text>

                  <Text style={styles.storySubtitle}>

                    Your real messages will appear here

                  </Text>

                </View>

              </Pressable>



              <Text style={styles.sectionTitle}>Messages & Activity</Text>

            </View>

          }

          renderItem={({ item }) => (

            <Pressable

              style={styles.row}

              onPress={() => item.kind === "chat" && onOpenChat?.(item)}

            >

              <Pressable

                style={styles.avatar}

                onPress={() => item.userId && onOpenProfile?.(item.userId)}

              >

                {item.avatarUrl ? (

                  <Image source={{ uri: item.avatarUrl }} style={styles.avatarImage} />

                ) : (

                  <Text style={styles.avatarInitial}>{getInitial(item.name)}</Text>

                )}

                {item.online && <View style={styles.onlineDot} />}

              </Pressable>



              <View style={styles.rowBody}>

                <View style={styles.rowTop}>

                  <View style={styles.nameLine}>

                    <Text style={styles.rowName}>{item.name}</Text>

                  </View>

                  <Text style={styles.time}>{item.time}</Text>

                </View>



                <View style={styles.previewLine}>

                  <Text

                    numberOfLines={1}

                    style={[styles.preview, item.unread > 0 && styles.previewUnread]}

                  >

                    {item.preview}

                  </Text>

                  {item.unread > 0 && (

                    <View style={styles.unread}>

                      <Text style={styles.unreadText}>{item.unread}</Text>

                    </View>

                  )}

                </View>

              </View>



              <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />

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

    </SafeAreaView>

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
  const [emojiOpen, setEmojiOpen] = useState(false);
  const chatEmojis = [
    String.fromCodePoint(0x2764, 0xFE0F),
    String.fromCodePoint(0x1F602),
    String.fromCodePoint(0x1F60D),
    String.fromCodePoint(0x1F525),
    String.fromCodePoint(0x1F44F),
    String.fromCodePoint(0x1F970),
    String.fromCodePoint(0x1F60E),
    String.fromCodePoint(0x1F389),
    String.fromCodePoint(0x1F4AF),
    String.fromCodePoint(0x2728),
    String.fromCodePoint(0x1F622),
    String.fromCodePoint(0x1F4AA),
  ];

  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [loading, setLoading] = useState(true);

  const [sending, setSending] = useState(false);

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



  const loadMessages = useCallback(async () => {

    if (!contact.conversationId) {

      setMessages([]);

      setLoading(false);

      return;

    }



    try {

      const { data: authData } = await supabase.auth.getUser();

      const userId = authData.user?.id;

      if (!userId) return;



      const { data, error } = await supabase

        .from("messages")

        .select("id, sender_id, message_type, body, media_url, created_at, read_at")

        .eq("conversation_id", contact.conversationId)

        .order("created_at", { ascending: true });



      if (error) throw error;



      const nextMessages: ChatMessage[] = (data ?? []).map((message) => ({

        id: message.id,

        sender: message.sender_id === userId ? "me" : "other",

        type:

          message.message_type === "image" ||

          message.message_type === "voice" ||

          message.message_type === "gift"

            ? message.message_type

            : "text",

        text: message.body ?? undefined,

        mediaUrl: message.media_url,

        time: formatTime(message.created_at),

        seen: message.sender_id === userId ? !!message.read_at : false,

      }));



      setMessages(nextMessages);



      const unreadIds = (data ?? [])

        .filter((m) => m.sender_id !== userId && !m.read_at)

        .map((m) => m.id);



      if (unreadIds.length) {

        await supabase

          .from("messages")

          .update({ read_at: new Date().toISOString() })

          .in("id", unreadIds);

      }

    } catch (error: any) {

      console.error("INBOX_CHAT_LOAD_ERROR:", error?.message ?? error);

    } finally {

      setLoading(false);

    }

  }, [contact.conversationId]);



  useEffect(() => {

    loadMessages();

  }, [loadMessages]);



  const sendMessage = async () => {

    const body = text.trim();

    if (!body || !contact.conversationId || sending) return;



    setSending(true);



    try {

      const { data: authData } = await supabase.auth.getUser();

      const userId = authData.user?.id;

      if (!userId) return;



      const { data, error } = await supabase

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



      await supabase

        .from("conversations")

        .update({ updated_at: new Date().toISOString() })

        .eq("id", contact.conversationId);



      setMessages((current) => [

        ...current,

        {

          id: data.id,

          sender: "me",

          type: "text",

          text: data.body ?? body,

          time: formatTime(data.created_at),

          seen: false,

        },

      ]);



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

                "Delete all messages in this conversation for both participants?",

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



                        const { error } = await supabase

                          .from("messages")

                          .delete()

                          .eq("conversation_id", contact.conversationId);



                        if (error) throw error;



                        setMessages([]);

                        Alert.alert("Messages deleted", "Conversation messages were deleted.");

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

          data={messages}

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

              <View style={styles.miniAvatar}>

                {(item.sender === "me" ? myAvatarUrl : contact.avatarUrl) ? (

                  <Image

                    source={{ uri: item.sender === "me" ? myAvatarUrl! : contact.avatarUrl! }}

                    style={styles.miniAvatarImage}

                  />

                ) : (

                  <Text style={styles.miniAvatarText}>

                    {getInitial(item.sender === "me" ? myDisplayName : contact.name)}

                  </Text>

                )}

              </View>



              {item.type === "image" && item.mediaUrl ? (

                <Image source={{ uri: item.mediaUrl }} style={styles.mediaMessage} />

              ) : (

                <View style={[styles.bubble, item.sender === "me" && styles.bubbleMe]}>

                  {item.type === "voice" ? (

                    <View style={styles.voiceMessage}>

                      <Ionicons name="play" size={17} color={COLORS.green} />

                      <Text style={styles.voiceText}>Voice message</Text>

                    </View>

                  ) : item.type === "gift" ? (

                    <Text style={styles.bubbleText}>ðŸŽ {item.text || "Sent a gift"}</Text>

                  ) : (

                    <Text style={styles.bubbleText}>{item.text}</Text>

                  )}



                  <View style={styles.bubbleMeta}>

                    <Text style={styles.messageTime}>{item.time}</Text>

                    {item.sender === "me" && item.seen && (

                      <Text style={styles.seen}>âœ“âœ“</Text>

                    )}

                  </View>

                </View>

              )}

            </View>

          )}

        />



        {emojiOpen && (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-around",
              paddingHorizontal: 8,
              paddingVertical: 8,
              backgroundColor: COLORS.panel,
              borderTopWidth: 1,
              borderTopColor: COLORS.border,
            }}
          >
            {chatEmojis.map((emoji) => (
              <Pressable
                key={emoji}
                onPress={() => {
                  setText((current) => current + emoji);
                  setEmojiOpen(false);
                }}
                style={{
                  width: "16%",
                  alignItems: "center",
                  paddingVertical: 7,
                }}
              >
                <Text style={{ fontSize: 27 }}>{emoji}</Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.composer}>

          <Pressable
            style={styles.composerIcon}
            onPress={() => setEmojiOpen((open) => !open)}
          >
            <Ionicons
              name="happy-outline"
              size={23}
              color={emojiOpen ? COLORS.green : COLORS.text}
            />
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



          <Pressable style={styles.composerIcon}>

            <Ionicons name="image-outline" size={22} color={COLORS.text} />

          </Pressable>



          <Pressable

            style={styles.sendButton}

            onPress={sendMessage}

            disabled={sending}

          >

            {sending ? (

              <ActivityIndicator size="small" color={COLORS.bg} />

            ) : (

              <Ionicons

                name={text.trim() ? "send" : "mic"}

                size={21}

                color={COLORS.bg}

              />

            )}

          </Pressable>

        </View>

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

    minHeight: 62,

    paddingTop: 24,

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




