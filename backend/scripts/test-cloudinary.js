
import "dotenv/config";
import { uploadProductImage } from "../src/services/cloudinary.js";

const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=",
  "base64"
);

try {
  const result = await uploadProductImage(pixel);

  console.log("Cloudinary connection successful!");
  console.log("Image URL:", result.url);
  console.log("Public ID:", result.publicId);
} catch (error) {
  console.error("Cloudinary test failed:", error.message);
  process.exitCode = 1;
}
