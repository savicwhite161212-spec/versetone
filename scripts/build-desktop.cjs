const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const desktopPackage = path.join(root, "electron-app");
const outputDir = path.join(root, ".next-desktop");
const standaloneDir = path.join(outputDir, "standalone");
const runtimeDir = path.join(desktopPackage, "web-runtime");
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");

const result = spawnSync(process.execPath, [nextCli, "build"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "production",
    NEXT_PUBLIC_API_URL: "",
    VERSETONE_DESKTOP_BUILD: "1",
    VERSETONE_DESKTOP_BACKEND_URL: "https://versetone-eta.vercel.app",
  },
});

if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status || 1);
if (!fs.existsSync(path.join(standaloneDir, "server.js"))) {
  throw new Error("Next.js standalone server output was not generated.");
}

fs.rmSync(runtimeDir, { recursive: true, force: true });
fs.cpSync(standaloneDir, runtimeDir, {
  recursive: true,
  filter: (source) => !/^\.env(?:\..*)?$/.test(path.basename(source)),
});

const distNextDir = path.join(runtimeDir, ".next-desktop");
const staticDir = path.join(outputDir, "static");
if (!fs.existsSync(staticDir)) {
  throw new Error("Next.js desktop static assets were not generated.");
}
fs.mkdirSync(distNextDir, { recursive: true });
fs.cpSync(staticDir, path.join(distNextDir, "static"), { recursive: true });

const publicDir = path.join(root, "public");
if (fs.existsSync(publicDir)) {
  fs.cpSync(publicDir, path.join(runtimeDir, "public"), { recursive: true });
}

console.log(`Packaged local Versetone web runtime at ${runtimeDir}`);
