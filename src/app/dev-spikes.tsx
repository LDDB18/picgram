// TEMPORARY (M0): measures on-device video compression. Delete after M0.
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { Video, getFileSize } from "react-native-compressor";

const MAX_DURATION_MS = 60_000;

function mb(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function DevSpikes() {
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const add = (line: string) => setLog((l) => [...l, line]);

  async function runVideoSpike() {
    setLog([]);
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      quality: 1,
    });
    if (picked.canceled) return;
    const asset = picked.assets[0];
    add(`Picked: ${asset.width}x${asset.height}, ${((asset.duration ?? 0) / 1000).toFixed(1)}s, ${asset.mimeType ?? "?"}`);
    if ((asset.duration ?? 0) > MAX_DURATION_MS) {
      add("Over 60s: this would be rejected in the real composer.");
    }

    setBusy(true);
    try {
      const before = Number(await getFileSize(asset.uri));
      add(`Original size: ${mb(before)}`);
      const started = Date.now();
      let lastPct = -1;
      const out = await Video.compress(
        asset.uri,
        { compressionMethod: "manual", maxSize: 1280 },
        (p) => {
          const pct = Math.floor(p * 100);
          if (pct % 25 === 0 && pct !== lastPct) {
            lastPct = pct;
            add(`…${pct}%`);
          }
        },
      );
      const after = Number(await getFileSize(out));
      add(`Compressed: ${mb(after)} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
      add(`Ratio: ${((after / before) * 100).toFixed(0)}% of original`);
    } catch (e) {
      add(`FAILED: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-3 p-6"
    >
      <Text className="text-lg font-semibold text-black dark:text-white">Video compression</Text>
      <Text className="text-neutral-500 dark:text-neutral-400">
        Pick a ~60s video. Target: under ~25 MB and under ~30s to compress.
      </Text>
      <Pressable
        disabled={busy}
        onPress={runVideoSpike}
        className="items-center rounded-full bg-black py-3 disabled:opacity-40 dark:bg-white"
      >
        <Text className="font-medium text-white dark:text-black">
          {busy ? "Compressing…" : "Pick & compress video"}
        </Text>
      </Pressable>
      {log.map((line, i) => (
        <Text key={i} className="font-mono text-sm text-black dark:text-white">
          {line}
        </Text>
      ))}
    </ScrollView>
  );
}
