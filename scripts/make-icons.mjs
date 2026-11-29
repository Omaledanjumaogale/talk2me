import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const iconsDir = path.join(root, "public", "icons");
await mkdir(iconsDir, { recursive: true });

const logo = path.join(root, "public", "logo-mark.svg");
const maskable = path.join(root, "public", "logo-maskable.svg");

const sizes = [72, 96, 128, 144, 152, 192, 256, 384, 512, 1024];
for (const size of sizes) {
  await sharp(logo).resize(size, size).png().toFile(path.join(iconsDir, `icon-${size}.png`));
}
for (const size of [192, 512]) {
  await sharp(maskable).resize(size, size).png().toFile(path.join(iconsDir, `maskable-${size}.png`));
}
await sharp(logo).resize(180, 180).png().toFile(path.join(root, "public", "apple-touch-icon.png"));
await sharp(logo).resize(32, 32).png().toFile(path.join(root, "public", "favicon-32.png"));
console.log("Talk2Me icons generated.");
