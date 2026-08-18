/**
 * Generate every asset a story needs, then write the measured scene durations
 * back into story.json so the composition length always matches the audio.
 *
 *   npm run generate -- --slug jhunjhunwala
 *   npm run generate -- --slug jhunjhunwala --only voice
 *   npm run generate -- --slug jhunjhunwala --force
 *
 * Existing files are skipped, so a rerun after editing one scene is cheap.
 * Durations are measured with @remotion/media-parser, so ffmpeg is not needed
 * and the Sarvam WAV files are used as they are.
 */

import * as fs from "fs";
import * as path from "path";
import { parseMedia } from "@remotion/media-parser";
import { nodeReader } from "@remotion/media-parser/node";
import { loadEnv, requireKey } from "./env";
import {
  editImage,
  generateImage,
  generateVoice,
  setFalKey,
  setModels,
  setSarvamKey,
  uploadToFal,
  type FluxImageSize,
} from "./service";
import { DIMENSIONS, storySchema, type Story } from "../src/lib/schema";

type Only = "all" | "voice" | "images";

const parseArgs = () => {
  const args = process.argv.slice(2);
  const get = (name: string): string | undefined => {
    const index = args.indexOf(`--${name}`);
    return index >= 0 ? args[index + 1] : undefined;
  };

  const slug = get("slug");
  if (!slug) {
    console.error("Usage: npm run generate -- --slug <slug> [--only voice|images] [--force]");
    process.exit(1);
  }

  return {
    slug,
    only: (get("only") ?? "all") as Only,
    force: args.includes("--force"),
    logs: args.includes("--logs"),
  };
};

const readStory = (storyPath: string): Story => {
  if (!fs.existsSync(storyPath)) {
    console.error(`No story at ${storyPath}. Run "npm run draft" or write it by hand.`);
    process.exit(1);
  }
  const parsed = storySchema.safeParse(JSON.parse(fs.readFileSync(storyPath, "utf8")));
  if (!parsed.success) {
    console.error(`story.json is invalid:\n${JSON.stringify(parsed.error.issues, null, 2)}`);
    process.exit(1);
  }
  return parsed.data;
};

const durationInSeconds = async (file: string): Promise<number> => {
  const { slowDurationInSeconds } = await parseMedia({
    src: file,
    fields: { slowDurationInSeconds: true },
    reader: nodeReader,
    acknowledgeRemotionLicense: true,
  });
  return slowDurationInSeconds;
};

