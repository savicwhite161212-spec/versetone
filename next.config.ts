import type { NextConfig } from "next";

const isDesktopBuild = process.env.VERSETONE_DESKTOP_BUILD === "1";
const desktopBackendUrl = process.env.VERSETONE_DESKTOP_BACKEND_URL?.replace(
  /\/+$/,
  ""
);
const homeServerUrl = process.env.VERSETONE_HOME_SERVER_URL?.trim().replace(
  /\/+$/,
  ""
);

const nextConfig: NextConfig = {
  ...(isDesktopBuild
    ? {
        distDir: ".next-desktop",
        output: "standalone" as const,
      }
    : {}),
  async rewrites() {
    const apiBackendUrl = isDesktopBuild ? desktopBackendUrl : homeServerUrl;
    if (!apiBackendUrl) {
      if (isDesktopBuild) {
        throw new Error("Desktop build requires VERSETONE_DESKTOP_BACKEND_URL.");
      }
      return [];
    }
    if (!/^https:\/\//i.test(apiBackendUrl)) {
      throw new Error("The Versetone API backend URL must use HTTPS.");
    }
    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: `${apiBackendUrl}/api/:path*`,
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, must-revalidate",
          },
        ],
      },
    ];
  },
  env: {
    NEXT_PUBLIC_API_URL:
      !isDesktopBuild && homeServerUrl
        ? ""
        : process.env.NEXT_PUBLIC_API_URL || "",
    NEXT_PUBLIC_GOOGLE_CLIENT_ID:
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
      "543113429092-l9eh0qf00a4fij45b3bao2a3t037ofd2.apps.googleusercontent.com",
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
