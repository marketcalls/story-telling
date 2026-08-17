# story-telling

Give it a context. Get a narrated story video.

Script, Sarvam AI voiceover, FLUX 2 artwork and a Remotion render, all driven by
one `story.json`. Landscape for YouTube, vertical for Reels and Shorts. No bun,
no ffmpeg.

Ships four skills for **40+ AI coding agents** via
[skills.sh](https://github.com/vercel-labs/skills), including Claude Code,
Cursor, Codex, OpenCode, Cline, Windsurf, GitHub Copilot and Gemini CLI.

```
context  ->  story.json  ->  voices + images + measured durations  ->  mp4
```

## Quick install

Three steps: install the skill, describe the video, get an mp4.

**1. Install**

```bash
# GitHub shorthand
npx skills add marketcalls/story-telling

# Full GitHub URL
npx skills add https://github.com/marketcalls/story-telling
```

[npx skills](https://github.com/vercel-labs/skills) auto-detects your agent and
writes to the right directory.

**2. Ask your agent**

```
Make me a sixty second cartoon explainer from this article: ./article.md
```

```
Turn my notes into a thirty second vertical reel for Instagram, female voice
```

On the first run the agent notices the pipeline is not there yet, fetches it
with `npx degit marketcalls/story-telling`, installs dependencies, creates
`.env` and asks for your two keys. After that it writes the script, shows it to
you for approval, then generates the voiceover and artwork.

**3. Get the video**

```
out/<your-slug>.mp4
```

You need two keys before it can generate: `SARVAM_API_KEY` from
[sarvam.ai](https://sarvam.ai) for narration and `FAL_KEY` from
[fal.ai](https://fal.ai) for images. `OPENAI_API_KEY` is optional and only used
if you want the script auto-drafted instead of written by the agent.

### Other install options

Install a specific skill only:

```bash
npx skills add marketcalls/story-telling -s story-telling
npx skills add marketcalls/story-telling -s story-setup
npx skills add marketcalls/story-telling -s story-new
npx skills add marketcalls/story-telling -s story-render
```

List available skills before installing, or install globally across all
projects:

```bash
npx skills add marketcalls/story-telling -l
npx skills add marketcalls/story-telling -g
```

Prefer to start from the repo instead, and get the working example with it:

```bash
git clone https://github.com/marketcalls/story-telling
cd story-telling && npm install
cp .env.example .env
```

### Supported AI coding agents

Skills install through [skills.sh](https://github.com/vercel-labs/skills), which
supports 40+ agents. Each reads from its own directory:

| Agent | Skills directory |
|---|---|
| Claude Code | `.claude/skills/` |
| Cursor | `.agents/skills/` |
| Codex | `.agents/skills/` |
| OpenCode | `.agents/skills/` |
| Cline | `.agents/skills/` |
| Windsurf | `.agents/skills/` |
| GitHub Copilot | `.agents/skills/` |
| Gemini CLI | `.agents/skills/` |
| Roo Code | `.agents/skills/` |
| + 30 more | Auto-detected by `npx skills` |

## Quick start

```bash
npm install
cp .env.example .env          # fill in SARVAM_API_KEY and FAL_KEY

npm run story -- --slug big-bull --context ./article.md --seconds 60 --render
```

`--context` takes a file path or the text itself. Drafting uses
`OPENAI_API_KEY`; writing `public/<slug>/story.json` by hand skips it and gives
better control over the facts.

Step by step instead:

```bash
npm run draft    -- --slug big-bull --context ./article.md   # optional
npm run generate -- --slug big-bull                          # voices + images
npm run studio                                               # preview
npx remotion render BigBull out/big-bull.mp4 --codec h264
```

## How it works

`story.json` holds the script, image prompts, voice, style and stat cards.
`npm run generate` creates every asset, measures each voice file with
`@remotion/media-parser`, and writes `durationInFrames` back into the file. At
render time `calculateMetadata` reads it and sets the composition size, fps and
duration. Scene length always equals audio length, so picture and narration
cannot drift, and nothing is hardcoded in a component.

Any folder under `public/` containing a `story.json` becomes a composition
automatically, named after the slug in PascalCase.

The generator skips assets already on disk. Changing one line of narration
costs one Sarvam call, not a full rerun.

## What you get

- **Narration** from Sarvam `bulbul:v3`: 37 voices, 11 Indian languages, WAV
  played directly by Remotion with no conversion step
- **Artwork** from FLUX 2 on fal.ai: text to image, plus `flux-2-pro/edit` to
  restyle a reference photo you own so the same face carries the whole story
- **Both orientations** from one component: 1920x1080 and 1080x1920, with the
  safe areas, type scale, subtitle grouping and stat card position adapting
- **Burnt-in subtitles**, Ken Burns cross fades, title card, stat cards and a
  silent outro card
- **Every model in `.env`**: swap `fal-ai/flux-2-pro` for `flux-2-max` or
  `flux-2/flash`, or `bulbul:v3` for `bulbul:v2`, without touching code

## Configuration

`.env` holds the keys and every model id. `.env.example` documents the full
catalog for each provider.

| Variable | Default | Purpose |
|---|---|---|
| `SARVAM_API_KEY` | | Narration. `SARVAM_KEY` also accepted |
| `FAL_KEY` | | Images |
| `OPENAI_API_KEY` | | Optional, drafting only |
| `SARVAM_MODEL` | `bulbul:v3` | or `bulbul:v2` |
| `SARVAM_SPEAKER` | `shubh` | Default voice |
| `SARVAM_LANGUAGE` | `en-IN` | 11 Indian languages |
| `FLUX_TEXT_MODEL` | `fal-ai/flux-2-pro` | max, pro, base, flex, turbo, flash, klein |
| `FLUX_EDIT_MODEL` | `fal-ai/flux-2-pro/edit` | Pair with the text model |
| `FLUX_SAFETY_TOLERANCE` | `2` | 1 strictest to 5 most permissive |
| `FLUX_OUTPUT_FORMAT` | `jpeg` | or `png` |
| `OPENAI_MODEL` | `gpt-4.1` | Any model with JSON mode |

A `.env` in the parent folder is also read, so one shared key file can serve
several projects. `story.json` overrides these defaults per video.

## The skills

`.claude/` ships four Claude Code skills. Point Claude Code at this repo and ask
for a video.

| Skill | Use for |
|---|---|
| `story-telling` | The expert hub: rules, templates, everything below |
| `story-setup` | First run: Node check, install, `.env`, key verification |
| `story-new` | Context to finished video, with a script review step |
| `story-render` | Change one line, one image, the voice or the orientation |

Nine rule files cover the schema, narration craft, the full voice and language
catalog, image prompting, the model catalog, story formats, Remotion best
practices, workflow and fourteen documented pitfalls. Six schema-validated
story templates live in
`.claude/skills/story-telling/rules/assets/`: biography, explainer, vertical
short, listicle, news and myth-buster.

## Layout

```
.env                  keys and model ids
cli/                  env, service, draft, generate, story
src/Root.tsx          story discovery and calculateMetadata
src/StoryVideo.tsx    scene timeline, audio, outro
src/components/       ImageLayer, Subtitle, StatCard, TitleCard, OutroCard
src/lib/              schema (zod), layout, fonts
public/<slug>/        story.json, voice-N.wav, image-N.jpg
out/                  rendered mp4
```

## Example

`public/jhunjhunwala/story.json` is a complete 6 scene, 58.7 second landscape
story with cartoon art, two reference photos restyled through
`flux-2-pro/edit`, stat cards and an outro. Generated media is gitignored, so
rebuild it with:

```bash
npm run generate -- --slug jhunjhunwala
```

It expects two reference photos at the paths in `references`. Point them at your
own images, or drop the `reference` fields to make those frames text to image.

## Cost and timing

| Step | Time | Notes |
|---|---|---|
| draft | 10 to 30s | one OpenAI call, optional |
| voices | about 5s per scene | Sarvam, cheap |
| images | 20 to 60s each | the bulk of the cost |
| render | 2 to 4 min for 60s at 1080p | local, CPU bound |

Everything is resumable. To iterate on art cheaply, set
`FLUX_TEXT_MODEL=fal-ai/flux-2/flash`, tune the prompts, then switch back.

## Requirements

Node 20 or newer. All `@remotion/*` packages must stay on one version with the
matching `mediabunny`; check with `npx remotion versions`. A mixed install fails
at bundling with `export 'Logging' was not found in 'mediabunny'`.

## Notes on responsible use

Do not generate a likeness of a real person without their consent, and do not
put a real person's name in an image prompt. The reference photo path exists so
you can work from images you own or are licensed to use. Keep every factual
claim traceable to your source, and keep the source and date in the narration.

## License

MIT. See [LICENSE](LICENSE).
