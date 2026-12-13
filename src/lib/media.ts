import type { ImagePickerAsset } from "expo-image-picker";
import { Image as RNImage } from "react-native";
import { createVideoThumbnail, Image as ImageCompressor, Video } from "react-native-compressor";

import type { Id } from "@convex/_generated/dataModel";

export const MAX_MEDIA = 10;
export const MAX_VIDEO_MS = 60_000;
const IMAGE_LONG_EDGE = 1080;

export type PickedMedia = {
  key: string;
  uri: string;
  kind: "image" | "video";
  width: number;
  height: number;
  durationMs?: number;
};

export type PreparedMedia = {
  uri: string;
  mime: string;
  kind: "image" | "video";
  width: number;
  height: number;
  durationMs?: number;
  thumb?: { uri: string; mime: string };
};

export function fromPickerAsset(asset: ImagePickerAsset): PickedMedia {
  return {
    key: asset.assetId ?? asset.uri,
    uri: asset.uri,
    kind: asset.type === "video" ? "video" : "image",
    width: asset.width,
    height: asset.height,
    durationMs: asset.duration ?? undefined,
  };
}

/** Too-long videos are rejected before any upload starts. */
export function validatePicked(item: PickedMedia): string | null {
  if (item.kind === "video" && (item.durationMs ?? 0) > MAX_VIDEO_MS + 500) {
    return "Videos can be up to 60 seconds long.";
  }
  return null;
}

const withScheme = (path: string) => (path.startsWith("file://") || path.includes("://") ? path : `file://${path}`);

function imageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) =>
    RNImage.getSize(uri, (width, height) => resolve({ width, height }), reject),
  );
}

/** Images: 1080px on the long edge, JPEG 80%. Videos: compressed on the device, plus a JPEG thumbnail. */
export async function prepareMedia(
  item: PickedMedia,
  onProgress?: (fraction: number) => void,
): Promise<PreparedMedia> {
  if (item.kind === "image") {
    const output = await ImageCompressor.compress(item.uri, {
      compressionMethod: "manual",
      maxWidth: IMAGE_LONG_EDGE,
      maxHeight: IMAGE_LONG_EDGE,
      quality: 0.8,
      output: "jpg",
    });
    const uri = withScheme(output);
    const size = await imageSize(uri).catch(() => ({ width: item.width, height: item.height }));
    return { uri, mime: "image/jpeg", kind: "image", ...size };
  }

  const output = await Video.compress(item.uri, { compressionMethod: "auto" }, (progress) =>
    onProgress?.(progress),
  );
  const uri = withScheme(output);
  const thumb = await createVideoThumbnail(uri);
  return {
    uri,
    mime: "video/mp4",
    kind: "video",
    width: thumb.width || item.width,
    height: thumb.height || item.height,
    durationMs: item.durationMs,
    thumb: { uri: withScheme(thumb.path), mime: thumb.mime || "image/jpeg" },
  };
}

/** POSTs one local file to a Convex upload URL and returns its storage id. */
export async function uploadFile(uploadUrl: string, uri: string, mime: string): Promise<Id<"_storage">> {
  const file = await fetch(uri);
  const body = await file.blob();
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": mime },
    body,
  });
  if (!response.ok) throw new Error(`Upload failed (${response.status})`);
  const { storageId } = (await response.json()) as { storageId: Id<"_storage"> };
  return storageId;
}
