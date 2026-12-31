import { v2 as cloudinary } from "cloudinary";

/**
 * Cloudinary is configured explicitly from either CLOUDINARY_URL or the
 * CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET trio.
 * Returns false when neither is present (uploads then fail cleanly).
 */
let configured = false;

export function configureCloudinary(): boolean {
  if (configured) return true;
  if (process.env.CLOUDINARY_URL) {
    // The SDK reads CLOUDINARY_URL itself; parse it explicitly so the
    // configuration does not depend on import order.
    const url = new URL(process.env.CLOUDINARY_URL);
    cloudinary.config({
      cloud_name: url.hostname,
      api_key: decodeURIComponent(url.username),
      api_secret: decodeURIComponent(url.password),
      secure: true,
    });
    configured = true;
    return true;
  }
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
    process.env;
  if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
    return true;
  }
  return false;
}

export interface UploadedImage {
  secureUrl: string;
  publicId: string;
}

export async function uploadImage(buffer: Buffer): Promise<UploadedImage> {
  if (!configureCloudinary()) {
    throw new Error("Cloudinary is not configured");
  }
  const result = await new Promise<{ secure_url: string; public_id: string }>(
    (resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { resource_type: "image", folder: "DevEvent" },
          (error, results) => {
            if (error || !results) {
              reject(error ?? new Error("Upload failed"));
              return;
            }
            resolve(results as { secure_url: string; public_id: string });
          },
        )
        .end(buffer);
    },
  );
  return { secureUrl: result.secure_url, publicId: result.public_id };
}

/** Best-effort delete; never throws. */
export async function deleteImage(publicId: string | undefined): Promise<void> {
  if (!publicId || !configureCloudinary()) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch {
    // Orphan cleanup is best effort only.
  }
}

/** Extract the public id from a Cloudinary delivery URL (older documents). */
export function publicIdFromUrl(url: string): string | undefined {
  const match = /\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/.exec(url);
  return match?.[1];
}
