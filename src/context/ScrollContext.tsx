import { createContext, useContext, type ReactNode } from "react";

export type ScrollListener = (scrollY: number, viewportHeight: number) => void;

export type ScrollApi = {
  subscribe: (listener: ScrollListener) => () => void;
  getScroll: () => { y: number; height: number };
  /** Renders a node on top of the screen, outside the ScrollView (e.g. the mini player). */
  setOverlay: (node: ReactNode) => void;
};

export const ScrollContext = createContext<ScrollApi | null>(null);
export const useScrollApi = () => useContext(ScrollContext);
