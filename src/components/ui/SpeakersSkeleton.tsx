import React from "react";
import { View } from "react-native";
import { Bone, Pulse } from "../common/SkeletonBase";

const CARD =
  "h-[260px] overflow-hidden rounded-3xl border border-white/10 bg-[#1A1524]";

export default function SpeakersSkeleton() {
  return (
    <Pulse label="Loading speakers">
      <View className="px-5 py-4">
        {/* "Speakers" title and "See All" */}
        <View className="mb-3 flex-row items-center justify-between">
          <Bone className="h-5 w-24" />
          <Bone className="h-4 w-14" />
        </View>

        <View className="flex-row gap-3">
          {/* Featured speaker: photo, then name and title */}
          <View className={`w-[73%] justify-end ${CARD}`}>
            <View className="h-[72px] items-center justify-center bg-[#180520]">
              <Bone className="h-4 w-1/2" />
              <Bone className="mt-2.5 h-3 w-4/5" />
            </View>
          </View>

          {/* Next speaker peeking in */}
          <View className={`flex-1 items-center justify-center ${CARD}`}>
            <Bone className="h-14 w-14 rounded-full" />
          </View>
        </View>
      </View>
    </Pulse>
  );
}
