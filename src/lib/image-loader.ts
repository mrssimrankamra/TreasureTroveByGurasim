'use client';

import { resizedUrl } from '@/lib/media';

/**
 * How every <Image> on the site gets its picture at the size it needs.
 *
 * Product photos live on Cloudinary, which can resize and compress a picture itself, so the browser is pointed straight at
 * Cloudinary with the width it needs. A 2 MB phone photo comes down to about 13 KB for a product card.
 *
 * This replaces the resizing built into the hosting platform (Vercel), which has a monthly allowance. Once that was used up it
 * refused to resize any picture it hadn't seen before (error 402 "payment required"), so newly added products showed broken photos.
 * It also keeps the amount of data Cloudinary sends out (bandwidth) small, which is what its free plan is measured on.
 */
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  // Cloudinary pictures are resized by Cloudinary; pictures in our own bucket are shown as they are (see media.ts).
  // The site's own pictures (logo, icons) are small and are used as they are.
  return resizedUrl(src, width);
}
