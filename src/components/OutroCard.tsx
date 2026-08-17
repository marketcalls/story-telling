import {
  AbsoluteFill,
  CanvasImage,
  Easing,
  Interactive,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { fontFamily } from "../lib/fonts";
import { getLayout } from "../lib/layout";

/**
 * Silent closing card after the narration ends, so the last line has room to
 * land instead of being cut off by the end of the audio.
 */
export const OutroCard: React.FC<{
  slug: string;
  imageId: number;
  headline: string;
  subline?: string;
  duration: number;
  accent: string;
  displayFont: string;
  textFont: string;
}> = ({ slug, imageId, headline, subline, duration, accent, displayFont, textFont }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const layout = getLayout(width, height);

  const enter = interpolate(frame, [0, 24], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const fadeOut = interpolate(frame, [duration - 22, duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const glow = interpolate(frame % 60, [0, 30, 60], [0.35, 1, 0.35]);

  return (
    <AbsoluteFill name="Outro" style={{ opacity: fadeOut }}>
      <CanvasImage
        src={staticFile(`${slug}/image-${imageId}.jpg`)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          scale: interpolate(frame, [0, duration], [1.04, 1.12], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            output: "perceptual-scale",
          }),
        }}
      />
      <AbsoluteFill name="Scrim" style={{ background: "rgba(4,6,10,0.62)" }} />

      <AbsoluteFill
        name="Outro content"
        style={{
          justifyContent: "center",
          alignItems: "center",
          padding: `${layout.safeY}px ${layout.safeX}px`,
          textAlign: "center",
        }}
      >
        <Interactive.Div
          name="Outro headline"
          style={{
            fontFamily: fontFamily(displayFont),
            fontWeight: 800,
            fontSize: layout.outroSize,
            letterSpacing: -3,
            color: accent,
            opacity: enter,
            scale: interpolate(enter, [0, 1], [0.84, 1], {
              output: "perceptual-scale",
            }),
            textShadow: `0 0 ${Math.round(46 * glow)}px ${accent}88, 0 8px 30px rgba(0,0,0,0.7)`,
          }}
        >
          {headline}
        </Interactive.Div>

        {subline ? (
          <Interactive.Div
            name="Outro subline"
            style={{
              fontFamily: fontFamily(textFont),
              fontWeight: 600,
              fontSize: layout.sublineSize,
              letterSpacing: 6,
              marginTop: Math.round(24 * layout.scale),
              color: "#E7EAF0",
              opacity: interpolate(frame, [14, 34], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {subline}
          </Interactive.Div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
