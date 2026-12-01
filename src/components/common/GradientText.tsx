import React from "react";
import { Text, TextStyle, StyleProp } from "react-native";
import MaskedView from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";

type Point = { x: number; y: number };

type Props = {
  children: string;
  colors: readonly [string, string, ...string[]];
  start?: Point;
  end?: Point;
  style?: StyleProp<TextStyle>;
};

export default function GradientText({
  children,
  colors,
  start = { x: 0, y: 0 },
  end = { x: 1, y: 0 },
  style,
}: Props) {
  return (
    <MaskedView maskElement={<Text style={style}>{children}</Text>}>
      <LinearGradient colors={colors} start={start} end={end}>
        {/* invisible copy gives the gradient its size */}
        <Text style={[style, { opacity: 0 }]}>{children}</Text>
      </LinearGradient>
    </MaskedView>
  );
}
