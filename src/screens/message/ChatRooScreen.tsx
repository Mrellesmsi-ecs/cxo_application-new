// screens/message/ChatRoomScreen.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { keyOf, useChatRoom } from "@/hooks/useChatroom";
import type { ChatType } from "../../config/chat";

type Props = {
  route?: {
    params?: { roomId?: string | number; chatType?: ChatType; title?: string };
  };
};

const statusLabel = {
  connecting: "Connecting…",
  online: "Online",
  offline: "Offline, reconnecting…",
  unauthenticated: "Please log in to chat",
  denied: "Can't join this chat",
};

export default function ChatRoomScreen({ route }: Props) {
  const roomId = String(route?.params?.roomId ?? "general");
  const chatType = route?.params?.chatType ?? "private";
  const { messages, status, session, online, error, cooldownUntil, send } =
    useChatRoom(roomId, chatType);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    setNow(Date.now());
    if (cooldownUntil <= Date.now()) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= cooldownUntil) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [cooldownUntil]);

  const wait = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  const data = useMemo(() => [...messages].reverse(), [messages]);
  const canSend =
    status === "online" && !sending && wait === 0 && draft.trim().length > 0;

  const onSend = async () => {
    const text = draft;
    setSending(true);
    const ok = await send(text);
    setSending(false);
    if (ok) setDraft((d) => (d === text ? "" : d));
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{route?.params?.title ?? "Chat"}</Text>
        <Text style={[styles.status, status === "online" && styles.online]}>
          {status === "online" ? `${online} online` : statusLabel[status]}
        </Text>
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

      {data.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No messages yet</Text>
        </View>
      ) : (
        <FlatList
          inverted
          data={data}
          keyExtractor={keyOf}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const sender = session?.kind === "guest" ? item.guest_id : item.uid;
            const mine = sender != null && String(sender) === session?.id;
            const time = item.timestamp
              ? new Date(item.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "";
            return (
              <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                {!mine && (
                  <Text style={styles.sender}>
                    {item.is_anonymous
                      ? item.anonymous_name || "Anonymous"
                      : item.from || "User"}
                  </Text>
                )}
                <Text style={styles.body}>{item.message}</Text>
                <Text style={styles.time}>{time}</Text>
              </View>
            );
          }}
        />
      )}

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a message"
          placeholderTextColor="#6B6B76"
          multiline
        />
        <Pressable
          onPress={onSend}
          disabled={!canSend}
          style={[styles.send, !canSend && styles.sendDisabled]}
        >
          <Text style={styles.sendText}>{wait > 0 ? `${wait}s` : "Send"}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0E0E12" },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#26262E",
  },
  title: { color: "#FFF", fontSize: 18, fontWeight: "600" },
  status: { color: "#8A8A95", fontSize: 12, marginTop: 2 },
  online: { color: "#4ADE80" },
  error: { color: "#F87171", fontSize: 12, marginTop: 4 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { color: "#6B6B76" },
  list: { padding: 16, gap: 8 },
  bubble: {
    maxWidth: "80%",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  mine: {
    alignSelf: "flex-end",
    backgroundColor: "#4F46E5",
    borderBottomRightRadius: 6,
  },
  theirs: {
    alignSelf: "flex-start",
    backgroundColor: "#1C1C23",
    borderBottomLeftRadius: 6,
  },
  sender: { color: "#A5A5B0", fontSize: 11, marginBottom: 3 },
  body: { color: "#FFF", fontSize: 15, lineHeight: 20 },
  time: {
    color: "#FFFFFF80",
    fontSize: 10,
    marginTop: 4,
    alignSelf: "flex-end",
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#26262E",
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 44,
    color: "#FFF",
    backgroundColor: "#1C1C23",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 15,
  },
  send: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    justifyContent: "center",
    backgroundColor: "#4F46E5",
  },
  sendDisabled: { opacity: 0.4 },
  sendText: { color: "#FFF", fontWeight: "600" },
});
