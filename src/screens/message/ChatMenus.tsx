// screens/message/ChatMenus.tsx
import React, { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type ChatTheme = {
  name: string;
  bg: string;
  bar: string;
  input: string;
  theirs: string;
  mine: string;
};

export const THEMES = {
  violet: { name: "Violet", bg: "#292833", bar: "#35333F", input: "#45434F", theirs: "#454452", mine: "#9B6CF0" },
  ocean: { name: "Ocean", bg: "#1D2733", bar: "#283543", input: "#364555", theirs: "#364555", mine: "#2F80ED" },
  emerald: { name: "Emerald", bg: "#1D2A27", bar: "#283833", input: "#374A43", theirs: "#374A43", mine: "#1F9D74" },
  rose: { name: "Rose", bg: "#302329", bar: "#402E37", input: "#523C47", theirs: "#523C47", mine: "#D9548A" },
  midnight: { name: "Midnight", bg: "#05010F", bar: "#141020", input: "#242032", theirs: "#242032", mine: "#7C4DDB" },
} satisfies Record<string, ChatTheme>;

export type ThemeId = keyof typeof THEMES;

const STORAGE_KEY = "cxo_chat_theme";

export function useChatTheme() {
  const [themeId, setThemeId] = useState<ThemeId>("violet");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved && Object.prototype.hasOwnProperty.call(THEMES, saved)) {
          setThemeId(saved as ThemeId);
        }
      })
      .catch(() => {});
  }, []);

  const select = useCallback((id: ThemeId) => {
    setThemeId(id);
    AsyncStorage.setItem(STORAGE_KEY, id).catch(() => {});
  }, []);

  return { themeId, theme: THEMES[themeId], select };
}

type MenuItemProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color?: string;
  onPress: () => void;
};

function MenuItem({ icon, label, color = "#FFF", onPress }: MenuItemProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="menuitem">
      <View style={s.item}>
        <Ionicons name={icon} size={19} color={color} />
        <Text style={[s.itemText, { color }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

export function ChatDropdown({
  visible, theme, onClose, onParticipants, onCustomize, onLeave,
}: {
  visible: boolean;
  theme: ChatTheme;
  onClose: () => void;
  onParticipants: () => void;
  onCustomize: () => void;
  onLeave: () => void;
}) {
  const { top } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={s.fill} onPress={onClose}>
        <View style={[s.menu, { top: top + 64, backgroundColor: theme.bar }]}>
          <MenuItem icon="people-outline" label="Participants" onPress={onParticipants} />
          <View style={s.divider} />
          <MenuItem icon="color-palette-outline" label="Customize appearance" onPress={onCustomize} />
          <View style={s.divider} />
          <MenuItem icon="exit-outline" label="Leave chat" color="#F87171" onPress={onLeave} />
        </View>
      </Pressable>
    </Modal>
  );
}

export function AppearanceSheet({
  visible, themeId, onSelect, onClose,
}: {
  visible: boolean;
  themeId: ThemeId;
  onSelect: (id: ThemeId) => void;
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const theme = THEMES[themeId];
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={s.sheetRoot}>
        <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.sheet, { backgroundColor: theme.bar, paddingBottom: bottom + 20 }]}>
          <View style={s.handle} />
          <Text style={s.sheetTitle}>Customize appearance</Text>

          <View style={[s.preview, { backgroundColor: theme.bg }]}>
            <View style={[s.previewBubble, s.previewTheirs, { backgroundColor: theme.theirs }]}>
              <Text style={s.previewText}>How does this look?</Text>
            </View>
            <View style={[s.previewBubble, s.previewMine, { backgroundColor: theme.mine }]}>
              <Text style={s.previewText}>Looks great</Text>
            </View>
          </View>

          <View style={s.swatches}>
            {(Object.keys(THEMES) as ThemeId[]).map((id) => (
              <Pressable key={id} onPress={() => onSelect(id)} accessibilityLabel={THEMES[id].name}>
                <View style={s.swatchWrap}>
                  <View style={[s.swatchRing, id === themeId && s.swatchRingActive]}>
                    <View style={[s.swatch, { backgroundColor: THEMES[id].mine }]}>
                      {id === themeId && <Ionicons name="checkmark" size={20} color="#FFF" />}
                    </View>
                  </View>
                  <Text style={s.swatchLabel}>{THEMES[id].name}</Text>
                </View>
              </Pressable>
            ))}
          </View>

          <Pressable onPress={onClose}>
            <View style={[s.done, { backgroundColor: theme.mine }]}>
              <Text style={s.doneText}>Done</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  menu: {
    position: "absolute", right: 16, minWidth: 230, borderRadius: 18, paddingVertical: 6,
    borderWidth: 1, borderColor: "rgba(255,255,255,0.1)",
    shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 }, elevation: 10,
  },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  itemText: { fontSize: 14, fontWeight: "500" },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14, backgroundColor: "rgba(255,255,255,0.12)" },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  backdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  handle: { alignSelf: "center", width: 38, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.2)" },
  sheetTitle: { color: "#FFF", fontSize: 18, fontWeight: "600", textAlign: "center", marginTop: 16 },
  preview: { borderRadius: 20, padding: 14, gap: 8, marginTop: 18 },
  previewBubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  previewTheirs: { alignSelf: "flex-start" },
  previewMine: { alignSelf: "flex-end" },
  previewText: { color: "#FFF", fontSize: 14 },
  swatches: { flexDirection: "row", justifyContent: "space-between", marginTop: 20 },
  swatchWrap: { alignItems: "center", gap: 6 },
  swatchRing: { padding: 3, borderRadius: 28, borderWidth: 2, borderColor: "transparent" },
  swatchRingActive: { borderColor: "#FFF" },
  swatch: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  swatchLabel: { color: "#B3B0C0", fontSize: 11 },
  done: { height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", marginTop: 24 },
  doneText: { color: "#FFF", fontSize: 15, fontWeight: "600" },
});
