import React, { useCallback, useEffect, useRef } from "react";
import { Animated, Modal, useWindowDimensions } from "react-native";
import { EASE_IN, EASE_OUT } from "../../../constants/motion";

/** Plays the exit animation, then calls onClose, then `afterClose` if given. */
export type CloseFn = (afterClose?: () => void) => void;

type Props = {
  onClose: () => void;
  children: (requestClose: CloseFn) => React.ReactNode;
};

export function BottomSheet({ onClose, children }: Props) {
  const { height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 360,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [progress]);

  const requestClose = useCallback<CloseFn>(
    (afterClose) => {
      Animated.timing(progress, {
        toValue: 0,
        duration: 260,
        easing: EASE_IN,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        onCloseRef.current();
        // Pressable passes its event as the first argument, so only accept functions.
        if (typeof afterClose === "function") afterClose();
      });
    },
    [progress],
  );

  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      animationType="none"
      onRequestClose={() => requestClose()}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundColor: "#000",
          opacity: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 0.6],
          }),
        }}
      />
      <Animated.View
        style={{
          flex: 1,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [height, 0],
              }),
            },
          ],
        }}
      >
        {children(requestClose)}
      </Animated.View>
    </Modal>
  );
}
