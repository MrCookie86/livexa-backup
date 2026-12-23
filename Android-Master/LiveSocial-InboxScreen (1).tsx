import React, { useMemo, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export type InboxTab = "All" | "Chats" | "Gifts" | "Likes" | "System";

export type InboxItem = {
  id: string;
  kind: "chat" | "notification";
  category: Exclude<InboxTab, "All" | "Chats">;
  name: string;
  preview: string;
  time: string;
  unread: number;
  online?: boolean;
  verified?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  avatarUrl?: string;
};

export type ChatMessage = {
  id: string;
  sender: "me" | "other";
  type: "text" | "image" | "voice" | "gift";
  text?: string;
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
  purple: "#9B5CFF",
  blue: "#36A9FF",
  red: "#FF4267",
};

const AVATARS = ["👩🏻", "🧔🏻", "👩🏽", "🧑🏻", "👨🏽", "👩🏼", "🧔🏽"];

const seedInbox: InboxItem[] = [
  { id: "followers", kind: "notification", category: "System", name: "New Followers", preview: "AyeshaKhan started following you", time: "2m", unread: 1, icon: "notifications", },
  { id: "gifts", kind: "notification", category: "Gifts", name: "Gift Notifications", preview: "KingTalha sent you Lion 🦁 ×1", time: "5m", unread: 1, icon: "gift", },
  { id: "live", kind: "notification", category: "System", name: "LIVE Notifications", preview: "QueenSara is LIVE now", time: "12m", unread: 1, icon: "star", },
  { id: "aliza", kind: "chat", category: "Chats", name: "AlizaQueen", preview: "Hey! How are you? 💚", time: "15m", unread: 2, online: true, verified: true },
  { id: "zain", kind: "chat", category: "Chats", name: "ZainMalik", preview: "Sent a photo 🖼️", time: "32m", unread: 1, online: true, verified: true },
  { id: "shehzadi", kind: "chat", category: "Chats", name: "Shehzadi", preview: "Thank you for the gift! 🙏", time: "1h", unread: 3, verified: true },
  { id: "lovely", kind: "chat", category: "Chats", name: "LovelyGirl", preview: "See you in live later 💕", time: "2h", unread: 0 },
  { id: "roman", kind: "chat", category: "Chats", name: "RomanKhan", preview: "You: 👍", time: "3h", unread: 0 },
  { id: "dreamer", kind: "chat", category: "Chats", name: "Dreamer", preview: "Sent a voice message • 0:12", time: "5h", unread: 0 },
];

const stories = [
  { id: "create", name: "Create Story", live: false, avatar: "＋" },
  { id: "queen", name: "QueenSara", live: true, avatar: "👩🏻" },
  { id: "king", name: "KingTalha", live: true, avatar: "🧔🏻" },
  { id: "angel", name: "AngelRose", live: true, avatar: "👩🏽" },
  { id: "hamza", name: "MrHamza", live: true, avatar: "👨🏽" },
];

const demoMessages: ChatMessage[] = [
  { id: "1", sender: "other", type: "text", text: "Hey! How are you? 💚", time: "10:24 PM" },
  { id: "2", sender: "me", type: "text", text: "I'm good! How about you?", time: "10:25 PM", seen: true },
  { id: "3", sender: "other", type: "text", text: "I'm great! Thank you for supporting my live 🙏", time: "10:26 PM" },
  { id: "4", sender: "me", type: "text", text: "Your live was amazing! 🔥", time: "10:27 PM", seen: true },
  { id: "5", sender: "other", type: "text", text: "Thank you so much! 💚", time: "10:28 PM" },
  { id: "6", sender: "other", type: "image", time: "10:28 PM" },
  { id: "7", sender: "other", type: "voice", time: "10:29 PM" },
  { id: "8", sender: "me", type: "text", text: "So beautiful! 😍", time: "10:30 PM", seen: true },
];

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return seedInbox.filter((item) => {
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
  }, [tab, query]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>Inbox</Text>
          <View style={styles.headerActions}>
            <Pressable onPress={() => setSearchOpen((v) => !v)} style={styles.iconButton}>
              <Ionicons name="search-outline" size={22} color={COLORS.text} />
            </Pressable>
            <Pressable onPress={onCreateGroup} style={styles.iconButton}>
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
          ListHeaderComponent={
            <View>
              <View style={styles.tabs}>
                {(["All", "Chats", "Gifts", "Likes", "System"] as InboxTab[]).map((name) => (
                  <Pressable key={name} onPress={() => setTab(name)} style={[styles.tab, tab === name && styles.tabActive]}>
                    <Text style={[styles.tabText, tab === name && styles.tabTextActive]}>{name}</Text>
                    {name !== "All" && name !== "Chats" && <View style={styles.tabDot} />}
                  </Pressable>
                ))}
              </View>

              <FlatList
                horizontal
                data={stories}
                keyExtractor={(item) => item.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.storyRow}
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.story}
                    onPress={() => item.id === "create" ? onCreateStory?.() : onOpenLive?.(item.id)}
                  >
                    <View style={[styles.storyRing, item.id === "create" && styles.storyCreateRing]}>
                      <Text style={styles.storyAvatar}>{item.avatar}</Text>
                      {item.live && <View style={styles.livePill}><Text style={styles.liveText}>LIVE</Text></View>}
                    </View>
                    <Text numberOfLines={1} style={styles.storyName}>{item.name}</Text>
                  </Pressable>
                )}
              />

              <Text style={styles.sectionTitle}>Messages & Activity</Text>
            </View>
          }
          renderItem={({ item, index }) => (
            <Pressable
              style={styles.row}
              onPress={() => item.kind === "chat" && onOpenChat?.(item)}
            >
              <View style={[styles.avatar, item.kind === "notification" && styles.notificationAvatar]}>
                <Text style={styles.avatarText}>
                  {item.kind === "notification"
                    ? item.id === "gifts" ? "🎁" : item.id === "live" ? "★" : "♧"
                    : AVATARS[index % AVATARS.length]}
                </Text>
                {item.online && <View style={styles.onlineDot} />}
              </View>
              <View style={styles.rowBody}>
                <View style={styles.rowTop}>
                  <View style={styles.nameLine}>
                    <Text style={styles.rowName}>{item.name}</Text>
                    {item.verified && <Ionicons name="checkmark-circle" size={15} color="#39A9FF" />}
                  </View>
                  <Text style={styles.time}>{item.time}</Text>
                </View>
                <View style={styles.previewLine}>
                  <Text numberOfLines={1} style={[styles.preview, item.unread > 0 && styles.previewUnread]}>
                    {item.preview}
                  </Text>
                  {item.unread > 0 && <View style={styles.unread}><Text style={styles.unreadText}>{item.unread}</Text></View>}
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No messages found</Text>}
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

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.chatHeader}>
          <Pressable onPress={onBack} style={styles.iconButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </Pressable>
          <Pressable onPress={() => onOpenProfile?.(contact.id)} style={styles.chatIdentity}>
            <View style={styles.chatAvatar}><Text style={styles.avatarText}>👩🏻</Text></View>
            <View>
              <View style={styles.nameLine}>
                <Text style={styles.chatName}>{contact.name}</Text>
                {contact.verified && <Ionicons name="checkmark-circle" size={16} color="#39A9FF" />}
              </View>
              <Text style={styles.activeText}>Active now</Text>
            </View>
          </Pressable>
          <View style={styles.chatActions}>
            <Pressable style={styles.iconButton}><Ionicons name="call-outline" size={22} color={COLORS.green} /></Pressable>
            <Pressable style={styles.iconButton}><Ionicons name="ellipsis-horizontal" size={22} color={COLORS.text} /></Pressable>
          </View>
        </View>

        <Pressable style={styles.profileCard} onPress={() => onOpenProfile?.(contact.id)}>
          <View style={styles.profileAvatar}><Text style={styles.profileAvatarText}>👩🏻</Text></View>
          <View style={{ flex: 1 }}>
            <View style={styles.nameLine}>
              <Text style={styles.profileName}>AlizaQueen</Text>
              <Ionicons name="checkmark-circle" size={16} color="#39A9FF" />
            </View>
            <Text style={styles.profileMeta}>ID: @alizaqueen</Text>
            <Text style={styles.profileMeta}>2.4M Followers · 356 Following</Text>
          </View>
          <View style={styles.profileButton}><Text style={styles.profileButtonText}>View Profile</Text></View>
        </Pressable>

        <FlatList
          data={demoMessages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.chatList}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={[styles.messageWrap, item.sender === "me" && styles.messageWrapMe]}>
              {item.sender === "other" && <View style={styles.miniAvatar}><Text>👩🏻</Text></View>}
              {item.type === "image" ? (
                <View style={styles.imageMessage}><Text style={styles.imagePlaceholder}>PHOTO</Text><Text style={styles.messageTime}>{item.time}</Text></View>
              ) : item.type === "voice" ? (
                <View style={styles.voiceMessage}>
                  <Ionicons name="play" size={17} color={COLORS.green} />
                  <Text style={styles.wave}>▁▃▆▃▇▅▂▅▃▆</Text>
                  <Text style={styles.voiceDuration}>0:08</Text>
                </View>
              ) : (
                <View style={[styles.bubble, item.sender === "me" && styles.bubbleMe]}>
                  <Text style={styles.bubbleText}>{item.text}</Text>
                  <View style={styles.bubbleMeta}>
                    <Text style={styles.messageTime}>{item.time}</Text>
                    {item.seen && <Text style={styles.seen}>✓✓</Text>}
                  </View>
                </View>
              )}
            </View>
          )}
        />

        <View style={styles.composer}>
          <Pressable style={styles.composerIcon}><Ionicons name="happy-outline" size={23} color={COLORS.text} /></Pressable>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Type a message..."
            placeholderTextColor={COLORS.muted}
            style={styles.composerInput}
          />
          <Pressable style={styles.composerIcon}><Ionicons name="image-outline" size={22} color={COLORS.text} /></Pressable>
          <Pressable style={styles.composerIcon}><Ionicons name="gift-outline" size={22} color={COLORS.pink} /></Pressable>
          <Pressable style={styles.sendButton}>
            <Ionicons name={text.trim() ? "send" : "mic"} size={21} color={COLORS.bg} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12 },
  title: { color: COLORS.text, fontSize: 30, fontWeight: "900", letterSpacing: -0.6 },
  headerActions: { flexDirection: "row", gap: 8 },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.045)", borderWidth: 1, borderColor: COLORS.border },
  searchBox: { marginHorizontal: 16, marginBottom: 10, height: 46, borderRadius: 23, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: COLORS.panel, borderWidth: 1, borderColor: COLORS.border },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 15 },
  tabs: { flexDirection: "row", gap: 7, paddingHorizontal: 15, paddingBottom: 10 },
  tab: { flex: 1, minHeight: 40, paddingHorizontal: 8, borderRadius: 20, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 5, backgroundColor: COLORS.panel, borderWidth: 1, borderColor: COLORS.border },
  tabActive: { backgroundColor: COLORS.greenSoft, borderColor: COLORS.greenBorder, shadowColor: COLORS.green, shadowOpacity: 0.35, shadowRadius: 10, elevation: 5 },
  tabText: { color: COLORS.muted, fontSize: 12, fontWeight: "800" },
  tabTextActive: { color: COLORS.green },
  tabDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: COLORS.red },
  storyRow: { paddingHorizontal: 15, paddingBottom: 15, gap: 15 },
  story: { width: 68, alignItems: "center" },
  storyRing: { width: 62, height: 62, borderRadius: 31, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: COLORS.pink, backgroundColor: COLORS.panel2 },
  storyCreateRing: { borderColor: COLORS.green, backgroundColor: COLORS.greenSoft },
  storyAvatar: { fontSize: 28 },
  livePill: { position: "absolute", bottom: -5, paddingHorizontal: 7, height: 17, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.pink },
  liveText: { color: "#FFF", fontSize: 8, fontWeight: "900" },
  storyName: { color: COLORS.muted, fontSize: 10, marginTop: 8, maxWidth: 66 },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: "900", paddingHorizontal: 17, paddingBottom: 6 },
  listContent: { paddingBottom: 30 },
  row: { minHeight: 76, marginHorizontal: 12, paddingHorizontal: 6, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.055)" },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.panel2, borderWidth: 1.5, borderColor: "rgba(32,224,112,0.55)", marginRight: 12 },
  notificationAvatar: { borderColor: "rgba(255,45,141,0.55)" },
  avatarText: { fontSize: 25 },
  onlineDot: { position: "absolute", right: -1, bottom: 2, width: 13, height: 13, borderRadius: 7, backgroundColor: COLORS.green, borderWidth: 2, borderColor: COLORS.bg },
  rowBody: { flex: 1, minWidth: 0 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 5 },
  rowName: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  time: { color: COLORS.muted, fontSize: 11 },
  previewLine: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 5 },
  preview: { flex: 1, color: COLORS.muted, fontSize: 13 },
  previewUnread: { color: "#DCE3EC", fontWeight: "600" },
  unread: { minWidth: 21, height: 21, borderRadius: 11, paddingHorizontal: 6, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.green },
  unreadText: { color: COLORS.bg, fontSize: 11, fontWeight: "900" },
  empty: { color: COLORS.muted, textAlign: "center", paddingTop: 60 },
  chatHeader: { minHeight: 62, flexDirection: "row", alignItems: "center", paddingHorizontal: 10, gap: 7, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  chatIdentity: { flex: 1, flexDirection: "row", alignItems: "center", gap: 9 },
  chatAvatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.panel2, borderWidth: 2, borderColor: COLORS.green },
  chatName: { color: COLORS.text, fontSize: 15, fontWeight: "900" },
  activeText: { color: COLORS.green, fontSize: 11, marginTop: 2 },
  chatActions: { flexDirection: "row", gap: 2 },
  profileCard: { margin: 12, padding: 12, borderRadius: 20, backgroundColor: COLORS.panel, borderWidth: 1, borderColor: COLORS.border, flexDirection: "row", alignItems: "center", gap: 11 },
  profileAvatar: { width: 65, height: 65, borderRadius: 33, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.panel2, borderWidth: 2, borderColor: COLORS.green },
  profileAvatarText: { fontSize: 34 },
  profileName: { color: COLORS.text, fontSize: 16, fontWeight: "900" },
  profileMeta: { color: COLORS.muted, fontSize: 10.5, marginTop: 3 },
  profileButton: { paddingHorizontal: 11, paddingVertical: 9, borderRadius: 16, backgroundColor: COLORS.greenSoft, borderWidth: 1, borderColor: COLORS.greenBorder },
  profileButtonText: { color: COLORS.green, fontSize: 10, fontWeight: "900" },
  chatList: { paddingHorizontal: 12, paddingBottom: 12 },
  messageWrap: { flexDirection: "row", alignItems: "flex-end", marginVertical: 5, maxWidth: "88%" },
  messageWrapMe: { alignSelf: "flex-end", flexDirection: "row-reverse" },
  miniAvatar: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.panel2, marginRight: 6 },
  bubble: { maxWidth: "90%", paddingHorizontal: 13, paddingVertical: 9, borderRadius: 18, backgroundColor: COLORS.panel2, borderWidth: 1, borderColor: COLORS.border },
  bubbleMe: { backgroundColor: "rgba(32,224,112,0.12)", borderColor: COLORS.greenBorder, shadowColor: COLORS.green, shadowOpacity: 0.2, shadowRadius: 8, elevation: 3 },
  bubbleText: { color: COLORS.text, fontSize: 14, lineHeight: 19 },
  bubbleMeta: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 5, marginTop: 3 },
  messageTime: { color: COLORS.muted, fontSize: 9 },
  seen: { color: COLORS.green, fontSize: 10, fontWeight: "900" },
  imageMessage: { width: 245, height: 250, borderRadius: 18, overflow: "hidden", backgroundColor: COLORS.panel2, borderWidth: 1, borderColor: COLORS.border, justifyContent: "flex-end", padding: 9 },
  imagePlaceholder: { color: COLORS.muted, textAlign: "center", fontWeight: "900", fontSize: 24 },
  voiceMessage: { minWidth: 205, height: 50, borderRadius: 25, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: COLORS.panel2, borderWidth: 1, borderColor: COLORS.greenBorder },
  wave: { color: COLORS.green, fontSize: 16, flex: 1, letterSpacing: 1 },
  voiceDuration: { color: COLORS.text, fontSize: 11 },
  composer: { minHeight: 62, marginHorizontal: 10, marginBottom: 7, padding: 7, borderRadius: 30, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: COLORS.panel, borderWidth: 1, borderColor: COLORS.border },
  composerIcon: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  composerInput: { flex: 1, color: COLORS.text, fontSize: 14, paddingHorizontal: 5 },
  sendButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.green, alignItems: "center", justifyContent: "center", shadowColor: COLORS.green, shadowOpacity: 0.55, shadowRadius: 12, elevation: 6 },
});
