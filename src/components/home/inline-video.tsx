import { useVideoPlayer, VideoView } from "expo-video";

/** Muted, looping video with native controls. Mount it only for the visible carousel item. */
export function InlineVideo({ url, width, height }: { url: string; width: number; height: number }) {
  const player = useVideoPlayer(url, (instance) => {
    instance.muted = true;
    instance.loop = true;
    instance.play();
  });
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="cover"
      style={{ width, height, backgroundColor: "#000" }}
    />
  );
}
