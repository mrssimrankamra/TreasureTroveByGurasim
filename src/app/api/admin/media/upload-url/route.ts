import { z } from 'zod';
import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/admin-session';
import { MEDIA_FOLDERS, isR2Enabled, presignUpload } from '@/lib/media-server';
import { mediaUrl } from '@/lib/media';

export const dynamic = 'force-dynamic';

// What may be uploaded: photos and videos. (SVG is not allowed: it can carry scripts.)
const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

const limitMb = (name: string, fallback: number) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const schema = z.union([
  // asks only where uploads go (R2 or Cloudinary), before the browser prepares the file
  z.object({ probe: z.literal(true) }),
  z.object({
    fileName: z.string().min(1).max(200),
    contentType: z.string(),
    size: z.number().int().positive(),
    folder: z.enum(MEDIA_FOLDERS),
  }),
]);

/** "Red Shirt (1).JPG" -> "red-shirt-1" */
function slugName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '');
  const slug = base
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return slug || 'file';
}

/**
 * Admin only. Gives the browser a short-lived address to upload one file straight to the R2 bucket (files never pass
 * through this server: Vercel accepts only about 4.5 MB per request). When uploads still go to Cloudinary it says so.
 */
export async function POST(request: Request) {
  try {
    if (!(await isAdminRequest())) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: 'Invalid upload request' }, { status: 400 });

    if (!isR2Enabled()) return NextResponse.json({ success: true, provider: 'cloudinary' });
    if ('probe' in parsed.data) return NextResponse.json({ success: true, provider: 'r2' });

    const { fileName, contentType, size, folder } = parsed.data;
    const ext = TYPES[contentType];
    if (!ext) {
      return NextResponse.json({ success: false, error: 'This file type is not allowed. Use JPEG, PNG, WebP, AVIF or GIF photos, or MP4, WebM or MOV videos.' }, { status: 400 });
    }
    const isVideo = contentType.startsWith('video/');
    const maxMb = isVideo ? limitMb('MEDIA_MAX_VIDEO_MB', 500) : limitMb('MEDIA_MAX_IMAGE_MB', 15);
    if (size > maxMb * 1024 * 1024) {
      return NextResponse.json({ success: false, error: `This file is ${(size / 1024 / 1024).toFixed(1)} MB. The maximum is ${maxMb} MB.` }, { status: 400 });
    }

    // folder/name-<8 random hex>.ext: a new name every time, so an edited picture is never served from an old cache
    const key = `${folder}/${slugName(fileName)}-${randomBytes(4).toString('hex')}.${ext}`;
    const { uploadUrl, headers } = await presignUpload({ key, contentType });

    return NextResponse.json({ success: true, provider: 'r2', uploadUrl, key, publicUrl: mediaUrl(key), headers });
  } catch (error) {
    console.error('Media upload-url error:', error);
    return NextResponse.json({ success: false, error: 'Could not prepare the upload' }, { status: 500 });
  }
}
