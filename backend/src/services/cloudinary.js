
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";

const cloudinaryConfigured =
  Boolean(
    env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET
  );

if (cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/**
 * Ensure Cloudinary credentials are available before uploading.
 */
export function requireCloudinaryConfig() {
  if (!cloudinaryConfigured) {
    throw new Error(
      "Cloudinary is not configured. Check the backend environment variables."
    );
  }
}

/**
 * Upload a product image to Cloudinary.
 */
export async function uploadProductImage(fileBuffer) {
  requireCloudinaryConfig();

  if (!Buffer.isBuffer(fileBuffer)) {
    throw new Error("A valid image file is required.");
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "Police-Zebra/products",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp", "avif"],
        transformation: [
          {
            quality: "auto",
            fetch_format: "auto",
          },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result) {
          return reject(new Error("Cloudinary returned no upload result."));
        }

        resolve({
          publicId: result.public_id,
          url: result.secure_url,
          width: result.width,
          height: result.height,
          format: result.format,
          bytes: result.bytes,
        });
      }
    );

    uploadStream.end(fileBuffer);
  });
}

/**
 * Delete an image from Cloudinary using its public ID.
 */
export async function deleteCloudinaryImage(publicId) {
  requireCloudinaryConfig();

  if (!publicId) {
    throw new Error("Cloudinary public ID is required.");
  }

  return cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
  });
}

export default cloudinary;
