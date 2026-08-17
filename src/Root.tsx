import { Composition, getStaticFiles, staticFile } from "remotion";
import type { CalculateMetadataFunction } from "remotion";
import { StoryVideo, type StoryVideoProps } from "./StoryVideo";
import { DIMENSIONS, isResolved, storySchema, totalFrames } from "./lib/schema";

/**
 * Every folder in public/ that contains a story.json becomes a composition.
 * Drop in a new story, and it appears in the Studio without touching this file.
 *
 * Duration and dimensions come from the story itself through calculateMetadata:
 * the scene frame counts were measured from the generated audio, so the video
 * can never drift out of sync with the narration.
 */
const calculateMetadata: CalculateMetadataFunction<StoryVideoProps> = async ({
  props,
  abortSignal,
}) => {
  const response = await fetch(props.storyUrl, { signal: abortSignal });
  if (!response.ok) {
    throw new Error(`Could not load ${props.storyUrl} (${response.status})`);
  }

  const story = storySchema.parse(await response.json());

  if (!isResolved(story)) {
    throw new Error(
      `Story "${story.slug}" has scenes without a durationInFrames. ` +
        `Run: npm run generate -- --slug ${story.slug}`,
    );
  }

  const { width, height } = DIMENSIONS[story.orientation];

  return {
    width,
    height,
    fps: story.fps,
    durationInFrames: totalFrames(story),
    defaultOutName: story.slug,
    props: { ...props, story },
  };
};

const findStorySlugs = (): string[] =>
  getStaticFiles()
    .filter((file) => file.name.endsWith("/story.json"))
    .map((file) => file.name.split("/")[0])
    .filter((slug, index, all) => all.indexOf(slug) === index)
    .sort();

const toCompositionId = (slug: string): string =>
  slug
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

export const RemotionRoot: React.FC = () => {
  const slugs = findStorySlugs();

  return (
    <>
      {slugs.map((slug) => (
        <Composition
          key={slug}
          id={toCompositionId(slug)}
          component={StoryVideo}
          // Placeholders. calculateMetadata replaces all of these from story.json.
          durationInFrames={300}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ storyUrl: staticFile(`${slug}/story.json`) }}
          calculateMetadata={calculateMetadata}
        />
      ))}
    </>
  );
};
