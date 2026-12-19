const fs = require("node:fs");
const path = require("node:path");
const pngToIco = require("png-to-ico");
const sharp = require("sharp");

const source = path.resolve(__dirname, "../../public/icons/icon-512.png");
const destination = path.resolve(__dirname, "../assets/icon.ico");
const iconSizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 192, 256];

fs.mkdirSync(path.dirname(destination), { recursive: true });

Promise.all(
  iconSizes.map((size) =>
    sharp(source)
      .resize(size, size, { fit: "contain", kernel: "lanczos3" })
      .png()
      .toBuffer()
  )
)
  .then((images) => pngToIco(images))
  .then((icon) => fs.promises.writeFile(destination, icon))
  .catch((error) => {
    console.error("Windows uygulama ikonu oluşturulamadı.", error);
    process.exitCode = 1;
  });