const main = async () => {
  const options = parseArgs();
  const env = loadEnv();
  setModels(env.models);

  const outDir = path.join(env.projectRoot, "public", options.slug);
  const storyPath = path.join(outDir, "story.json");
  const story = readStory(storyPath);

  fs.mkdirSync(outDir, { recursive: true });

  const { width, height } = DIMENSIONS[story.orientation];
  const imageSize: FluxImageSize = { width, height };

  // === Narration ===
  if (options.only === "all" || options.only === "voice") {
    setSarvamKey(requireKey(env.sarvamKey, "SARVAM_API_KEY", env.checkedPaths));
    console.log(`=== Voice: ${env.models.sarvam}, speaker ${story.voice.speaker} ===`);

    for (const scene of story.scenes) {
      const wavPath = path.join(outDir, `voice-${scene.id}.wav`);
      const words = scene.narration.split(/\s+/).length;

      if (fs.existsSync(wavPath) && !options.force) {
        console.log(`voice-${scene.id}.wav exists, skipping`);
      } else {
        console.log(`Generating voice-${scene.id} (${words} words)...`);
        await generateVoice(scene.narration, wavPath, {
          speaker: story.voice.speaker,
          pace: story.voice.pace,
          temperature: story.voice.temperature,
          languageCode: story.voice.languageCode,
        });
      }

      const seconds = await durationInSeconds(wavPath);
      scene.audioDurationInSeconds = Number(seconds.toFixed(3));
      scene.durationInFrames = Math.floor(seconds * story.fps);
      console.log(
        `  voice-${scene.id}.wav  ${seconds.toFixed(2)}s  ${scene.durationInFrames} frames`,
      );
    }
  }

  // === Images ===
  if (options.only === "all" || options.only === "images") {
    setFalKey(requireKey(env.falKey, "FAL_KEY", env.checkedPaths));

    const uploads = new Map<string, string>();
    const resolveReference = async (key: string): Promise<string> => {
      const cached = uploads.get(key);
      if (cached) return cached;

      const configured = story.references[key];
      if (!configured) {
        throw new Error(`Scene refers to reference "${key}" which is not in story.references`);
      }
      const localPath = path.isAbsolute(configured)
        ? configured
        : path.join(env.projectRoot, configured);
      if (!fs.existsSync(localPath)) {
        throw new Error(`Reference photo missing: ${localPath}`);
      }

      console.log(`Uploading reference "${key}" (${path.basename(localPath)})...`);
      const url = await uploadToFal(localPath);
      uploads.set(key, url);
      return url;
    };

    console.log(`\n=== Images: ${env.models.fluxText} at ${width}x${height} ===`);

    for (const scene of story.scenes) {
      for (const image of scene.images) {
        const imagePath = path.join(outDir, `image-${image.id}.jpg`);
        if (fs.existsSync(imagePath) && !options.force) {
          console.log(`image-${image.id}.jpg exists, skipping`);
          continue;
        }

        const prompt = `${story.style.artPrompt}. ${image.prompt}`;
        const onRetry = (attempt: number, error: Error) =>
          console.log(`  retry ${attempt}: ${error.message}`);

        if (image.reference) {
          const keys = Array.isArray(image.reference) ? image.reference : [image.reference];
          const referenceUrls = [];
          for (const key of keys) referenceUrls.push(await resolveReference(key));
          console.log(`Editing image-${image.id} from ${keys.map((k) => `"${k}"`).join(", ")}...`);
          try {
            await editImage({
              prompt,
              imageUrls: referenceUrls,
              path: imagePath,
              imageSize,
              logs: options.logs,
              maxRetries: 2,
              onRetry,
            });
          } catch {
            // Some deployments of the edit model only accept "auto".
            console.log("  explicit size rejected, retrying with auto");
            await editImage({
              prompt,
              imageUrls: referenceUrls,
              path: imagePath,
              imageSize: "auto",
              logs: options.logs,
              onRetry,
            });
          }
        } else {
          console.log(`Generating image-${image.id}...`);
          await generateImage({
            prompt,
            path: imagePath,
            imageSize,
            logs: options.logs,
            onRetry,
          });
        }

        const kb = (fs.statSync(imagePath).size / 1024).toFixed(0);
        console.log(`  image-${image.id}.jpg  ${kb} KB`);
      }
    }

    if (story.outro) {
      const outroImage = path.join(outDir, `image-${story.outro.imageId}.jpg`);
      if (!fs.existsSync(outroImage)) {
        console.warn(
          `\nWarning: outro.imageId ${story.outro.imageId} has no image-${story.outro.imageId}.jpg`,
        );
      }
    }
  }

  // === Persist the measured durations ===
  //
  // Re-read the file first and write back only the fields this run produced.
  // An image run can finish minutes after it started, and the story may have
  // been edited in the meantime. Writing the whole in-memory copy back would
  // silently discard those edits.
  const onDisk = readStory(storyPath);
  const measured = new Map(
    story.scenes.map((scene) => [
      scene.id,
      {
        audioDurationInSeconds: scene.audioDurationInSeconds,
        durationInFrames: scene.durationInFrames,
      },
    ]),
  );

  for (const scene of onDisk.scenes) {
    const values = measured.get(scene.id);
    if (values?.durationInFrames) {
      scene.audioDurationInSeconds = values.audioDurationInSeconds;
      scene.durationInFrames = values.durationInFrames;
    }
  }

  fs.writeFileSync(storyPath, `${JSON.stringify(onDisk, null, 2)}\n`);

  const sceneFrames = onDisk.scenes.map((scene) => scene.durationInFrames ?? 0);
  const total = sceneFrames.reduce((a, b) => a + b, 0) + (onDisk.outro?.durationInFrames ?? 0);

  console.log(`\nUpdated ${storyPath}`);
  console.log(`Scenes: ${sceneFrames.join(", ")} frames`);
  console.log(
    `Total: ${total} frames = ${(total / story.fps).toFixed(1)}s at ${story.fps}fps`,
  );
  console.log("\nPreview:");
  console.log(`  npm run studio`);
  console.log(`Render:`);
  console.log(
    `  npx remotion render ${story.compositionId} out/${story.slug}.mp4 --codec h264`,
  );
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
