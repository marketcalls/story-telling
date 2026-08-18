import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useVideoConfig,
  useCurrentFrame,
} from "remotion";
import { fontFamily } from "../lib/fonts";
import { getLayout } from "../lib/layout";
import type { Stat } from "../lib/schema";

/**
 * The one hard number of a scene, parked in a corner inside the safe area.
 * Landscape puts it top right, vertical puts it top centre where there is
 * more horizontal room.
 */
export const StatCard: React.FC<{
  stat: Stat;
  sceneDuration: number;
  accent: string;
  displayFont: string;
  textFont: string;
}> = ({ stat, sceneDuration, accent, displayFont, textFont }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const layout = getLayout(width, height);
  const isVertical = layout.orientation === "vertical";

  // The value is set in a fixed size, so step it down for longer strings
  // rather than letting a name like "NO FAMILY MONEY" run past the safe area.
  const comfortable = isVertical ? 9 : 12;
  const valueSize =
    stat.value.length <= comfortable
      ? layout.statValueSize
      : Math.round(layout.statValueSize * (comfortable / stat.value.length) ** 0.55);

  const opacity = Math.min(
    interpolate(frame, [16, 34], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    }),
    interpolate(frame, [sceneDuration - 30, sceneDuration - 8], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );

  return (
    <AbsoluteFill
      name="Stat card"
      style={{
        justifyContent: "flex-start",
        alignItems: isVertical ? "center" : "flex-end",
        padding: `${layout.safeY}px ${layout.safeX}px`,
      }}
    >
      <Interactive.Div
        name="Stat"
        style={{
          opacity,
          translate: interpolate(
            frame,
            [16, 34],
            isVertical ? ["0px -40px", "0px 0px"] : ["60px 0px", "0px 0px"],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            },
          ),
          background: "rgba(10,12,18,0.82)",
          border: `2px solid ${accent}`,
          borderRadius: Math.round(20 * layout.scale),
          padding: `${Math.round(22 * layout.scale)}px ${Math.round(34 * layout.scale)}px`,
          textAlign: isVertical ? "center" : "right",
          boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
        }}
      >
        <Interactive.Div
          name="Stat value"
          style={{
            fontFamily: fontFamily(displayFont),
            fontWeight: 800,
            fontSize: valueSize,
            lineHeight: 1,
            letterSpacing: -3,
            color: accent,
          }}
        >
          {stat.value}
        </Interactive.Div>
        <Interactive.Div
          name="Stat label"
          style={{
            fontFamily: fontFamily(textFont),
            fontWeight: 600,
            fontSize: layout.statLabelSize,
            letterSpacing: 3,
            marginTop: Math.round(10 * layout.scale),
            color: "#E7EAF0",
          }}
        >
          {stat.label}
        </Interactive.Div>
      </Interactive.Div>
    </AbsoluteFill>
  );
};
