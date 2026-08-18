import { z } from "zod";

/**
 * story.json is the single contract between the CLI and the composition.
 *
 * The CLI writes it (by hand or via `npm run draft`), fills in the measured
 * audio durations during `npm run generate`, and the Remotion composition
 * reads it back through calculateMetadata.
 */

export const orientationSchema = z.enum(["landscape", "vertical"]);

export const imageSchema = z.object({
  /** Unique within the story. Becomes public/<slug>/image-<id>.jpg */
  id: z.number().int().positive(),
  prompt: z.string().min(10),
  /**
   * One key, or several, from `references`. When set, the image is produced by
   * fal-ai/flux-2-pro/edit from those reference photos instead of text to
   * image. Passing two or three photos of the same person, from different
   * angles, holds a likeness far better than one.
   */
  reference: z.union([z.string(), z.array(z.string()).min(1).max(4)]).optional(),
});

export const statSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
});

export const sceneSchema = z.object({
  id: z.number().int().nonnegative(),
  /** Spoken text. 24 to 32 words is roughly 10 seconds at pace 1.05. */
  narration: z.string().min(10),
  /** One or two images. Two gives a cross fade inside the scene. */
  images: z.array(imageSchema).min(1).max(4),
  /** Optional big number card. */
  stat: statSchema.nullish(),
  /** Filled in by `npm run generate`, measured from the voice file. */
  audioDurationInSeconds: z.number().positive().optional(),
  durationInFrames: z.number().int().positive().optional(),
});

export const voiceSchema = z.object({
  /** bulbul:v3 speaker, lowercase. See the skill for the full list. */
  speaker: z.string().default("shubh"),
  pace: z.number().min(0.5).max(2).default(1.05),
  temperature: z.number().min(0.01).max(2).default(0.6),
  languageCode: z.string().default("en-IN"),
});

export const styleSchema = z.object({
  /**
   * Art direction appended to every image prompt so all frames match.
   * Keep it explicit about ethnicity and medium.
   */
  artPrompt: z.string().min(10),
  accent: z.string().default("#FFD166"),
  background: z.string().default("#04060A"),
  /** Google Fonts families available in @remotion/google-fonts. */
  displayFont: z.string().default("BricolageGrotesque"),
  textFont: z.string().default("Poppins"),
});

export const outroSchema = z.object({
  headline: z.string().min(1),
  subline: z.string().optional(),
  /** Which image to hold behind the closing card. */
  imageId: z.number().int().positive(),
  durationInFrames: z.number().int().positive().default(92),
});

export const titleSchema = z.object({
  eyebrow: z.string().optional(),
  headline: z.string().min(1),
  subline: z.string().optional(),
});

export const storySchema = z.object({
  /** Folder name under public/. Lowercase and hyphenated. */
  slug: z.string().regex(/^[a-z0-9-]+$/),
  /** Composition id in the Studio. */
  compositionId: z.string().regex(/^[A-Za-z0-9-]+$/),
  orientation: orientationSchema.default("landscape"),
  fps: z.number().int().positive().default(30),
  title: titleSchema,
  voice: voiceSchema,
  style: styleSchema,
  scenes: z.array(sceneSchema).min(1),
  outro: outroSchema.nullish(),
  /** Local reference photos, keyed by the name scenes refer to. */
  references: z.record(z.string(), z.string()).default({}),
  /** Optional background music in public/<slug>/. */
  music: z
    .object({ file: z.string(), volume: z.number().min(0).max(1).default(0.18) })
    .nullish(),
});

export type Story = z.infer<typeof storySchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type StoryImage = z.infer<typeof imageSchema>;
export type Stat = z.infer<typeof statSchema>;
export type Orientation = z.infer<typeof orientationSchema>;

/** Scenes with the generator-filled fields guaranteed present. */
export type ResolvedScene = Omit<Scene, "durationInFrames"> & {
  durationInFrames: number;
};
export type ResolvedStory = Omit<Story, "scenes"> & { scenes: ResolvedScene[] };

export const DIMENSIONS: Record<Orientation, { width: number; height: number }> = {
  landscape: { width: 1920, height: 1080 },
  vertical: { width: 1080, height: 1920 },
};

export const isResolved = (story: Story): story is ResolvedStory =>
  story.scenes.every((scene) => typeof scene.durationInFrames === "number");

export const totalFrames = (story: ResolvedStory): number =>
  story.scenes.reduce((sum, scene) => sum + scene.durationInFrames, 0) +
  (story.outro?.durationInFrames ?? 0);
