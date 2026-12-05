import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Gate caps: non-empty, at most 1 MiB, JPEG/PNG magic, byte-equal output — fail loudly otherwise.
const MAX_BYTES = 1_048_576;
const OUTPUT_PATH = "/output/entry.png";

function hasValidMagic(buf: Buffer): boolean {
  const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a;
  return isJpeg || isPng;
}

function assertGate(buf: Buffer, label: string): void {
  if (buf.length === 0) {
    throw new Error(`${label}: empty file`);
  }
  if (buf.length > MAX_BYTES) {
    throw new Error(`${label}: ${buf.length} bytes exceeds cap ${MAX_BYTES}`);
  }
  if (!hasValidMagic(buf)) {
    throw new Error(`${label}: invalid magic bytes (expected JPEG or PNG)`);
  }
}

async function main(): Promise<void> {
  const here = dirname(fileURLToPath(import.meta.url));
  const assetPath = join(here, "cat.jpg");

  const asset = await readFile(assetPath);
  assertGate(asset, "asset cat.jpg");

  await mkdir("/output", { recursive: true });
  await writeFile(OUTPUT_PATH, asset);

  const writtenStat = await stat(OUTPUT_PATH);
  if (writtenStat.size !== asset.length) {
    throw new Error(`output size ${writtenStat.size} != asset size ${asset.length}`);
  }

  const written = await readFile(OUTPUT_PATH);
  assertGate(written, "output entry.png");
  if (!written.equals(asset)) {
    throw new Error("output is not byte-equal to asset");
  }

  console.log(`wrote ${written.length} bytes to ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
