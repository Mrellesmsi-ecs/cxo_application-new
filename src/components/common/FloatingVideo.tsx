import React, { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MotiView } from "moti";
import YoutubePlayer, { YoutubeIframeRef } from "react-native-youtube-iframe";

type Props = {
  videoId: string;
  startAt: number; // seconds (can be fractional)
  width: number;
  playerRef: React.RefObject<YoutubeIframeRef | null>;
  onClose: () => void;
  onChangeState?: (state: string) => void;
};

export default function FloatingVideo({
  videoId,
  startAt,
  width,
  playerRef,
  onClose,
  onChangeState,
}: Props) {
  const height = Math.round((width * 9) / 16);
  const [playing, setPlaying] = useState(false);

  // When the player is ready: jump to where the page video was, then play.
  // Switching `play` from false to true after ready makes the start reliable.
  const handleReady = useCallback(() => {
    if (startAt > 0) playerRef.current?.seekTo(startAt, true);
    setPlaying(true);
  }, [playerRef, startAt]);

  return (
    <MotiView
      from={{ opacity: 0, translateY: 40, scale: 0.9 }}
      animate={{ opacity: 1, translateY: 0, scale: 1 }}
      transition={{ type: "timing", duration: 300 }}
      style={{
        position: "absolute",
        right: 16,
        bottom: 16,
        width,
        height,
        borderRadius: 12,
        backgroundColor: "#000",
        elevation: 12,
        shadowColor: "#000",
        shadowOpacity: 0.4,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
      }}
    >
      {/* overflow is on the inner view so the shadow on the outer one isn't clipped */}
      <View style={{ flex: 1, borderRadius: 12, overflow: "hidden" }}>
        <YoutubePlayer
          ref={playerRef}
          width={width}
          height={height}
          videoId={videoId}
          play={playing}
          forceAndroidAutoplay
          initialPlayerParams={{ start: Math.floor(startAt) }}
          onReady={handleReady}
          onChangeState={onChangeState}
          webViewProps={{ androidLayerType: "hardware" }}
        />
      </View>

      {/* Close button floating on top of the video, top-right corner */}
      <Pressable
        onPress={onClose}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Close video"
        style={{
          position: "absolute",
          top: 6,
          right: 6,
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: "rgba(0,0,0,0.65)",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 10,
          elevation: 14, // keeps it above the WebView on Android
        }}
      >
        <Ionicons name="close" size={18} color="#FFFFFF" />
      </Pressable>
    </MotiView>
  );
}
