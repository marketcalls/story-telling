import {
  AbsoluteFill,
  CanvasImage,
  Easing,
  Interactive,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { StoryImage } from "../lib/schema";

/**
 * Scene background: each image gets an equal share of the scene, with a slow
 * Ken Burns push and a cross fade into the next one. The push direction
 * alternates so consecutive scenes do not feel mechanical.
 */
export const ImageLayer: React.FC<{
  slug: string;
  images: StoryImage[];
  sceneDuration: number;
  sceneIndex: number;
}> = ({ slug, images, sceneDuration, sceneIndex }) => {
  const frame = useCurrentFrame();
  const crossFade = 22;
  const framesPerImage = sceneDuration / images.length;

  return (
    <AbsoluteFill name="Images">
      {images.map((image, index) => {
        const start = index * framesPerImage;
        const end = (index + 1) * framesPerImage;

        if (frame < start - crossFade || frame > end + crossFade) {
          return null;
        }

        const fadeIn =
          index === 0
            ? 1
            : interpolate(frame, [start, start + crossFade], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
        // The outgoing image fades across the same window the next one fades
        // in over, so the two ramps overlap. Fading it out before the next
        // image starts would leave both at zero for a frame, which reads as a
        // black flash at every transition.
        const fadeOut =
          index === images.length - 1
            ? 1
            : interpolate(frame, [end, end + crossFade], [1, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });

        const pushIn = (sceneIndex + index) % 2 === 0;

        return (
          <Interactive.Div
            key={image.id}
            name={`Image ${image.id}`}
            style={{
              position: "absolute",
              inset: 0,
              opacity: Math.min(fadeIn, fadeOut),
            }}
          >
            <CanvasImage
              src={staticFile(`${slug}/image-${image.id}.jpg`)}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                scale: interpolate(
                  frame,
                  [start, end],
                  pushIn ? [1.02, 1.12] : [1.12, 1.02],
                  {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.linear,
                    output: "perceptual-scale",
                  },
                ),
                translate: interpolate(
                  frame,
                  [start, end],
                  pushIn ? ["-14px 0px", "14px 0px"] : ["14px 0px", "-14px 0px"],
                  { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
                ),
              }}
            />
          </Interactive.Div>
        );
      })}
    </AbsoluteFill>
  );
};
