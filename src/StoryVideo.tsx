import { AbsoluteFill, Sequence, staticFile } from "remotion";
import { Audio } from "@remotion/media";
import { ImageLayer } from "./components/ImageLayer";
import { OutroCard } from "./components/OutroCard";
import { StatCard } from "./components/StatCard";
import { Subtitle } from "./components/Subtitle";
import { TitleCard } from "./components/TitleCard";
import type { ResolvedScene, ResolvedStory } from "./lib/schema";

export type StoryVideoProps = {
  /** staticFile() URL of the story.json. calculateMetadata loads it. */
  storyUrl: string;
  /** Injected by calculateMetadata once the story has been read. */
  story?: ResolvedStory;
};

const Scene: React.FC<{
  story: ResolvedStory;
  scene: ResolvedScene;
  index: number;
}> = ({ story, scene, index }) => {
  const duration = scene.durationInFrames;
  const { accent, displayFont, textFont } = story.style;

  return (
    <AbsoluteFill name={`Scene ${index}`}>
      <ImageLayer
        slug={story.slug}
        images={scene.images}
        sceneDuration={duration}
        sceneIndex={index}
      />

      {/* Readability scrim under the subtitles, lighter through the middle */}
      <AbsoluteFill
        name="Scrim"
        style={{
          background:
            "linear-gradient(to top, rgba(4,6,10,0.88) 0%, rgba(4,6,10,0.25) 32%, rgba(4,6,10,0.05) 60%, rgba(4,6,10,0.35) 100%)",
        }}
      />
      <AbsoluteFill
        name="Vignette"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 48%, rgba(0,0,0,0.45) 100%)",
        }}
      />

      {index === 0 ? (
        <TitleCard
          eyebrow={story.title.eyebrow}
          headline={story.title.headline}
          subline={story.title.subline}
          sceneDuration={duration}
          accent={accent}
          displayFont={displayFont}
          textFont={textFont}
          narrow={Boolean(scene.stat)}
        />
      ) : null}

      {scene.stat ? (
        <StatCard
          stat={scene.stat}
          sceneDuration={duration}
          accent={accent}
          displayFont={displayFont}
          textFont={textFont}
        />
      ) : null}

      <Subtitle text={scene.narration} sceneDuration={duration} font={displayFont} />
    </AbsoluteFill>
  );
};

/**
 * One scene per voice file, laid out on a plain <Sequence> timeline. Scene
 * lengths come from the measured audio durations in story.json, so picture and
 * narration cannot drift.
 */
export const StoryVideo: React.FC<StoryVideoProps> = ({ story }) => {
  if (!story) {
    // Only reachable if calculateMetadata has not run yet.
    return <AbsoluteFill style={{ backgroundColor: "#04060A" }} />;
  }

  const starts: number[] = [];
  let cumulative = 0;
  for (const scene of story.scenes) {
    starts.push(cumulative);
    cumulative += scene.durationInFrames;
  }

  const narrationFrames = cumulative;
  const outro = story.outro;

  return (
    <AbsoluteFill name="Story" style={{ backgroundColor: story.style.background }}>
      {story.music ? (
        <Audio
          name="Music"
          src={staticFile(`${story.slug}/${story.music.file}`)}
          volume={story.music.volume}
          loop
        />
      ) : null}

      {story.scenes.map((scene, index) => (
        <Sequence
          key={scene.id}
          name={`Scene ${index}`}
          from={starts[index]}
          durationInFrames={scene.durationInFrames}
        >
          <Audio name={`Voice ${scene.id}`} src={staticFile(`${story.slug}/voice-${scene.id}.wav`)} />
          <Scene story={story} scene={scene} index={index} />
        </Sequence>
      ))}

      {outro ? (
        <Sequence name="Outro" from={narrationFrames} durationInFrames={outro.durationInFrames}>
          <OutroCard
            slug={story.slug}
            imageId={outro.imageId}
            headline={outro.headline}
            subline={outro.subline}
            duration={outro.durationInFrames}
            accent={story.style.accent}
            displayFont={story.style.displayFont}
            textFont={story.style.textFont}
          />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};

export default StoryVideo;
