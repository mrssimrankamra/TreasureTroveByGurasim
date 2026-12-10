/**
 * A Cloudinary picture address with a size and compression added, so the browser downloads a small copy instead of the
 * original. Used for the <Image> loader and for pictures drawn as CSS backgrounds (which next/image does not handle).
 *
 * Every different width is one more copy Cloudinary has to make (and count), so only a few widths are used, and
 * small pictures are compressed harder.
 */
const MARKER = '/image/upload/';

export function isCloudinaryUrl(src: string): boolean {
  return src.startsWith('https://res.cloudinary.com/') && src.includes(MARKER);
}

/** Widest picture ever requested: phone and laptop screens never show more detail than this. */
export const MAX_IMAGE_WIDTH = 1200;

export function resizeCloudinary(src: string, width: number): string {
  if (!isCloudinaryUrl(src)) return src;
  const w = Math.min(Math.max(1, Math.round(width)), MAX_IMAGE_WIDTH);
  // thumbnails: "eco" compression (about a third smaller, not visible at that size); big pictures: normal automatic quality
  const quality = w <= 640 ? 'q_auto:eco' : 'q_auto';
  const at = src.indexOf(MARKER) + MARKER.length;
  // f_auto: the best format the browser supports, c_limit: never enlarge
  return `${src.slice(0, at)}f_auto,${quality},c_limit,w_${w}/${src.slice(at)}`;
}
