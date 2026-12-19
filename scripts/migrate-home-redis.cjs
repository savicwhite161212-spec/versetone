const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline/promises");
const { stdin, stdout } = require("node:process");
const Redis = require("ioredis");
const { loadEnvConfig } = require("@next/env");

const root = path.resolve(__dirname, "..");
loadEnvConfig(root);

function readHomeEnv() {
  const file = path.join(root, ".env.home");
  if (!fs.existsSync(file)) {
    throw new Error("Run scripts/start-home-server.ps1 to create .env.home first.");
  }
  return Object.fromEntries(
    fs
      .readFileSync(file, "utf8")
      .split(/\r?\n/)
      .map((line) => line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/))
      .filter(Boolean)
      .map((match) => [match[1], match[2].replace(/^(['"])(.*)\1$/, "$2")])
  );
}

async function main() {
  const sourceUrl =
    process.env.VERSETONE_SOURCE_REDIS_URL || process.env.REDIS_URL;
  const homeEnv = readHomeEnv();
  const password = homeEnv.REDIS_PASSWORD;
  if (!sourceUrl) {
    throw new Error(
      "A direct Redis source URL is required. Set REDIS_URL or VERSETONE_SOURCE_REDIS_URL in .env.local."
    );
  }
  if (!password) {
    throw new Error("REDIS_PASSWORD is missing from .env.home.");
  }

  const targetUrl =
    process.env.VERSETONE_HOME_REDIS_URL ||
    `redis://:${encodeURIComponent(password)}@127.0.0.1:6380/0`;
  if (sourceUrl === targetUrl) {
    throw new Error("Source and destination Redis URLs must be different.");
  }

  const source = new Redis(sourceUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
  });
  const target = new Redis(targetUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
  });
  const prompt = readline.createInterface({ input: stdin, output: stdout });

  try {
    await Promise.all([source.connect(), target.connect()]);
    const existingTargetKeys = await target.dbsize();
    if (existingTargetKeys > 0) {
      throw new Error(
        `Local Redis already contains ${existingTargetKeys} keys. Migration stopped to avoid overwriting local data.`
      );
    }

    const confirmation = await prompt.question(
      "This copies all Redis keys, including account and private data, to this computer. Type COPY to continue: "
    );
    if (confirmation !== "COPY") {
      throw new Error("Migration cancelled.");
    }

    let cursor = "0";
    let copied = 0;
    do {
      const [nextCursor, keys] = await source.scan(cursor, "COUNT", 200);
      cursor = nextCursor;
      for (const key of keys) {
        const [dump, ttl] = await Promise.all([
          source.dump(key),
          source.pttl(key),
        ]);
        if (dump === null || ttl === -2) continue;
        await target.restore(key, ttl > 0 ? ttl : 0, dump, "REPLACE");
        copied += 1;
        if (copied % 200 === 0) {
          console.log(`Copied ${copied} keys.`);
        }
      }
    } while (cursor !== "0");

    console.log(`Migration complete. Copied ${copied} Redis keys locally.`);
  } finally {
    prompt.close();
    source.disconnect();
    target.disconnect();
  }
}

main().catch((error) => {
  console.error("Home Redis migration failed:", error.message);
  process.exitCode = 1;
});
