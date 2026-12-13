import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useRotationGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { OverlayContent } from "@/components/story/overlay-content";
import { filterCss, STORY_BASE_WIDTH, type StoryOverlay } from "@/lib/story";

type MediaProps = {
  uri: string | null;
  kind: "image" | "video";
  filter: string;
  /** Videos play only while true (viewer pause, off-screen slides). */
  playing?: boolean;
  muted?: boolean;
  onVideoEnd?: () => void;
};

/** The photo or video filling the frame, with the slide's filter applied. */
export function StoryMedia({ uri, kind, filter, playing = true, muted = true, onVideoEnd }: MediaProps) {
  const css = filterCss(filter);
  return (
    <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, filter: css }}>
      {kind === "video" && uri ? (
        <StoryVideo uri={uri} playing={playing} muted={muted} onEnd={onVideoEnd} />
      ) : (
        <Image source={uri ? { uri } : null} contentFit="cover" style={{ flex: 1 }} transition={120} />
      )}
    </View>
  );
}

function StoryVideo({ uri, playing, muted, onEnd }: { uri: string; playing: boolean; muted: boolean; onEnd?: () => void }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = !onEnd;
    instance.muted = muted;
  });
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);
  useEffect(() => {
    setMuted(player, muted);
  }, [player, muted]);
  useEffect(() => {
    if (!onEnd) return;
    const subscription = player.addListener("playToEnd", onEnd);
    return () => subscription.remove();
  }, [player, onEnd]);
  return <VideoView player={player} contentFit="cover" nativeControls={false} style={{ flex: 1 }} />;
}

function setMuted(player: ReturnType<typeof useVideoPlayer>, muted: boolean) {
  player.muted = muted;
}

/** An overlay drawn where the author left it. Used by the viewer. */
export function PlacedOverlay({ overlay, frameWidth, frameHeight }: { overlay: StoryOverlay; frameWidth: number; frameHeight: number }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const k = frameWidth / STORY_BASE_WIDTH;
  return (
    <View
      pointerEvents="none"
      onLayout={(event) => setSize(event.nativeEvent.layout)}
      style={{
        position: "absolute",
        left: overlay.x * frameWidth - (size?.width ?? 0) / 2,
        top: overlay.y * frameHeight - (size?.height ?? 0) / 2,
        opacity: size ? 1 : 0,
        transform: [{ rotate: `${overlay.rotation}deg` }, { scale: overlay.scale * k }],
      }}
    >
      <OverlayContent overlay={overlay} />
    </View>
  );
}

type DraggableOverlayProps = {
  overlay: StoryOverlay;
  frameWidth: number;
  frameHeight: number;
  onChange: (overlay: StoryOverlay) => void;
  onPress: (overlay: StoryOverlay) => void;
  onDragStateChange?: (dragging: boolean) => void;
};

/** An overlay the author can drag, pinch, rotate and tap to edit. */
export function DraggableOverlay({ overlay, frameWidth, frameHeight, onChange, onPress, onDragStateChange }: DraggableOverlayProps) {
  const k = frameWidth / STORY_BASE_WIDTH;
  const posX = useSharedValue(overlay.x * frameWidth);
  const posY = useSharedValue(overlay.y * frameHeight);
  const scale = useSharedValue(overlay.scale);
  const rotation = useSharedValue(overlay.rotation);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const start = useSharedValue({ x: 0, y: 0, scale: 1, rotation: 0 });

  // Keep in step when the overlay changes from outside (edited text, a new frame size).
  useEffect(() => {
    posX.set(overlay.x * frameWidth);
    posY.set(overlay.y * frameHeight);
    scale.set(overlay.scale);
    rotation.set(overlay.rotation);
  }, [overlay.x, overlay.y, overlay.scale, overlay.rotation, frameWidth, frameHeight, posX, posY, scale, rotation]);

  const commit = (x: number, y: number, nextScale: number, nextRotation: number) =>
    onChange({
      ...overlay,
      x: Math.min(Math.max(x / frameWidth, 0), 1),
      y: Math.min(Math.max(y / frameHeight, 0), 1),
      scale: Math.min(Math.max(nextScale, 0.3), 5),
      rotation: nextRotation,
    });

  const begin = () => {
    "worklet";
    start.set({ x: posX.get(), y: posY.get(), scale: scale.get(), rotation: rotation.get() });
  };
  const end = () => {
    "worklet";
    scheduleOnRN(commit, posX.get(), posY.get(), scale.get(), rotation.get());
  };

  const pan = usePanGesture({
    minDistance: 4,
    onActivate: () => {
      "worklet";
      begin();
      if (onDragStateChange) scheduleOnRN(onDragStateChange, true);
    },
    onUpdate: (event) => {
      "worklet";
      posX.set(start.get().x + event.translationX);
      posY.set(start.get().y + event.translationY);
    },
    onDeactivate: () => {
      "worklet";
      end();
      if (onDragStateChange) scheduleOnRN(onDragStateChange, false);
    },
  });
  const pinch = usePinchGesture({
    onActivate: () => {
      "worklet";
      start.set({ ...start.get(), scale: scale.get() });
    },
    onUpdate: (event) => {
      "worklet";
      scale.set(start.get().scale * event.scale);
    },
    onDeactivate: end,
  });
  const rotate = useRotationGesture({
    onActivate: () => {
      "worklet";
      start.set({ ...start.get(), rotation: rotation.get() });
    },
    onUpdate: (event) => {
      "worklet";
      rotation.set(start.get().rotation + (event.rotation * 180) / Math.PI);
    },
    onDeactivate: end,
  });
  const tap = useTapGesture({
    onActivate: () => {
      "worklet";
      scheduleOnRN(onPress, overlay);
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, rotate, tap);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: width.get() > 0 ? 1 : 0,
    transform: [
      { translateX: posX.get() - width.get() / 2 },
      { translateY: posY.get() - height.get() / 2 },
      { rotate: `${rotation.get()}deg` },
      { scale: scale.get() * k },
    ],
  }));

  const onLayout = (event: LayoutChangeEvent) => {
    width.set(event.nativeEvent.layout.width);
    height.set(event.nativeEvent.layout.height);
  };

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View onLayout={onLayout} style={[{ position: "absolute", left: 0, top: 0 }, animatedStyle]}>
        <OverlayContent overlay={overlay} />
      </Animated.View>
    </GestureDetector>
  );
}
