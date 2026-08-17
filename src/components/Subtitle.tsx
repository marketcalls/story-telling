import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { fitText } from "@remotion/layout-utils";
import { fontFamily } from "../lib/fonts";
import { getLayout } from "../lib/layout";

const splitIntoGroups = (text: string, wordsPerGroup: number): string[] => {
  const words = text.split(/\s+/);
  const groups: string[] = [];
  for (let index = 0; index < words.length; index += wordsPerGroup) {
    groups.push(words.slice(index, index + wordsPerGroup).join(" "));
  }
  return groups;
};

/**
 * Burnt-in subtitles. The narration is split into word groups spread evenly
 * across the scene, which tracks the voiceover closely enough without needing
 * word level timestamps. A heavy black stroke keeps the text legible over any
 * artwork.
 */
export const Subtitle: React.FC<{ text: string; sceneDuration: number; font: string }> = ({
  text,
  sceneDuration,
  font,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const layout = getLayout(width, height);

  const groups = splitIntoGroups(text, layout.wordsPerSubtitleGroup);
  const framesPerGroup = sceneDuration / groups.length;
  const activeIndex = Math.min(Math.floor(frame / framesPerGroup), groups.length - 1);
  const activeText = groups[activeIndex];
  const localFrame = frame - activeIndex * framesPerGroup;

  const family = fontFamily(font);
  const fitted = fitText({
    fontFamily: family,
    fontWeight: "800",
    text: activeText,
    withinWidth: width - layout.safeX * 2,
  });
  const fontSize = Math.min(layout.subtitleSize, fitted.fontSize);

  const shared: React.CSSProperties = {
    position: "absolute",
    textAlign: "center",
    fontFamily: family,
    fontWeight: 800,
    letterSpacing: -1,
    fontSize,
    paintOrder: "stroke fill",
    opacity: interpolate(localFrame, [0, 5], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
    translate: interpolate(localFrame, [0, 9], ["0px 26px", "0px 0px"], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    }),
  };

  return (
    <AbsoluteFill
      name="Subtitles"
      style={{
        top: undefined,
        bottom: layout.subtitleBottom,
        height: fontSize * 2.4,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Interactive.Div
        name="Subtitle stroke"
        style={{
          ...shared,
          color: "#000000",
          WebkitTextStroke: `${Math.round(fontSize * 0.32)}px #000000`,
        }}
      >
        {activeText}
      </Interactive.Div>
      <Interactive.Div name="Subtitle fill" style={{ ...shared, color: "#FFFFFF" }}>
        {activeText}
      </Interactive.Div>
    </AbsoluteFill>
  );
};
