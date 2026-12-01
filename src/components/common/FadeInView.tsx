import React from "react";
import { MotiView } from "moti";

type Props = {
  children: React.ReactNode;
  delay?: number;
  className?: string;
};

// Reusable entrance animation (fade + slide up) built on Moti / Reanimated.
export default function FadeInView({ children, delay = 0, className }: Props) {
  return (
    <MotiView
      className={className}
      from={{ opacity: 0, translateY: 20 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: "timing", duration: 450, delay }}
    >
      {children}
    </MotiView>
  );
}
