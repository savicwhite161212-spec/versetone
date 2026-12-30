const { contextBridge, ipcRenderer } = require("electron");

const isScreenPicker =
  process.isMainFrame &&
  window.location.protocol === "file:" &&
  window.location.pathname.endsWith("/screen-picker.html");

const desktopApi = {
  isDesktopApp: true,
  platform: process.platform,
  version: process.versions.electron,
};

let authHandoffListener;
let pendingAuthHandoff;
if (!isScreenPicker) {
  ipcRenderer.on("versetone:auth-handoff", (_event, result) => {
    if (authHandoffListener) {
      authHandoffListener(result);
    } else {
      pendingAuthHandoff = result;
    }
  });
  Object.assign(desktopApi, {
    minimizeWindow: () => ipcRenderer.invoke("versetone:minimize-window"),
    maximizeWindow: () => ipcRenderer.invoke("versetone:maximize-window"),
    closeWindow: () => ipcRenderer.invoke("versetone:close-window"),
    retryLocalServer: () =>
      ipcRenderer.invoke("versetone:retry-local-server"),
    onAuthHandoff: (callback) => {
      authHandoffListener = callback;
      if (pendingAuthHandoff) {
        const result = pendingAuthHandoff;
        pendingAuthHandoff = null;
        callback(result);
      }
      return () => {
        if (authHandoffListener === callback) authHandoffListener = null;
      };
    },
    checkForUpdates: () => ipcRenderer.invoke("versetone:check-updates"),
    getUpdateState: () => ipcRenderer.invoke("versetone:get-update-state"),
    onUpdateState: (callback) => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on("versetone:update-state", listener);
      return () => {
        ipcRenderer.removeListener("versetone:update-state", listener);
      };
    },
    installUpdate: () => ipcRenderer.invoke("versetone:install-update"),
    showMessageNotification: (notification) =>
      ipcRenderer.send("versetone:show-message-notification", notification),
    setNotificationContext: (context) =>
      ipcRenderer.send("versetone:set-notification-context", context),
    onOpenConversation: (callback) => {
      const listener = (_event, conversationId) => callback(conversationId);
      ipcRenderer.on("versetone:open-conversation", listener);
      return () => {
        ipcRenderer.removeListener("versetone:open-conversation", listener);
      };
    },
    saveServerBackup: (backup) =>
      ipcRenderer.invoke("versetone:save-server-backup", backup),
    setGlobalShortcuts: (shortcuts) =>
      ipcRenderer.invoke("versetone:set-global-shortcuts", shortcuts),
    onGlobalShortcut: (callback) => {
      const listener = (_event, action) => callback(action);
      ipcRenderer.on("versetone:global-shortcut", listener);
      return () => {
        ipcRenderer.removeListener("versetone:global-shortcut", listener);
      };
    },
  });
}

if (isScreenPicker) {
  Object.assign(desktopApi, {
    getDisplaySources: () => ipcRenderer.invoke("versetone:display-sources"),
    selectDisplaySource: (sourceId) =>
      ipcRenderer.invoke("versetone:select-display-source", sourceId),
    cancelDisplaySource: () =>
      ipcRenderer.invoke("versetone:cancel-display-source"),
  });
}

contextBridge.exposeInMainWorld(
  "versetoneDesktop",
  Object.freeze(desktopApi)
);
