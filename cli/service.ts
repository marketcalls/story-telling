/**
 * Provider wrappers used by the CLI.
 *
 *   Sarvam AI      narration          SARVAM_MODEL
 *   FLUX 2 on fal  text to image      FLUX_TEXT_MODEL
 *   FLUX 2 on fal  reference restyle  FLUX_EDIT_MODEL
 *   OpenAI         optional drafting  OPENAI_MODEL
 *
 * Every model id comes from .env through setModels(), so nothing here is
 * hardcoded to one provider version.
 */

import * as fs from "fs";
import { fal } from "@fal-ai/client";
import { SarvamAIClient } from "sarvamai";
import type { SarvamAI } from "sarvamai";
import type { z } from "zod";

// --- Keys -------------------------------------------------------------------

let sarvamClient: SarvamAIClient | null = null;
let openAiKey: string | null = null;

/** Model ids, overridable from .env through setModels(). */
const models = {
  openAi: "gpt-4.1",
  sarvam: "bulbul:v3",
  fluxText: "fal-ai/flux-2-pro",
  fluxEdit: "fal-ai/flux-2-pro/edit",
  fluxSafetyTolerance: "2" as FluxSafetyTolerance,
  fluxOutputFormat: "jpeg" as "jpeg" | "png",
};

export type Models = typeof models;

export const setModels = (overrides: Partial<Models>) => {
  Object.assign(models, overrides);
};

export const getModels = (): Models => ({ ...models });

export const setSarvamKey = (key: string) => {
  sarvamClient = new SarvamAIClient({ apiSubscriptionKey: key });
};

export const setFalKey = (key: string) => {
  fal.config({ credentials: key });
};

export const setOpenAiKey = (key: string) => {
  openAiKey = key;
};

// --- Sarvam AI text to speech ----------------------------------------------

/**
 * bulbul:v3 speakers, lowercase and case sensitive.
 * Male: shubh (default), aditya, rahul, rohan, amit, dev, ratan, varun, manan,
 *   sumit, kabir, aayan, ashutosh, advait, anand, tarun, sunny, mani, gokul,
 *   vijay, mohit, rehan, soham
 * Female: ritu, priya, neha, pooja, simran, kavya, ishita, shreya, roopa,
 *   tanya, shruti, suhani, kavitha, rupali
 */
export type SarvamSpeaker = SarvamAI.TextToSpeechSpeaker;
export type SarvamLanguage = SarvamAI.TextToSpeechLanguage;

export const generateVoice = async (
  text: string,
  outputPath: string,
  options: {
    speaker: string;
    pace: number;
    temperature: number;
    languageCode: string;
    sampleRate?: SarvamAI.SpeechSampleRate;
  },
): Promise<void> => {
  if (!sarvamClient) {
    throw new Error("Sarvam key not set. Call setSarvamKey() first.");
  }
  const maxChars = models.sarvam.endsWith(":v3") ? 2500 : 1500;
  if (text.length > maxChars) {
    throw new Error(
      `Narration is ${text.length} characters, ${models.sarvam} allows ${maxChars}`,
    );
  }

  // sarvamai 1.1.5+ uses snake_case request keys. temperature is bulbul:v3
  // only; enable_preprocessing, pitch and loudness are bulbul:v2 only.
  const isV3 = models.sarvam.endsWith(":v3");

  const response = await sarvamClient.textToSpeech.convert({
    text,
    language_code: options.languageCode as SarvamLanguage,
    speaker: options.speaker as SarvamSpeaker,
    pace: options.pace,
    speech_sample_rate: options.sampleRate ?? 24000,
    model: models.sarvam as SarvamAI.TextToSpeechModel,
    ...(isV3 ? { temperature: options.temperature } : { enable_preprocessing: true }),
  });

  if (!response.audios || response.audios.length === 0) {
    throw new Error("Sarvam returned no audio");
  }

  fs.writeFileSync(outputPath, Buffer.from(response.audios[0], "base64") as Uint8Array);
};

// --- FLUX 2 images ---------------------------------------------------------

export type FluxImageSize =
  | { width: number; height: number }
  | "square_hd"
  | "square"
  | "portrait_4_3"
  | "portrait_16_9"
  | "landscape_4_3"
  | "landscape_16_9";

/** The edit model also accepts "auto", which keeps the input aspect ratio. */
export type FluxEditImageSize = FluxImageSize | "auto";

/** "1" is the strictest content filter, "5" the most permissive. */
export type FluxSafetyTolerance = "1" | "2" | "3" | "4" | "5";

