/**
 * Smaller copies of a stored picture (growth go-live phase 06, 2026-12-20).
 *
 * Every product serves the shared public picture store at `/media/{id}.{ext}`, and the store answers `?w=480|960|1600`
 * with a WebP that wide (or the original when the picture is narrower). A picture from that store gets a `srcSet` so a
 * phone or a narrow column loads a small copy; any other address is drawn exactly as given.
 */
const STORED = /^(?:https?:\/\/[^/?#]+)?\/media\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i;
const WIDTHS = [480, 960, 1600];

export function storedMediaSizes(src: string, sizes: string): { srcSet?: string; sizes?: string } {
  const base = src.trim();
  if (!STORED.test(base)) return {};

  return { srcSet: WIDTHS.map((w) => `${base}?w=${w} ${w}w`).join(', '), sizes };
}
