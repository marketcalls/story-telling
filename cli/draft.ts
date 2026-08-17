/**
 * Turn a context into a story plan.
 *
 *   npm run draft -- --slug jhunjhunwala --context ./context.md
 *   npm run draft -- --slug rbi-repo --context "Explain the repo rate ..." \
 *     --seconds 60 --orientation vertical --speaker shubh
 *
 * Writes public/<slug>/story.json. Nothing is generated yet: review the file,
 * fix any facts, then run `npm run generate -- --slug <slug>`.
 *
 * This step is optional. Writing story.json by hand gives better narration and
 * full control over the facts.
 */

import * as fs from "fs";
import * as path from "path";
import { z } from "zod";
import { loadEnv, requireKey } from "./env";
import { openAiJson, setModels, setOpenAiKey } from "./service";
import { storySchema, type Story } from "../src/lib/schema";

const DEFAULT_ART_PROMPT =
  "flat vector cartoon illustration, bold clean black outlines, vibrant saturated colours, " +
  "expressive caricature faces, simple graphic shapes, subtle cel shading, modern editorial " +
  "cartoon poster style, no text, no lettering, no numbers, no watermark, no signature";

// What the model is asked to produce. Deliberately narrower than storySchema:
// slug, fonts, dimensions and other plumbing are filled in locally.
const draftSchema = z.object({
  title: z.object({
    eyebrow: z.string(),
    headline: z.string(),
    subline: z.string(),
  }),
  outro: z.object({
    headline: z.string(),
    subline: z.string(),
  }),
  scenes: z
    .array(
      z.object({
        narration: z.string(),
        stat: z
          .object({ value: z.string(), label: z.string() })
          .nullish(),
        imagePrompts: z.array(z.string()).min(1).max(2),
      }),
    )
    .min(3)
    .max(10),
});

const parseArgs = () => {
  const args = process.argv.slice(2);
  const get = (name: string): string | undefined => {
    const index = args.indexOf(`--${name}`);
    return index >= 0 ? args[index + 1] : undefined;
  };

  const slug = get("slug");
  const context = get("context");

  if (!slug || !context) {
    console.error(
      "Usage: npm run draft -- --slug <slug> --context <text|file> " +
        "[--seconds 60] [--orientation landscape|vertical] [--speaker shubh] [--art \"style ...\"]",
    );
    process.exit(1);
  }

  return {
    slug,
    context,
    seconds: Number(get("seconds") ?? 60),
    orientation: (get("orientation") ?? "landscape") as "landscape" | "vertical",
    // --speaker wins, then SARVAM_SPEAKER from .env, then the schema default.
    speaker: get("speaker"),
    art: get("art") ?? DEFAULT_ART_PROMPT,
    force: args.includes("--force"),
  };
};

const toPascalCase = (slug: string): string =>
  slug
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

const buildPrompt = (context: string, seconds: number, sceneCount: number) => `
You are writing a short narrated explainer video.

CONTEXT (the only source of facts, do not invent anything):
"""
${context}
"""

Produce a plan with exactly ${sceneCount} scenes for a ${seconds} second video.

Rules for narration:
- 24 to 32 words per scene, conversational, spoken out loud, not a caption.
- Spell numbers as words, for example "thirty four thousand crore", never "34,387 cr".
- No hyphens, ampersands, brackets, emoji or bullet characters.
- Every claim must come from the context. If the context has conflicting
  figures, pick the one stated in the body text.
- Scene one hooks with the single most striking fact. The last scene lands the payoff.

Rules for stats:
- Add a stat only when the scene has one hard number worth putting on screen.
- stat.value is short and uses digits, for example "Rs 5,000" or "250x".
- stat.label is under seven words and upper case, and may carry the date.
- Use null for stat when there is no single hard number.

Rules for imagePrompts:
- One or two prompts per scene, each describing a single still image.
- Describe subject, action, setting, light and mood. No art style words: a
  house style is appended automatically.
- Do not ask for text, numbers, logos or signage in the image.
- Never name a real living or recently deceased person. Describe them
  generically instead, for example "a veteran investor in a black jacket".

Return JSON shaped exactly like:
{
  "title": { "eyebrow": "...", "headline": "...", "subline": "..." },
  "outro": { "headline": "...", "subline": "..." },
  "scenes": [
    { "narration": "...", "stat": { "value": "...", "label": "..." }, "imagePrompts": ["...", "..."] }
  ]
}
`;

const main = async () => {
  const options = parseArgs();
  const env = loadEnv();
  setModels(env.models);
  setOpenAiKey(requireKey(env.openAiKey, "OPENAI_API_KEY", env.checkedPaths));

  const context = fs.existsSync(options.context)
    ? fs.readFileSync(options.context, "utf8")
    : options.context;

  // Roughly 10 seconds per scene at 24 to 32 words.
  const sceneCount = Math.max(3, Math.min(10, Math.round(options.seconds / 10)));

  const outDir = path.join(env.projectRoot, "public", options.slug);
  const storyPath = path.join(outDir, "story.json");

  if (fs.existsSync(storyPath) && !options.force) {
    console.error(`${storyPath} already exists. Pass --force to overwrite.`);
    process.exit(1);
  }

  console.log(`Drafting ${sceneCount} scenes for "${options.slug}" with ${env.models.openAi}...`);
  const draft = await openAiJson(
    buildPrompt(context, options.seconds, sceneCount),
    draftSchema,
  );

  // Image ids are assigned here so they stay stable and unique across scenes.
  let nextImageId = 1;
  const scenes = draft.scenes.map((scene, index) => ({
    id: index,
    narration: scene.narration.trim(),
    stat: scene.stat ?? null,
    images: scene.imagePrompts.map((prompt) => ({
      id: nextImageId++,
      prompt: prompt.trim(),
    })),
  }));

  const lastImageId = nextImageId - 1;

  const story: Story = storySchema.parse({
    slug: options.slug,
    compositionId: toPascalCase(options.slug),
    orientation: options.orientation,
    fps: 30,
    title: draft.title,
    voice: {
      speaker: options.speaker ?? env.voiceDefaults.speaker,
      pace: 1.05,
      temperature: 0.6,
      languageCode: env.voiceDefaults.languageCode,
    },
    style: {
      artPrompt: options.art,
      accent: "#FFD166",
      background: "#04060A",
      displayFont: "BricolageGrotesque",
      textFont: "Poppins",
    },
    scenes,
    outro: {
      headline: draft.outro.headline,
      subline: draft.outro.subline,
      imageId: lastImageId,
      durationInFrames: 92,
    },
    references: {},
  } satisfies unknown);

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(storyPath, `${JSON.stringify(story, null, 2)}\n`);

  const words = story.scenes.reduce(
    (sum, scene) => sum + scene.narration.split(/\s+/).length,
    0,
  );

  console.log(`\nWrote ${storyPath}`);
  console.log(
    `${story.scenes.length} scenes, ${words} words, roughly ${Math.round((words / 165) * 60)}s of narration`,
  );
  console.log("\nReview the narration and the facts, then run:");
  console.log(`  npm run generate -- --slug ${options.slug}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
