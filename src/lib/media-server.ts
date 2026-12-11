import { Prisma } from '@prisma/client';
import { S3Client, PutObjectCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import prisma from '@/lib/db';
import { isOurMedia, keyFromUrl, mediaBase } from '@/lib/media';

/**
 * Server-only: the store's Cloudflare R2 bucket. The keys never leave the server (never use a NEXT_PUBLIC_ name for them).
 *
 *   MEDIA_PROVIDER           "r2" to use R2; anything else (or unset) keeps uploads going to Cloudinary
 *   MEDIA_R2_ACCOUNT_ID, MEDIA_R2_ACCESS_KEY_ID, MEDIA_R2_SECRET_ACCESS_KEY, MEDIA_R2_BUCKET
 *   MEDIA_PUBLIC_URL         the address the bucket is shown at
 */

export const MEDIA_FOLDERS = ['products', 'banners', 'categories', 'gifts', 'testimonials', 'blog'] as const;
export type MediaFolder = (typeof MEDIA_FOLDERS)[number];

const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const UPLOAD_VALID_SECONDS = 10 * 60;

/** True when uploads should go to R2: it is switched on and fully configured. */
export function isR2Enabled(): boolean {
  return (
    process.env.MEDIA_PROVIDER === 'r2' &&
    !!process.env.MEDIA_R2_ACCOUNT_ID &&
    !!process.env.MEDIA_R2_ACCESS_KEY_ID &&
    !!process.env.MEDIA_R2_SECRET_ACCESS_KEY &&
    !!process.env.MEDIA_R2_BUCKET &&
    !!mediaBase()
  );
}

let client: S3Client | null = null;
function r2(): S3Client {
  if (!client) {
    client = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.MEDIA_R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      // Newer SDK versions add a checksum of the (empty, at signing time) body to the signed address, which makes R2 reject the real upload
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: process.env.MEDIA_R2_ACCESS_KEY_ID as string,
        secretAccessKey: process.env.MEDIA_R2_SECRET_ACCESS_KEY as string,
      },
    });
  }
  return client;
}

/** A short-lived address the browser can PUT one file to, straight into the bucket. */
export async function presignUpload({ key, contentType }: { key: string; contentType: string }) {
  const command = new PutObjectCommand({
    Bucket: process.env.MEDIA_R2_BUCKET,
    Key: key,
    ContentType: contentType,
    CacheControl: CACHE_CONTROL,
  });
  // The content type and cache header are part of the signature, so the browser can send only what the server chose
  const uploadUrl = await getSignedUrl(r2(), command, {
    expiresIn: UPLOAD_VALID_SECONDS,
    signableHeaders: new Set(['content-type', 'cache-control']),
    unhoistableHeaders: new Set(['cache-control']),
  });
  return { uploadUrl, headers: { 'Content-Type': contentType, 'Cache-Control': CACHE_CONTROL } };
}

/** Removes files from the bucket (up to 1,000 at a time). */
export async function deleteMedia(keys: string | string[]): Promise<void> {
  const list = (Array.isArray(keys) ? keys : [keys]).filter(Boolean);
  for (let i = 0; i < list.length; i += 1000) {
    await r2().send(
      new DeleteObjectsCommand({
        Bucket: process.env.MEDIA_R2_BUCKET,
        Delete: { Objects: list.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true },
      })
    );
  }
}

/** Every address in our bucket found anywhere inside a value (a text, a list or JSON). */
export function extractMediaUrls(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof value === 'string') {
    const base = mediaBase();
    if (base && value.includes(base)) {
      const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      for (const m of value.matchAll(new RegExp(`${escaped}/[^\\s"'\\\\)<>]+`, 'g'))) out.add(m[0]);
    }
  } else if (Array.isArray(value)) {
    value.forEach((v) => extractMediaUrls(v, out));
  } else if (value && typeof value === 'object') {
    Object.values(value as Record<string, unknown>).forEach((v) => extractMediaUrls(v, out));
  }
  return out;
}

/** True when the address is still used by any row of any table (orders and the vault keep their own copy of a photo). */
export async function isStillUsed(url: string): Promise<boolean> {
  const parts: string[] = [];
  for (const model of Prisma.dmmf.datamodel.models) {
    const table = (model.dbName ?? model.name).replace(/"/g, '""');
    for (const f of model.fields) {
      if (f.kind !== 'scalar' || !['String', 'Json'].includes(f.type)) continue;
      parts.push(`SELECT 1 FROM "${table}" WHERE position($1 in "${f.name.replace(/"/g, '""')}"::text) > 0`);
    }
  }
  if (parts.length === 0) return true; // can't tell: keep the file
  const rows = await prisma.$queryRawUnsafe<unknown[]>(`${parts.join(' UNION ALL ')} LIMIT 1`, url);
  return rows.length > 0;
}

/**
 * After a photo is replaced or removed in admin: delete it from the bucket, unless something still shows it
 * (a past order, someone's vault, another product). Only our own files are ever deleted, never Cloudinary ones.
 * It must never fail the admin action, so errors are only logged.
 */
export async function deleteRemovedMedia(before: unknown, after: unknown): Promise<void> {
  try {
    if (!isR2Enabled()) return;
    const kept = extractMediaUrls(after);
    const removed = [...extractMediaUrls(before)].filter((u) => !kept.has(u) && isOurMedia(u));
    const keys: string[] = [];
    for (const url of removed) {
      if (await isStillUsed(url)) continue;
      const key = keyFromUrl(url);
      if (key) keys.push(key);
    }
    if (keys.length > 0) await deleteMedia(keys);
  } catch (error) {
    console.error('Could not delete removed media:', error);
  }
}
