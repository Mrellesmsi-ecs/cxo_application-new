// navigation/navigationRef.ts
import { createNavigationContainerRef } from "@react-navigation/native";

export const navigationRef = createNavigationContainerRef<any>();

export function openSessionDetail(roomId: string) {
  if (navigationRef.isReady()) navigationRef.navigate("SessionDetail", { roomId });
}

/** One place that knows how to open a chat room, from any screen or overlay. */
export function openChatRoom(room: { id: string; name: string }) {
  if (!navigationRef.isReady()) return;
  navigationRef.navigate("ChatRoom", {
    roomId: room.id,
    chatType: "private",
    title: room.name,
  });
}
