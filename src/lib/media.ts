import { isCloudinaryUrl, resizeCloudinary } from '@/lib/cloudinary-url';

/**
 * The only place that knows where the store's photos and videos live.
 *
 * Photos are kept in the store's own Cloudflare R2 bucket and shown from MEDIA_PUBLIC_URL (for example
 * https://ttg-media.allorasolutions.in). Older pictures still on Cloudinary keep working until they are migrated
 * (scripts/migrate-media-urls.ts): such addresses are returned unchanged.
 *
 * This file is used by the browser too, so it only reads the public address. The bucket keys are in media-server.ts.
 */

// NEXT_PUBLIC_ is what the browser can read; the server can read either one
const rawBase = () => process.env.NEXT_PUBLIC_MEDIA_PUBLIC_URL || process.env.MEDIA_PUBLIC_URL || '';

/**
 * Public address of the media bucket, without a trailing slash ('' when not set).
 * A slip in the setting is corrected: "https:/host" or "https:host" (a missing slash) becomes "https://host", and a
 * missing "https://" is added. A saved address like "https:/host/a.jpg" would not load in any browser.
 */
export function mediaBase(): string {
  let base = rawBase().trim();
  if (!base) return '';
  base = /^https?:/i.test(base) ? base.replace(/^(https?):\/*/i, '$1://') : `https://${base.replace(/^\/+/, '')}`;
  return base.replace(/\/+$/, '');
}

/** True when the address points at our own bucket. */
export function isOurMedia(url: string | null | undefined): boolean {
  const base = mediaBase();
  return !!url && !!base && (url === base || url.startsWith(base + '/'));
}

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

/**
 * A public address for a bare path ("products/red-shirt-a1b2c3d4.jpg"), a full address in our bucket, or an old
 * Cloudinary address. Full addresses (ours, Cloudinary or anything else) are returned as they are.
 */
export function mediaUrl(pathOrUrl: string | null | undefined): string {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = mediaBase();
  return base ? `${base}/${encodePath(pathOrUrl.replace(/^\/+/, ''))}` : pathOrUrl;
}

/** The bucket key for an address in our bucket (the reverse of mediaUrl), or null for anything else. */
export function keyFromUrl(url: string | null | undefined): string | null {
  if (!url || !isOurMedia(url)) return null;
  const rest = url.slice(mediaBase().length).replace(/^\/+/, '').split(/[?#]/)[0];
  if (!rest) return null;
  try {
    return rest.split('/').map(decodeURIComponent).join('/');
  } catch {
    return null;
  }
}

/**
 * The address to load a picture at a given width.
 *  - Cloudinary pictures are resized by Cloudinary (see cloudinary-url.ts).
 *  - Pictures in our bucket are shown as they are. R2 does not resize. If Cloudflare "Image Transformations" is switched
 *    on for the media domain, set NEXT_PUBLIC_MEDIA_RESIZE=cloudflare and they are resized on the fly (small copies for
 *    phones) instead.
 */
export function resizedUrl(src: string, width: number): string {
  if (isCloudinaryUrl(src)) return resizeCloudinary(src, width);
  if (process.env.NEXT_PUBLIC_MEDIA_RESIZE === 'cloudflare' && isOurMedia(src)) {
    const w = Math.min(Math.max(1, Math.round(width)), 1200);
    const quality = w <= 640 ? 70 : 80;
    const path = src.slice(mediaBase().length).replace(/^\/+/, '');
    return `${mediaBase()}/cdn-cgi/image/width=${w},quality=${quality},format=auto/${path}`;
  }
  return src;
}
