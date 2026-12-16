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
