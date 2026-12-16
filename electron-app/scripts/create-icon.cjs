const fs = require("node:fs");
const path = require("node:path");
const pngToIco = require("png-to-ico");

const source = path.resolve(__dirname, "../../public/icons/icon-512.png");
const destination = path.resolve(__dirname, "../assets/icon.ico");

fs.mkdirSync(path.dirname(destination), { recursive: true });

pngToIco(source)
  .then((icon) => fs.promises.writeFile(destination, icon))
  .catch((error) => {
    console.error("Windows uygulama ikonu oluşturulamadı.", error);
    process.exitCode = 1;
  });
