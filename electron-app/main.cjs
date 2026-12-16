const path = require("node:path");
const {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  ipcMain,
  session,
  shell,
} = require("electron");
const { autoUpdater } = require("electron-updater");

const APP_URL = "https://versetone-eta.vercel.app/";
const APP_ORIGIN = new URL(APP_URL).origin;
const APP_ICON = path.join(__dirname, "assets", "icon.ico");
const isDevelopment = !app.isPackaged;

let mainWindow;
let pickerWindow;
let pendingSourceSelection;
let availableSources = new Map();
let updatePromptOpen = false;
let mainPageLoaded = false;
let pendingAuthHandoff;
let queuedAuthDeepLink;

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, commandLine) => {
    const deepLink = commandLine.find((argument) =>
      argument.startsWith("versetone://")
    );
    if (deepLink) handleAuthDeepLink(deepLink);
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
  app.on("open-url", (event, url) => {
    event.preventDefault();
    handleAuthDeepLink(url);
  });
}

app.setName("Versetone");
app.setAppUserModelId("app.versetone.desktop");

function isTrustedAppUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return url.origin === APP_ORIGIN;
  } catch {
    return false;
  }
}

function openExternal(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol === "https:" || url.protocol === "http:") {
      void shell.openExternal(url.toString());
    }
  } catch {
    // Ignore invalid or non-web URLs.
  }
}

function configureWebContents(contents, { allowGoogleLoginPopup = false } = {}) {
  contents.setWindowOpenHandler(({ url }) => {
    let isGoogleLogin = false;
    try {
      isGoogleLogin =
        new URL(url).origin === "https://accounts.google.com";
    } catch {
      // Invalid URLs are handled as external navigation below.
    }
    if (allowGoogleLoginPopup && isGoogleLogin) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          autoHideMenuBar: true,
          icon: APP_ICON,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    openExternal(url);
    return { action: "deny" };
  });

  contents.on("will-navigate", (event, url) => {
    if (isTrustedAppUrl(url)) return;
    event.preventDefault();
    openExternal(url);
  });
}

function deliverAuthHandoff(result) {
  pendingAuthHandoff = result;
  if (mainPageLoaded && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("versetone:auth-handoff", result);
    pendingAuthHandoff = null;
  }
}

