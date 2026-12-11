import React, { useMemo } from "react";
import { FlatList, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useDebouncedSearch } from "../../hooks/useDebounced";
import { BOLD, MEDIUM } from "../../constants/theme";
import {
  BottomSheet,
  type CloseFn,
} from "../../screens/home/agenda/BottomSheet";
import { SheetCloseButton } from "./ui";

export type ListItemContext = {
  index: number;
  last: boolean;
  /** Close the sheet with animation, then optionally run something. */
  close: CloseFn;
};

type Props<T> = {
  title: string;
  subtitle?: string;
  data: readonly T[];
  keyExtractor: (item: T) => string;
  renderItem: (item: T, ctx: ListItemContext) => React.ReactElement;
  emptyText?: string;
  onClose: () => void;
  /** Pass this to turn the search input on: return the text to match against. */
  getSearchText?: (item: T) => string;
  searchPlaceholder?: string;
};

export function ListSheet<T>({
  title,
  subtitle,
  data,
  keyExtractor,
  renderItem,
  emptyText = "Nothing to show yet.",
  onClose,
  getSearchText,
  searchPlaceholder = "Search",
}: Props<T>) {
  const insets = useSafeAreaInsets();
  const { query, setQuery, clear, term, isActive } = useDebouncedSearch({
    delay: 300,
    minLength: 1, // lists are small, so start filtering from the first letter
  });

  const searchable = Boolean(getSearchText);

  const visible = useMemo(() => {
    if (!getSearchText || !isActive) return data;
    const words = term.split(/\s+/).filter(Boolean);
    return data.filter((item) => {
      const hay = getSearchText(item).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [data, getSearchText, term, isActive]);

  const countLabel = isActive ? `${visible.length} of ${data.length}` : subtitle;

  return (
    <BottomSheet onClose={onClose}>
      {(requestClose) => (
        <View className="flex-1 bg-[#0D0A14]">
          {/* Fixed header: title + search stay put while the list scrolls */}
          <View className="px-5 pb-3" style={{ paddingTop: insets.top + 72 }}>
            <Text
              accessibilityRole="header"
              style={BOLD}
              className="text-2xl leading-8 text-white"
            >
              {title}
            </Text>
            {countLabel ? (
              <Text style={MEDIUM} className="mt-1 text-sm text-white/50">
                {countLabel}
              </Text>
            ) : null}

                       {searchable ? (
              <View className="mt-4 h-11 flex-row items-center rounded-full border border-white/10 bg-[#1A1524] px-4">
                <Ionicons name="search" size={18} color="#8E8E93" />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={searchPlaceholder}
                  placeholderTextColor="#8E8E93"
                  returnKeyType="search"
                  autoCorrect={false}
                  autoCapitalize="none"
                  className="mx-3 h-full flex-1 text-white"
                  style={{ fontSize: 15 }}
                />
                {query ? (
                  <Pressable
                    onPress={clear}
                    hitSlop={10}
                    accessibilityLabel="Clear search"
                  >
                    <Ionicons name="close-circle" size={18} color="#8E8E93" />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {searchable &&
            query.trim().length > 0 &&
            query.trim().length < 3 ? (
              <Text style={MEDIUM} className="mt-2 px-2 text-xs text-white/40">
                Type at least 3 letters to search
              </Text>
            ) : null}
          </View>

          <FlatList
            data={visible}
            keyExtractor={keyExtractor}
            renderItem={({ item, index }) =>
              renderItem(item, {
                index,
                last: index === visible.length - 1,
                close: requestClose,
              })
            }
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            initialNumToRender={12}
            contentContainerStyle={{
              paddingTop: 8,
              paddingBottom: insets.bottom + 32,
            }}
            ListEmptyComponent={
              <Text style={MEDIUM} className="px-5 pt-2 text-sm text-white/60">
                {isActive ? `No results for “${query.trim()}”` : emptyText}
              </Text>
            }
          />

          <SheetCloseButton onPress={() => requestClose()} />
        </View>
      )}
    </BottomSheet>
  );
}