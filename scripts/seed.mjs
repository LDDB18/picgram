#!/usr/bin/env node
/**
 * Fills the dev Convex deployment with demo users, posts, follows, likes and comments.
 *
 *   node scripts/seed.mjs          # remove old seed data, upload images, seed again
 *   node scripts/seed.mjs --clear  # only remove seed data
 *
 * Uses the images in assets/mock. Your own account (any user who signed in) gets
 * followers, a full home feed, and likes/comments on your posts.
 * Uses the Convex CLI, so it targets the deployment in .env.local (CONVEX_DEPLOYMENT).
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(root, "node_modules", "convex", "bin", "main.js");
const imageDir = join(root, "assets", "mock");

function convexRun(fn, args = {}) {
  const out = execFileSync(process.execPath, [cli, "run", fn, JSON.stringify(args)], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    maxBuffer: 16 * 1024 * 1024,
  });
  const text = out.trim();
  return text ? JSON.parse(text) : null;
}

/** Reads width and height from a JPEG's start-of-frame marker. */
function jpegSize(buffer) {
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) throw new Error("Not a JPEG");
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  throw new Error("No JPEG frame found");
}

console.log("Removing previous seed data…");
console.log(convexRun("seed:clear"));
if (process.argv.includes("--clear")) process.exit(0);

const files = readdirSync(imageDir).filter((name) => name.endsWith(".jpg"));
console.log(`Uploading ${files.length} images…`);
const urls = convexRun("seed:uploadUrls", { count: files.length });

const images = [];
for (const [index, name] of files.entries()) {
  const bytes = readFileSync(join(imageDir, name));
  const response = await fetch(urls[index], {
    method: "POST",
    headers: { "Content-Type": "image/jpeg" },
    body: bytes,
  });
  if (!response.ok) throw new Error(`Upload of ${name} failed: ${response.status}`);
  const { storageId } = await response.json();
  images.push({ name, storageId, ...jpegSize(bytes) });
}

console.log("Creating users, posts, follows, likes and comments…");
console.log(convexRun("seed:run", { images }));
