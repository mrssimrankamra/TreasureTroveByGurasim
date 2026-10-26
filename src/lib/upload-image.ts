// Browser-side image upload for the admin panel.
// The photo goes straight from the browser to Cloudinary (our server only signs the request), so
// large phone photos aren't blocked by the ~4.5 MB request limit of the hosting platform.

export const MAX_IMAGE_MB = 10;

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];

/** Uploads one image and returns its public URL. Throws an Error with a message fit to show the admin. */
export async function uploadImage(file: File): Promise<string> {
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
    throw new Error(`This photo is ${(file.size / 1024 / 1024).toFixed(1)} MB. The maximum is ${MAX_IMAGE_MB} MB.`);
  }

  // Some browsers (e.g. Chrome on Windows) report an empty type for .heic files, so also check the extension
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isHeic = file.type === "image/heic" || file.type === "image/heif" || ext === "heic" || ext === "heif";
  if (!isHeic && !ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Invalid file type. Only JPEG, PNG, WEBP, GIF and HEIC photos are allowed.");
  }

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
