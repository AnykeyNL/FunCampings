import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

/** Serves uploaded images from UPLOADS_DIR. nginx did this before the site ran in a container. */
const TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".avif": "image/avif",
};

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const dir = process.env.UPLOADS_DIR;
  const { path } = await params;
  const type = TYPES[extname(path.at(-1) ?? "").toLowerCase()];
  if (!dir || !type) return new Response("Not found", { status: 404 });
  const root = resolve(dir);
  const file = resolve(root, ...path);
  if (!file.startsWith(root + sep)) return new Response("Not found", { status: 404 });
  const body = await readFile(file).catch(() => null);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=2592000",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
