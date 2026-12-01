import React, { useCallback, useEffect, useRef, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import YoutubePlayer, { YoutubeIframeRef } from "react-native-youtube-iframe";
import {
  useFonts,
  Poppins_400Regular,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";

import FadeInView from "../../components/common/FadeInView";
import FloatingVideo from "../../components/common/FloatingVideo";
import GradientText from "../../components/common/GradientText";
import { useScrollApi } from "../../context/ScrollContext";

// For https://www.youtube.com/watch?v=abc123XYZ the ID is "abc123XYZ"
const VIDEO_ID = "KJs_1Facumo";

// Same colors as before
const COLORS = {
  background: "#0A0420",
  body: "#E4E0EE",
  headingLight: ["#FFFFFF", "#B9B5C6"] as const,
  headingAccent: ["#2DB8C6", "#5A6FD8"] as const,
  bullet: "#2DB8C6",
};
const ABOUT_TEXT =
  "Since 2018, the VST ECS CXO Tech Summit has been a vital platform for technology updates, industry trends, and addressing the most pressing challenges facing CIOs. Each year, the summit adapts its theme to address the latest trends and challenges, such as cybersecurity, IT modernization, cloud technologies, the future of work, and AI. By fostering collaboration and knowledge sharing, the event enables organizations to stay ahead of the curve and drive digital transformation.";

const OVERVIEW_PARAGRAPHS = [
  "Artificial intelligence is fundamentally reshaping how organizations compete, innovate, and grow. As businesses navigate economic uncertainty, market disruption, and rising customer expectations, technology leaders are being called upon to re-imagine the role of IT as a strategic driver of transformation and business value.",
  "This year's summit will explore how forward-thinking enterprises are leveraging transformative technologies to build more intelligent, resilient, and adaptable organizations. From artificial intelligence and machine learning to IoT, hybrid cloud, and intelligent infrastructure, technology is enabling businesses to generate predictive insights, accelerate innovation, strengthen cybersecurity, and drive sustainable growth.",
  "As AI continues to redefine industries and reshape the business landscape, the ability to turn disruption into opportunity has never been more critical. The VST ECS CXO Tech Summit provides a unique platform to gain actionable insights from leading technology experts representing some of the world's most influential ICT brands, while connecting with fellow executives who are driving transformation within their organizations.",
];

const OPPORTUNITIES_INTRO =
  "This exclusive gathering offers an opportunity to:";

const OPPORTUNITIES = [
  "Learn from renowned industry leaders and technology innovators",
  "Discover emerging trends and practical strategies for AI-driven growth",
  "Exchange ideas and best practices with peers and fellow executives",
  "Build valuable relationships with senior business and technology decision-makers",
  "Register today to secure your spot",
];

const SIDE_PADDING = 24;

// Mini player behavior (tune here)
const MINI_MAX_WIDTH = 280;
const FLOAT_BELOW = 0.6; // float when less than 60% of the video is visible
const DOCK_ABOVE = 0.6; // return inline when more than 60% is visible again

type PlayerRef = React.RefObject<YoutubeIframeRef | null>;

// Current playback position in whole seconds, or null if the player isn't ready
async function readTime(ref: PlayerRef): Promise<number | null> {
  try {
    const seconds = await ref.current?.getCurrentTime();
    return typeof seconds === "number" ? Math.round(seconds * 10) / 10 : null;
  } catch {
    return null;
  }
}

export const About = () => {
  // ---- ALL hooks first, no early return above this block ----
  const { width, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scroll = useScrollApi();
  const [fontsLoaded] = useFonts({ Poppins_400Regular, Poppins_700Bold });

  const [videoReady, setVideoReady] = useState(false);
  const [floating, setFloating] = useState(false);
  const [startAt, setStartAt] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  const slotRef = useRef<View>(null);
  const inlineRef = useRef<YoutubeIframeRef>(null);
  const floatRef = useRef<YoutubeIframeRef>(null);
  const playingRef = useRef(false);
  const floatingRef = useRef(false);
  const measuring = useRef(false);

  const miniWidth = Math.min(width * 0.6, MINI_MAX_WIDTH);

  const lastTimeRef = useRef(0);

  // Remembers the playback position while watching inline, so the mini player
  // can continue from it even if reading the exact time at scroll time fails
  useEffect(() => {
    if (floating) return;
    const id = setInterval(async () => {
      if (!playingRef.current) return;
      const t = await readTime(inlineRef);
      if (t !== null) lastTimeRef.current = t;
    }, 500);
    return () => clearInterval(id);
  }, [floating]);

  // Tracks whether the user is currently playing (from either player)
  const handleStateChange = useCallback((state: string) => {
    if (state === "playing") playingRef.current = true;
    else if (state === "paused" || state === "ended")
      playingRef.current = false;
  }, []);

  // Inline -> mini player, resuming at the same second

  const floatVideo = useCallback(async () => {
    const t = await readTime(inlineRef);
    setStartAt(t ?? lastTimeRef.current);
    floatingRef.current = true;
    setFloating(true);
  }, []);

  // Close button: stop the video, show the inline player again at the last position
  const closeFloating = useCallback(async () => {
    const t = await readTime(floatRef);
    if (t !== null) {
      setStartAt(t);
      lastTimeRef.current = t;
    }
    playingRef.current = false;
    floatingRef.current = false;
    setVideoReady(false);
    setFloating(false);
  }, []);

  // Mini player -> back inline, resuming if it was playing
  const dockVideo = useCallback(async () => {
    const t = await readTime(floatRef);
    if (t !== null) setStartAt(t);
    floatingRef.current = false;
    setAutoPlay(playingRef.current);
    setVideoReady(false);
    setFloating(false);
  }, []);

  // On scroll, check how much of the inline video slot is still on screen
  const checkVisibility = useCallback(() => {
    if (measuring.current || !slotRef.current) return;
    if (!playingRef.current && !floatingRef.current) return; // nothing playing

    measuring.current = true;
    slotRef.current.measureInWindow(async (_x, y, _w, h) => {
      try {
        if (!h) return;
        const visibleHeight =
          Math.min(y + h, windowHeight) - Math.max(y, insets.top);
        const visible = Math.max(0, visibleHeight) / h;

        if (!floatingRef.current && visible < FLOAT_BELOW) await floatVideo();
        else if (floatingRef.current && visible > DOCK_ABOVE) await dockVideo();
      } finally {
        measuring.current = false;
      }
    });
  }, [windowHeight, insets.top, floatVideo, dockVideo]);

  useEffect(
    () => scroll?.subscribe(checkVisibility),
    [scroll, checkVisibility],
  );
  // Only the page video can arm the mini player: the user must press play there
  const handleInlineState = useCallback((state: string) => {
    if (state === "playing") playingRef.current = true;
    else if (state === "paused" || state === "ended")
      playingRef.current = false;
  }, []);
  // Show / hide the mini player on top of the screen
  useEffect(() => {
    if (!scroll?.setOverlay) return;
    scroll.setOverlay(
      floating ? (
        <FloatingVideo
          videoId={VIDEO_ID}
          startAt={startAt}
          width={miniWidth}
          playerRef={floatRef}
          onClose={closeFloating}
        />
      ) : null,
    );
    return () => scroll.setOverlay(null);
  }, [scroll, floating, startAt, miniWidth, closeFloating]);
  // ------------------------------------------------------------

  if (!fontsLoaded) return null;

  const videoWidth = width - SIDE_PADDING * 2;
  const videoHeight = Math.round((videoWidth * 9) / 16);
  const headingSize = Math.min(width * 0.085, 40);
  const subHeadingSize = Math.min(width * 0.065, 30);

  const headingStyle = {
    fontFamily: "Poppins_700Bold",
    fontSize: headingSize,
    lineHeight: headingSize * 1.3,
  };

  const bodyStyle = {
    fontFamily: "Poppins_400Regular",
    fontSize: 16,
    lineHeight: 26,
    color: COLORS.body,
  };

  return (
    <View
      style={{
        backgroundColor: COLORS.background,
        paddingHorizontal: SIDE_PADDING,
      }}
      className="w-full pb-10 pt-20"
    >
      {/* Heading: two gradients side by side on one line */}
      <FadeInView>
        <View className="flex-row items-center justify-center">
          <GradientText colors={COLORS.headingLight} style={headingStyle}>
            About the
          </GradientText>
          <View style={{ width: headingSize * 0.3 }} />
          <GradientText colors={COLORS.headingAccent} style={headingStyle}>
            Summit
          </GradientText>
        </View>
      </FadeInView>

      {/* Paragraph */}
      <FadeInView delay={150}>
        <Text style={bodyStyle} className="mt-5 text-center">
          {ABOUT_TEXT}
        </Text>
      </FadeInView>

      {/* Video slot: inline player, or a placeholder while the mini player is up */}
      <FadeInView delay={300}>
        <View
          ref={slotRef}
          collapsable={false}
          style={{ width: videoWidth, height: videoHeight }}
          className="mt-8 items-center justify-center self-center overflow-hidden rounded-lg bg-black"
        >
          {floating ? (
            <Text
              style={{
                fontFamily: "Poppins_400Regular",
                color: COLORS.body,
                opacity: 0.7,
              }}
            >
              Playing in mini player
            </Text>
          ) : (
            <View style={{ opacity: videoReady ? 1 : 0 }}>
              <YoutubePlayer
                ref={inlineRef}
                height={videoHeight}
                width={videoWidth}
                videoId={VIDEO_ID}
                play={autoPlay}
                initialPlayerParams={{ start: Math.floor(startAt) }}
                onReady={() => setVideoReady(true)}
                onChangeState={handleStateChange}
                webViewProps={{ androidLayerType: "hardware" }}
              />
            </View>
          )}
        </View>
      </FadeInView>

      {/* Overview */}
      <FadeInView delay={400}>
        <View className="mt-10">
          <GradientText
            colors={COLORS.headingAccent}
            style={{
              fontFamily: "Poppins_700Bold",
              fontSize: subHeadingSize,
              lineHeight: subHeadingSize * 1.3,
            }}
          >
            Overview
          </GradientText>

          {OVERVIEW_PARAGRAPHS.map((paragraph, i) => (
            <Text key={i} style={bodyStyle} className="mt-4">
              {paragraph}
            </Text>
          ))}

          <Text
            style={{
              ...bodyStyle,
              fontFamily: "Poppins_700Bold",
              color: "#FFFFFF",
            }}
            className="mt-6"
          >
            {OPPORTUNITIES_INTRO}
          </Text>

          {OPPORTUNITIES.map((item, i) => (
            <View key={i} className="mt-3 flex-row">
              <Text style={{ ...bodyStyle, color: COLORS.bullet, width: 22 }}>
                •
              </Text>
              <Text style={bodyStyle} className="flex-1">
                {item}
              </Text>
            </View>
          ))}
        </View>
      </FadeInView>
    </View>
  );
};

export default About;
