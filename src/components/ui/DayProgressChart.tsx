import React, { memo, useMemo, useState } from "react";
import { LayoutChangeEvent, Text, View } from "react-native";
import { LineChart } from "react-native-gifted-charts";
import { BOLD, MEDIUM } from "@/constants/theme";
import {
  DayStats,
  dayLabel,
  percent,
} from "../../constants/history/history_utils";
import { AttendanceCard } from "./AttendanceCard";

const LINE = "#B974FF";
const Y_AXIS_WIDTH = 40;
const CHART_HEIGHT = 160;
const SIDE_PADDING = 24;
const POINTER_LABEL_WIDTH = 120;

type Point = { value: number; label: string; attended: number; total: number };

const Tooltip = ({ point }: { point?: Point }) =>
  point ? (
    <View
      style={{
        width: POINTER_LABEL_WIDTH,
        alignItems: "center",
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "rgba(185,116,255,0.4)",
        backgroundColor: "#241640",
      }}
    >
      <Text style={BOLD} className="text-base text-white">
        {point.value}%
      </Text>
      <Text style={MEDIUM} className="text-[11px] text-white/60">
        {point.attended}/{point.total} sessions
      </Text>
    </View>
  ) : null;

export const DayProgressChart = memo(function DayProgressChart({
  days,
}: {
  days: DayStats[];
}) {
  const [width, setWidth] = useState(0);

  const points = useMemo<Point[]>(
    () =>
      days.map((d) => ({
        value: percent(d.attended, d.total),
        label: dayLabel(d.day),
        attended: d.attended,
        total: d.total,
      })),
    [days],
  );

  // The tooltip receives the chart's data item; look up the extra fields by label
  const byLabel = useMemo(
    () => new Map(points.map((p) => [p.label, p])),
    [points],
  );

  if (days.length === 0) return null;

  // Spread the points across the available width
  const plotWidth = Math.max(0, width - Y_AXIS_WIDTH - SIDE_PADDING * 2);
  const spacing =
    points.length > 1 ? plotWidth / (points.length - 1) : plotWidth;

  const onLayout = (e: LayoutChangeEvent) =>
    setWidth(e.nativeEvent.layout.width);

  return (
    <AttendanceCard className="mt-4 p-4">
      <Text style={BOLD} className="text-center text-base text-white">
        Daily progress
      </Text>
      <Text
        style={MEDIUM}
        className="mb-4 mt-0.5 text-center text-xs text-white/40"
      >
        Sessions fully attended per day
      </Text>

      <View onLayout={onLayout}>
        {width > 0 && (
          <LineChart
            data={points}
            width={width - Y_AXIS_WIDTH}
            height={CHART_HEIGHT}
            spacing={spacing}
            initialSpacing={SIDE_PADDING}
            endSpacing={SIDE_PADDING}
            maxValue={100}
            noOfSections={4}
            yAxisLabelSuffix="%"
            yAxisLabelWidth={Y_AXIS_WIDTH}
            yAxisThickness={0}
            xAxisThickness={0}
            hideRules
            yAxisTextStyle={{
              ...MEDIUM,
              color: "rgba(255,255,255,0.4)",
              fontSize: 10,
            }}
            xAxisLabelTextStyle={{
              ...MEDIUM,
              color: "rgba(255,255,255,0.5)",
              fontSize: 11,
            }}
            // smooth line + soft gradient fill
            curved
            areaChart
            color={LINE}
            thickness={2.5}
            startFillColor={LINE}
            endFillColor={LINE}
            startOpacity={0.35}
            endOpacity={0.02}
            hideDataPoints={false}
            dataPointsColor={LINE}
            dataPointsRadius={4}
            isAnimated
            animationDuration={700}
            // touch / drag tooltip
            pointerConfig={{
              pointerStripUptoDataPoint: true,
              pointerStripColor: "rgba(185,116,255,0.5)",
              pointerStripWidth: 2,
              pointerColor: LINE,
              radius: 6,
              pointerLabelWidth: POINTER_LABEL_WIDTH,
              pointerLabelHeight: 56,
              autoAdjustPointerLabelPosition: true,
              activatePointersOnLongPress: false,
              pointerLabelComponent: (items: { label: string }[]) => (
                <Tooltip point={byLabel.get(items[0]?.label)} />
              ),
            }}
          />
        )}
      </View>
    </AttendanceCard>
  );
});
