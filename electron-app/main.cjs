const path = require("node:path");
const fs = require("node:fs/promises");
const { spawn } = require("node:child_process");
const net = require("node:net");
const {
  app,
  BrowserWindow,
  desktopCapturer,
  globalShortcut,
  ipcMain,
  Menu,
  Notification,
  safeStorage,
  session,
  shell,
  Tray,
} = require("electron");
const { autoUpdater } = require("electron-updater");

const BACKEND_URL = "https://versetone-eta.vercel.app/";
const APP_ICON = path.join(__dirname, "assets", "icon.ico");
const isDevelopment = !app.isPackaged;

let mainWindow;
let localAppOrigin;
let localServerProcess;
let pickerWindow;
let appTray;
let pendingSourceSelection;
let availableSources = new Map();
let mainPageLoaded = false;
let appStartupComplete = false;
let pendingWindowShow = false;
let pendingAuthHandoff;
let pendingConversationOpenId;
let queuedAuthDeepLink;
let updateState = { status: "idle", percent: 0 };
let isQuitting = false;
let notificationContext = {
  userId: null,
  enabled: false,
  doNotDisturb: false,
  silent: false,
  mutedConversationIds: [],
};
let notificationStateHash = "";
let notificationBaselineReady = false;
let notificationPollRunning = false;
let notificationPollTimer;
let notificationContextVersion = 0;
const seenNotificationIds = new Set();
const lastSeenMessageIdByConversation = new Map();
const registeredGlobalShortcuts = new Set();
const windowStateFileName = "versetone-window-state.json";

function readWindowState() {
  try {
    const fsSync = require("node:fs");
    return JSON.parse(
      fsSync.readFileSync(
        path.join(app.getPath("userData"), windowStateFileName),
        "utf8"
      )
    );
  } catch {
    return null;
  }
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const fsSync = require("node:fs");
    fsSync.writeFileSync(
      path.join(app.getPath("userData"), windowStateFileName),
      JSON.stringify({
        bounds: mainWindow.getBounds(),
        isMaximized: mainWindow.isMaximized(),
      }),
      "utf8"
    );
  } catch (error) {
    console.error("Pencere konumu kaydedilemedi.", error);
  }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, commandLine) => {
    const deepLink = commandLine.find((argument) =>
      argument.startsWith("versetone://")
    );
    if (deepLink) handleAuthDeepLink(deepLink);
    showMainWindow();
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
    return Boolean(localAppOrigin) && url.origin === localAppOrigin;
  } catch {
    return false;
  }
}

function isPortAvailable(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", (error) => {
      if (error.code === "EADDRINUSE") {
        resolve(false);
      } else {
        reject(error);
      }
    });
    probe.listen(port, "127.0.0.1", () => {
      probe.close((error) => {
        if (error) reject(error);
        else resolve(true);
      });
    });
  });
}