async function handleAuthDeepLink(rawUrl) {
  if (!app.isReady()) {
    queuedAuthDeepLink = rawUrl;
    return;
  }

  let token;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "versetone:" || url.hostname !== "auth") return;
    token = url.searchParams.get("token");
  } catch {
    return;
  }
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return;

  try {
    const response = await fetch(`${APP_URL}api/auth/handoff/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const result = await response.json();
    if (!response.ok || !result?.ok || !result.account?.profile) {
      deliverAuthHandoff({
        error: result?.error || "Uygulamaya giriş aktarılamadı. Tekrar deneyin.",
      });
      return;
    }

    const sessionCookie = response.headers
      .get("set-cookie")
      ?.match(/^satir_arasi_session=([^;]+)/)?.[1];
    if (!sessionCookie) {
      throw new Error("Giriş oturumu sunucudan alınamadı.");
    }
    await session.defaultSession.cookies.set({
      url: APP_ORIGIN,
      name: "satir_arasi_session",
      value: sessionCookie,
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      expirationDate: Date.now() / 1000 + 30 * 24 * 60 * 60,
    });

    deliverAuthHandoff({
      email: result.account.email,
      profile: result.account.profile,
    });
  } catch (error) {
    console.error("Uygulama oturumu aktarılamadı.", error);
    deliverAuthHandoff({
      error: "Uygulama oturumu aktarılamadı. Bağlantını kontrol edip tekrar dene.",
    });
  }
}

function resolveSourceSelection(source) {
  if (!pendingSourceSelection) return;
  const resolve = pendingSourceSelection;
  pendingSourceSelection = null;
  if (pickerWindow && !pickerWindow.isDestroyed()) pickerWindow.close();
  pickerWindow = null;
  resolve(source);
}

async function chooseDisplaySource() {
  if (pendingSourceSelection) return null;

  return new Promise((resolve) => {
    pendingSourceSelection = resolve;
    pickerWindow = new BrowserWindow({
      width: 680,
      height: 520,
      minWidth: 480,
      minHeight: 360,
      parent: mainWindow,
      modal: Boolean(mainWindow),
      show: false,
      title: "Ekran paylaş",
      autoHideMenuBar: true,
      backgroundColor: "#0f1115",
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    pickerWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    pickerWindow.once("ready-to-show", () => pickerWindow.show());
    pickerWindow.on("closed", () => {
      pickerWindow = null;
      if (pendingSourceSelection) {
        const cancel = pendingSourceSelection;
        pendingSourceSelection = null;
        cancel(null);
      }
    });
    void pickerWindow.loadFile(path.join(__dirname, "screen-picker.html"));
  });
}

function registerScreenPickerHandlers() {
  ipcMain.handle("versetone:display-sources", async (event) => {
    if (!pickerWindow || event.sender !== pickerWindow.webContents) {
      throw new Error("Ekran seçicisine erişim reddedildi.");
    }
    const sources = await desktopCapturer.getSources({
      types: ["screen", "window"],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: true,
    });
    availableSources = new Map(sources.map((source) => [source.id, source]));
    return sources.map((source) => ({
      id: source.id,
      name: source.name,
      thumbnail: source.thumbnail.toDataURL(),
      type: source.id.startsWith("screen:") ? "Ekran" : "Pencere",
    }));
  });

  ipcMain.handle("versetone:select-display-source", (event, sourceId) => {
    if (!pickerWindow || event.sender !== pickerWindow.webContents) {
      throw new Error("Ekran seçicisine erişim reddedildi.");
    }
    const source =
      typeof sourceId === "string" ? availableSources.get(sourceId) : null;
    if (!source) return false;
    resolveSourceSelection(source);
    return true;
  });

  session.defaultSession.setDisplayMediaRequestHandler(
    async (request, callback) => {
      if (
        !mainWindow ||
        mainWindow.isDestroyed() ||
        !isTrustedAppUrl(request.securityOrigin)
      ) {
        callback({});
        return;
      }
      try {
        const source = await chooseDisplaySource();
        if (!source) {
          callback({});
          return;
        }
        callback({
          video: source,
          ...(request.audioRequested ? { audio: "loopback" } : {}),
        });
      } catch (error) {
        console.error("Ekran kaynağı seçilemedi.", error);
        callback({});
      }
    },
    { useSystemPicker: true }
  );
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 920,
    minHeight: 640,
    show: false,
    title: "Versetone",
    icon: APP_ICON,
    autoHideMenuBar: true,
    backgroundColor: "#0f1115",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true,
    },
  });

  configureWebContents(mainWindow.webContents, { allowGoogleLoginPopup: true });
  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.webContents.on("did-start-loading", () => {
    mainPageLoaded = false;
  });
  mainWindow.webContents.on("did-finish-load", () => {
    mainPageLoaded = true;
    if (pendingAuthHandoff) {
      mainWindow.webContents.send("versetone:auth-handoff", pendingAuthHandoff);
      pendingAuthHandoff = null;
    }
  });
  mainWindow.webContents.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
    if (
      !isMainFrame ||
      code === -3 ||
      !isTrustedAppUrl(url) ||
      mainWindow.isDestroyed()
    ) {
      return;
    }
    console.error(`Versetone yüklenemedi (${code}): ${description}`);
    void mainWindow.loadFile(path.join(__dirname, "offline.html"));
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
    if (pickerWindow && !pickerWindow.isDestroyed()) pickerWindow.close();
  });

  void mainWindow.loadURL(APP_URL).catch((error) => {
    console.error("Versetone açılamadı.", error);
    if (mainWindow && !mainWindow.isDestroyed()) {
      void mainWindow.loadFile(path.join(__dirname, "offline.html"));
    }
  });
}

function configurePermissions() {
  const allowedPermissions = new Set(["media", "notifications", "fullscreen"]);

  session.defaultSession.setPermissionCheckHandler(
    (webContents, permission, requestingOrigin) =>
      Boolean(
        webContents &&
          isTrustedAppUrl(requestingOrigin) &&
          allowedPermissions.has(permission)
      )
  );

  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
      const requestingUrl = details.requestingUrl || webContents.getURL();
      callback(
        Boolean(
          isTrustedAppUrl(requestingUrl) && allowedPermissions.has(permission)
        )
      );
    }
  );
}

function configureAutoUpdates() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("error", (error) => {
    console.error("Versetone güncellemesi kontrol edilemedi.", error);
  });
  autoUpdater.on("update-downloaded", async () => {
    if (updatePromptOpen || !mainWindow || mainWindow.isDestroyed()) return;
    updatePromptOpen = true;
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "Versetone güncellemesi hazır",
      message: "Yeni Versetone sürümü indirildi.",
      detail:
        "Güncellemeyi şimdi kurup uygulamayı yeniden başlatabilir veya uygulamayı kapatırken kurulmasını bekleyebilirsin.",
      buttons: ["Şimdi yeniden başlat", "Daha sonra"],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    updatePromptOpen = false;
    if (response === 0) autoUpdater.quitAndInstall();
  });
  void autoUpdater.checkForUpdates();
  setInterval(() => {
    void autoUpdater.checkForUpdates();
  }, 60 * 60 * 1000).unref();
}

app.whenReady().then(() => {
  if (!hasSingleInstanceLock) return;
  app.setAsDefaultProtocolClient("versetone");
  configurePermissions();
  registerScreenPickerHandlers();
  createMainWindow();
  const startupDeepLink =
    process.argv.find((argument) => argument.startsWith("versetone://")) ||
    queuedAuthDeepLink;
  queuedAuthDeepLink = null;
  if (startupDeepLink) handleAuthDeepLink(startupDeepLink);
  configureAutoUpdates();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("web-contents-created", (_event, contents) => {
  contents.on("will-attach-webview", (event) => event.preventDefault());
});

if (isDevelopment) {
  console.log("Versetone masaüstü geliştirme modu.");
}
