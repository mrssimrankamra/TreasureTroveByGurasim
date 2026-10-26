'use client';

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
  const marker = '/image/upload/';
  if (src.startsWith('https://res.cloudinary.com/') && src.includes(marker)) {
    const at = src.indexOf(marker) + marker.length;
    // f_auto: the best format the browser supports (WebP/AVIF), q_auto: smart compression, c_limit: never enlarge
    return `${src.slice(0, at)}f_auto,q_auto,c_limit,w_${width}/${src.slice(at)}`;
  }
  // The site's own pictures (logo, icons) are small and are used as they are
  return src;
}
