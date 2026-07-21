import process from "node:process";

import sharp from "sharp";

const [inputPath, outputPath] = process.argv
  .slice(2)
  .filter((argument) => argument !== "--");

if (!inputPath || !outputPath) {
  console.error(
    "Usage: pnpm cover:dark -- <light-cover.png> <dark-cover.png>",
  );
  process.exit(1);
}

const { data, info } = await sharp(inputPath)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

for (let offset = 0; offset < data.length; offset += info.channels) {
  const red = data[offset];
  const green = data[offset + 1];
  const blue = data[offset + 2];
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const luma = red * 0.2126 + green * 0.7152 + blue * 0.0722;
  const saturation = max === 0 ? 0 : (max - min) / max;

  // Paper, pale panels, and the engineering grid become a near-black field.
  // The mapping is deterministic, so composition and edges cannot drift.
  if (luma > 170 && saturation < 0.22) {
    const progress = Math.min(1, (luma - 170) / 85);
    const value = Math.round(24 - progress * 18);
    data[offset] = value;
    data[offset + 1] = Math.min(255, value + 2);
    data[offset + 2] = Math.min(255, value + 6);
    continue;
  }

  // Lift the navy drawing layer enough to stay legible on the dark field.
  const isNavy = blue > red * 1.25 && blue > green * 1.08 && luma < 150;
  if (isNavy && luma < 78) {
    const scale = 78 / Math.max(luma, 1);
    data[offset] = Math.min(255, Math.round(red * scale));
    data[offset + 1] = Math.min(255, Math.round(green * scale));
    data[offset + 2] = Math.min(255, Math.round(blue * scale));
  }
}

await sharp(data, {
  raw: {
    width: info.width,
    height: info.height,
    channels: info.channels,
  },
})
  .png({ compressionLevel: 9, adaptiveFiltering: true })
  .toFile(outputPath);

console.log(`Created ${outputPath} from ${inputPath}`);
