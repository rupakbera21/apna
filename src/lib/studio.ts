export const MAX_CLIP = 4_000_000;
export const clipTypes = [
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "video/mp4",
] as const;
export function clipKind(type: string, bytes: Uint8Array) {
  const tag = (start: number, size: number) =>
    String.fromCharCode(...bytes.slice(start, start + size));
  if (bytes.length < 44) return null;
  if (
    type === "video/mp4" &&
    tag(4, 4) === "ftyp" &&
    /^(isom|mp4[12]|avc1|iso[2-9]|M4V )$/.test(tag(8, 4))
  )
    return "video";
  if (
    type === "audio/mpeg" &&
    (tag(0, 3) === "ID3" || (bytes[0] === 255 && (bytes[1] & 0xe6) === 0xe2))
  )
    return "audio";
  if (
    (type === "audio/wav" || type === "audio/x-wav") &&
    tag(0, 4) === "RIFF" &&
    tag(8, 4) === "WAVE"
  )
    return "audio";
  return null;
}
