# Media migration: Cloudinary to the store's own R2 bucket

Photos now live in a Cloudflare R2 bucket and are shown from `https://ttg-media.allorasolutions.in`.
Cloudinary stays as a fallback and is not touched.

## What changed

- **`src/lib/media.ts`** is the one place that knows where media lives: `mediaUrl`, `isOurMedia`, `keyFromUrl` and
  `resizedUrl`. Old Cloudinary addresses are returned unchanged, so nothing breaks while the switch is made.
- **`src/lib/media-server.ts`** (server only) holds the R2 client: signed upload addresses, deleting files, and the check
  that a photo is no longer used before it is deleted.
- **Uploads** (`src/lib/upload-image.ts`): the admin's browser asks `POST /api/admin/media/upload-url` (admin only) for a
  10-minute signed address and sends the photo **straight to R2**. It never passes through the server (Vercel accepts only
  about 4.5 MB per request).
  - Files are named `folder/name-<8 random hex>.ext`, so an edited photo is never served from an old cache.
  - Allowed: JPEG, PNG, WebP, AVIF, GIF, and MP4, WebM, MOV. Limits: 15 MB for images, 500 MB for videos
    (`MEDIA_MAX_IMAGE_MB`, `MEDIA_MAX_VIDEO_MB`). SVG is not allowed.
  - The browser first shrinks a JPEG, PNG or WebP photo to at most 1600 px and saves it as WebP (about 100–250 KB), because R2 does
    not resize pictures. HEIC photos are not supported (Cloudinary used to convert them).
  - Folders are a fixed list: `products`, `banners`, `categories`, `gifts`, `testimonials`, `blog`.
- **Deleting**: when a photo is removed or replaced on a product, category, homepage banner or testimonial list, or gift,
  it is deleted from the bucket after the change is saved. It is **kept if anything else still shows it** (a past order,
  a customer's vault, another product), and Cloudinary files are never deleted. Failures are only logged.
- **`scripts/migrate-media-urls.ts`** rewrites the stored Cloudinary addresses (below).
- `next.config.ts` allows the media host; `.env.example` lists the new variables.

## Environment variables (Vercel: Production and Preview, then redeploy)

| Variable | Value |
|---|---|
| `MEDIA_PROVIDER` | `r2` (anything else, or unset, keeps uploads on Cloudinary) |
| `MEDIA_R2_ACCOUNT_ID` | Cloudflare account ID |
| `MEDIA_R2_ACCESS_KEY_ID` | token limited to this bucket (Sensitive) |
| `MEDIA_R2_SECRET_ACCESS_KEY` | (Sensitive) |
| `MEDIA_R2_BUCKET` | the bucket name |
| `MEDIA_PUBLIC_URL` | `https://ttg-media.allorasolutions.in` (no trailing slash) |
| `NEXT_PUBLIC_MEDIA_PUBLIC_URL` | the same address. The browser needs it; it is not secret |
| `NEXT_PUBLIC_MEDIA_RESIZE` | optional, see "Picture sizes" |

The bucket's CORS policy must allow `PUT`, `GET`, `HEAD` from the store's addresses, with the headers `Content-Type` and
`Cache-Control`, or uploads from admin fail in the browser.

## Rewriting the stored addresses

The list comes from the backup dashboard ("Old → new URL list", saved as `scripts/media-map.csv`). It is not committed.

```
npx tsx --env-file=.env scripts/migrate-media-urls.ts                       # dry run (default): changes nothing
npx tsx --env-file=.env scripts/migrate-media-urls.ts --apply               # writes the changes
npx tsx --env-file=.env scripts/migrate-media-urls.ts --revert scripts/media-migration-<time>.jsonl
```

- It searches **every** text, list and JSON column of every table, including order and vault copies of a photo, and
  homepage settings.
- It never guesses. Addresses that are not in the list stay as they are and are written to `scripts/media-unmapped.csv`.
- `--apply` first saves the old value of every field it changes to `scripts/media-migration-<time>.jsonl`.
- Running it twice changes nothing. After a new "Copy from Cloudinary", download the new list and run it again.
- **Dry run on the 21 Nov copy of the database:** 1,096 addresses in 804 rows (products 658, order lines 359, vault 52,
  categories 10, homepage settings 9, order gifts 8). Six addresses are not in the list: photos from the earlier Cloudinary
  account that was disabled, which can only be re-uploaded in admin (they stay on the old address).

## Rolling back

1. Set `MEDIA_PROVIDER=cloudinary` (or remove it) and redeploy: new uploads go to Cloudinary again.
2. If addresses were rewritten, put them back with `--revert` and the `.jsonl` file the apply step saved.

## Picture sizes (needs a decision)

R2 only stores and serves files. It does not resize them. Previously Cloudinary made a small copy for every card (about
15 KB instead of 300 KB or more), which kept the pages light.

- **Default:** pictures in the bucket are shown at their stored size. New uploads are shrunk in the browser (above), but
  the **migrated pictures are the old stored originals** (average about 540 KB, some larger), so pages get heavier than they
  were on Cloudinary.
- **Recommended:** switch on **Cloudflare Image Transformations** for the media domain (Cloudflare dashboard, Images,
  Transformations) and set `NEXT_PUBLIC_MEDIA_RESIZE=cloudflare` (and redeploy). Pictures are then resized to the width
  needed through `/cdn-cgi/image/`. Do not set it before transformations are switched on, or pictures will not load.
- The usual Next.js route (Vercel Image Optimization) is **not** used: the site already ran out of that allowance once
  (new photos showed broken), so a custom loader is used instead.

## Cloudinary effects that were dropped

None were in use in the pages: the site only used resize (`w_`, `c_limit`), automatic format (`f_auto`) and
compression (`q_auto`). Resize and compression are what the optional Cloudflare setting above replaces. Videos
are served as the original file.

## Not done / to check

- The upload path was tested up to the signed address (host, path, expiry, signed headers, no secret in it) but **not
  end to end**: that needs the real bucket keys. Test on a Vercel preview: upload a 10 MB photo in admin and check that it
  shows on the store and the stored value begins with `MEDIA_PUBLIC_URL`; remove it and check it is gone from the bucket.
- Existing files in the bucket were copied without a `Cache-Control` header. They are still cached by Cloudflare, but
  not marked as long-lived. New uploads carry `public, max-age=31536000, immutable`.
- There is no content security policy in this project, so none needed changing.