async function getLocalServerPort() {
  const portFile = path.join(app.getPath("userData"), "local-server-port");
  let savedPort = 0;
  try {
    savedPort = Number(await fs.readFile(portFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const candidates = [
    ...(Number.isInteger(savedPort) && savedPort >= 1024 && savedPort <= 65535
      ? [savedPort]
      : []),
    ...Array.from({ length: 20 }, (_value, index) => 43871 + index),
  ];
  for (const port of new Set(candidates)) {
    if (!(await isPortAvailable(port))) continue;
    await fs.writeFile(portFile, String(port), "utf8");
    return port;
  }
  throw new Error("Yerel uygulama sunucusu için boş bir bağlantı noktası bulunamadı.");
}

async function waitForLocalServer(
  origin,
  child,
  timeoutMs = 30000,
  getStartupError = () => null
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const startupError = getStartupError();
    if (startupError) throw startupError;
    if (child && child.exitCode !== null) {
      throw new Error(`Yerel uygulama sunucusu ${child.exitCode} koduyla kapandı.`);
    }
    try {
      const response = await fetch(origin, {
        signal: AbortSignal.timeout(1500),
      });
      if (response.ok) return;
    } catch {
      // The local Next.js server can take a few seconds to initialize.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Yerel uygulama sunucusu zamanında başlatılamadı.");
}

async function startLocalWebServer() {
  if (isDevelopment) {
    localAppOrigin =
      process.env.VERSETONE_DEV_SERVER_URL || "http://127.0.0.1:3000";
    await waitForLocalServer(localAppOrigin, null, 10000);
    return;
  }
  if (localServerProcess && localServerProcess.exitCode === null) {
    await waitForLocalServer(localAppOrigin, localServerProcess);
    return;
  }

  const runtimeDirectory = path.join(process.resourcesPath, "web-runtime");
  const serverPath = path.join(runtimeDirectory, "server.js");
  try {
    await fs.access(serverPath);
  } catch {
    throw new Error("Yerel Versetone arayüzü uygulama paketinde bulunamadı.");
  }

  const port = await getLocalServerPort();
  localAppOrigin = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [serverPath], {
    cwd: runtimeDirectory,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      HOSTNAME: "127.0.0.1",
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      PORT: String(port),
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  localServerProcess = child;
  child.stdout.on("data", (chunk) => {
    console.log(`[Versetone local] ${String(chunk).trimEnd()}`);
  });
  child.stderr.on("data", (chunk) => {
    console.error(`[Versetone local] ${String(chunk).trimEnd()}`);
  });
  let spawnError;
  child.on("error", (error) => {
    spawnError = error;
    console.error("Yerel Versetone sunucusu başlatılamadı.", error);
  });
  child.on("exit", (code, signal) => {
    if (localServerProcess === child) localServerProcess = null;
    if (!isQuitting) {
      console.error(
        `Yerel Versetone sunucusu kapandı (kod: ${code}, sinyal: ${signal}).`
      );
      if (mainWindow && !mainWindow.isDestroyed()) {
        void mainWindow.loadFile(path.join(__dirname, "offline.html"));
      }
    }
  });

  try {
    await waitForLocalServer(localAppOrigin, child, 30000, () => spawnError);
  } catch (error) {
    child.kill();
    if (localServerProcess === child) localServerProcess = null;
    throw error;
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
    if (url.startsWith("versetone://")) {
      void handleAuthDeepLink(url);
      return;
    }
    openExternal(url);
  });
}

function showMainWindow() {
  if (!appStartupComplete) {
    pendingWindowShow = true;
    return;
  }
  if (!mainWindow || mainWindow.isDestroyed()) createMainWindow();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createSystemTray() {
  if (process.platform !== "win32" || appTray) return;
  appTray = new Tray(APP_ICON);
  appTray.setToolTip("Versetone");
  appTray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Versetone'u Aç", click: showMainWindow },
      { type: "separator" },
      {
        label: "Çıkış",
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ])
  );
  appTray.on("click", showMainWindow);
  appTray.on("double-click", showMainWindow);
}

function deliverAuthHandoff(result) {
  pendingAuthHandoff = result;
  if (mainPageLoaded && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("versetone:auth-handoff", result);
    pendingAuthHandoff = null;
  }
}

async function handleAuthDeepLink(rawUrl) {
  if (!app.isReady() || !localAppOrigin) {
    queuedAuthDeepLink = rawUrl;
    return;
  }

  let token;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "versetone:") return;
    if (url.hostname === "open") {
      showMainWindow();
      return;
    }
    if (url.hostname !== "auth") return;
    token = url.searchParams.get("token");
  } catch {
    return;
  }
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return;

  try {
    const response = await fetch(`${BACKEND_URL}api/auth/handoff/redeem`, {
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
      url: localAppOrigin,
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
      frame: false,
      titleBarStyle: "hidden",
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
  ipcMain.handle("versetone:cancel-display-source", (event) => {
    if (!pickerWindow || event.sender !== pickerWindow.webContents) return false;
    if (pendingSourceSelection) {
      const cancel = pendingSourceSelection;
      pendingSourceSelection = null;
      cancel(null);
    }
    if (pickerWindow && !pickerWindow.isDestroyed()) pickerWindow.close();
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
  const savedWindowState = readWindowState();
  const bounds =
    savedWindowState?.bounds &&
    Number.isFinite(savedWindowState.bounds.width) &&
    Number.isFinite(savedWindowState.bounds.height) &&
    savedWindowState.bounds.width >= 920 &&
    savedWindowState.bounds.height >= 640
      ? savedWindowState.bounds
      : null;
  mainWindow = new BrowserWindow({
    ...(bounds || { width: 1440, height: 920 }),
    width: bounds?.width || 1440,
    height: bounds?.height || 920,
    x: bounds?.x,
    y: bounds?.y,
    minWidth: 920,
    minHeight: 640,
    show: false,
    title: "Versetone",
    icon: APP_ICON,
    frame: false,
    titleBarStyle: "hidden",
    autoHideMenuBar: true,
    backgroundColor: "#0f1115",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true,
      autoplayPolicy: "no-user-gesture-required",
    },
  });

  configureWebContents(mainWindow.webContents, { allowGoogleLoginPopup: true });
  mainWindow.once("ready-to-show", () => {
    if (savedWindowState?.isMaximized) mainWindow.maximize();
    mainWindow.show();
  });
  mainWindow.on("resize", saveWindowState);
  mainWindow.on("move", saveWindowState);
  mainWindow.on("maximize", saveWindowState);
  mainWindow.on("unmaximize", saveWindowState);
  mainWindow.webContents.on("did-start-loading", () => {
    mainPageLoaded = false;
  });
  mainWindow.webContents.on("did-finish-load", () => {
    mainPageLoaded = true;
    if (pendingAuthHandoff) {
      mainWindow.webContents.send("versetone:auth-handoff", pendingAuthHandoff);
      pendingAuthHandoff = null;
    }
    if (pendingConversationOpenId) {
      mainWindow.webContents.send(
        "versetone:open-conversation",
        pendingConversationOpenId
      );
      pendingConversationOpenId = null;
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
  mainWindow.on("close", (event) => {
    saveWindowState();
    if (process.platform === "win32" && !isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
    if (pickerWindow && !pickerWindow.isDestroyed()) pickerWindow.close();
  });

  const loadApp = localAppOrigin
    ? mainWindow.loadURL(`${localAppOrigin}/`)
    : mainWindow.loadFile(path.join(__dirname, "offline.html"));
  void loadApp.catch((error) => {
    console.error("Yerel Versetone arayüzü açılamadı.", error);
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

function rememberNotificationId(id) {
  if (!id) return;
  seenNotificationIds.add(id);
  if (seenNotificationIds.size > 5000) {
    seenNotificationIds.delete(seenNotificationIds.values().next().value);
  }
}

function displayMessageNotification(payload) {
  if (
    !Notification.isSupported() ||
    !mainWindow ||
    mainWindow.isDestroyed() ||
    mainWindow.isFocused() ||
    typeof payload.conversationId !== "string" ||
    typeof payload.title !== "string" ||
    typeof payload.body !== "string"
  ) {
    return;
  }
  const title = payload.title.trim().slice(0, 100);
  const body = payload.body.trim().slice(0, 240);
  if (!title || !body) return;

  const notification = new Notification({
    title,
    body,
    icon: APP_ICON,
    silent: payload.silent === true,
  });
  notification.on("click", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    pendingConversationOpenId = payload.conversationId;
    showMainWindow();
    if (mainPageLoaded) {
      mainWindow.webContents.send(
        "versetone:open-conversation",
        pendingConversationOpenId
      );
      pendingConversationOpenId = null;
    }
  });
  notification.show();
}

async function pollMessageNotifications() {
  if (
    notificationPollRunning ||
    !localAppOrigin ||
    !notificationContext.userId ||
    !notificationContext.enabled
  ) {
    return;
  }
  notificationPollRunning = true;
  const contextVersion = notificationContextVersion;
  const stateHash = notificationStateHash;
  try {
    const hashQuery = stateHash
      ? `&hashes=${encodeURIComponent(`conversations:${stateHash}`)}`
      : "";
    const response = await fetch(
      `${localAppOrigin}/api/state?keys=conversations${hashQuery}`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (!response.ok) return;
    const state = await response.json();
    if (contextVersion !== notificationContextVersion) return;
    if (typeof state?.hashes?.conversations === "string") {
      notificationStateHash = state.hashes.conversations;
    }
    if (!Array.isArray(state?.conversations)) return;

    const userId = notificationContext.userId;
    const conversations = state.conversations.filter((conversation) =>
      conversation?.isGroup
        ? !conversation.memberIds ||
          conversation.memberIds.includes(userId)
        : conversation?.initiatorId === userId ||
          conversation?.peerId === userId ||
          Boolean(conversation?.memberIds?.includes(userId))
    );
    if (!notificationBaselineReady) {
      for (const conversation of conversations) {
        const messages = Array.isArray(conversation.messages)
          ? conversation.messages
          : [];
        if (messages.length > 0) {
          lastSeenMessageIdByConversation.set(
            conversation.id,
            messages[messages.length - 1].id
          );
        }
      }
      notificationBaselineReady = true;
      return;
    }

    for (const conversation of conversations) {
      const messages = Array.isArray(conversation.messages)
        ? conversation.messages
        : [];
      const previousMessageId = lastSeenMessageIdByConversation.get(
        conversation.id
      );
      const previousMessageIndex = messages.findIndex(
        (message) => message.id === previousMessageId
      );
      const newMessages =
        previousMessageIndex >= 0
          ? messages.slice(previousMessageIndex + 1)
          : messages.slice(-1);
      if (messages.length > 0) {
        lastSeenMessageIdByConversation.set(
          conversation.id,
          messages[messages.length - 1].id
        );
      }
      if (conversation.status === "REJECTED") continue;
      for (const message of newMessages) {
        const messageId = `${conversation.id}:${message.id}`;
        if (seenNotificationIds.has(messageId)) continue;
        rememberNotificationId(messageId);
        if (
          message.senderId === userId ||
          !notificationContext.enabled ||
          notificationContext.doNotDisturb ||
          notificationContext.mutedConversationIds.includes(conversation.id) ||
          (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused())
        ) {
          continue;
        }
        const conversationLabel = conversation.isGroup
          ? conversation.groupName || "Grup sohbeti"
          : "Sohbet";
        const preview =
          message.body ||
          message.track?.title ||
          message.attachment?.name ||
          "Sana yeni bir mesaj gönderdi.";
        displayMessageNotification({
          conversationId: conversation.id,
          title: message.senderNickname || "Yeni mesaj",
          body:
            conversationLabel === "Sohbet"
              ? `Sana yeni mesaj gönderdi: ${preview}`
              : `${conversationLabel}: ${preview}`,
          silent: notificationContext.silent,
        });
      }
    }
  } catch (error) {
    console.warn("Masaüstü bildirimleri denetlenemedi.", error.message);
  } finally {
    notificationPollRunning = false;
  }
}

function startNotificationPolling() {
  if (notificationPollTimer) return;
  void pollMessageNotifications();
  notificationPollTimer = setInterval(
    () => void pollMessageNotifications(),
    8000
  );
  notificationPollTimer.unref();
}

function registerMessageNotificationHandler() {
  ipcMain.on("versetone:set-notification-context", (event, context) => {
    if (
      !isTrustedMainWindowRequest(event) ||
      !context ||
      (context.userId !== null && typeof context.userId !== "string") ||
      typeof context.enabled !== "boolean" ||
      typeof context.doNotDisturb !== "boolean" ||
      typeof context.silent !== "boolean" ||
      !Array.isArray(context.mutedConversationIds) ||
      context.mutedConversationIds.some((id) => typeof id !== "string")
    ) {
      return;
    }
    if (
      notificationContext.userId !== context.userId ||
      (!notificationContext.enabled && context.enabled)
    ) {
      notificationContextVersion += 1;
      notificationStateHash = "";
      notificationBaselineReady = false;
      seenNotificationIds.clear();
      lastSeenMessageIdByConversation.clear();
    }
    notificationContext = {
      userId: context.userId,
      enabled: context.enabled,
      doNotDisturb: context.doNotDisturb,
      silent: context.silent,
      mutedConversationIds: context.mutedConversationIds.slice(0, 1000),
    };
    void pollMessageNotifications();
  });

  ipcMain.on("versetone:show-message-notification", (event, payload) => {
    if (
      !isTrustedMainWindowRequest(event) ||
      !payload ||
      typeof payload.conversationId !== "string" ||
      payload.conversationId.length > 200 ||
      (payload.messageId !== undefined &&
        typeof payload.messageId !== "string") ||
      typeof payload.title !== "string" ||
      typeof payload.body !== "string"
    ) {
      return;
    }

    const notificationId = payload.messageId
      ? `${payload.conversationId}:${payload.messageId}`
      : null;
    if (notificationId && seenNotificationIds.has(notificationId)) return;
    rememberNotificationId(notificationId);
    displayMessageNotification(payload);
  });
}

function publishUpdateState(nextState) {
  updateState = nextState;
  if (
    mainPageLoaded &&
    mainWindow &&
    !mainWindow.isDestroyed() &&
    isTrustedAppUrl(mainWindow.webContents.getURL())
  ) {
    mainWindow.webContents.send("versetone:update-state", updateState);
  }
}

function isTrustedMainWindowRequest(event) {
  return Boolean(
    mainWindow &&
      event.sender === mainWindow.webContents &&
      isTrustedAppUrl(event.sender.getURL())
  );
}

function toElectronAccelerator(combo) {
  if (typeof combo !== "string") return null;
  const parts = combo.split("+").map((part) => part.trim());
  if (parts.length < 2 || parts.some((part) => !part)) return null;

  const modifiers = new Map([
    ["ctrl", "Control"],
    ["control", "Control"],
    ["alt", "Alt"],
    ["shift", "Shift"],
    ["meta", "Super"],
    ["super", "Super"],
  ]);
  const keyAliases = new Map([
    ["space", "Space"],
    ["arrowleft", "Left"],
    ["arrowright", "Right"],
    ["arrowup", "Up"],
    ["arrowdown", "Down"],
    ["escape", "Esc"],
    ["enter", "Return"],
    ["delete", "Delete"],
    ["backspace", "Backspace"],
    ["insert", "Insert"],
    ["pageup", "PageUp"],
    ["pagedown", "PageDown"],
    ["home", "Home"],
    ["end", "End"],
    ["tab", "Tab"],
    ["capslock", "Capslock"],
    ["numlock", "Numlock"],
    ["scrolllock", "Scrolllock"],
    ["pause", "Pause"],
    ["printscreen", "PrintScreen"],
  ]);
  const acceleratorModifiers = [];
  let acceleratorKey = null;

  for (const part of parts) {
    const modifier = modifiers.get(part.toLowerCase());
    if (modifier) {
      if (!acceleratorModifiers.includes(modifier)) {
        acceleratorModifiers.push(modifier);
      }
      continue;
    }
    const key =
      keyAliases.get(part.toLowerCase()) ||
      (/^[a-z0-9]$/i.test(part) ? part.toUpperCase() : null) ||
      (/^F(?:[1-9]|1[0-9]|2[0-4])$/i.test(part) ? part.toUpperCase() : null);
    if (!key || acceleratorKey) return null;
    acceleratorKey = key;
  }

  if (acceleratorModifiers.length === 0 || !acceleratorKey) return null;
  const normalized = [...acceleratorModifiers, acceleratorKey].join("+");
  if (["Alt+Tab", "Alt+F4", "Control+Alt+Delete"].includes(normalized)) {
    return null;
  }
  return normalized;
}

function registerGlobalShortcuts(event, shortcuts) {
  if (!isTrustedMainWindowRequest(event)) {
    throw new Error("Küresel kısayol isteği reddedildi.");
  }
  for (const accelerator of registeredGlobalShortcuts) {
    globalShortcut.unregister(accelerator);
  }
  registeredGlobalShortcuts.clear();

  const shortcutActions = {
    playPause: "PLAY_PAUSE",
    nextTrack: "NEXT_TRACK",
    prevTrack: "PREV_TRACK",
    toggleMute: "MUTE",
    toggleDeafen: "DEAFEN",
  };
  if (!shortcuts || typeof shortcuts !== "object" || Array.isArray(shortcuts)) {
    return { failed: [] };
  }

  const used = new Set();
  const failed = [];
  for (const [setting, action] of Object.entries(shortcutActions)) {
    const accelerator = toElectronAccelerator(shortcuts[setting]);
    if (!accelerator || used.has(accelerator)) {
      if (shortcuts[setting]) failed.push(setting);
      continue;
    }
    used.add(accelerator);
    try {
      if (
        globalShortcut.register(accelerator, () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("versetone:global-shortcut", action);
          }
        })
      ) {
        registeredGlobalShortcuts.add(accelerator);
      } else {
        failed.push(setting);
      }
    } catch (error) {
      console.error(`Küresel kısayol kaydedilemedi: ${setting}`, error);
      failed.push(setting);
    }
  }
  return { failed };
}

async function saveServerBackup(event, backup) {
  if (!isTrustedMainWindowRequest(event)) {
    throw new Error("Sunucu yedeği kaydetme isteği reddedildi.");
  }
  if (
    !backup ||
    typeof backup !== "object" ||
    backup.version !== 1 ||
    !backup.account?.email
  ) {
    throw new Error("Sunucu yedeği biçimi geçersiz.");
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Bu bilgisayarda şifreli yedekleme kullanılamıyor.");
  }

  const serialized = JSON.stringify(backup);
  if (Buffer.byteLength(serialized, "utf8") > 15 * 1024 * 1024) {
    throw new Error("Sunucu yedeği boyut sınırını aşıyor.");
  }

  const backupPath = path.join(app.getPath("userData"), "server-data-backup.enc");
  const tempPath = `${backupPath}.tmp`;
  await fs.mkdir(path.dirname(backupPath), { recursive: true });
  await fs.writeFile(tempPath, safeStorage.encryptString(serialized), {
    mode: 0o600,
  });
  await fs.rename(tempPath, backupPath);
  return true;
}

function registerUpdateHandlers() {
  ipcMain.handle("versetone:save-server-backup", (event, backup) =>
    saveServerBackup(event, backup)
  );
  ipcMain.handle("versetone:set-global-shortcuts", (event, shortcuts) =>
    registerGlobalShortcuts(event, shortcuts)
  );

  ipcMain.handle("versetone:get-update-state", (event) => {
    if (!isTrustedMainWindowRequest(event)) {
      throw new Error("Güncelleme bilgisine erişim reddedildi.");
    }
    return updateState;
  });

  ipcMain.handle("versetone:check-updates", (event) => {
    if (!isTrustedMainWindowRequest(event)) {
      throw new Error("Güncelleme denetimi isteği reddedildi.");
    }
    if (!app.isPackaged || updateState.status !== "idle") return false;
    publishUpdateState({ status: "checking", percent: 0 });
    void autoUpdater.checkForUpdates().catch((error) => {
      console.error("Versetone güncellemesi denetlenemedi.", error);
      publishUpdateState({ status: "idle", percent: 0 });
    });
    return true;
  });

  ipcMain.handle("versetone:install-update", (event) => {
    if (!isTrustedMainWindowRequest(event)) {
      throw new Error("Güncelleme yükleme isteği reddedildi.");
    }
    if (updateState.status !== "downloaded") return false;
    autoUpdater.quitAndInstall(false, true);
    return true;
  });
}

function configureAutoUpdates() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.on("checking-for-update", () => {
    publishUpdateState({ status: "checking", percent: 0 });
  });
  autoUpdater.on("error", (error) => {
    console.error("Versetone güncellemesi kontrol edilemedi.", error);
    publishUpdateState({ status: "idle", percent: 0 });
  });
  autoUpdater.on("update-available", () => {
    publishUpdateState({ status: "downloading", percent: 0 });
  });
  autoUpdater.on("download-progress", (progress) => {
    publishUpdateState({
      status: "downloading",
      percent: Math.round(progress.percent),
    });
  });
  autoUpdater.on("update-downloaded", () => {
    publishUpdateState({ status: "downloaded", percent: 100 });
  });
  autoUpdater.on("update-not-available", () => {
    publishUpdateState({ status: "idle", percent: 0 });
  });
  const checkForUpdates = () => {
    if (updateState.status !== "idle") return;
    void autoUpdater.checkForUpdates().catch((error) => {
      console.error("Versetone güncellemesi kontrol edilemedi.", error);
      publishUpdateState({ status: "idle", percent: 0 });
    });
  };
  app.on("browser-window-focus", checkForUpdates);
  checkForUpdates();
  setInterval(checkForUpdates, 5 * 60 * 1000).unref();
}

app.whenReady().then(async () => {
  if (!hasSingleInstanceLock) return;
  app.setAsDefaultProtocolClient("versetone");
  ipcMain.handle("versetone:minimize-window", (event) => {
    if (event.sender !== mainWindow?.webContents) return;
    mainWindow.minimize();
  });
  ipcMain.handle("versetone:maximize-window", (event) => {
    if (event.sender !== mainWindow?.webContents) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });
  ipcMain.handle("versetone:close-window", (event) => {
    if (event.sender !== mainWindow?.webContents) return;
    mainWindow.close();
  });
  ipcMain.handle("versetone:retry-local-server", async (event) => {
    if (event.sender !== mainWindow?.webContents) return false;
    try {
      await startLocalWebServer();
      startNotificationPolling();
      if (!mainWindow || mainWindow.isDestroyed()) return false;
      await mainWindow.loadURL(`${localAppOrigin}/`);
      return true;
    } catch (error) {
      console.error("Yerel Versetone arayüzü yeniden başlatılamadı.", error);
      if (mainWindow && !mainWindow.isDestroyed()) {
        await mainWindow.loadFile(path.join(__dirname, "offline.html"));
      }
      return false;
    }
  });
  configurePermissions();
  registerMessageNotificationHandler();
  registerScreenPickerHandlers();
  registerUpdateHandlers();
  try {
    await startLocalWebServer();
    startNotificationPolling();
  } catch (error) {
    localAppOrigin = null;
    console.error("Versetone yerel olarak başlatılamadı.", error);
  }
  createSystemTray();
  createMainWindow();
  appStartupComplete = true;
  if (pendingWindowShow) {
    pendingWindowShow = false;
    showMainWindow();
  }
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

app.on("before-quit", () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
  registeredGlobalShortcuts.clear();
  if (localServerProcess && !localServerProcess.killed) {
    localServerProcess.kill();
  }
});

app.on("web-contents-created", (_event, contents) => {
  contents.on("will-attach-webview", (event) => event.preventDefault());
});

if (isDevelopment) {
  console.log("Versetone masaüstü geliştirme modu.");
}
