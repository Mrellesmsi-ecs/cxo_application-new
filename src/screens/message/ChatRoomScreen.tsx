// screens/message/ChatRoomScreen.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { keyOf, useChatRoom, type Reader } from "../../hooks/useChatroom";
import type { ChatMessage, ChatType } from "../../config/chat";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMarkRoomActive } from "../../hooks/useLikedRooms";
import { openParticipants } from "../../hooks/useParticipants";
import { colorFor, initials } from "../../utils/avatar";
import {
  AppearanceSheet,
  ChatDropdown,
  useChatTheme,
  type ChatTheme,
} from "./ChatMenus";

type Props = {
  navigation?: { goBack: () => void };
  route?: {
    params?: { roomId?: string | number; chatType?: ChatType; title?: string };
  };
};

const C = {
  text: "#FFFFFF",
  sub: "#B3B0C0",
  faint: "#8D899C",
  online: "#4ADE80",
  danger: "#F87171",
};

const statusLabel = {
  connecting: "Connecting…",
  online: "Online",
  offline: "Reconnecting…",
  unauthenticated: "Please log in to chat",
  denied: "Can't join this chat",
};

function formatTime(value: ChatMessage["timestamp"]) {
  if (!value) return "";
  return new Date(value).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function Bubble({
  item,
  mine,
  theme,
}: {
  item: ChatMessage;
  mine: boolean;
  theme: ChatTheme;
}) {
  return (
    <View style={[s.row, mine ? s.rowMine : s.rowTheirs]}>
      <View
        style={[
          s.bubble,
          { backgroundColor: mine ? theme.mine : theme.theirs },
        ]}
      >
        {!mine && (
          <Text style={s.sender}>
            {item.is_anonymous
              ? item.anonymous_name || "Anonymous"
              : item.from || "User"}
          </Text>
        )}
        <Text style={s.body}>{item.message}</Text>
        <Text style={s.time}>{formatTime(item.timestamp)}</Text>
      </View>
    </View>
  );
}

const MAX_READERS = 5;
function SeenBy({ readers, mine }: { readers: Reader[]; mine: boolean }) {
  if (readers.length === 0) return null;
  const shown = readers.slice(0, MAX_READERS);
  const extra = readers.length - shown.length;

  return (
    <Pressable
      onPress={() =>
        Alert.alert(
          `Seen by ${readers.length}`,
          readers.map((r) => r.name).join("\n"),
        )
      }
      hitSlop={6}
      accessibilityLabel={`Seen by ${readers.map((r) => r.name).join(", ")}`}
    >
      <View style={[s.seenRow, mine ? s.rowMine : s.rowTheirs]}>
        {shown.map((r, i) => (
          <View
            key={`${r.kind}:${r.id}`}
            style={[
              s.seenAvatar,
              { backgroundColor: colorFor(r.id) },
              i > 0 && s.seenOverlap,
            ]}
          >
            <Text style={s.seenText}>{initials(r.name)}</Text>
          </View>
        ))}
        {extra > 0 && (
          <View style={[s.seenAvatar, s.seenOverlap, s.seenMore]}>
            <Text style={s.seenText}>+{extra}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

function Outgoing({
  text,
  failed,
  theme,
  onRetry,
}: {
  text: string;
  failed: boolean;
  theme: ChatTheme;
  onRetry: () => void;
}) {
  return (
    <Pressable onPress={onRetry} disabled={!failed}>
      <View style={[s.row, s.rowMine]}>
        <View
          style={[
            s.bubble,
            { backgroundColor: theme.mine },
            !failed && s.sendingBubble,
          ]}
        >
          <Text style={s.body}>{text}</Text>
        </View>
      </View>
      <Text style={[s.delivery, failed && s.deliveryFailed]}>
        {failed ? "Not sent. Tap to retry" : "Sending…"}
      </Text>
    </Pressable>
  );
}

function TypingBubble({ theme }: { theme: ChatTheme }) {
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.stagger(
        160,
        dots.map((dot) =>
          Animated.sequence([
            Animated.timing(dot, {
              toValue: 1,
              duration: 320,
              useNativeDriver: true,
            }),
            Animated.timing(dot, {
              toValue: 0,
              duration: 320,
              useNativeDriver: true,
            }),
          ]),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [dots]);

  return (
    <View style={[s.row, s.rowTheirs]} accessibilityLabel="Someone is typing">
      <View style={[s.bubble, s.typing, { backgroundColor: theme.theirs }]}>
        {dots.map((dot, i) => (
          <Animated.View
            key={i}
            style={[
              s.dot,
              {
                opacity: dot.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.4, 1],
                }),
                transform: [
                  {
                    translateY: dot.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -5],
                    }),
                  },
                ],
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

export default function ChatRoomScreen({ navigation, route }: Props) {
  const roomId = String(route?.params?.roomId ?? "general");
  const chatType = route?.params?.chatType ?? "private";
  const title = route?.params?.title ?? "Chat";
  const {
    messages,
    status,
    session,
    online,
    error,
    outbox,
    sendMessage,
    retryMessage,
    someoneTyping,
    setTyping,
    readers,
    markSeen,
  } = useChatRoom(roomId, chatType);

  useMarkRoomActive(roomId);

  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(
    AppState.currentState === "active",
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) =>
      setAppActive(st === "active"),
    );
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (focused && appActive) markSeen();
  }, [focused, appActive, markSeen]);

  const [draft, setDraft] = useState("");
  const [overlay, setOverlay] = useState<"menu" | "appearance" | null>(null);
  const { themeId, theme, select } = useChatTheme();
  const insets = useSafeAreaInsets();
  const data = useMemo(() => [...messages].reverse(), [messages]);
  // Each reader is shown once, under the newest message they have seen.
  const seenBy = useMemo(() => {
    const byMessage = new Map<string, Reader[]>();
    for (const reader of readers) {
      if (reader.kind === session?.kind && reader.id === session?.id) continue;
      const last = data.find(
        (m) =>
          m.timestamp != null &&
          new Date(m.timestamp).getTime() <= reader.at + 1000,
      );
      if (!last) continue;
      const author = reader.kind === "guest" ? last.guest_id : last.uid;
      if (author != null && String(author) === reader.id) continue;
      const key = keyOf(last);
      byMessage.set(key, [...(byMessage.get(key) ?? []), reader]);
    }
    return byMessage;
  }, [readers, data, session]);

  const canSend = status === "online" && draft.trim().length > 0;

  const isMine = (item: ChatMessage) => {
    const sender = session?.kind === "guest" ? item.guest_id : item.uid;
    return sender != null && String(sender) === session?.id;
  };
  const lastMine = data.find(isMine);
  const sentKey = lastMine && outbox.length === 0 ? keyOf(lastMine) : null;

  const leave = () => {
    setOverlay(null);
    Alert.alert("Leave chat", `Leave "${title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () => navigation?.goBack(),
      },
    ]);
  };

  const onChange = (text: string) => {
    setDraft(text);
    setTyping(text.trim().length > 0);
  };

  const onSend = () => {
    if (!canSend) return;
    sendMessage(draft);
    setDraft("");
    setTyping(false);
  };

  const subtitle = someoneTyping
    ? "typing…"
    : status === "online"
      ? `${online} online`
      : statusLabel[status];

  return (
    <KeyboardAvoidingView
      style={[s.screen, { backgroundColor: theme.bg, paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={[s.header, { backgroundColor: theme.bar }]}>
        <Pressable
          onPress={() => navigation?.goBack()}
          hitSlop={10}
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={28} color={C.text} />
        </Pressable>
        <View style={s.avatar}>
          <Ionicons name="person" size={23} color={theme.bg} />
        </View>
        <Pressable
          style={s.headerText}
          onPress={() => openParticipants({ id: roomId, name: title })}
          accessibilityLabel="View participants"
        >
          <Text style={s.title} numberOfLines={1}>
            {title}
          </Text>
          <Text
            style={[s.subtitle, status === "online" && s.subtitleOnline]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setOverlay("menu")}
          hitSlop={10}
          accessibilityLabel="Chat options"
        >
          <Ionicons name="ellipsis-vertical" size={22} color={C.text} />
        </Pressable>
      </View>

      <FlatList
        inverted={data.length > 0 || someoneTyping || outbox.length > 0}
        data={data}
        keyExtractor={keyOf}
        contentContainerStyle={s.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            {outbox.map((m) => (
              <Outgoing
                key={m.localId}
                text={m.text}
                failed={m.state === "failed"}
                theme={theme}
                onRetry={() => retryMessage(m.localId)}
              />
            ))}
            {someoneTyping && <TypingBubble theme={theme} />}
          </View>
        }
        ListEmptyComponent={
          someoneTyping || outbox.length > 0 ? undefined : (
            <View style={s.empty}>
              <Ionicons name="chatbubbles-outline" size={44} color={C.faint} />
              <Text style={s.emptyText}>No messages yet. Say hello</Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const mine = isMine(item);
          return (
            <View>
              <Bubble item={item} mine={mine} theme={theme} />
              {keyOf(item) === sentKey && <Text style={s.delivery}>Sent</Text>}
              <SeenBy readers={seenBy.get(keyOf(item)) ?? []} mine={mine} />
            </View>
          );
        }}
      />

      {!!error && <Text style={s.error}>{error}</Text>}

      <View
        style={[
          s.composer,
          { backgroundColor: theme.bar, marginBottom: insets.bottom + 8 },
        ]}
      >
        <View style={[s.inputWrap, { backgroundColor: theme.input }]}>
          <TextInput
            style={s.input}
            value={draft}
            onChangeText={onChange}
            onBlur={() => setTyping(false)}
            placeholder="Type a message"
            placeholderTextColor={C.faint}
            multiline
          />
        </View>
        <Pressable
          onPress={onSend}
          disabled={!canSend}
          accessibilityLabel="Send"
        >
          <View
            style={[
              s.send,
              { backgroundColor: theme.mine },
              !canSend && s.sendDisabled,
            ]}
          >
            <Ionicons name="send" size={19} color={C.text} />
          </View>
        </Pressable>
      </View>

      <ChatDropdown
        visible={overlay === "menu"}
        theme={theme}
        onClose={() => setOverlay(null)}
        onParticipants={() => {
          setOverlay(null);
          openParticipants({ id: roomId, name: title });
        }}
        onCustomize={() => setOverlay("appearance")}
        onLeave={leave}
      />
      <AppearanceSheet
        visible={overlay === "appearance"}
        themeId={themeId}
        onSelect={select}
        onClose={() => setOverlay(null)}
      />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 10,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 26,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
    zIndex: 1,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.text,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1 },
  title: { color: C.text, fontSize: 16, fontWeight: "600" },
  subtitle: { color: C.sub, fontSize: 12, marginTop: 1 },
  subtitleOnline: { color: C.online },
  list: { paddingHorizontal: 18, paddingVertical: 12, flexGrow: 1 },
  row: { flexDirection: "row", marginVertical: 5 },
  rowMine: { justifyContent: "flex-end" },
  rowTheirs: { justifyContent: "flex-start" },
  bubble: {
    maxWidth: "78%",
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingTop: 10,
    paddingBottom: 7,
  },
  sendingBubble: { opacity: 0.6 },
  delivery: {
    color: C.faint,
    fontSize: 11,
    alignSelf: "flex-end",
    marginTop: -1,
    marginRight: 6,
    marginBottom: 4,
  },
  deliveryFailed: { color: C.danger },
  sender: {
    color: "#C9A8FF",
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 3,
  },
  body: { color: C.text, fontSize: 15, lineHeight: 21 },
  time: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 10,
    marginTop: 3,
    alignSelf: "flex-end",
  },
  seenRow: { flexDirection: "row", marginTop: -1, marginBottom: 5 },
  seenAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  seenOverlap: { marginLeft: -5 },
  seenMore: { backgroundColor: "#565463" },
  seenText: { color: C.text, fontSize: 8, fontWeight: "700" },
  typing: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingTop: 17,
    paddingBottom: 15,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.sub },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  emptyText: { color: C.faint, fontSize: 14 },
  error: {
    color: C.danger,
    fontSize: 12,
    paddingHorizontal: 20,
    paddingBottom: 4,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    marginHorizontal: 10,
    marginTop: 6,
    padding: 7,
    borderRadius: 30,
  },
  inputWrap: {
    flex: 1,
    minHeight: 46,
    maxHeight: 130,
    borderRadius: 23,
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  input: { color: C.text, fontSize: 15, paddingVertical: 11, maxHeight: 130 },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  sendDisabled: { opacity: 0.5 },
});
