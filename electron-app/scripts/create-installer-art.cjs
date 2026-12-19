const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");

const assets = path.resolve(__dirname, "../assets");

async function renderArtwork(name, width, height) {
  const source = path.join(assets, `${name}.svg`);
  const destination = path.join(assets, `${name}.bmp`);
  const { data } = await sharp(source, { density: 192 })
    .resize(width, height)
    .flatten({ background: "#0b1019" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelDataSize = rowSize * height;
  const bitmap = Buffer.alloc(54 + pixelDataSize);
  bitmap.write("BM", 0, "ascii");
  bitmap.writeUInt32LE(bitmap.length, 2);
  bitmap.writeUInt32LE(54, 10);
  bitmap.writeUInt32LE(40, 14);
  bitmap.writeInt32LE(width, 18);
  bitmap.writeInt32LE(height, 22);
  bitmap.writeUInt16LE(1, 26);
  bitmap.writeUInt16LE(24, 28);
  bitmap.writeUInt32LE(pixelDataSize, 34);
  bitmap.writeInt32LE(2835, 38);
  bitmap.writeInt32LE(2835, 42);

  for (let y = 0; y < height; y += 1) {
    const sourceRow = (height - y - 1) * width * 3;
    const destinationRow = 54 + y * rowSize;
    for (let x = 0; x < width; x += 1) {
      const sourcePixel = sourceRow + x * 3;
      const destinationPixel = destinationRow + x * 3;
      bitmap[destinationPixel] = data[sourcePixel + 2];
      bitmap[destinationPixel + 1] = data[sourcePixel + 1];
      bitmap[destinationPixel + 2] = data[sourcePixel];
    }
  }

  await fs.writeFile(destination, bitmap);
}

Promise.all([
  renderArtwork("installer-header", 150, 57),
  renderArtwork("installer-sidebar", 164, 314),
]).catch((error) => {
  console.error("Özel Versetone kurulum görselleri oluşturulamadı.", error);
  process.exitCode = 1;
});
