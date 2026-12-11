// Browser-side image upload for the admin panel.
// The photo goes straight from the browser to the storage (our server only signs the request), so large phone photos
// aren't blocked by the ~4.5 MB request limit of the hosting platform.
//
// Where it goes is decided by the server (MEDIA_PROVIDER): the store's own Cloudflare R2 bucket, or Cloudinary (the old way,
// kept as the fallback).

export const MAX_IMAGE_MB = 10;

export type MediaFolder = "products" | "banners" | "categories" | "gifts" | "testimonials" | "blog";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];

/** The longest side of a stored photo, in pixels. A bigger photo shows no more detail on any screen the shop is used on. */
const MAX_SIDE = 1600;

let provider: "r2" | "cloudinary" | null = null;

async function getProvider(): Promise<"r2" | "cloudinary"> {
  if (provider) return provider;
  const res = await fetch("/api/admin/media/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ probe: true }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) throw new Error(data?.error || "Could not start the upload. Please log in again and retry.");
  provider = data.provider === "r2" ? "r2" : "cloudinary";
  return provider;
}

/** Uploads one image and returns its public URL. Throws an Error with a message fit to show the admin. */
export async function uploadImage(file: File, folder: MediaFolder = "products", onProgress?: (percent: number) => void): Promise<string> {
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
    throw new Error(`This photo is ${(file.size / 1024 / 1024).toFixed(1)} MB. The maximum is ${MAX_IMAGE_MB} MB.`);
  }

  // Some browsers (e.g. Chrome on Windows) report an empty type for .heic files, so also check the extension
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isHeic = file.type === "image/heic" || file.type === "image/heif" || ext === "heic" || ext === "heif";
  if (!isHeic && !ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Invalid file type. Only JPEG, PNG, WEBP, GIF and HEIC photos are allowed.");
  }

  if ((await getProvider()) === "r2") return uploadToR2(file, folder, isHeic, onProgress);
  return uploadToCloudinary(file, isHeic);
}

// ───────────────────────────── R2 (the store's own bucket) ─────────────────────────────

/** Shrinks a JPEG, PNG or WebP photo to at most MAX_SIDE pixels and saves it as WebP. Other types are sent as they are. */
async function shrinkImage(file: File): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This photo could not be read. Please use a JPEG, PNG or WebP photo.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
  // keep the original when the new one would not be smaller
  if (!blob || (scale === 1 && blob.size >= file.size)) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
}

/** PUT with progress; one retry on a network error. */
function putFile(url: string, headers: Record<string, string>, body: Blob, onProgress?: (percent: number) => void, retry = true): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    if (onProgress) xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("The image could not be uploaded. Please try again.")));
    xhr.onerror = () => {
      if (retry) putFile(url, headers, body, onProgress, false).then(resolve, reject);
      else reject(new Error("The image could not be uploaded. Please check your connection and try again."));
    };
    xhr.send(body);
  });
}

async function uploadToR2(file: File, folder: MediaFolder, isHeic: boolean, onProgress?: (percent: number) => void): Promise<string> {
  if (isHeic) throw new Error("HEIC photos can't be used here. Please choose a JPEG, PNG or WebP photo (on an iPhone, pick the photo from the Photos app, which converts it).");

  const prepared = await shrinkImage(file);
  const res = await fetch("/api/admin/media/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName: prepared.name, contentType: prepared.type, size: prepared.size, folder }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success || !data.uploadUrl) {
    throw new Error(data?.error || "Could not start the upload. Please log in again and retry.");
  }
  await putFile(data.uploadUrl, data.headers, prepared, onProgress);
  return data.publicUrl as string;
}

// ───────────────────────────── Cloudinary (the old way, kept as a fallback) ─────────────────────────────

async function uploadToCloudinary(file: File, isHeic: boolean): Promise<string> {
  const sigRes = await fetch("/api/admin/upload-signature", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ convertToJpg: isHeic }),
  });
  const sig = await sigRes.json().catch(() => null);
  if (!sigRes.ok || !sig?.success) {
    throw new Error(sig?.error || "Could not start the upload. Please log in again and retry.");
  }

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", String(sig.timestamp));
  form.append("signature", sig.signature);
  form.append("folder", sig.folder);
  if (sig.transformation) form.append("transformation", sig.transformation);
  if (sig.format) form.append("format", sig.format);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });
  const result = await res.json().catch(() => null);
  if (!res.ok || !result?.secure_url) {
    throw new Error(result?.error?.message || "The image could not be uploaded. Please try again.");
  }
  return result.secure_url as string;
}
