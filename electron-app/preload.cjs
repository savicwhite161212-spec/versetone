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
  });
}

if (isScreenPicker) {
  Object.assign(desktopApi, {
    getDisplaySources: () => ipcRenderer.invoke("versetone:display-sources"),
    selectDisplaySource: (sourceId) =>
      ipcRenderer.invoke("versetone:select-display-source", sourceId),
  });
}

contextBridge.exposeInMainWorld(
  "versetoneDesktop",
  Object.freeze(desktopApi)
);
