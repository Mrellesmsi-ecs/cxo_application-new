import React from "react";
import { FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
};

export function ListSheet<T>({
  title,
  subtitle,
  data,
  keyExtractor,
  renderItem,
  emptyText = "Nothing to show yet.",
  onClose,
}: Props<T>) {
  const insets = useSafeAreaInsets();

  return (
    <BottomSheet onClose={onClose}>
      {(requestClose) => (
        <View className="flex-1 bg-[#0D0A14]">
          <FlatList
            data={data}
            keyExtractor={keyExtractor}
            renderItem={({ item, index }) =>
              renderItem(item, {
                index,
                last: index === data.length - 1,
                close: requestClose,
              })
            }
            showsVerticalScrollIndicator={false}
            initialNumToRender={12}
            contentContainerStyle={{
              paddingTop: insets.top + 72,
              paddingBottom: insets.bottom + 32,
            }}
            ListHeaderComponent={
              <View className="mb-5 px-5">
                <Text
                  accessibilityRole="header"
                  style={BOLD}
                  className="text-2xl leading-8 text-white"
                >
                  {title}
                </Text>
                {subtitle ? (
                  <Text style={MEDIUM} className="mt-1 text-sm text-white/50">
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            }
            ListEmptyComponent={
              <Text style={MEDIUM} className="px-5 text-sm text-white/60">
                {emptyText}
              </Text>
            }
          />
          <SheetCloseButton onPress={() => requestClose()} />
        </View>
      )}
    </BottomSheet>
  );
}
