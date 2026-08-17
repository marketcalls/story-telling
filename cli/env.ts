import * as path from "path";
import * as fs from "fs";
import * as dotenv from "dotenv";

/**
 * Loads .env from the project root, then from the parent folder as a fallback,
 * so one shared .env can serve several projects side by side.
 *
 * Both SARVAM_API_KEY and SARVAM_KEY are accepted.
 */
export const loadEnv = () => {
  const projectRoot = path.join(__dirname, "..");
  const candidates = [
    path.join(projectRoot, ".env"),
    path.join(projectRoot, "..", ".env"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      dotenv.config({ path: candidate, quiet: true });
    }
  }

  return {
    projectRoot,
    sarvamKey: process.env.SARVAM_API_KEY ?? process.env.SARVAM_KEY ?? null,
    falKey: process.env.FAL_KEY ?? null,
    openAiKey: process.env.OPENAI_API_KEY ?? null,
    // Models and provider settings live in .env so a provider or model can be
    // swapped without touching code. story.json wins over the defaults here.
    models: {
      openAi: process.env.OPENAI_MODEL ?? "gpt-4.1",
      sarvam: process.env.SARVAM_MODEL ?? "bulbul:v3",
      fluxText: process.env.FLUX_TEXT_MODEL ?? "fal-ai/flux-2-pro",
      fluxEdit: process.env.FLUX_EDIT_MODEL ?? "fal-ai/flux-2-pro/edit",
      fluxSafetyTolerance: (process.env.FLUX_SAFETY_TOLERANCE ?? "2") as
        | "1"
        | "2"
        | "3"
        | "4"
        | "5",
      fluxOutputFormat: (process.env.FLUX_OUTPUT_FORMAT ?? "jpeg") as "jpeg" | "png",
    },
    /** Fallbacks used only when story.json leaves the field out. */
    voiceDefaults: {
      speaker: process.env.SARVAM_SPEAKER ?? "shubh",
      languageCode: process.env.SARVAM_LANGUAGE ?? "en-IN",
    },
    checkedPaths: candidates,
  };
};

export const requireKey = (
  value: string | null,
  name: string,
  checkedPaths: string[],
): string => {
  if (!value) {
    console.error(`${name} is required. Checked: ${checkedPaths.join(", ")}`);
    process.exit(1);
  }
  return value;
};
