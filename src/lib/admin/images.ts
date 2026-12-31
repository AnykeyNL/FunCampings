import "server-only";
import { createHash } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export type StoredImage = { url: string; width: number; height: number };

/**
 * Stores an uploaded photo. The file is never saved as sent: sharp decodes it, turns it
 * upright, scales it down to at most 2000 px wide and writes a fresh WebP (which also drops
 * location and camera data). Files go to UPLOADS_DIR and are served by nginx at /uploads/.
 */
export async function storeUpload(file: File, folder: "campings"): Promise<StoredImage | { error: string }> {
  const dir = process.env.UPLOADS_DIR;
  if (!dir) return { error: "Uploaden kan alleen op de server (UPLOADS_DIR is niet ingesteld)." };
  if (file.size > 20 * 1024 * 1024) return { error: "Het bestand is groter dan 20 MB." };
  if (!/^image\/(jpeg|png|webp|avif|gif|heic|heif)$/.test(file.type)) return { error: "Kies een jpg-, png-, webp-, avif- of heic-bestand." };
  try {
    const { data, info } = await sharp(Buffer.from(await file.arrayBuffer()), { animated: false, limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: 2000, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    const name = `${createHash("sha256").update(data).digest("hex").slice(0, 24)}.webp`;
    const target = path.join(/* turbopackIgnore: true */ dir, folder);
    await mkdir(target, { recursive: true });
    await writeFile(path.join(/* turbopackIgnore: true */ target, name), data);
    return { url: `/uploads/${folder}/${name}`, width: info.width, height: info.height };
  } catch {
    return { error: "Dit bestand kon niet als afbeelding worden gelezen." };
  }
}

/** Removes a stored photo file; only names this app could have written are accepted. */
export async function removeUpload(url: string) {
  const dir = process.env.UPLOADS_DIR;
  const m = url.match(/^\/uploads\/(campings)\/([a-f0-9]{24}\.webp)$/);
  if (!dir || !m) return;
  await unlink(path.join(/* turbopackIgnore: true */ dir, m[1], m[2])).catch(() => {});
}
