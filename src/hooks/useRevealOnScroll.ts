import { useCallback, useEffect, useRef, useState } from "react";
import { LayoutChangeEvent, useWindowDimensions } from "react-native";
import { useScrollApi } from "../context/ScrollContext";

/**
 * `revealed` flips to true once, when `threshold` (0 to 1) of the element
 * has scrolled into view. Attach `onLayout` to the element's root View.
 */
export function useRevealOnScroll(threshold = 0.3) {
  const scroll = useScrollApi();
  const { height: windowHeight } = useWindowDimensions();
  const box = useRef<{ y: number; height: number } | null>(null);
  const done = useRef(false);
  const [revealed, setRevealed] = useState(false);

  const check = useCallback(
    (scrollY: number, viewportHeight: number) => {
      if (done.current || !box.current) return;
      const viewportBottom = scrollY + (viewportHeight || windowHeight);
      if (viewportBottom >= box.current.y + box.current.height * threshold) {
        done.current = true;
        setRevealed(true);
      }
    },
    [threshold, windowHeight],
  );

  useEffect(() => scroll?.subscribe(check), [scroll, check]);

  // No scroll container above this element: reveal immediately
  useEffect(() => {
    if (!scroll) {
      done.current = true;
      setRevealed(true);
    }
  }, [scroll]);

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { y, height } = e.nativeEvent.layout;
      box.current = { y, height };
      // Covers the case where the section is already on screen without scrolling
      const current = scroll?.getScroll() ?? { y: 0, height: 0 };
      check(current.y, current.height);
    },
    [scroll, check],
  );

  return { revealed, onLayout };
}
