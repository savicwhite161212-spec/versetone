---
title: VerseTone
emoji: 🎵
colorFrom: purple
colorTo: indigo
sdk: docker
app_port: 7860
---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Install Versetone as an app

Versetone is installable as a Progressive Web App (PWA) from a supported
browser; no separate desktop updater is required. On desktop, use the browser's
install prompt or its “Install app” menu. On iPhone or iPad, open the site in
Safari and choose **Share → Add to Home Screen**.

The installed app loads the current site from the server. A service worker checks
for updates when the app opens, when it returns to the foreground, and hourly;
it reads the current deployment revision from the server, so a new site release
is detected without reinstalling the app. When an update is ready, choose
**Şimdi yenile** to activate it and reload the app. The worker does not cache API
responses or private user data, and it does not interrupt an active session
without the user choosing to reload.

## Windows desktop app

The Electron desktop app opens Versetone in its own application window; it does
not launch a browser. The app uses the same server-backed UI and account, chat,
music, community, and call features as the site. Site releases are available
when the app opens. Desktop-shell releases are published as GitHub Releases and
installed through the app updater after a user-confirmed restart. From the
desktop app's login/register dialog, users can open the website to sign in or
register. Afterward, the site asks before returning the account to the desktop
app using a short-lived, single-use server token.
When enabled, incoming messages show a Windows notification while the app is
unfocused; clicking it opens the relevant conversation.

To publish a Windows x64 installer, update `electron-app/package.json`'s version
and push a matching `v<version>` tag. The desktop release workflow builds the
NSIS installer and publishes the auto-update metadata and artifacts.
The installer has custom Versetone welcome and finish screens. Edit
`electron-app/assets/installer-header.svg` and
`electron-app/assets/installer-sidebar.svg` to change its artwork. Run
`npm run assets:win` from `electron-app` to regenerate the Windows images.

## App loading performance

The shared web and desktop UI loads feature sections on demand and memoizes feed
filters until their inputs change. Profile, track, and attachment images use
Next.js image sizing and lazy loading. User-supplied image URLs and data URLs
are intentionally not sent through a remote image optimizer.

## Host the API on your own PC

The website and its domain can stay on Vercel while API requests are proxied to
a Versetone server running on your PC. The PC must stay powered on and
connected to the internet. This setup uses a local Redis database and Tailscale
Funnel to publish a stable HTTPS endpoint; Funnel has its own bandwidth limits,
so this does not remove every third-party or network limit.

1. Install Docker Desktop and Tailscale on the PC. Sign in to Tailscale and
   enable HTTPS and Funnel for the device in the Tailscale admin console.
2. Run `.\scripts\start-home-server.ps1` once. It creates `.env.home` with
   private database/session secrets, starts the local server and Redis, and
   keeps Redis data in a Docker volume. Add the Google client ID and email
   provider values to `.env.home`; email verification requires a Resend API
   key and a verified sender address.
3. If you want to move the existing Redis data, do it during a maintenance
   window before exposing the new server:

   ```powershell
   node scripts\migrate-home-redis.cjs
   ```

   The command requires a direct `REDIS_URL` in `.env.local` (or
   `VERSETONE_SOURCE_REDIS_URL`) and asks you to type `COPY`. It refuses to
   overwrite a non-empty local Redis database.
4. Run `.\scripts\start-home-server.ps1 -EnablePublicAccess`. Copy the
   `https://…ts.net` endpoint it prints into the Vercel project's
   `VERSETONE_HOME_SERVER_URL` Production environment variable, then redeploy.
   The browser domain remains on Vercel; Next.js proxies `/api/*` to the home
   server.
5. To return API hosting to Vercel, remove `VERSETONE_HOME_SERVER_URL` from the
   Vercel project and redeploy before stopping the PC server with
   `.\scripts\stop-home-server.ps1`.

The Funnel hostname is stable for the signed-in Tailscale device, but it is a
public API endpoint. Keep the PC and Docker volume secure, use a unique
Tailscale account, and do not share `.env.home`. The local server's Redis data
is separate from Vercel's existing database until you run the explicit
migration above.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
