import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadPoppins } from "@remotion/google-fonts/Poppins";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadPlayfair } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as loadAnek } from "@remotion/google-fonts/AnekDevanagari";

/**
 * Fonts are loaded at module level, never inside a component, so the renderer
 * has them before the first frame is drawn.
 *
 * Each family lists only the weights and subsets the layout uses. Loading a
 * whole family pulls dozens of stylesheets and slows every render, and asking
 * for a weight a family does not ship throws at render time (Space Grotesk
 * stops at 700, so it gets 700 where the others get 800).
 *
 * story.style.displayFont and story.style.textFont pick from this map.
 * Add a family here to make it available.
 */
const loaded = new Map<string, string>([
  [
    "BricolageGrotesque",
    loadBricolage("normal", {
      weights: ["500", "600", "800"],
      subsets: ["latin"],
      ignoreTooManyRequestsWarning: true,
    }).fontFamily,
  ],
  [
    "Poppins",
    loadPoppins("normal", {
      weights: ["500", "600", "800"],
      subsets: ["latin"],
      ignoreTooManyRequestsWarning: true,
    }).fontFamily,
  ],
  [
    "Inter",
    loadInter("normal", {
      weights: ["500", "600", "800"],
      subsets: ["latin"],
      ignoreTooManyRequestsWarning: true,
    }).fontFamily,
  ],
  [
    "SpaceGrotesk",
    loadSpaceGrotesk("normal", {
      weights: ["500", "600", "700"],
      subsets: ["latin"],
      ignoreTooManyRequestsWarning: true,
    }).fontFamily,
  ],
  [
    "PlayfairDisplay",
    loadPlayfair("normal", {
      weights: ["500", "600", "800"],
      subsets: ["latin"],
      ignoreTooManyRequestsWarning: true,
    }).fontFamily,
  ],
  [
    // Devanagari and Latin, for Hindi or Marathi narration.
    "AnekDevanagari",
    loadAnek("normal", {
      weights: ["500", "600", "800"],
      subsets: ["latin", "devanagari"],
      ignoreTooManyRequestsWarning: true,
    }).fontFamily,
  ],
]);

export const AVAILABLE_FONTS = Array.from(loaded.keys());

export const fontFamily = (name: string, fallback = "BricolageGrotesque"): string =>
  loaded.get(name) ?? loaded.get(fallback) ?? "sans-serif";
