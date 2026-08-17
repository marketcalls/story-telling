import type { Orientation } from "./schema";

/**
 * Video layout rules, not webpage rules.
 *
 * Everything scales off a 1080px wide baseline, so the same composition reads
 * correctly at 1920x1080 and at 1080x1920:
 *   - key text stays 80px from the sides and 100px from top and bottom
 *   - headlines are at least 84px, important supporting text at least 44px
 */
export const BASELINE_WIDTH = 1080;

export type Layout = {
  scale: number;
  orientation: Orientation;
  safeX: number;
  safeY: number;
  titleSize: number;
  sublineSize: number;
  eyebrowSize: number;
  statValueSize: number;
  statLabelSize: number;
  subtitleSize: number;
  subtitleBottom: number;
  outroSize: number;
  wordsPerSubtitleGroup: number;
};

export const getLayout = (width: number, height: number): Layout => {
  const scale = width / BASELINE_WIDTH;
  const orientation: Orientation = height > width ? "vertical" : "landscape";

  return {
    scale,
    orientation,
    safeX: Math.round(80 * scale),
    safeY: Math.round(100 * scale),
    titleSize: Math.round(84 * scale),
    sublineSize: Math.round(44 * scale),
    eyebrowSize: Math.round(28 * scale),
    statValueSize: Math.round(72 * scale),
    statLabelSize: Math.round(22 * scale),
    subtitleSize: Math.round(52 * scale),
    subtitleBottom: Math.round(100 * scale),
    outroSize: Math.round(96 * scale),
    // Vertical frames are narrower, so fewer words fit on one line.
    wordsPerSubtitleGroup: orientation === "vertical" ? 4 : 6,
  };
};
