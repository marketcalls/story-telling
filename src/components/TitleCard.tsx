import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { fontFamily } from "../lib/fonts";
import { getLayout } from "../lib/layout";

/**
 * Opening card over the first scene. It clears before the subtitles get busy,
 * so the viewer reads the headline first and the narration second.
 */
export const TitleCard: React.FC<{
  eyebrow?: string;
  headline: string;
  subline?: string;
  sceneDuration: number;
  accent: string;
  displayFont: string;
  textFont: string;
  /** Set when a stat card shares this scene, so the title keeps clear of it. */
  narrow?: boolean;
}> = ({
  eyebrow,
  headline,
  subline,
  sceneDuration,
  accent,
  displayFont,
  textFont,
  narrow = false,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const layout = getLayout(width, height);

  // In a landscape frame the title holds the left column. That keeps it clear
  // of a stat card in the top right, and off the subject, who is usually
  // composed to one side. A full width headline runs across whatever is behind it.
  const fullWidth = width - layout.safeX * 2;
  const textWidth =
    layout.orientation === "landscape" ? Math.round(fullWidth * 0.58) : fullWidth;

  const enter = interpolate(frame, [0, 26], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const opacity = Math.min(
    enter,
    interpolate(frame, [sceneDuration - 55, sceneDuration - 20], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );

  return (
    <AbsoluteFill
      name="Title card"
      style={{
        justifyContent: "center",
        alignItems: "flex-start",
        padding: `${layout.safeY}px ${layout.safeX}px`,
        // Leave the lower third to the subtitles, with clearance for a title
        // block that wraps onto extra lines.
        paddingBottom: layout.subtitleBottom + layout.subtitleSize * 3.2,
        // In a vertical frame the stat card sits top centre, so drop the title.
        paddingTop:
          narrow && layout.orientation === "vertical"
            ? layout.safeY + Math.round(220 * layout.scale)
            : layout.safeY,
      }}
    >
      <Interactive.Div
        name="Title block"
        style={{
          opacity,
          translate: interpolate(frame, [0, 26], ["0px 40px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        {eyebrow ? (
          <Interactive.Div
            name="Eyebrow"
            style={{
              fontFamily: fontFamily(textFont),
              fontWeight: 700,
              fontSize: layout.eyebrowSize,
              letterSpacing: 10,
              color: accent,
              marginBottom: Math.round(18 * layout.scale),
            }}
          >
            {eyebrow}
          </Interactive.Div>
        ) : null}

        <Interactive.Div
          name="Headline"
          style={{
            fontFamily: fontFamily(displayFont),
            fontWeight: 800,
            fontSize: layout.titleSize,
            lineHeight: 0.96,
            letterSpacing: -Math.round(5 * layout.scale),
            color: "#FFFFFF",
            textShadow: "0 10px 40px rgba(0,0,0,0.75)",
            maxWidth: textWidth,
          }}
        >
          {headline}
        </Interactive.Div>

        {subline ? (
          <Interactive.Div
            name="Subline"
            style={{
              fontFamily: fontFamily(textFont),
              fontWeight: 500,
              fontSize: layout.sublineSize,
              lineHeight: 1.15,
              marginTop: Math.round(22 * layout.scale),
              color: "#C9CFDA",
              maxWidth: textWidth,
            }}
          >
            {subline}
          </Interactive.Div>
        ) : null}
      </Interactive.Div>
    </AbsoluteFill>
  );
};
