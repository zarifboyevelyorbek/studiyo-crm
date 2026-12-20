const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("node:path");

const PRODUCTION_URL = "https://studio-crm-37hd.onrender.com";

let mainWindow = null;

function isInternalUrl(url) {
  try {
    const target = new URL(url);
    const prod = new URL(PRODUCTION_URL);
    return target.origin === prod.origin || target.protocol === "file:";
  } catch {
    return false;
  }
}

function buildMenu() {
  const template = [
    {
      label: "Studiya CRM",
      submenu: [
        {
          label: "Sahifani yangilash",
          accelerator: "CmdOrCtrl+R",
          click: () => {
            if (mainWindow) mainWindow.loadURL(PRODUCTION_URL);
          },
        },
        { type: "separator" },
        {
          label: "Chiqish",
          accelerator: process.platform === "darwin" ? "Cmd+Q" : "Alt+F4",
          click: () => app.quit(),
        },
      ],
    },
    {
      label: "Tahrirlash",
      submenu: [
        { role: "undo", label: "Bekor qilish" },
        { role: "redo", label: "Qaytarish" },
        { type: "separator" },
        { role: "cut", label: "Kesish" },
        { role: "copy", label: "Nusxalash" },
        { role: "paste", label: "Joylashtirish" },
        { role: "selectAll", label: "Hammasini tanlash" },
      ],
    },
    {
      label: "Ko'rinish",
      submenu: [
        { role: "reload", label: "Qayta yuklash" },
        { role: "togglefullscreen", label: "To'liq ekran" },
        { type: "separator" },
        { role: "zoomIn", label: "Kattalashtirish" },
        { role: "zoomOut", label: "Kichiklashtirish" },
        { role: "resetZoom", label: "Asl o'lcham" },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: "Studiya CRM",
    backgroundColor: "#0b0f17",
    icon: path.join(__dirname, "assets", "icon.png"),
    autoHideMenuBar: process.platform !== "darwin",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternalUrl(url)) {
      return { action: "allow" };
    }
    void shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isInternalUrl(url)) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode) => {
    // -3 (ERR_ABORTED) odatiy yo'naltirishlarda chiqadi, e'tiborsiz qoldiramiz
    if (errorCode === -3) return;
    if (mainWindow && !mainWindow.isDestroyed()) {
      void mainWindow.loadFile(path.join(__dirname, "offline.html"));
    }
  });

  void mainWindow.loadURL(PRODUCTION_URL);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    buildMenu();
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
