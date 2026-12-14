import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useSyncExternalStore } from "react";
import { Pressable, View } from "react-native";

import { Icon } from "@/components/icon";

// Feed videos start muted; turning sound on applies to every post video until the app restarts.
let soundOn = false;
const listeners = new Set<() => void>();
function setSoundOn(value: boolean) {
  soundOn = value;
  listeners.forEach((listener) => listener());
}
function useSoundOn() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => soundOn,
  );
}

function applyMuted(player: ReturnType<typeof useVideoPlayer>, muted: boolean) {
  player.muted = muted;
}

/** Looping video with native controls and a sound toggle. Mount it only for the visible carousel item. */
export function InlineVideo({ url, width, height }: { url: string; width: number; height: number }) {
  const sound = useSoundOn();
  const player = useVideoPlayer(url, (instance) => {
    instance.muted = !soundOn;
    instance.loop = true;
    instance.play();
  });

  useEffect(() => {
    applyMuted(player, !sound);
  }, [player, sound]);

  return (
    <View style={{ width, height }}>
      <VideoView
        player={player}
        nativeControls
        contentFit="cover"
        style={{ width, height, backgroundColor: "#000" }}
      />
      <Pressable
        onPress={() => setSoundOn(!sound)}
        accessibilityRole="button"
        accessibilityLabel={sound ? "Mute video" : "Turn on sound"}
        hitSlop={10}
        style={{
          position: "absolute",
          right: 12,
          top: 12,
          width: 32,
          height: 32,
          borderRadius: 16,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "rgba(10,16,45,0.6)",
        }}
      >
        <Icon name={sound ? "volume" : "volume-x"} size={16} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}