const downloadTo = async (url: string, outputPath: string) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Download failed (${response.status}) for ${url}`);
  }
  fs.writeFileSync(outputPath, Buffer.from(await response.arrayBuffer()) as Uint8Array);
};

const withRetries = async <T>(
  fn: () => Promise<T>,
  maxRetries: number,
  onRetry?: (attempt: number, error: Error) => void,
): Promise<T> => {
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (onRetry) onRetry(attempt, lastError);
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
      }
    }
  }
  throw lastError!;
};

const logQueue =
  (label: string) =>
  (update: { status: string; logs?: { message: string }[] }) => {
    if (update.status === "IN_PROGRESS" && update.logs) {
      for (const log of update.logs) {
        if (log.message) console.log(`  [${label}] ${log.message}`);
      }
    }
  };

const firstImageUrl = (data: unknown): string => {
  const images = (data as { images?: { url: string }[] }).images;
  if (!images || images.length === 0) {
    throw new Error("FLUX returned no images");
  }
  return images[0].url;
};

/** Upload a local file to fal storage so an editing model can read it. */
export const uploadToFal = async (localPath: string): Promise<string> => {
  const data = fs.readFileSync(localPath);
  const extension = localPath.split(".").pop()?.toLowerCase();
  const type =
    extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg";
  const bytes = new Uint8Array(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer,
  );
  const file = new File([bytes], localPath.split(/[\\/]/).pop() ?? "upload", { type });
  return fal.storage.upload(file);
};

/** Text to image with fal-ai/flux-2-pro. */
export const generateImage = async ({
  prompt,
  path: outputPath,
  imageSize,
  outputFormat = models.fluxOutputFormat,
  safetyTolerance = models.fluxSafetyTolerance,
  enableSafetyChecker = true,
  logs = false,
  maxRetries = 3,
  onRetry,
}: {
  prompt: string;
  path: string;
  imageSize: FluxImageSize;
  outputFormat?: "jpeg" | "png";
  safetyTolerance?: FluxSafetyTolerance;
  enableSafetyChecker?: boolean;
  logs?: boolean;
  maxRetries?: number;
  onRetry?: (attempt: number, error: Error) => void;
}): Promise<void> => {
  await withRetries(
    async () => {
      const result = await fal.subscribe(models.fluxText as "fal-ai/flux-2-pro", {
        input: {
          prompt,
          image_size: imageSize,
          safety_tolerance: safetyTolerance,
          enable_safety_checker: enableSafetyChecker,
          output_format: outputFormat,
        },
        logs,
        onQueueUpdate: logs ? logQueue(models.fluxText) : undefined,
      });
      await downloadTo(firstImageUrl(result.data), outputPath);
    },
    maxRetries,
    onRetry,
  );
};

/**
 * Restyle one or more reference images with fal-ai/flux-2-pro/edit.
 * imageUrls must be public, so run local files through uploadToFal first.
 * Pass an explicit size rather than "auto" when the reference aspect ratio
 * differs from the composition, otherwise objectFit: cover crops heads off.
 */
export const editImage = async ({
  prompt,
  imageUrls,
  path: outputPath,
  imageSize,
  outputFormat = models.fluxOutputFormat,
  safetyTolerance = models.fluxSafetyTolerance,
  enableSafetyChecker = true,
  logs = false,
  maxRetries = 3,
  onRetry,
}: {
  prompt: string;
  imageUrls: string[];
  path: string;
  imageSize: FluxEditImageSize;
  outputFormat?: "jpeg" | "png";
  safetyTolerance?: FluxSafetyTolerance;
  enableSafetyChecker?: boolean;
  logs?: boolean;
  maxRetries?: number;
  onRetry?: (attempt: number, error: Error) => void;
}): Promise<void> => {
  await withRetries(
    async () => {
      const result = await fal.subscribe(models.fluxEdit as "fal-ai/flux-2-pro/edit", {
        input: {
          prompt,
          image_size: imageSize,
          safety_tolerance: safetyTolerance,
          enable_safety_checker: enableSafetyChecker,
          output_format: outputFormat,
          image_urls: imageUrls,
        },
        logs,
        onQueueUpdate: logs ? logQueue(models.fluxEdit) : undefined,
      });
      await downloadTo(firstImageUrl(result.data), outputPath);
    },
    maxRetries,
    onRetry,
  );
};

// --- OpenAI structured drafting -------------------------------------------

export const openAiJson = async <T>(
  prompt: string,
  schema: z.ZodType<T>,
  model = models.openAi,
): Promise<T> => {
  if (!openAiKey) {
    throw new Error("OPENAI_API_KEY is not set, so drafting is unavailable");
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openAiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: `${prompt}\n\nRespond with valid JSON only, no markdown fences.`,
        },
      ],
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI error: ${await response.text()}`);
  }

  const data = (await response.json()) as {
    choices: { message: { content: string | null } }[];
  };
  const content = data.choices[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI returned no content");
  }

  return schema.parse(JSON.parse(content));
};
